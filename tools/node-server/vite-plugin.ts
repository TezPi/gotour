import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin, ViteDevServer } from "vite";
import {
  handleNodeHttpRequest,
  handleNodeWebSocketUpgrade,
} from "./http-bridge.js";
import {
  createNodeWorkerRuntime,
  installNodeWorkerGlobals,
  type NodeRuntimeHandle,
  type NodeWorkerModule,
} from "./runtime.js";

const SHIM_PATH = fileURLToPath(
  new URL("./cloudflare-shim.ts", import.meta.url),
);

function isBackendPath(url: string | undefined): boolean {
  if (!url) return false;
  const path = url.split("?")[0];
  return (
    path.startsWith("/api/") ||
    path === "/robots.txt" ||
    path === "/sitemap.xml"
  );
}

function isRoomWebSocketPath(url: string | undefined): boolean {
  if (!url) return false;
  return url.split("?")[0].startsWith("/ws/room/");
}

/**
 * Vite plugin that runs the GoTour backend directly on Node.js (using
 * node:sqlite and native WebSockets) without Cloudflare Workers or workerd.
 */
export function nodeBackendPlugin(): Plugin {
  return {
    name: "gotour-node-backend",

    resolveId(source) {
      if (source === "cloudflare:workers") {
        return SHIM_PATH;
      }
      return null;
    },

    configureServer(server: ViteDevServer) {
      installNodeWorkerGlobals();

      const dataDirEnv = process.env.GOTOUR_DATA_DIR;
      const dataDir =
        dataDirEnv === ":memory:"
          ? null
          : resolve(dataDirEnv ?? ".local/node-rooms");

      let runtimePromise: Promise<NodeRuntimeHandle> | null = null;
      const getRuntime = (): Promise<NodeRuntimeHandle> => {
        if (!runtimePromise) {
          runtimePromise = server
            .ssrLoadModule("/src/worker/index.ts")
            .then((loaded) =>
              createNodeWorkerRuntime(loaded as unknown as NodeWorkerModule, {
                dataDir,
                assetsFetch: () => new Response("Not found", { status: 404 }),
              }),
            );
        }
        return runtimePromise;
      };

      // Warm up the Node room runtime once Vite finishes starting.
      void getRuntime().catch((error) => {
        console.error("Failed to initialize pure-Node game backend:", error);
      });

      server.middlewares.use((req, res, next) => {
        // Rewrite legacy /rooms/:code deep links to SPA index.html
        if (
          (req.method === "GET" || req.method === "HEAD") &&
          req.url &&
          /^\/rooms\/[^/?#]+/.test(req.url)
        ) {
          req.url = "/";
          next();
          return;
        }
        if (!isBackendPath(req.url)) {
          next();
          return;
        }
        void getRuntime()
          .then((runtime) => handleNodeHttpRequest(runtime, req, res))
          .catch((error) => {
            console.error("Backend HTTP error:", error);
            if (!res.headersSent) {
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "room-service-unavailable" }));
            }
          });
      });

      server.httpServer?.on("upgrade", (req, socket, head) => {
        if (!isRoomWebSocketPath(req.url)) return;
        void getRuntime()
          .then((runtime) =>
            handleNodeWebSocketUpgrade(runtime, req, socket, head),
          )
          .catch((error) => {
            console.error("Backend WebSocket error:", error);
            socket.destroy();
          });
      });

      server.httpServer?.once("close", () => {
        if (runtimePromise) {
          void runtimePromise.then((runtime) => runtime.dispose());
        }
      });
    },
  };
}

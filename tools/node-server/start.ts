import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { registerHooks } from "node:module";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  handleNodeHttpRequest,
  handleNodeWebSocketUpgrade,
} from "./http-bridge.js";
import {
  createNodeWorkerRuntime,
  installNodeWorkerGlobals,
  type NodeWorkerModule,
} from "./runtime.js";

const SHIM_URL = new URL("./cloudflare-shim.ts", import.meta.url).href;

// Map `cloudflare:workers` imports directly to our lightweight Node shim
// before loading src/worker/index.ts so no Cloudflare runtime is required.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "cloudflare:workers") {
      return { url: SHIM_URL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".ktx2": "image/ktx2",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};

function resolveDistFile(distDir: string, pathname: string): string | null {
  const decoded = decodeURIComponent(pathname);
  const clean = normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const candidate = resolve(
    distDir,
    `.${clean.startsWith("/") ? clean : `/${clean}`}`,
  );
  if (!candidate.startsWith(distDir)) return null;
  if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  return null;
}

async function main(): Promise<void> {
  installNodeWorkerGlobals();

  const port = Number(process.env.PORT ?? 5173);
  const host = process.env.HOST ?? "0.0.0.0";
  const distDir = resolve(process.env.GOTOUR_DIST_DIR ?? "dist");
  const dataDirEnv = process.env.GOTOUR_DATA_DIR;
  const dataDir =
    dataDirEnv === ":memory:"
      ? null
      : resolve(dataDirEnv ?? ".local/node-rooms");

  const workerEntryUrl = pathToFileURL(resolve("src/worker/index.ts")).href;
  const workerModule = (await import(
    workerEntryUrl
  )) as unknown as NodeWorkerModule;

  const runtime = createNodeWorkerRuntime(workerModule, {
    dataDir,
    assetsFetch: async (request) => {
      const url = new URL(request.url);
      const target =
        url.pathname === "/"
          ? join(distDir, "index.html")
          : resolveDistFile(distDir, url.pathname);
      if (!target || !existsSync(target)) {
        return new Response("Not found", { status: 404 });
      }
      const chunks: Buffer[] = [];
      for await (const chunk of createReadStream(target)) {
        chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
      }
      const ext = extname(target).toLowerCase();
      return new Response(new Uint8Array(Buffer.concat(chunks)), {
        status: 200,
        headers: {
          "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
          "Cache-Control": target.includes("/assets/")
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        },
      });
    },
  });

  const server = createServer((req, res) => {
    const pathname = (req.url ?? "/").split("?")[0];
    // Serve static build assets directly from dist/ for fast streaming.
    if (
      (req.method === "GET" || req.method === "HEAD") &&
      pathname !== "/" &&
      !pathname.startsWith("/api/") &&
      !pathname.startsWith("/ws/") &&
      !pathname.startsWith("/rooms/") &&
      pathname !== "/robots.txt" &&
      pathname !== "/sitemap.xml"
    ) {
      const file = resolveDistFile(distDir, pathname);
      if (file) {
        const ext = extname(file).toLowerCase();
        res.statusCode = 200;
        res.setHeader(
          "Content-Type",
          MIME_TYPES[ext] ?? "application/octet-stream",
        );
        res.setHeader(
          "Cache-Control",
          pathname.startsWith("/assets/")
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        );
        if (req.method === "HEAD") {
          res.end();
        } else {
          createReadStream(file).pipe(res);
        }
        return;
      }
    }

    void handleNodeHttpRequest(runtime, req, res).catch((error) => {
      console.error("HTTP error:", error);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "internal-error" }));
      }
    });
  });

  server.on("upgrade", (req, socket, head) => {
    const pathname = (req.url ?? "/").split("?")[0];
    if (!pathname.startsWith("/ws/room/")) {
      socket.destroy();
      return;
    }
    void handleNodeWebSocketUpgrade(runtime, req, socket, head);
  });

  server.listen(port, host, () => {
    console.log("\n  GoTour 3D (Pure Node.js server - no Cloudflare)\n");
    console.log(`  Local:   http://localhost:${port}/`);
    const nets = networkInterfaces();
    for (const [name, addrs] of Object.entries(nets)) {
      for (const addr of addrs ?? []) {
        if (addr.family === "IPv4" && !addr.internal) {
          console.log(`  Network: http://${addr.address}:${port}/  (${name})`);
        }
      }
    }
    console.log("");
  });

  const shutdown = () => {
    server.close();
    void runtime.dispose().finally(() => process.exit(0));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

void main();

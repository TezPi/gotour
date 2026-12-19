import { existsSync, readdirSync, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { nodeBackendPlugin } from "./tools/node-server/vite-plugin.js";

export default defineConfig(async ({ command }) => {
  // WORKERS_CI is set by Cloudflare Workers Builds, so its plain `build` step
  // still emits the Worker + assets config that `wrangler deploy` needs.
  if (process.env.USE_CLOUDFLARE === "1" || process.env.WORKERS_CI === "1") {
    const { cloudflare } = await import("@cloudflare/vite-plugin");
    return {
      plugins: [react(), cloudflare()],
    };
  }
  // Private, user-supplied PNGs stay outside public/ and the Workers build.
  const folder = ".local/drive-prints";
  const prints = existsSync(folder)
    ? readdirSync(folder).filter((name) =>
        /^(?:[1-9]|[12]\d|3[01])\.png$/.test(name),
      )
    : [];
  return {
    define: {
      "import.meta.env.LOCAL_RULE_PRINTS": JSON.stringify(
        Object.fromEntries(
          prints.map((name) => [
            parseInt(name, 10),
            command === "serve"
              ? `/${folder}/${name}`
              : `/assets/playground/${name}`,
          ]),
        ),
      ),
    },
    plugins: [
      react(),
      nodeBackendPlugin(),
      {
        name: "local-rule-prints",
        apply: "build",
        buildStart() {
          for (const name of prints) {
            this.emitFile({
              type: "asset",
              fileName: `assets/playground/${name}`,
              source: readFileSync(`${folder}/${name}`),
            });
          }
        },
      },
    ],
  };
});

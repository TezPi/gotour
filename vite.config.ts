import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { nodeBackendPlugin } from "./tools/node-server/vite-plugin.js";

export default defineConfig(async () => {
  // WORKERS_CI is set by Cloudflare Workers Builds, so its plain `build` step
  // still emits the Worker + assets config that `wrangler deploy` needs.
  if (process.env.USE_CLOUDFLARE === "1" || process.env.WORKERS_CI === "1") {
    const { cloudflare } = await import("@cloudflare/vite-plugin");
    return {
      plugins: [react(), cloudflare()],
    };
  }
  return {
    plugins: [react(), nodeBackendPlugin()],
  };
});

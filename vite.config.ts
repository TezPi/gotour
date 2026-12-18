import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { nodeBackendPlugin } from "./tools/node-server/vite-plugin.js";

export default defineConfig(async () => {
  if (process.env.USE_CLOUDFLARE === "1") {
    const { cloudflare } = await import("@cloudflare/vite-plugin");
    return {
      plugins: [react(), cloudflare()],
    };
  }
  return {
    plugins: [react(), nodeBackendPlugin()],
  };
});

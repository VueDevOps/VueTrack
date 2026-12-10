import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Keep Host as localhost:5173 so Better Auth cookies match the web origin.
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: false,
      },
      "/v1": {
        target: "http://localhost:3000",
        changeOrigin: false,
        // Keep SSE streams open
        configure: (proxy) => {
          proxy.on("proxyRes", (proxyRes) => {
            if (proxyRes.headers["content-type"]?.includes("text/event-stream")) {
              proxyRes.headers["cache-control"] = "no-cache, no-transform";
              proxyRes.headers["x-accel-buffering"] = "no";
            }
          });
        },
      },
      "/health": {
        target: "http://localhost:3000",
        changeOrigin: false,
      },
    },
  },
});

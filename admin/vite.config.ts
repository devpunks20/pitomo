import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_PROXY_TARGET || "http://127.0.0.1:8082";
  // When proxying through nginx-app, /api stays; when hitting Rust directly, strip /api.
  const stripApi = env.VITE_PROXY_STRIP_API === "1" || env.VITE_PROXY_STRIP_API === "true";

  return {
    plugins: [react(), tailwindcss()],
    base: "/admin/",
    server: {
      port: 5174,
      proxy: {
        "/admin/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (path) => {
            if (!stripApi) return path;
            const next = path.replace(/^\/api/, "");
            return next.length > 0 ? next : "/";
          },
        },
      },
    },
  };
});

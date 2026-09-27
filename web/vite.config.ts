import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { vitePrerenderPlugin } from "vite-prerender-plugin";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_PROXY_TARGET || "http://127.0.0.1:8080";

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.png", "icons/apple-touch-icon.png"],
        manifest: {
          id: "/",
          name: "Pitomo",
          short_name: "Pitomo",
          description: "Цифровой паспорт питомца — вакцинации и OCR ветпаспортов.",
          lang: "ru",
          dir: "ltr",
          theme_color: "#7c3aed",
          background_color: "#130a24",
          display: "standalone",
          orientation: "portrait-primary",
          scope: "/",
          start_url: "/app",
          categories: ["lifestyle", "medical"],
          icons: [
            { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
            {
              src: "icons/icon-512-maskable.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2,webmanifest}"],
          globIgnores: ["images/**", "assets/prerender-*"],
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api/],
        },
        devOptions: { enabled: false },
      }),
      vitePrerenderPlugin({
        renderTarget: "#root",
        prerenderScript: path.join(__dirname, "src/prerender.tsx"),
      }),
    ],
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, "") || "/",
        },
      },
    },
  };
});

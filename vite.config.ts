import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  plugins: [
    vue(),
    tailwind(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Margen · Finanzas personales",
        short_name: "Margen",
        lang: "es-MX",
        theme_color: "#0b1017",
        background_color: "#0b1017",
        display: "standalone",
        icons: [192, 512].map((s) => ({
          src: "/" + s + ".png",
          sizes: s + "x" + s,
          type: "image/png",
        })),
      },
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png,woff2}"] },
    }),
  ],
});

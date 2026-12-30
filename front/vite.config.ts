import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Add the preview configuration for production builds
  preview: {
    port: 4173,
    host: "0.0.0.0",
    allowedHosts: [
      "admin.yourdomain.com",
      "www.admin.yourdomain.com",
    ],
  },
  // Add server configuration for development
  server: {
    // Demo pictures are part of the store, so the store serves them here too
    proxy: { "/demo": "http://localhost:3000", "/art": "http://localhost:3000" },
    port: 4173,
    host: "0.0.0.0",
    allowedHosts: [
      "admin.yourdomain.com",
      "www.admin.yourdomain.com",
    ],
  },
});

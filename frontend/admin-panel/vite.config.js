import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Suuq Voice - Ops Admin Panel is served under the same origin as the Suuq Voice API:
//   production:  npm start (Node adapter) serves this app's dist at /admin
//   development: npm run dev here (port 5175) proxies API routes to :3000
// Same-origin, relative URLs only - works unchanged behind any edge host.
export default defineConfig({
  base: "/admin/",
  plugins: [react()],
  build: { outDir: "dist", sourcemap: false, target: "es2019" },
  server: {
    host: true,
    port: 5175,
    proxy: {
      "/api": "http://localhost:3000",
      "/pay": "http://localhost:3000",
      "/payments": "http://localhost:3000",
      "/health": "http://localhost:3000",
    },
  },
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The storefront is served under the SAME origin as the Suuq Voice API:
//   - production: `npm start` (Node adapter) serves web/customer-app/dist at "/"
//   - development: `npm run dev` here (port 5173) proxies API + payment routes to :3000
// Same-origin, relative URLs only - the app must work behind any edge host unchanged.
export default defineConfig({
  base: "/",
  plugins: [react()],
  build: { outDir: "dist", sourcemap: false, target: "es2019" },
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": "http://localhost:3000",
      "/pay": "http://localhost:3000",
      "/payments": "http://localhost:3000",
      "/health": "http://localhost:3000",
      "/stats": "http://localhost:3000",
    },
  },
});

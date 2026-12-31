import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

function kioskOfflineAssets() {
  return {
    name: "kiosk-offline-assets",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const files = [...new Set(["index.html", "favicon.svg", ...Object.keys(bundle)])]
        .filter((file) => !file.endsWith(".map"));
      const hash = createHash("sha256");
      for (const file of files) {
        const entry = bundle[file];
        hash.update(file);
        if (entry) hash.update(entry.type === "chunk" ? entry.code : entry.source);
      }
      const template = readFileSync(new URL("./src/service-worker.js", import.meta.url), "utf8");
      hash.update(template);
      const source = template
        .replace("__KIOSK_ASSETS__", JSON.stringify(files.map((file) => "/kiosk/" + file)))
        .replace("__KIOSK_VERSION__", JSON.stringify(hash.digest("hex").slice(0, 16)));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

// Suuq Voice - Stall Kiosk is served under the same origin as the Suuq Voice API:
//   production:  npm start (Node adapter) serves this app's dist at /kiosk
//   development: npm run dev here (port 5177) proxies API routes to :3000
// Same-origin, relative URLs only - works unchanged behind any edge host.
export default defineConfig({
  base: "/kiosk/",
  plugins: [react(), kioskOfflineAssets()],
  build: { outDir: "dist", sourcemap: false, target: "es2019" },
  server: {
    host: true,
    port: 5177,
    proxy: {
      "/api": "http://localhost:3000",
      "/pay": "http://localhost:3000",
      "/payments": "http://localhost:3000",
      "/health": "http://localhost:3000",
    },
  },
});

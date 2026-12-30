#!/usr/bin/env node
// Owner-side integration: stage the built component dists into dist-static/ with
// the EXACT layout served by the Node adapter, so Cloudflare Workers Static Assets
// can ship the identical tree at the edge:
//
//   dist-static/index.html + assets/   (customer storefront at the root)
//   dist-static/seller/...             (Seller Center)
//   dist-static/admin/...              (Ops Admin Panel)
//   dist-static/driver/...             (Driver PWA incl. sw.js + manifest)
//   dist-static/kiosk/...              (Edge kiosk local UI)
//
// Usage:  npm run build:web && npm run stage:static && npx wrangler deploy
// (see docs/DEPLOYMENT.md, section "One origin, six components")
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "dist-static");

const MAP = [
  ["frontend/customer-app/dist", ""],
  ["frontend/seller-dashboard/dist", "seller"],
  ["frontend/admin-panel/dist", "admin"],
  ["frontend/driver-app/dist", "driver"],
  ["frontend/edge-kiosk/dist", "kiosk"],
];

fs.rmSync(OUT, { recursive: true, force: true });
for (const [src, dest] of MAP) {
  const from = path.join(ROOT, src);
  if (!fs.existsSync(from)) {
    console.error("missing build output: " + src + " - run `npm run build:web` first");
    process.exit(1);
  }
  const to = dest ? path.join(OUT, dest) : OUT;
  fs.mkdirSync(to, { recursive: true });
  fs.cpSync(from, to, { recursive: true });
  console.log("staged", src, "->", dest || "/");
}
console.log("dist-static ready for wrangler deploy");

#!/usr/bin/env node
// Owner-side integration: build every web component in the monorepo.
// The storefront (frontend/customer-app) plus the four v2.2 component skeletons.
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const APPS = [
  "frontend/customer-app",      // storefront  -> "/"        (v2.1)
  "frontend/seller-dashboard",  // seller center -> "/seller"
  "frontend/admin-panel",       // ops panel   -> "/admin"
  "frontend/driver-app",        // driver PWA  -> "/driver"
  "frontend/edge-kiosk",        // edge kiosk  -> "/kiosk"
];

for (const app of APPS) {
  const dir = path.join(ROOT, app);
  console.log("\x1b[35m building\x1b[0m", app, "...");
  execSync("npm run build", { cwd: dir, stdio: "inherit" });
}
console.log("\nall component builds done - npm start now serves every mount");

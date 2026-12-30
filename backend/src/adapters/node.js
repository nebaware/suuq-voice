// Node adapter - the SAME handler runs locally (laptop demo / offline fallback /
// degradation-ladder step 3). Zero dependencies; web-standard Request/Response bridged
// from node:http. Proves the anti-vendor-lock-in claim: one codebase, two runtimes.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../web/app.js";
import { initStore } from "../core/store.js";
import { resolveMount } from "../web/mounts.js";

// Tiny zero-dependency .env loader: reads ./.env (KEY=VALUE lines) and fills any
// variable the real environment did not already set. Real env vars always win,
// so container/orchestrator secrets override the file.
try {
  const raw = fs.readFileSync(new URL("../../../.env", import.meta.url), "utf-8");
  for (const line of raw.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  }
} catch {
  /* no .env file - fine (CI, Docker env-file, wrangler secrets, systemd Environment=) */
}

const router = createApp();

const env = {
  DEMO_MODE: process.env.DEMO_MODE || "1",
  DRY_RUN: process.env.DRY_RUN || (process.env.TELEGRAM_BOT_TOKEN ? "0" : "1"),
  AI_PROVIDER: process.env.AI_PROVIDER || "rules",
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-2.0-flash",
  CHAPA_PRIVATE_KEY: process.env.CHAPA_PRIVATE_KEY,
  PAYMENT_WEBHOOK_SECRET: process.env.PAYMENT_WEBHOOK_SECRET,
  CONSOLE_TOKEN: process.env.CONSOLE_TOKEN || "demo-console",
  BASE_URL: process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  DATA_DIR: process.env.DATA_DIR || "./.data",
};

const PORT = parseInt(process.env.PORT || "3000", 10);

// ── customer storefront static serving (Node runtime) ─────────────────────
// The built React storefront (frontend/customer-app/dist) is served from this process:
// same origin as the API, relative URLs only. Assets are content-hashed by Vite;
// unknown storefront paths fall back to index.html (SPA routing). Everything that
// is not a storefront path goes to the SAME stateless handler as before, so
// /api/*, /pay/*, /console, /catalog, the Telegram webhook, etc. are untouched.
// On Cloudflare Workers the equivalent is the Workers Static Assets binding
// (see docs/DEPLOYMENT.md) - the handler itself stays identical.
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const DIST = path.join(ROOT, "frontend", "customer-app", "dist");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};
const SPA_PREFIXES = ["/", "/assets/", "/favicon.svg", "/manifest.webmanifest", "/browse", "/product/", "/store/", "/cart", "/checkout", "/orders", "/login", "/register", "/profile"];

// v2.2: component mounts (/seller /admin /driver /kiosk) resolve FIRST (each app is
// self-contained under its prefix), then the storefront SPA rules apply to "/*".
function tryServeStatic(urlPath) {
  const mount = resolveMount(urlPath, (p) => fs.existsSync(path.join(ROOT, p)));
  if (mount) return path.join(ROOT, mount.filePath);
  if (!SPA_PREFIXES.some((p) => urlPath === p || (p !== "/" && urlPath.startsWith(p)))) return null;
  const candidate = path.normalize(path.join(DIST, urlPath === "/" ? "index.html" : urlPath));
  if (candidate.startsWith(DIST) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  const index = path.join(DIST, "index.html");
  return fs.existsSync(index) ? index : null;
}

function serveStatic(res, filePath, method) {
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const cache = filePath.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache";
  if (method === "HEAD") {
    res.writeHead(200, { "content-type": type, "cache-control": cache });
    return res.end();
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: "not found" }));
    }
    res.writeHead(200, { "content-type": type, "cache-control": cache });
    res.end(buf);
  });
}

function nodeRequestToWebRequest(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      const url = `http://localhost:${PORT}${req.url}`;
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (v) headers.set(k, Array.isArray(v) ? v.join(",") : String(v));
      }
      const init = { method: req.method, headers };
      if (body.length && req.method !== "GET" && req.method !== "HEAD") init.body = body;
      try {
        resolve(new Request(url, init));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

async function main() {
  await initStore(env);
  const server = http.createServer(async (req, res) => {
    try {
      // component mounts + storefront first (static + SPA fallback); else the handler
      if (req.method === "GET" || req.method === "HEAD") {
        const urlPath = (req.url || "/").split("?")[0];
        const staticPath = tryServeStatic(urlPath);
        if (staticPath) return serveStatic(res, staticPath, req.method);
      }
      const request = await nodeRequestToWebRequest(req);
      const response = await router.handle(request, env);
      const buf = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
      res.end(buf);
    } catch (err) {
      console.error(err);
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: String((err && err.message) || err) }));
    }
  });
  server.listen(PORT, () => {
    console.log("Suuq Voice running:  http://localhost:" + PORT);
    console.log("  storefront /            (frontend/customer-app/dist - customer web app)");
    console.log("  catalog   /catalog");
    console.log("  console   /console?t=" + env.CONSOLE_TOKEN);
    console.log("  simulate  POST /simulate  (DEMO_MODE=1)");
    console.log("  webhook   POST /telegram/webhook");
  });
}

main();

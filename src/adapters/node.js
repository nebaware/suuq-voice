// Node adapter - the SAME handler runs locally (laptop demo / offline fallback /
// degradation-ladder step 3). Zero dependencies; web-standard Request/Response bridged
// from node:http. Proves the anti-vendor-lock-in claim: one codebase, two runtimes.

import http from "node:http";
import { createApp } from "../web/app.js";
import { initStore } from "../core/store.js";

const router = createApp();

const env = {
  DEMO_MODE: process.env.DEMO_MODE || "1",
  DRY_RUN: process.env.DRY_RUN || (process.env.TELEGRAM_BOT_TOKEN ? "0" : "1"),
  AI_PROVIDER: process.env.AI_PROVIDER || "rules",
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  PAYMENT_WEBHOOK_SECRET: process.env.PAYMENT_WEBHOOK_SECRET,
  CONSOLE_TOKEN: process.env.CONSOLE_TOKEN || "demo-console",
  BASE_URL: process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  DATA_DIR: process.env.DATA_DIR || "./.data",
};

const PORT = parseInt(process.env.PORT || "3000", 10);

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
    console.log("  catalog   /catalog");
    console.log("  console   /console?t=" + env.CONSOLE_TOKEN);
    console.log("  simulate  POST /simulate  (DEMO_MODE=1)");
    console.log("  webhook   POST /telegram/webhook");
  });
}

main();

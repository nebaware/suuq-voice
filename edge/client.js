#!/usr/bin/env node
// Suuq Voice edge kiosk client - the device side of the Edge Computing Module.
//
// Runs on the Android tablet / Raspberry Pi at a market stall. Records local sales
// even when the internet is down (queue.json), then pushes signed batches to the
// cloud sync API when connectivity returns. Zero dependencies (Node 18+ global fetch).
//
//   node edge/client.js demo                              # full offline+sync demo against localhost
//   node edge/client.js register --label "Kiosk 2" --market ashewa --seller u-hanan
//   node edge/client.js sale --listing LST-0011 --delta 2 # queues an offline sale event
//   node edge/client.js sync                              # push queued events (handles conflicts)
//   node edge/client.js catalog [--market ashewa]         # pull current cloud truth
//
// Conflict policy: the cloud is authoritative. A 409 (stale baseVersion) keeps the
// event in the local queue flagged "conflict" for the stall holder to re-enter
// against the fresh catalog - never a silent overwrite.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const SERVER = process.env.SV_SERVER || "http://localhost:3000";
const HERE = path.dirname(new URL(import.meta.url).pathname);
const QUEUE_FILE = path.join(HERE, "queue.json");
const DEVICE_FILE = path.join(HERE, ".device.json");

const log = (...a) => console.log("  ", ...a);

function loadQueue() {
  try { return JSON.parse(fs.readFileSync(QUEUE_FILE, "utf-8")); } catch { return []; }
}
function saveQueue(q) {
  fs.writeFileSync(QUEUE_FILE, JSON.stringify(q, null, 2));
}
function loadDevice() {
  try { return JSON.parse(fs.readFileSync(DEVICE_FILE, "utf-8")); } catch { return null; }
}
function saveDevice(d) {
  fs.writeFileSync(DEVICE_FILE, JSON.stringify(d, null, 2));
  console.log("  device credentials saved to edge/.device.json (git-ignored - contains the secret)");
}

const hmac = (secret, text) =>
  crypto.createHmac("sha256", secret).update(text).digest("hex");

const signatureBase = (deviceId, events) =>
  [deviceId, ...events.map((e) => `${e.eventId}:${e.listingId}:${e.delta}:${e.baseVersion || 0}`)].join("|");

async function api(method, path, body) {
  const res = await fetch(SERVER + path, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function register({ label, market, seller }) {
  const { status, data } = await api("POST", "/api/edge/register", { label, market, sellerId: seller });
  if (status !== 201) throw new Error("register failed: " + JSON.stringify(data));
  saveDevice({ id: data.device.id, secret: data.secret, label: data.device.label, market: data.device.market });
  console.log("✔ registered", data.device.id, "-", data.device.label);
  return data;
}

async function pullCatalog(market) {
  const dev = loadDevice();
  if (!dev) throw new Error("no device on file - run `register` first");
  const sig = hmac(dev.secret, `${dev.id}|catalog|${market || dev.market || ""}`);
  const { status, data } = await api("GET", `/api/edge/catalog?deviceId=${dev.id}&market=${market || dev.market || ""}&signature=${sig}`);
  if (status !== 200) throw new Error("catalog pull failed: " + JSON.stringify(data));
  return data.listings;
}

async function pushSync() {
  const dev = loadDevice();
  if (!dev) throw new Error("no device on file - run `register` first");
  const queue = loadQueue().filter((e) => e.status === "pending" || e.status === "conflict");
  if (!queue.length) { console.log("  queue empty - nothing to sync"); return { results: [] }; }

  // base each event on the freshest local view of the listing version
  const events = queue.map((e, i) => ({ eventId: e.eventId, listingId: e.listingId, delta: e.delta, baseVersion: e.baseVersion }));
  const signature = hmac(dev.secret, signatureBase(dev.id, events));
  const { status, data } = await api("POST", "/api/edge/sync", { deviceId: dev.id, events, signature });
  if (status !== 200) throw new Error("sync failed: " + JSON.stringify(data));

  const byId = new Map(queue.map((e) => [e.eventId, e]));
  for (const r of data.results || []) {
    const local = byId.get(r.eventId);
    if (!local) continue;
    if (r.status === "applied") { local.status = "applied"; local.appliedAt = new Date().toISOString(); }
    else if (r.status === "duplicate") {
      // the server already saw this eventId. If it previously came back as a CONFLICT,
      // the sale still has NOT been applied - keep it flagged for re-entry.
      if (local.status === "conflict") local.note = "conflict already reported - re-enter the sale against the fresh catalog";
      else { local.status = "applied"; local.note = "server already had this event"; }
    }
    else if (r.status === "conflict") {
      local.status = "conflict";
      local.serverVersion = r.server && r.server.version;
      local.serverRemaining = r.server && r.server.remaining;
    } else { local.status = "error"; local.reason = r.reason; }
  }
  saveQueue(queue);
  return data;
}

function queueSale({ listing, delta, baseVersion }) {
  const q = loadQueue();
  const event = {
    eventId: "ev-" + crypto.randomUUID().slice(0, 8),
    listingId: listing,
    delta: parseInt(delta, 10),
    baseVersion: parseInt(baseVersion, 10) || 1,
    status: "pending",
    ts: new Date().toISOString(),
  };
  q.push(event);
  saveQueue(q);
  console.log("✔ queued", event.eventId, `(${delta >= 0 ? "+" : ""}${delta} on ${listing}, base v${event.baseVersion})`);
  return event;
}

async function demo() {
  console.log("\nSuuq Voice edge kiosk demo (server:", SERVER + ")\n");
  console.log("1) enroll this kiosk");
  const reg = await register({ label: "Demo kiosk", market: "ashewa", seller: "u-hanan" });
  const dev = loadDevice();

  console.log("\n2) pull the catalog (the cloud truth this kiosk bases events on)");
  const listings = await pullCatalog("ashewa");
  const target = listings.find((l) => l.product === "teff") || listings[0];
  const stale = listings.find((l) => l.id !== target.id) || listings[1];
  log("catalog:", listings.length, "active listings;", "target:", target.id, `${target.product} v${target.version}`);

  console.log("\n3) a sale happens while the internet is DOWN -> queued locally");
  queueSale({ listing: target.id, delta: 3, baseVersion: target.version });
  queueSale({ listing: target.id, delta: 1, baseVersion: 999 }); // a stale-base sale (sync conflict demo)
  log("local queue:", loadQueue().map((e) => e.eventId + ":" + e.status).join(", "));

  console.log("\n4) connectivity returns -> push the signed batch");
  const out = await pushSync();
  for (const r of out.results || []) {
    log(r.eventId, "->", r.status, r.status === "applied" ? `(now v${r.version}, ${r.remaining} left)` : r.reason || "");
  }

  console.log("\n5) re-push the same batch (dropped-response retry) -> idempotent");
  const again = await pushSync();
  for (const r of again.results || []) log(r.eventId, "->", r.status);

  console.log("\n6) final local queue state");
  for (const e of loadQueue()) log(e.eventId, e.status, e.status === "conflict" ? `(server v${e.serverVersion}, ${e.serverRemaining} left - re-enter the sale)` : "");
  console.log("\nDone. Cloud stayed authoritative; nothing was silently overwritten.\n");
}

const [cmd, ...rest] = process.argv.slice(2);
const arg = (name) => {
  const i = rest.indexOf("--" + name);
  return i >= 0 ? rest[i + 1] : null;
};

try {
  if (cmd === "demo") await demo();
  else if (cmd === "register") await register({ label: arg("label") || "Kiosk", market: arg("market") || "ashewa", seller: arg("seller") || null });
  else if (cmd === "sale") queueSale({ listing: arg("listing"), delta: arg("delta") || 1, baseVersion: arg("base") || 1 });
  else if (cmd === "sync") {
    const out = await pushSync();
    for (const r of out.results || []) log(r.eventId, "->", r.status, r.reason || "");
  } else if (cmd === "catalog") {
    const listings = await pullCatalog(arg("market"));
    console.log(JSON.stringify(listings, null, 2));
  } else {
    console.log("Suuq Voice edge kiosk client\n\nUsage:\n  node edge/client.js demo\n  node edge/client.js register --label <name> --market <market> --seller <userId>\n  node edge/client.js sale --listing <LST-id> --delta <n> [--base <version>]\n  node edge/client.js sync\n  node edge/client.js catalog [--market <code>]\n\nEnv: SV_SERVER (default http://localhost:3000)");
  }
} catch (err) {
  console.error("✖", err.message);
  process.exit(1);
}

// The stateless store - the heart of the serverless design.
//
// Serverless/edge isolates must not rely on in-memory state between invocations
// (course Chapter 4, "Statelessness in Serverless Applications"). This store keeps
// durable state OUTSIDE the isolate:
//   - Workers deployment: snapshot to the bound KV namespace (env.SV_SNAPSHOT)
//   - Node / laptop demo:  snapshot to DATA_DIR/state.json on disk
// In-isolate memory is only a warm cache; every mutation ends with an awaited save().
// The D1 (SQLite) schema for the production path is provided in schema.sql.

const MEM = { state: null, loaded: false };

const emptyState = () => ({
  users: {},          // id -> user
  listings: {},       // id -> listing
  orders: {},         // id -> order
  payments: {},       // ref -> payment session
  deliveries: {},     // tripId -> trip
  receipts: {},       // serial -> receipt
  reviews: [],        // {orderId, authorId, targetId, rating, comment, ts}
  ledger: [],         // hash-chained entries (src/core/ledger.js)
  audit: [],          // {ts, actorId, onBehalfOf, action, detail}
  bulletin: {},       // marketId -> last generated bulletin
  priceHistory: {},   // "market:product" -> [{ts, p, k}] (price intelligence)
  alerts: [],         // restock alerts {userId, product, market, ts}
  ratelimit: {},      // userId -> {windowStart, count}
  metrics: { views: {}, orders: {} }, // recommendation-engine counters
  edgeDevices: {},    // deviceId -> {id, label, market, sellerId, secret, lastSyncAt} (v2.0)
  edgeEvents: {},     // eventId -> {eventId, deviceId, listingId, status, detail, ts} (v2.0)
  ussd: {},           // sessionId -> {phone, lang, node, ctx, ts} (v2.0)
  smsOutbox: [],      // [{to, text, ts}] - gateway dry-run queue (v2.0)
  seq: {},            // per-prefix counters
});

// Older snapshots (pre-v1.1) may lack the new collections - fill defaults in place.
function migrateState(state) {
  for (const [key, value] of Object.entries(emptyState())) {
    if (state[key] === undefined) state[key] = value;
  }
  return state;
}

export function getState() {
  return MEM.state;
}

export async function initStore(env) {
  if (MEM.loaded && MEM.state) return MEM.state;

  let state = null;
  // 1) Workers KV snapshot
  if (env && env.SV_SNAPSHOT && typeof env.SV_SNAPSHOT.get === "function") {
    try {
      const raw = await env.SV_SNAPSHOT.get("state");
      if (raw) state = JSON.parse(raw);
    } catch (err) {
      console.error("KV snapshot load failed, starting fresh:", err);
    }
  }
  // 2) Node disk snapshot (laptop demo / offline fallback)
  if (!state && env && env.DATA_DIR) {
    try {
      const fs = await import("node:fs");
      const path = env.DATA_DIR + "/state.json";
      if (fs.existsSync(path)) state = JSON.parse(fs.readFileSync(path, "utf-8"));
    } catch (err) {
      console.error("disk snapshot load failed:", err);
    }
  }
  MEM.state = migrateState(state || emptyState());
  MEM.loaded = true;
  await saveStore(env);
  return MEM.state;
}

export async function saveStore(env) {
  if (!MEM.state) return;
  const snapshot = JSON.stringify(MEM.state);
  if (env && env.SV_SNAPSHOT && typeof env.SV_SNAPSHOT.put === "function") {
    try {
      await env.SV_SNAPSHOT.put("state", snapshot);
    } catch (err) {
      console.error("KV snapshot save failed:", err);
    }
  }
  if (env && env.DATA_DIR) {
    try {
      const fs = await import("node:fs");
      fs.mkdirSync(env.DATA_DIR, { recursive: true });
      fs.writeFileSync(env.DATA_DIR + "/state.json", snapshot);
    } catch (err) {
      console.error("disk snapshot save failed:", err);
    }
  }
}

// Deterministic serials: ORD-0001, LST-0001, TRP-0001, SV-20261204-0001
export function seqNext(state, key, prefix, withDate = false) {
  state.seq[key] = (state.seq[key] || 0) + 1;
  const n = String(state.seq[key]).padStart(4, "0");
  if (withDate) {
    const d = new Date();
    const ymd = "" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    return `${prefix}-${ymd}-${n}`;
  }
  return `${prefix}-${n}`;
}

export function audit(state, { actorId, onBehalfOf = null, action, detail = "" }) {
  state.audit.push({ ts: new Date().toISOString(), actorId, onBehalfOf, action, detail });
  // audit grows with the demo; keep it bounded for the snapshot
  if (state.audit.length > 2000) state.audit.splice(0, state.audit.length - 2000);
}

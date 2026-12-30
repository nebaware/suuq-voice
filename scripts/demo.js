// End-to-end demo of the Suuq Voice core loop, driven through the REAL handler
// (same code path as the Telegram webhook). This is the rehearsal for the hackathon
// demo script (Table 37 of the SDLC blueprint) - and it runs fully offline.
//   node scripts/demo.js

import { createApp } from "../backend/src/web/app.js";
import { initStore, saveStore, getState } from "../backend/src/core/store.js";
import { seedState } from "../backend/src/core/seed.js";

const router = createApp();
const env = { DEMO_MODE: "1", DRY_RUN: "1", AI_PROVIDER: "rules", CONSOLE_TOKEN: "demo-console", BASE_URL: "http://localhost:3000" };
await initStore(env);
seedState(getState());

let step = 0;
const call = async (method, path, body = null, headers = {}) => {
  const req = new Request("http://localhost:3000" + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return router.handle(req, env);
};

const say = (title, detail = "") => {
  step += 1;
  console.log(`\n── Step ${step}: ${title}` + (detail ? `\n   ${detail.replaceAll("\n", "\n   ")}` : ""));
};

const simulate = async (actorId, payload) => {
  const res = await call("POST", "/simulate", { actorId, ...payload });
  return (await res.json()).outbox || [];
};

// 0) Seed listings exist (created via seed.js in production runs)
import { createDirect } from "../backend/src/services/listings.js";
import { seedListings } from "../backend/src/core/seed.js";
seedListings(getState(), { listingsService: { createDirect: (input) => createDirect(getState(), input) } });
env.state = getState();
env.state.seeded = true; // wrap() must not seed again on top of the demo's fresh seed
await saveStore(env);

say("Vendor speaks", "Chaltu sends a voice note in Afaan Oromo: 'Mangoo kiloo 20 ni jira, Ashewaa keessaa, 65 birr.'");
let outbox = await simulate("u-chaltu", { type: "voice_note", fixtureId: "orm_mango" });
console.log(outbox.map((m) => m.text).join("\n---\n"));

// the confirm button carries the draft id - parse it there, not from the text
const draftIdFrom = (ob) =>
  ob.flatMap((m) => (m.keyboard || []).flat()).map((b) => b.callback_data || "")
    .find((d) => d.startsWith("confirm:"))?.split(":")[1];
const listingId = draftIdFrom(outbox);
if (!listingId) throw new Error("demo failed: no draft listing created");
say("AI proposes the listing", "structured draft " + listingId + " with confidence and price-bounds check. NOTHING is published yet.");

outbox = await simulate("u-chaltu", { type: "callback", data: "confirm:" + listingId });
say("Seller confirms with one tap", "listing published in THREE languages:\n" + outbox.map((m) => m.text).join("\n"));

const cat = await (await call("GET", "/api/listings?market=ashewa")).json();
say("Buyer discovers", "edge-cached catalog: " + cat.listings.length + " active listing(s) in Ashewa; titles: " + cat.listings.map((l) => l.titles.en).join(" | "));

outbox = await simulate("u-yusuf", { type: "callback", data: "reserve:" + listingId });
const orderId = (outbox.map((m) => m.text).join(" ").match(/ORD-\d{4}/) || [])[0];
say("Buyer reserves", "stock locked for 60 minutes:\n" + outbox.map((m) => m.text).join("\n"));

outbox = await simulate("u-yusuf", { type: "callback", data: "pay_telebirr:" + orderId });
const ref = (outbox.map((m) => m.text).join(" ").match(/TBX-[A-Z0-9-]+/) || [])[0];
say("Buyer chooses telebirr (sandbox)", outbox.map((m) => m.text).join("\n"));

await (async () => {
  const { createHmac } = await import("node:crypto");
  const secret = env.PAYMENT_WEBHOOK_SECRET || "dev-payment-secret";
  const mac = createHmac("sha256", secret).update(`telebirr_mock|${ref}|success`).digest("hex");
  const res = await call("GET", `/payments/callback/telebirr_mock?ref=${ref}&result=success&sig=${mac}`);
  say("Provider callback (HMAC-signed)", "status " + res.status + "; save-first rule applied: order state persisted BEFORE the receipt was issued");
})();
await saveStore(env);

const receiptSerial = (Object.keys(getState().receipts)[0]) || null;
const receiptPage = await call("GET", "/api/receipt/" + receiptSerial);
say("Digital receipt issued", JSON.stringify((await receiptPage.json()).receipt, null, 2));

const consoleRes = await call("POST", "/api/console/action", { action: "dispatch", orderIds: [orderId], driverId: "u-abebe" }, { "x-console-token": "demo-console" });
const trip = (await consoleRes.json()).result;
say("Operator bundles orders into one bajaj trip", trip.id + " -> " + trip.orderIds.join(", ") + " (fee " + trip.feeBirr + " birr)");

await call("POST", "/api/console/action", { action: "driver_update", tripId: trip.id, tripAction: "picked_up" }, { "x-console-token": "demo-console" });
const delRes = await call("POST", "/api/console/action", { action: "driver_update", tripId: trip.id, tripAction: "delivered" }, { "x-console-token": "demo-console" });
say("Driver confirms pickup, then drop-off", JSON.stringify((await delRes.json()).result.results));

await simulate("u-yusuf", { type: "callback", data: `rate:${orderId}:5` });
await simulate("u-chaltu", { type: "callback", data: `rate:${orderId}:5` });
say("Both sides rate the trade", "order " + orderId + " is now RATED; reputation recorded");

const ledger = await (await call("GET", "/api/ledger")).json();
say("Ledger verifies", "hash chain: " + JSON.stringify(ledger.verify));
const bulletin = await (await call("GET", "/api/bulletin?market=ashewa&lang=orm")).json();
say("Weekly price bulletin (SuuqPrice absorbed)", bulletin.bulletin.text);

// ── v1.1: recommendations, alerts, Chapa, analytics ─────────────────────
const dealsData = await (await call("GET", "/api/deals?lang=en")).json();
say("Deals engine ranks the cheaper vendor first", dealsData.deals.slice(0, 3).map((d) => `${Math.round(d.score * 100)}% ${d.title} (${d.seller}) ${d.reasons.map((r) => r.key).join("/")}`).join("\n"));

outbox = await simulate("u-yusuf", { type: "text", text: "/alert avocado ashewa" });
say("Buyer sets a restock alert", outbox.map((m) => m.text).join("\n"));

outbox = await simulate("u-chaltu", { type: "voice_note", fixtureId: "som_avocado" });
const avoId = draftIdFrom(outbox);
outbox = await simulate("u-chaltu", { type: "callback", data: "confirm:" + avoId });
say("New avocado listing confirmed -> price point recorded, restock alert FIRES", outbox.map((m) => m.text).filter((tx) => tx.startsWith("🔔")).join("\n") + "\n(duplicate-listing warning and active-listing cap also guard this flow)");

const ph = await (await call("GET", "/api/price-history?market=ashewa&product=mango")).json();
say("Price intelligence", `mango@ashewa: ${ph.stats.n} points, min ${ph.stats.min} - max ${ph.stats.max}, 7d delta ${ph.stats.deltaPct}% (${ph.stats.trend})`);

outbox = await simulate("u-yusuf", { type: "callback", data: "reserve:" + bananaListingId() });
function bananaListingId() {
  // find the seeded banana listing (Taiwan) for the Chapa flow
  const b = Object.values(getState().listings).find((l) => l.productCode === "banana" && l.status === "active");
  return b.id;
}
const orderId2 = (outbox.map((m) => m.text).join(" ").match(/ORD-\d{4}/) || [])[0];
outbox = await simulate("u-yusuf", { type: "callback", data: "pay_chapa:" + orderId2 });
const chapaRef = (outbox.map((m) => m.text).join(" ").match(/pay\/(SV[A-Z0-9-]+)/) || [])[1];
say("Buyer pays with Chapa (local sandbox; real mode needs CHAPA_PRIVATE_KEY)", outbox.map((m) => m.text).join("\n"));
await (async () => {
  const { createHmac } = await import("node:crypto");
  const mac = createHmac("sha256", "dev-payment-secret").update(`chapa_local|${chapaRef}|success`).digest("hex");
  const res = await call("GET", `/payments/callback/chapa_local?ref=${chapaRef}&result=success&sig=${mac}`);
  say("Chapa callback verified & fulfilled", "status " + res.status + " · receipt " + (getState().receiptsByOrder || {})[orderId2] + " (verify-before-fulfillment, idempotent)");
})();

const an = await (await call("GET", "/api/analytics?t=demo-console")).json();
say("Operator analytics", `GMV ${an.analytics.gmvBirr} birr · orders ${an.analytics.ordersTotal} · receipts ${an.analytics.receiptCount} · avg rating ${an.analytics.avgRating} · top ${an.analytics.topProducts.map(([p, n]) => p + "×" + n).join(", ")}`);
const trendingData = await (await call("GET", "/api/trending")).json();
say("Trending (view/order counters feed recommendations)", trendingData.trending.slice(0, 4).map((r) => `${r.product}@${r.market} 👁${r.views} 🛒${r.orders}`).join(" · "));

console.log("\nCore loop complete: voice note -> confirmed multilingual listing -> reserved -> paid (sandbox) -> receipt -> bundled delivery -> rated -> verifiable ledger.");
console.log("v1.1 adds: deals & recommendations, restock alerts, price intelligence, Chapa sandbox flow, Mini App at /app, anti-abuse guards, analytics.");

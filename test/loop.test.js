// Full core-loop integration test: drives the REAL router/handler exactly like the
// Telegram webhook and the demo script. This is the CI gate for "demo-ready".
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState, seedListings } from "../src/core/seed.js";
import { createDirect } from "../src/services/listings.js";
import { assertStringsComplete } from "../src/i18n/strings.js";
import { createHmac } from "node:crypto";

test("i18n strings are complete in all four languages", () => {
  assert.deepEqual(assertStringsComplete(), []);
});

async function boot() {
  const router = createApp();
  const env = {
    DEMO_MODE: "1", DRY_RUN: "1", AI_PROVIDER: "rules",
    CONSOLE_TOKEN: "demo-console", BASE_URL: "http://localhost:3000",
  };
  await initStore(env);
  const state = getState();
  Object.assign(state, { users: {}, listings: {}, orders: {}, payments: {}, deliveries: {}, receipts: {}, receiptsByOrder: {}, reviews: [], ledger: [], audit: [], bulletin: {}, seq: {} });
  seedState(state);
  seedListings(state, { listingsService: { createDirect: (input) => createDirect(state, input) } });
  state.seeded = true; // boot() does its own seeding; wrap() must not add a second set
  await saveStore(env);
  const call = async (method, path, body = null, headers = {}) => {
    const req = new Request("http://localhost:3000" + path, {
      method,
      headers: { "content-type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    return router.handle(req, env);
  };
  return { router, env, state, call };
}

test("core loop: voice note -> confirm -> reserve -> pay -> receipt -> delivery -> rating -> ledger", async () => {
  const { call, state } = await boot();

  // 1) seller speaks (Afaan Oromo voice note fixture)
  let res = await call("POST", "/simulate", { actorId: "u-chaltu", type: "voice_note", fixtureId: "orm_mango" });
  let outbox = (await res.json()).outbox;
  const listingId = outbox.map((m) => m.text).join(" ").match(/LST-\d{4}/)?.[0];
  assert.ok(listingId, "draft listing proposed");

  // 2) seller confirms -> published in three languages
  res = await call("POST", "/simulate", { actorId: "u-chaltu", type: "callback", data: "confirm:" + listingId });
  outbox = (await res.json()).outbox;
  const published = outbox.map((m) => m.text).join("\n");
  assert.match(published, /Mangoo/);           // orm
  assert.match(published, /ማንጎ/);              // am
  assert.match(published, /Maango/);           // som

  // 3) catalog (edge-cacheable API) contains the listing
  const cat = await (await call("GET", "/api/listings?market=ashewa")).json();
  assert.ok(cat.listings.some((l) => l.id === listingId && l.status === "active"));

  // 4) buyer reserves
  res = await call("POST", "/simulate", { actorId: "u-yusuf", type: "callback", data: "reserve:" + listingId });
  outbox = (await res.json()).outbox;
  const orderId = outbox.map((m) => m.text).join(" ").match(/ORD-\d{4}/)?.[0];
  assert.ok(orderId, "reservation created");

  // 5) telebirr sandbox session + signed callback (save-first, then receipt)
  res = await call("POST", "/simulate", { actorId: "u-yusuf", type: "callback", data: "pay_telebirr:" + orderId });
  outbox = (await res.json()).outbox;
  const ref = outbox.map((m) => m.text).join(" ").match(/TBX-[A-Z0-9-]+/)?.[0];
  assert.ok(ref, "payment session created");
  const secret = "dev-payment-secret";
  const sig = createHmac("sha256", secret).update(`telebirr_mock|${ref}|success`).digest("hex");
  res = await call("GET", `/payments/callback/telebirr_mock?ref=${ref}&result=success&sig=${sig}`);
  assert.equal(res.status, 200);

  const order = state.orders[orderId];
  assert.equal(order.status, "paid");
  const serial = state.receiptsByOrder[orderId];
  assert.match(serial, /^SV-\d{8}-\d{4}$/);
  // save-first ordering is auditable: persisted BEFORE receipt_issued
  const auditActions = state.audit.map((a) => a.action);
  assert.ok(auditActions.indexOf("order_state_persisted") < auditActions.indexOf("receipt_issued"));

  // forged signature must fail
  res = await call("GET", `/payments/callback/telebirr_mock?ref=${ref}&result=success&sig=deadbeef`);
  assert.equal(res.status, 401);

  // 6) operator bundles the order into a bajaj trip; driver confirms
  res = await call("POST", "/api/console/action", { action: "dispatch", orderIds: [orderId], driverId: "u-abebe" }, { "x-console-token": "demo-console" });
  const trip = (await res.json()).result;
  assert.equal(trip.status, "dispatched");
  assert.equal(state.orders[orderId].status, "dispatched");

  await call("POST", "/api/console/action", { action: "driver_update", tripId: trip.id, tripAction: "picked_up" }, { "x-console-token": "demo-console" });
  res = await call("POST", "/api/console/action", { action: "driver_update", tripId: trip.id, tripAction: "delivered" }, { "x-console-token": "demo-console" });
  assert.equal(state.orders[orderId].status, "delivered");

  // 7) both sides rate -> order RATED
  await call("POST", "/simulate", { actorId: "u-yusuf", type: "callback", data: `rate:${orderId}:5` });
  await call("POST", "/simulate", { actorId: "u-chaltu", type: "callback", data: `rate:${orderId}:5` });
  assert.equal(state.orders[orderId].status, "rated");
  assert.equal(state.reviews.length, 2);

  // 8) ledger chain verifies; bulletin generates
  const ledger = await (await call("GET", "/api/ledger")).json();
  assert.equal(ledger.verify.ok, true);
  const bulletin = await (await call("GET", "/api/bulletin?market=ashewa&lang=orm")).json();
  assert.ok(bulletin.bulletin.rows.length >= 1);

  // 9) web surfaces render
  res = await call("GET", "/catalog?lang=som");
  const html = await res.text();
  assert.match(html, /Maango|Moos/);
  assert.match(html, /viewport/); // responsive meta present
});

test("voice without consent is refused (privacy gate)", async () => {
  const { call, state } = await boot();
  state.users["u-new"] = { id: "u-new", handle: "@new", name: "New", role: "seller", lang: "am", consentVoice: null, banned: false, createdAt: "2026-01-01" };
  const res = await call("POST", "/simulate", { actorId: "u-new", type: "voice_note", fixtureId: "orm_mango" });
  const outbox = (await res.json()).outbox;
  assert.match(outbox[0].text, /consent|ፍቃድ|hayyama|ogolaanshaha/i);
  assert.ok(!Object.values(state.listings).some((l) => l.sellerId === "u-new"), "no listing created without consent");
});

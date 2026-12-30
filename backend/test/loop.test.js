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

  // the confirm button carries the listing id - parse it from the keyboard, not the text
  const draftIdFrom = (outbox) =>
    outbox
      .flatMap((m) => (m.keyboard || []).flat())
      .map((b) => b.callback_data || "")
      .find((d) => d.startsWith("confirm:"))
      ?.split(":")[1];

  // 1) seller speaks (Afaan Oromo voice note fixture)
  let res = await call("POST", "/simulate", { actorId: "u-chaltu", type: "voice_note", fixtureId: "orm_mango" });
  let outbox = (await res.json()).outbox;
  const listingId = draftIdFrom(outbox);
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

  // 7) both sides rate -> order RATED (seed v2 adds historical demo reviews, so count per-order)
  await call("POST", "/simulate", { actorId: "u-yusuf", type: "callback", data: `rate:${orderId}:5` });
  await call("POST", "/simulate", { actorId: "u-chaltu", type: "callback", data: `rate:${orderId}:5` });
  assert.equal(state.orders[orderId].status, "rated");
  assert.equal(state.reviews.filter((r) => r.orderId === orderId).length, 2);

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

  // 10) deals API ranks the cheaper vendor on top with a localized reason
  const dealsData = await (await call("GET", "/api/deals?lang=en&limit=50")).json();
  assert.ok(dealsData.deals.length >= 2, "deals available");
  const mangoDeals = dealsData.deals.filter((d) => d.product === "mango");
  assert.ok(mangoDeals.length >= 2, "two competing mango listings");
  assert.match(mangoDeals[0].seller, /Kedir/); // 55 birr beats 65 birr
  assert.ok(mangoDeals[0].reasons.some((r) => r.key === "reasonBelowMedian"));

  // 11) trending reflects tracked views/orders
  const trendingData = await (await call("GET", "/api/trending")).json();
  assert.ok(trendingData.trending.some((r) => r.product === "mango" && r.orders >= 1));

  // 12) search with product + max-price filter
  const searchData = await (await call("GET", "/api/search?q=mango&maxprice=60")).json();
  assert.ok(searchData.results.length >= 1);
  assert.ok(searchData.results.every((r) => r.price <= 60));

  // 13) price intelligence: seeded mango series trends up
  const ph = await (await call("GET", "/api/price-history?market=ashewa&product=mango")).json();
  assert.ok(ph.stats.n >= 5);
  assert.equal(ph.stats.trend, "up");

  // 14) analytics: token-gated; GMV reflects the paid order
  res = await call("GET", "/api/analytics");
  assert.equal(res.status, 401);
  const an = await (await call("GET", "/api/analytics?t=demo-console")).json();
  assert.ok(an.analytics.gmvBirr >= order.totalBirr);
  assert.ok(an.analytics.topProducts.some(([p]) => p === "mango"));

  // 15) Mini App storefront renders in guest mode
  res = await call("GET", "/app");
  assert.equal(res.status, 200);
  const appHtml = await res.text();
  assert.match(appHtml, /Mini App/);
  assert.match(appHtml, /viewport/);

  // 16) restock alerts: buyer subscribes, a confirmed listing fires the notification
  res = await call("POST", "/api/alerts", { userId: "u-yusuf", product: "avocado", market: null });
  assert.equal((await res.json()).ok, true);
  res = await call("POST", "/simulate", { actorId: "u-chaltu", type: "voice_note", fixtureId: "som_avocado" });
  outbox = (await res.json()).outbox;
  const avoId = draftIdFrom(outbox);
  assert.ok(avoId, "avocado draft proposed");
  res = await call("POST", "/simulate", { actorId: "u-chaltu", type: "callback", data: "confirm:" + avoId });
  outbox = (await res.json()).outbox;
  assert.ok(outbox.some((m) => m.text.startsWith("🔔")), "restock alert fired to the buyer");

  // 17) Chapa (local sandbox) flow completes a second order end-to-end
  const banana = (await (await call("GET", "/api/listings?market=taiwan&product=banana")).json()).listings[0];
  res = await call("POST", "/simulate", { actorId: "u-yusuf", type: "callback", data: "reserve:" + banana.id });
  outbox = (await res.json()).outbox;
  const orderId2 = outbox.map((m) => m.text).join(" ").match(/ORD-\d{4}/)?.[0];
  res = await call("POST", "/simulate", { actorId: "u-yusuf", type: "callback", data: "pay_chapa:" + orderId2 });
  outbox = (await res.json()).outbox;
  const chapaRef = outbox.map((m) => m.text).join(" ").match(/pay\/(SV[A-Z0-9-]+)/)?.[1];
  assert.ok(chapaRef, "chapa local session created: " + JSON.stringify(outbox));
  const sig2 = createHmac("sha256", "dev-payment-secret").update(`chapa_local|${chapaRef}|success`).digest("hex");
  res = await call("GET", `/payments/callback/chapa_local?ref=${chapaRef}&result=success&sig=${sig2}`);
  assert.equal(res.status, 200);
  assert.equal(state.orders[orderId2].status, "paid");
  assert.equal(state.receipts[state.receiptsByOrder[orderId2]].method, "chapa_local");
  res = await call("GET", `/payments/callback/chapa_local?ref=${chapaRef}&result=success&sig=deadbeef`);
  assert.equal(res.status, 401);

  // 18) ledger still verifies after all v1.1 activity
  const ledger2 = await (await call("GET", "/api/ledger")).json();
  assert.equal(ledger2.verify.ok, true);
});

test("voice without consent is refused (privacy gate)", async () => {
  const { call, state } = await boot();
  state.users["u-new"] = { id: "u-new", handle: "@new", name: "New", role: "seller", lang: "am", consentVoice: null, banned: false, createdAt: "2026-01-01" };
  const res = await call("POST", "/simulate", { actorId: "u-new", type: "voice_note", fixtureId: "orm_mango" });
  const outbox = (await res.json()).outbox;
  assert.match(outbox[0].text, /consent|ፍቃድ|hayyama|ogolaanshaha/i);
  assert.ok(!Object.values(state.listings).some((l) => l.sellerId === "u-new"), "no listing created without consent");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState, seedListings } from "../src/core/seed.js";
import { createDirect, renewSeedListings } from "../src/services/listings.js";
import { trustProfile, sellerDashboard, adjustStock, smartSearch, paymentMode, handleSms, handleUssd } from "../src/services/phase1.js";

async function boot() {
  const env = { DEMO_MODE: "1" };
  await initStore(env);
  const state = getState();
  Object.assign(state, {
    users: {}, listings: {}, orders: {}, payments: {}, deliveries: {}, receipts: {}, receiptsByOrder: {},
    reviews: [], ledger: [], audit: [], bulletin: {}, priceHistory: {}, alerts: [], ratelimit: {},
    metrics: { views: {}, orders: {} }, seq: {}, seeded: true,
  });
  seedState(state);
  seedListings(state, { listingsService: { createDirect: (input) => createDirect(state, input) } });
  await saveStore(env);
  return { env, state };
}

test("trust profile ranks a consented seller above a banned one", async () => {
  const { state } = await boot();
  const open = trustProfile(state, "u-chaltu");
  state.users["u-kedir"].banned = true;
  const banned = trustProfile(state, "u-kedir");
  assert.equal(open.tier, "trusted");
  assert.ok(open.score >= 40);
  assert.equal(banned.tier, "suspended");
  assert.ok(banned.score < open.score);
});

test("seller dashboard lists inventory and flags low stock", async () => {
  const { state } = await boot();
  const listing = Object.values(state.listings).find((l) => l.sellerId === "u-chaltu");
  adjustStock(state, { listingId: listing.id, sellerId: "u-chaltu", quantity: listing.soldQty || 0 });
  const dash = sellerDashboard(state, "u-chaltu");
  assert.ok(dash.inventory.length >= 1);
  assert.ok(dash.lowStock >= 1);
  assert.throws(() => adjustStock(state, { listingId: listing.id, sellerId: "u-kedir", quantity: 10 }), /not your listing/);
});

test("smart search understands product, market and a price cap", async () => {
  const { state } = await boot();
  const results = smartSearch(state, { q: "mango ashewa under 60", lang: "en" });
  assert.ok(results.length >= 1);
  assert.ok(results.every((row) => row.product === "mango" && row.market === "ashewa" && row.price <= 60));
  assert.ok(results[0].trust > 0);
});

test("payment mode stays sandbox until a Chapa key exists", () => {
  const offline = paymentMode({});
  assert.equal(offline.chapa, "sandbox");
  assert.equal(offline.telebirr, "sandbox");
  assert.equal(offline.productionReady, false);
  const live = paymentMode({ CHAPA_PRIVATE_KEY: "CHASECK_test" });
  assert.equal(live.chapa, "live");
  assert.equal(live.productionReady, true);
});

test("demo seed listings renew after the 48 hour window", async () => {
  const { state } = await boot();
  for (const listing of Object.values(state.listings)) {
    listing.status = "expired";
    listing.expiresAt = new Date(Date.now() - 3600 * 1000).toISOString();
  }
  assert.ok(renewSeedListings(state) >= 1);
  assert.ok(Object.values(state.listings).every((listing) => listing.status === "active"));
});

test("SMS and USSD return short replies", async () => {
  const { state } = await boot();
  const sms = handleSms(state, { userId: "u-yusuf", text: "FIND mango under 60" });
  assert.equal(sms.ok, true);
  assert.match(sms.reply, /Mango|Mangoo|Maango|ማንጎ/);
  const menu = handleUssd(state, { text: "" });
  assert.match(menu.response, /^CON /);
  const deals = handleUssd(state, { text: "2" });
  assert.match(deals.response, /^END /);
  const shop = handleUssd(state, { text: "3", userId: "u-chaltu" });
  assert.match(shop.response, /Chaltu/);
});

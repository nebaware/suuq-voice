// Recommendation engine tests: ranking, reasons, alerts, trending.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState, seedListings } from "../src/core/seed.js";
import { createDirect } from "../src/services/listings.js";
import { reserve as reserveOrder, choosePayment } from "../src/services/orders.js";
import { deals, recommendForBuyer, scoreListing, similar, buyAgain, trackView, trackOrder, trending, setRestockAlert, matchAlerts } from "../src/services/recommend.js";
import { createPaymentSession, handleProviderCallback } from "../src/services/payments.js";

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

test("deals rank the cheaper listing first with a below-median reason", async () => {
  const { state } = await boot();
  const top = deals(state, { market: "ashewa", limit: 5 });
  assert.ok(top.length >= 2);
  // kedir's mango (55 birr) should beat chaltu's (65 birr) on pure price-cheapness
  const mangoDeals = top.filter((d) => d.listing.productCode === "mango");
  assert.equal(mangoDeals[0].listing.sellerId, "u-kedir");
  assert.ok(mangoDeals[0].score > mangoDeals[1].score);
  assert.ok(mangoDeals[0].reasons.some((r) => r.key === "reasonBelowMedian"));
});

test("recommendations are score-sorted and the zone bonus works", async () => {
  const { state } = await boot();
  const recs = recommendForBuyer(state, { buyerId: "u-yusuf", limit: 5 });
  assert.equal(recs.length, 5);
  for (let i = 1; i < recs.length; i++) assert.ok(recs[i - 1].score >= recs[i].score);

  const listing = state.listings[recs[0].listing.id];
  const withZone = scoreListing(state, listing, { lastMarket: listing.location });
  const withoutZone = scoreListing(state, listing, { lastMarket: "nowhere" });
  assert.ok(withZone.score > withoutZone.score);
});

test("similar listings never include the base listing", async () => {
  const { state } = await boot();
  const base = Object.values(state.listings).find((l) => l.productCode === "mango");
  const list = similar(state, base.id, 3);
  assert.ok(list.length >= 1 && list.length <= 3);
  assert.ok(!list.some((l) => l.id === base.id));
});

test("buy again surfaces products from the buyer's paid orders", async () => {
  const { state } = await boot();
  const listing = Object.values(state.listings).find((l) => l.productCode === "mango" && l.sellerId === "u-kedir");
  const order = reserveOrder(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 2 });
  choosePayment(state, { orderId: order.id, method: "telebirr_mock", actorId: "u-yusuf" });
  const session = createPaymentSession(state, { orderId: order.id });
  await handleProviderCallback(state, {}, { provider: "telebirr_mock", ref: session.ref, result: "success" });
  const again = buyAgain(state, "u-yusuf");
  assert.ok(again.some((l) => l.productCode === "mango"));
});

test("trending counts views and orders", async () => {
  const { state } = await boot();
  trackView(state, { market: "ashewa", product: "avocado" });
  trackView(state, { market: "ashewa", product: "avocado" });
  trackOrder(state, { market: "ashewa", product: "avocado" });
  const rows = trending(state, {});
  const avo = rows.find((r) => r.product === "avocado" && r.market === "ashewa");
  assert.ok(avo && avo.views >= 5 && avo.orders >= 1); // 3 seeded + 2 here
  assert.ok(rows[0].heat >= rows[rows.length - 1].heat);
});

test("restock alerts match buyers but never the seller", async () => {
  const { state } = await boot();
  setRestockAlert(state, { userId: "u-yusuf", product: "avocado", market: null });
  setRestockAlert(state, { userId: "u-chaltu", product: "avocado", market: "ashewa" });
  const listing = Object.values(state.listings).find((l) => l.productCode === "avocado" && l.sellerId === "u-chaltu");
  const hits = matchAlerts(state, listing);
  assert.ok(hits.some((a) => a.userId === "u-yusuf"));
  assert.ok(!hits.some((a) => a.userId === "u-chaltu")); // sellers never alert themselves
  assert.throws(() => setRestockAlert(state, { userId: "u-yusuf", product: "pizza", market: null }), /unknown product/);
});

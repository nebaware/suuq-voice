// Price intelligence + analytics tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState, seedListings } from "../src/core/seed.js";
import { createDirect } from "../src/services/listings.js";
import { reserve as reserveOrder, choosePayment } from "../src/services/orders.js";
import { createPaymentSession, handleProviderCallback } from "../src/services/payments.js";
import { recordPricePoint, priceStats, analytics, mystats } from "../src/services/insights.js";
import { rate } from "../src/services/ratings.js";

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

function push(state, market, product, daysAgo, price) {
  state.priceHistory[market + ":" + product] = state.priceHistory[market + ":" + product] || [];
  state.priceHistory[market + ":" + product].push({
    ts: new Date(Date.now() - daysAgo * 24 * 3600 * 1000).toISOString(),
    p: price,
    k: "trade",
  });
}

test("priceStats detects rising, falling and stable trends", async () => {
  const { state } = await boot();
  push(state, "ashewa", "mango", 9, 60); push(state, "ashewa", "mango", 7, 62); push(state, "ashewa", "mango", 1, 66);
  const up = priceStats(state, "ashewa", "mango");
  assert.equal(up.trend, "up");
  assert.ok(up.deltaPct > 3);

  push(state, "kefira", "tomato", 9, 50); push(state, "kefira", "tomato", 1, 44);
  assert.equal(priceStats(state, "kefira", "tomato").trend, "down");

  push(state, "taiwan", "banana", 9, 55); push(state, "taiwan", "banana", 1, 55);
  assert.equal(priceStats(state, "taiwan", "banana").trend, "flat");

  const empty = priceStats(state, "ashewa", "coffee");
  assert.equal(empty.n, 0);
  assert.equal(empty.trend, "flat");
});

test("analytics computes GMV, funnel and top products from a real paid order", async () => {
  const { state } = await boot();
  const listing = Object.values(state.listings).find((l) => l.productCode === "banana");
  const order = reserveOrder(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 10 });
  choosePayment(state, { orderId: order.id, method: "telebirr_mock", actorId: "u-yusuf" });
  const session = createPaymentSession(state, { orderId: order.id });
  await handleProviderCallback(state, {}, { provider: "telebirr_mock", ref: session.ref, result: "success" });
  state.orders[order.id].status = "delivered"; // rating is allowed from DELIVERED on
  rate(state, { orderId: order.id, authorId: "u-yusuf", rating: 5 });

  const a = analytics(state);
  assert.equal(a.ordersTotal, 1);
  assert.equal(a.gmvBirr, order.totalBirr);
  assert.equal(a.topProducts[0][0], "banana");
  assert.ok(a.listingsActive >= 10);
  assert.ok(a.listingsWithAIProvenance >= 1); // seed listings carry provenance
  assert.equal(a.avgRating, 5);
});

test("mystats splits buyer and seller views of the same trade", async () => {
  const { state } = await boot();
  const listing = Object.values(state.listings).find((l) => l.productCode === "papaya");
  const order = reserveOrder(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 5 });
  order.status = "paid"; // direct state change for a pure stats test
  const buyer = mystats(state, "u-yusuf");
  const seller = mystats(state, "u-chaltu");
  assert.equal(buyer.ordersAsBuyer, 1);
  assert.equal(buyer.spentBirr, order.totalBirr);
  assert.equal(seller.ordersAsSeller, 1);
  assert.equal(seller.earnedBirr, order.totalBirr);
});

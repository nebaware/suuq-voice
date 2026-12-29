// Chapa adapter tests (local/offline mode - the sandbox flow without a private key).
import { test } from "node:test";
import assert from "node:assert/strict";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState, seedListings } from "../src/core/seed.js";
import { createDirect } from "../src/services/listings.js";
import { reserve as reserveOrder, choosePayment } from "../src/services/orders.js";
import { birrToCents, createChapaSession, verifyChapaPayment, handleChapaWebhook } from "../src/services/chapa.js";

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

async function reservedOrder(state) {
  const listing = Object.values(state.listings).find((l) => l.productCode === "avocado" && l.sellerId === "u-kedir");
  const order = reserveOrder(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 3 });
  choosePayment(state, { orderId: order.id, method: "telebirr_mock", actorId: "u-yusuf" });
  return order;
}

test("birr -> cents conversion follows the Chapa v2 rule", () => {
  assert.equal(birrToCents(65), 6500);
  assert.equal(birrToCents(0.5), 50);
  assert.equal(birrToCents(135.75), 13575);
});

test("without a key the adapter creates a local sandbox session and completes it", async () => {
  const { state } = await boot();
  const order = await reservedOrder(state);
  const env = {}; // no CHAPA_PRIVATE_KEY
  const session = await createChapaSession(state, env, { orderId: order.id });
  assert.equal(session.provider, "chapa_local");
  assert.ok(session.ref.startsWith("SV"));
  assert.ok(session.ref.length <= 20); // merchant_reference limit
  assert.equal(session.amountBirr, order.totalBirr);

  const res = await handleChapaWebhook(state, env, { ref: session.ref, result: "success" });
  assert.equal(res.order.status, "paid");
  assert.ok(res.receipt);
  assert.equal(res.receipt.method, "chapa_local");
  assert.equal(state.orders[order.id].status, "paid");
});

test("chapa callback is idempotent (no double receipt)", async () => {
  const { state } = await boot();
  const order = await reservedOrder(state);
  const env = {};
  const session = await createChapaSession(state, env, { orderId: order.id });
  await handleChapaWebhook(state, env, { ref: session.ref, result: "success" });
  const receipts = Object.keys(state.receipts).length;
  const second = await handleChapaWebhook(state, env, { ref: session.ref, result: "success" });
  assert.equal(second.idempotent, true);
  assert.equal(Object.keys(state.receipts).length, receipts);
});

test("verify requires a key and unknown refs throw", async () => {
  const { state } = await boot();
  const env = {};
  const check = await verifyChapaPayment(env, { paymentReference: "CH123", session: null });
  assert.equal(check.ok, false);
  assert.match(check.reason, /no chapa key/);
  // local mode routes through the generic payment path, which owns the error message
  await assert.rejects(() => handleChapaWebhook(state, env, { ref: "SV-unknown", result: "success" }), /unknown payment session/);
});

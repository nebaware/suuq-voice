// Order state machine tests: transitions, locks, expiry, cash flow.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState } from "../src/core/seed.js";
import { createDirect } from "../src/services/listings.js";
import { reserve, transition, sweepOrders, choosePayment, TRANSITIONS } from "../src/services/orders.js";

async function freshState() {
  const env = { DEMO_MODE: "1" };
  await initStore(env);
  const state = getState();
  Object.assign(state, { users: {}, listings: {}, orders: {}, payments: {}, deliveries: {}, receipts: {}, receiptsByOrder: {}, reviews: [], ledger: [], audit: [], bulletin: {}, seq: {} });
  seedState(state);
  const listing = createDirect(state, {
    sellerId: "u-chaltu", productCode: "mango", quantity: 10, unit: "kg",
    unitPriceBirr: 65, location: "ashewa", langSource: "orm",
    provenance: { sourceVoice: "test", extractor: "test", promptVersion: "test", confirmedBy: "u-chaltu" },
  });
  await saveStore(env);
  return { env, state, listing };
}

test("only valid transitions are allowed", async () => {
  const { state, listing } = await freshState();
  const order = reserve(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 2 });
  assert.throws(() => transition(state, order.id, "delivered", "u-yusuf"), /invalid transition/);
  choosePayment(state, { orderId: order.id, method: "cash", actorId: "u-yusuf" });
  assert.equal(state.orders[order.id].status, "awaiting_pickup");
  transition(state, order.id, "dispatched", "u-abebe");
  assert.equal(state.orders[order.id].status, "dispatched");
});

test("cannot oversell a listing", async () => {
  const { state, listing } = await freshState();
  assert.throws(() => reserve(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 99 }), /only .* left/);
});

test("expired reservation lock releases stock", async () => {
  const { state, listing } = await freshState();
  const order = reserve(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 4 });
  assert.equal(listing.soldQty, 4);
  state.orders[order.id].lockExpiresAt = new Date(Date.now() - 1000).toISOString();
  sweepOrders(state);
  assert.equal(state.orders[order.id].status, "expired");
  assert.equal(listing.soldQty, 0);
});

test("TRANSITIONS covers the blueprint state machine", () => {
  assert.deepEqual(TRANSITIONS.reserved, ["paid", "awaiting_pickup", "cancelled", "expired"]);
  assert.deepEqual(TRANSITIONS.delivered, ["rated"]);
});

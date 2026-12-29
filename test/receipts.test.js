// Receipts & ledger tests: idempotent payment callbacks, serials, hash-chain integrity.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState } from "../src/core/seed.js";
import { createDirect } from "../src/services/listings.js";
import { reserve, choosePayment } from "../src/services/orders.js";
import { createPaymentSession, verifyPaymentSignature, handleProviderCallback } from "../src/services/payments.js";
import { verifyChain, appendLedger } from "../src/core/ledger.js";

async function paidOrder() {
  const env = { DEMO_MODE: "1" };
  await initStore(env);
  const state = getState();
  Object.assign(state, { users: {}, listings: {}, orders: {}, payments: {}, deliveries: {}, receipts: {}, receiptsByOrder: {}, reviews: [], ledger: [], audit: [], bulletin: {}, seq: {} });
  seedState(state);
  const listing = createDirect(state, {
    sellerId: "u-chaltu", productCode: "banana", quantity: 30, unit: "kg",
    unitPriceBirr: 55, location: "taiwan", langSource: "som",
    provenance: { sourceVoice: "test", extractor: "test", promptVersion: "test", confirmedBy: "u-chaltu" },
  });
  const order = reserve(state, { listingId: listing.id, buyerId: "u-yusuf", qty: 5 });
  choosePayment(state, { orderId: order.id, method: "telebirr_mock", actorId: "u-yusuf" });
  const session = createPaymentSession(state, { orderId: order.id });
  await saveStore(env);
  return { env, state, order, session };
}

test("receipt serial follows SV-YYYYMMDD-NNNN and body is complete", async () => {
  const { state, order, session } = await paidOrder();
  const { receipt } = await handleProviderCallback(state, {}, { provider: "telebirr_mock", ref: session.ref, result: "success" });
  assert.match(receipt.serial, /^SV-\d{8}-\d{4}$/);
  assert.equal(receipt.orderId, order.id);
  assert.equal(receipt.totalBirr, order.totalBirr);
  assert.equal(receipt.parties.seller, "@chaltu");
  assert.equal(receipt.parties.buyer, "@yusuf");
});

test("duplicate payment callback is idempotent (no double receipt, no double ledger)", async () => {
  const { state, session, order } = await paidOrder();
  await handleProviderCallback(state, {}, { provider: "telebirr_mock", ref: session.ref, result: "success" });
  const firstCount = state.ledger.filter((e) => e.type === "order_paid").length;
  const second = await handleProviderCallback(state, {}, { provider: "telebirr_mock", ref: session.ref, result: "success" });
  assert.equal(second.idempotent, true);
  const receiptCount = Object.keys(state.receipts).length;
  await handleProviderCallback(state, {}, { provider: "telebirr_mock", ref: session.ref, result: "success" });
  assert.equal(Object.keys(state.receipts).length, receiptCount);
  assert.equal(state.ledger.filter((e) => e.type === "order_paid").length, firstCount);
  assert.equal(state.orders[order.id].status, "paid");
});

test("failed callback leaves order reserved", async () => {
  const { state, session, order } = await paidOrder();
  const res = await handleProviderCallback(state, {}, { provider: "telebirr_mock", ref: session.ref, result: "failed" });
  assert.equal(res.receipt, null);
  assert.equal(state.orders[order.id].status, "reserved");
});

test("ledger chain verifies; tampering breaks it", async () => {
  const { state, session } = await paidOrder();
  await appendLedger(state, { userId: "u-abebe", type: "delivery_fee", amount: 15 });
  await appendLedger(state, { userId: "u-muna", type: "agent_commission", amount: 5 });
  const ok = await verifyChain(state.ledger);
  assert.equal(ok.ok, true);

  const tampered = JSON.parse(JSON.stringify(state.ledger));
  tampered[0].amount = 999999; // someone rewrites history
  const bad = await verifyChain(tampered);
  assert.equal(bad.ok, false);
});

test("payment callback signature rejects forgery", async () => {
  const env = { PAYMENT_WEBHOOK_SECRET: "dev-payment-secret" };
  assert.equal(await verifyPaymentSignature(env, { provider: "telebirr_mock", ref: "TBX-P0001", result: "success", signature: "deadbeef" }), false);
});

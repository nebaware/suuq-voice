// The order state machine - the "function orchestration" pattern of the course material
// implemented as a deterministic, durable workflow: explicit order, branching, retries and
// failure handling (docs/SERVERLESS_EDGE.md, Pattern 3).
//
// State flow (matches Table 28 of the SDLC blueprint):
//   reserved -> paid | awaiting_pickup | cancelled | expired
//   paid -> dispatched | refunded
//   awaiting_pickup -> dispatched | cancelled
//   dispatched -> delivered | failed
//   delivered -> rated

import { seqNext, audit } from "../core/store.js";
import { appendLedger } from "../core/ledger.js";
import { remainingQty } from "./listings.js";
import { issueReceipt } from "./receipts.js";

export const TRANSITIONS = {
  reserved: ["paid", "awaiting_pickup", "cancelled", "expired"],
  paid: ["dispatched", "refunded"],
  awaiting_pickup: ["dispatched", "cancelled"],
  dispatched: ["delivered", "failed"],
  delivered: ["rated"],
};

const LOCK_MINUTES = 60;

export function reserve(state, { listingId, buyerId, qty, onBehalfOf = null }) {
  const l = state.listings[listingId];
  if (!l) throw new Error("listing not found: " + listingId);
  if (l.status !== "active") throw new Error("listing is not active: " + listingId);
  const available = remainingQty(l);
  if (qty <= 0 || qty > available) throw new Error(`only ${available} ${l.unit} left on ${listingId}`);

  const id = seqNext(state, "order", "ORD");
  const now = new Date().toISOString();
  const order = {
    id,
    listingId,
    buyerId,
    sellerId: l.sellerId,
    productCode: l.productCode,
    quantity: qty,
    unit: l.unit,
    unitPriceBirr: l.unitPriceBirr,
    totalBirr: Math.round(qty * l.unitPriceBirr * 100) / 100,
    status: "reserved",
    method: null,
    lockExpiresAt: new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString(),
    createdAt: now,
    updatedAt: now,
  };
  state.orders[id] = order;
  l.soldQty += qty;
  l.version = (l.version || 1) + 1; // optimistic-concurrency counter (edge sync, v2.0)
  audit(state, { actorId: buyerId, onBehalfOf, action: "order_reserved", detail: `${id} ${qty}${l.unit} ${listingId}` });
  return order;
}

// Cancel a reserved order and RELEASE THE STOCK LOCK (v2.0 - buyer remorse, seller
// rejection). Only reserved orders can be cancelled; expired ones already released.
export function cancelOrder(state, { orderId, actorId, onBehalfOf = null }) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  if (o.status !== "reserved") throw new Error("only reserved orders can be cancelled: " + orderId + " (" + o.status + ")");
  transition(state, orderId, "cancelled", actorId, onBehalfOf);
  const l = state.listings[o.listingId];
  if (l) {
    l.soldQty = Math.max(0, (l.soldQty || 0) - o.quantity);
    l.version = (l.version || 1) + 1;
  }
  audit(state, { actorId, onBehalfOf, action: "order_cancelled_stock_released", detail: orderId });
  return o;
}

export function transition(state, orderId, to, actorId, onBehalfOf = null) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  const allowed = TRANSITIONS[o.status] || [];
  if (!allowed.includes(to)) {
    throw new Error(`invalid transition ${o.status} -> ${to} for ${orderId}`);
  }
  o.status = to;
  o.updatedAt = new Date().toISOString();
  audit(state, { actorId, onBehalfOf, action: "order_" + to, detail: orderId });
  return o;
}

// Buyer or seller can release a lock before money moves. Paid orders stay on the
// receipt path; stock goes back to the listing immediately.
export function cancelReservation(state, { orderId, actorId }) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  if (actorId !== o.buyerId && actorId !== o.sellerId && actorId !== "system") {
    throw new Error("only the buyer or seller can cancel " + orderId);
  }
  if (o.status !== "reserved" && o.status !== "awaiting_pickup") {
    throw new Error("order cannot be cancelled: " + orderId + " (" + o.status + ")");
  }
  transition(state, orderId, "cancelled", actorId);
  const l = state.listings[o.listingId];
  if (l) l.soldQty = Math.max(0, (l.soldQty || 0) - o.quantity);
  return o;
}

export function sweepOrders(state) {
  const now = Date.now();
  for (const o of Object.values(state.orders)) {
    if (o.status === "reserved" && new Date(o.lockExpiresAt).getTime() < now) {
      transition(state, o.id, "expired", "system");
      const l = state.listings[o.listingId];
      if (l) l.soldQty = Math.max(0, (l.soldQty || 0) - o.quantity); // release the lock
    }
  }
}

export function choosePayment(state, { orderId, method, actorId }) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  if (o.status !== "reserved") throw new Error("order is not reserved: " + orderId + " (" + o.status + ")");
  if (method !== "telebirr_mock" && method !== "cash" && method !== "chapa_local") throw new Error("unknown payment method: " + method);
  o.method = method;
  o.updatedAt = new Date().toISOString();
  if (method === "cash") {
    transition(state, orderId, "awaiting_pickup", actorId);
  }
  return o;
}

// Payment provider callback - IDEMPOTENT (a duplicate webhook never double-charges or
// double-issues a receipt) and it implements the course Milestone-1 rule:
// SAVE FIRST (persist the order state) -> THEN PUBLISH (issue the receipt).
export async function applyPaymentCallback(state, { provider, ref, result, actorId = "payment-provider" }) {
  const p = state.payments[ref];
  if (!p || p.provider !== provider) throw new Error("unknown payment session: " + ref);
  const orderIds = p.orderIds || [p.orderId];
  const orders = orderIds.map((id) => state.orders[id]).filter(Boolean);
  if (!orders.length) throw new Error("order not found for payment: " + ref);
  const first = orders[0];

  if (p.status === "paid") {
    // Idempotent: a duplicate webhook (or a retry after a dropped response) is a no-op.
    const receipts = orderIds.map((id) => (state.receiptsByOrder || {})[id] || null);
    return { order: first, receipt: receipts[0], orders, receipts, idempotent: true };
  }
  if (result !== "success") {
    p.status = "failed";
    audit(state, { actorId, action: "payment_failed", detail: ref });
    return { order: first, receipt: null, orders, receipts: [], idempotent: false };
  }

  // 1) SAVE FIRST: persist every order's paid state BEFORE anything "publishes".
  p.status = "paid";
  p.paidAt = new Date().toISOString();
  for (const o of orders) {
    if (o.status === "reserved") {
      transition(state, o.id, "paid", actorId);
    }
  }
  audit(state, { actorId, action: "order_state_persisted", detail: `${orders.map((o) => o.id).join(", ")} paid via ${provider}` });

  // 2) THEN PUBLISH: ledger entry + receipt per order, only after state is persisted.
  const receipts = [];
  for (const o of orders) {
    await appendLedger(state, {
      userId: o.buyerId,
      orderId: o.id,
      type: "order_paid",
      amount: o.totalBirr,
      payload: { provider, ref, sellerId: o.sellerId },
    });
    const already = (state.receiptsByOrder || {})[o.id];
    receipts.push(already ? state.receipts[already] : issueReceipt(state, { order: o, providerRef: ref, method: provider }));
  }
  return { order: first, receipt: receipts[0], orders, receipts, idempotent: false };
}

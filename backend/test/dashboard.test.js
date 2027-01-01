// v2.0 seller dashboard + admin panel + buyer checkout (bundle payments, disputes).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { createHmac } from "node:crypto";

async function boot() {
  const router = createApp();
  const env = { DEMO_MODE: "1", DRY_RUN: "1", AI_PROVIDER: "rules", CONSOLE_TOKEN: "demo-console", BASE_URL: "http://localhost:3000" };
  await initStore(env);
  const state = getState();
  Object.assign(state, {
    users: {}, listings: {}, orders: {}, payments: {}, deliveries: {}, receipts: {},
    receiptsByOrder: {}, reviews: [], ledger: [], audit: [], bulletin: {}, seq: {},
    ussd: {}, smsOutbox: [], edgeDevices: {}, edgeEvents: {}, seeded: false, seededV2: false,
  });
  await saveStore(env);
  const call = async (method, path, body = null, headers = {}) => {
    const req = new Request("http://localhost:3000" + path, {
      method, headers: { "content-type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const res = await router.handle(req, env);
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    return { status: res.status, data, text };
  };
  const login = async (phone) =>
    (await call("POST", "/api/v1/auth/login", { phone, password: "demo1234" })).data.token;
  return { router, env, state, call, login };
}

test("seller dashboard: summary analytics reflect the seeded trade history", async () => {
  const { call, login } = await boot();
  const tok = await login("+251911000008"); // Hanan Grains (3 paid teff/oil orders in seed v2)
  const res = await call("GET", "/api/v1/seller/summary?days=30", null, { authorization: "Bearer " + tok });
  assert.equal(res.status, 200);
  const s = res.data.summary;
  assert.ok(s.gmvBirr > 0, "seed GMV present");
  assert.ok(s.ordersTotal >= 3);
  assert.ok(Array.isArray(s.revenueSeries) && s.revenueSeries.length === 30);
  assert.ok(s.topProducts.some(([p]) => p === "teff"));
  assert.ok(s.rating !== null && s.rating >= 1 && s.rating <= 5);
  assert.ok(typeof s.trustScore === "number");
  assert.equal(s.plan, "boost"); // set by seed v2
  assert.ok(s.badges.some((b) => b.code === "boosted"));
});

test("seller dashboard low-stock alerts use an exact 20 percent threshold", async () => {
  const { call, login, state } = await boot();
  const tok = await login("+251911000002");
  state.listings["threshold-low-stock"] = {
    id: "threshold-low-stock", sellerId: "u-chaltu", productCode: "potato",
    quantity: 10, soldQty: 8, unit: "kg", status: "active",
  };
  state.listings["above-threshold-stock"] = {
    id: "above-threshold-stock", sellerId: "u-chaltu", productCode: "mango",
    quantity: 5, soldQty: 3, unit: "kg", status: "active",
  };

  const res = await call("GET", "/api/v1/seller/summary?days=14", null, { authorization: "Bearer " + tok });
  assert.equal(res.status, 200);
  const lowStockIds = res.data.summary.lowStock.map((listing) => listing.id);
  assert.ok(lowStockIds.includes("threshold-low-stock"));
  assert.ok(!lowStockIds.includes("above-threshold-stock"));
});

test("seller listings: AI-draft from text -> confirm -> edit price -> pause/resume", async () => {
  const { call, login, state } = await boot();
  const tok = await login("+251911000002"); // Chaltu
  let res = await call("POST", "/api/v1/seller/listings", { text: "mango 10 kg Ashewa 70 birr" }, { authorization: "Bearer " + tok });
  assert.equal(res.status, 201);
  assert.equal(res.data.mode, "ai-draft");
  const id = res.data.listing.id;
  assert.equal(state.listings[id].status, "draft");
  assert.equal(state.listings[id].productCode, "mango");

  res = await call("POST", "/api/v1/seller/listings/" + id + "/confirm", {}, { authorization: "Bearer " + tok });
  assert.equal(res.status, 200);
  assert.equal(res.data.listing.remaining, 10);
  assert.ok(res.data.priceCheck && res.data.priceCheck.verdict);

  res = await call("PATCH", "/api/v1/seller/listings/" + id, { unitPriceBirr: 72 }, { authorization: "Bearer " + tok });
  assert.equal(res.status, 200);
  assert.equal(res.data.listing.price, 72);
  const v1 = res.data.listing.version;

  res = await call("PATCH", "/api/v1/seller/listings/" + id, { status: "pause" }, { authorization: "Bearer " + tok });
  assert.equal(res.data.listing.remaining !== undefined || res.data.listing, true);
  assert.equal(state.listings[id].status, "paused");
  assert.ok(state.listings[id].version > v1, "version bumped on edit");

  // paused listings are hidden from buyers
  const pub = await call("GET", "/api/v1/products?q=mango&limit=50");
  assert.ok(pub.data.items.every((x) => x.id !== id));

  res = await call("PATCH", "/api/v1/seller/listings/" + id, { status: "resume" }, { authorization: "Bearer " + tok });
  assert.equal(state.listings[id].status, "active");

  // another seller's listing cannot be edited
  const intruder = await login("+251911000003"); // Kedir
  res = await call("PATCH", "/api/v1/seller/listings/" + id, { unitPriceBirr: 1 }, { authorization: "Bearer " + intruder });
  assert.equal(res.status, 500); // service throws "not your listing" -> 500 funnel
  assert.match(res.data.error, /not your listing/);
});

test("seller orders: inbox, reject reserved order releases stock, cash-confirm issues receipt", async () => {
  const { call, login, state } = await boot();
  const chaltu = await login("+251911000002");
  const genet = await login("+251911000012");

  // buyer reserves a mango listing from Chaltu
  const prods = (await call("GET", "/api/v1/products?q=mango&market=ashewa&limit=10")).data.items;
  const mine = prods.find((p) => p.seller.id === "u-chaltu");
  assert.ok(mine, "Chaltu has a mango listing");
  const before = mine.remaining;
  let res = await call("POST", "/api/v1/orders", { listingId: mine.id, qty: 2 }, { authorization: "Bearer " + genet });
  assert.equal(res.status, 201);
  const orderId = res.data.order.id;
  assert.equal(state.listings[mine.id].soldQty - (mine.soldQty || 0), 2);

  // seller sees it in the inbox and rejects it
  res = await call("GET", "/api/v1/seller/orders?status=reserved", null, { authorization: "Bearer " + chaltu });
  assert.ok(res.data.orders.some((o) => o.id === orderId));
  res = await call("POST", "/api/v1/seller/orders/" + orderId + "/reject", {}, { authorization: "Bearer " + chaltu });
  assert.equal(res.status, 200);
  assert.equal(res.data.order.status, "cancelled");
  assert.equal(state.listings[mine.id].soldQty, mine.soldQty || 0, "stock lock released");

  // cash order -> awaiting_pickup -> seller cash-confirms -> receipt issued
  res = await call("POST", "/api/v1/checkout", { items: [{ listingId: mine.id, qty: 1 }], method: "cash" }, { authorization: "Bearer " + genet });
  const cashOrderId = res.data.orders[0].id;
  assert.equal(res.data.payment.provider, "cash");
  assert.equal(state.orders[cashOrderId].status, "awaiting_pickup");
  res = await call("POST", "/api/v1/seller/orders/" + cashOrderId + "/cash-confirm", {}, { authorization: "Bearer " + chaltu });
  assert.equal(res.status, 200);
  assert.equal(res.data.receipt.cashConfirmed, true);
  assert.equal(res.data.receipt.method, "cash");

  res = await call("GET", "/api/v1/orders/" + cashOrderId + "?lang=orm", null, { authorization: "Bearer " + chaltu });
  assert.equal(res.status, 200);
  assert.match(res.data.receiptText, /^Ragaan /);
});

test("buyer bundle checkout: one payment session pays two orders, idempotent callback", async () => {
  const { call, login, state } = await boot();
  const genet = await login("+251911000012");
  const items = (await call("GET", "/api/v1/products?limit=6")).data.items.slice(0, 2);
  const res = await call("POST", "/api/v1/checkout", { items: items.map((i) => ({ listingId: i.id, qty: 1 })) }, { authorization: "Bearer " + genet });
  assert.equal(res.status, 201);
  assert.equal(res.data.orders.length, 2);
  assert.equal(res.data.payment.provider, "telebirr_mock");
  const ref = res.data.payment.ref;
  const amount = res.data.payment.amountBirr;
  assert.ok(Math.abs(amount - res.data.orders.reduce((a, o) => a + o.totalBirr, 0)) < 0.01);

  const sig = createHmac("sha256", "dev-payment-secret").update(`telebirr_mock|${ref}|success`).digest("hex");
  const cb = await call("GET", `/payments/callback/telebirr_mock?ref=${ref}&result=success&sig=${sig}`);
  assert.equal(cb.status, 200);
  for (const o of res.data.orders) {
    assert.equal(state.orders[o.id].status, "paid");
    assert.ok(state.receiptsByOrder[o.id], "receipt per order in the bundle");
  }
  // duplicate callback is a no-op
  const cb2 = await call("GET", `/payments/callback/telebirr_mock?ref=${ref}&result=success&sig=${sig}`);
  assert.equal(cb2.status, 200);
  const receiptCount = Object.keys(state.receipts).length;
  await call("GET", `/payments/callback/telebirr_mock?ref=${ref}&result=success&sig=${sig}`);
  assert.equal(Object.keys(state.receipts).length, receiptCount, "no double receipts");
});

test("buyer order lifecycle: view, cancel reserved, dispute, review after delivery", async () => {
  const { call, login, state } = await boot();
  const genet = await login("+251911000012");
  const item = (await call("GET", "/api/v1/products?limit=10")).data.items[0];

  let res = await call("POST", "/api/v1/orders", { listingId: item.id, qty: 1 }, { authorization: "Bearer " + genet });
  const order = res.data.order.id;
  res = await call("GET", "/api/v1/orders/" + order, null, { authorization: "Bearer " + genet });
  assert.equal(res.status, 200);
  assert.ok(res.data.order.id === order);

  res = await call("POST", "/api/v1/orders/" + order + "/cancel", {}, { authorization: "Bearer " + genet });
  assert.equal(res.data.order.status, "cancelled");

  // dispute the seeded teff order (opened by Omar, resolved via admin below)
  const sellerTok = await login("+251911000008");
  res = await call("GET", "/api/v1/seller/disputes", null, { authorization: "Bearer " + sellerTok });
  assert.equal(res.status, 200);
  assert.ok(res.data.disputes.length >= 1);
  assert.equal(res.data.disputes[0].status, "open");

  // rate a delivered seeded order
  const delivered = Object.values(state.orders).find((o) => o.status === "delivered" && o.buyerId === "u-genet");
  if (delivered) {
    res = await call("POST", "/api/v1/orders/" + delivered.id + "/reviews", { rating: 5, comment: "web review" }, { authorization: "Bearer " + genet });
    assert.equal(res.status, 201);
  }
});

test("admin panel: overview KPIs, moderation, disputes, plans, agents, audit", async () => {
  const { call, login, state } = await boot();
  const admin = await login("+251911000000");

  let res = await call("GET", "/api/v1/admin/overview?days=30", null, { authorization: "Bearer " + admin });
  assert.equal(res.status, 200);
  const k = res.data.analytics.kpis;
  assert.ok(k.users >= 12 && k.sellers >= 6 && k.orders >= 8);
  assert.ok(k.gmvBirr > 0);
  assert.ok(res.data.analytics.categoryMix.length >= 3);
  assert.ok(res.data.analytics.topSellers.length >= 1);
  assert.ok(k.openDisputes >= 1, "seeded dispute visible");

  // moderation: verify + suspend + restore a seller
  res = await call("POST", "/api/v1/admin/sellers/u-hanan/status", { status: "suspended" }, { authorization: "Bearer " + admin });
  assert.equal(res.data.seller.sellerStatus, "suspended");
  const hanan = await login("+251911000008");
  res = await call("POST", "/api/v1/seller/listings", { text: "teff 10 kg ashewa 200 birr" }, { authorization: "Bearer " + hanan });
  assert.equal(res.status, 403);
  assert.match(res.data.error, /suspended/);
  res = await call("POST", "/api/v1/admin/sellers/u-hanan/status", { status: "approved" }, { authorization: "Bearer " + admin });
  assert.equal(res.data.seller.sellerStatus, "approved");

  // hide + restore a listing
  const anyListing = Object.values(state.listings).find((l) => l.status === "active");
  res = await call("POST", "/api/v1/admin/listings/" + anyListing.id + "/hide", { hidden: true }, { authorization: "Bearer " + admin });
  assert.equal(state.listings[anyListing.id].status, "hidden");
  res = await call("POST", "/api/v1/admin/listings/" + anyListing.id + "/hide", { hidden: false }, { authorization: "Bearer " + admin });
  assert.equal(state.listings[anyListing.id].status, "active");

  // resolve the seeded dispute with a refund
  const dispute = (await call("GET", "/api/v1/admin/disputes?status=open", null, { authorization: "Bearer " + admin })).data.disputes[0];
  assert.ok(dispute, "seeded open dispute");
  const beforeStatus = state.orders[dispute.orderId].status;
  res = await call("POST", "/api/v1/admin/disputes/" + dispute.orderId + "/resolve", { resolution: "refund", note: "price mismatch confirmed" }, { authorization: "Bearer " + admin });
  assert.equal(res.status, 200);
  assert.equal(res.data.dispute.status, "resolved_refund");
  assert.equal(state.orders[dispute.orderId].status, "refunded");
  assert.ok(state.ledger.some((e) => e.type === "refund" && e.orderId === dispute.orderId));
  assert.notEqual(beforeStatus, "refunded");

  // agents page + assignment
  res = await call("GET", "/api/v1/admin/agents", null, { authorization: "Bearer " + admin });
  assert.ok(res.data.agents.some((a) => a.role === "agent"));
  res = await call("POST", "/api/v1/admin/agents/u-muna/assign", { vendorId: "u-aster" }, { authorization: "Bearer " + admin });
  assert.equal(res.data.agent.agentFor, "u-aster");

  // daily report + audit trail
  res = await call("GET", "/api/v1/admin/reports/daily?days=7", null, { authorization: "Bearer " + admin });
  assert.ok(res.data.days.length >= 1);
  res = await call("GET", "/api/v1/admin/audit", null, { authorization: "Bearer " + admin });
  assert.ok(res.data.audit.some((a) => a.action === "dispute_resolved"));
});

test("seller sales report: JSON and CSV export", async () => {
  const { call, login } = await boot();
  const tok = await login("+251911000008"); // Hanan: teff + oil orders
  const res = await call("GET", "/api/v1/seller/reports/sales?days=30", null, { authorization: "Bearer " + tok });
  assert.ok(res.data.report.rowCount >= 2);
  assert.ok(res.data.report.totalBirr > 0);
  assert.ok(res.data.report.rows.every((r) => r.receipt && r.receipt.startsWith("SV-")));
  const csv = await call("GET", "/api/v1/seller/reports/sales?days=30&format=csv", null, { authorization: "Bearer " + tok });
  assert.match(csv.text, /^orderId,date,product/);
  assert.ok(csv.text.split("\n").length >= 3);
});

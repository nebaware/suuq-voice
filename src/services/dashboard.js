// Dashboard analytics v2.0: seller-scoped and operator-scoped aggregates that power
// the Seller Dashboard and the Admin Panel. Everything is computed inside the edge
// isolate from the durable snapshot (aggregate at the edge, ship the digest - the
// bandwidth lesson from the course material).

import { productByCode, MARKETS } from "../i18n/products.js";
import { remainingQty } from "./listings.js";
import { sellerAverageRating } from "./users.js";
import { badgesFor, trustScore } from "./trust.js";

const PAID_LIKE = ["paid", "dispatched", "delivered", "rated"];
const r2 = (n) => Math.round(n * 100) / 100;
const day = (ts) => String(ts).slice(0, 10);

function series(orders, days) {
  const out = {};
  const from = new Date(Date.now() - (days - 1) * 24 * 3600 * 1000).toISOString().slice(0, 10);
  for (let d = 0; d < days; d++) {
    const key = new Date(Date.now() - d * 24 * 3600 * 1000).toISOString().slice(0, 10);
    out[key] = { orders: 0, revenueBirr: 0 };
  }
  for (const o of orders) {
    const k = day(o.createdAt);
    if (!(k in out)) continue;
    out[k].orders += 1;
    if (PAID_LIKE.includes(o.status)) out[k].revenueBirr = r2(out[k].revenueBirr + o.totalBirr);
  }
  return Object.entries(out)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, v]) => ({ date, ...v }));
}

// ── Seller Dashboard ──────────────────────────────────────────────────────
export function sellerAnalytics(state, sellerId, { days = 14 } = {}) {
  const all = Object.values(state.orders).filter((o) => o.sellerId === sellerId);
  const paid = all.filter((o) => PAID_LIKE.includes(o.status));
  const listings = Object.values(state.listings).filter((l) => l.sellerId === sellerId);

  const byStatus = {};
  for (const o of all) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const byProduct = {};
  for (const o of paid) byProduct[o.productCode] = r2((byProduct[o.productCode] || 0) + o.totalBirr);
  const byMarket = {};
  for (const o of paid) byMarket[o.market || (state.listings[o.listingId] || {}).location || "-"] = (byMarket[o.market || (state.listings[o.listingId] || {}).location || "-"] || 0) + 1;

  const buyers = {};
  for (const o of paid) buyers[o.buyerId] = (buyers[o.buyerId] || 0) + 1;
  const repeatBuyers = Object.values(buyers).filter((n) => n > 1).length;

  const lowStock = listings
    .filter((l) => l.status === "active")
    .map((l) => ({ id: l.id, product: l.productCode, remaining: remainingQty(l), unit: l.unit, quantity: l.quantity }))
    .filter((x) => x.remaining <= Math.max(2, Math.ceil(x.quantity * 0.2)));

  const views = listings
    .filter((l) => l.status === "active")
    .reduce((a, l) => a + (((state.metrics || {}).views || {})[l.location + ":" + l.productCode] || 0), 0);

  const u = state.users[sellerId] || {};
  return {
    sellerId,
    storeName: u.storeName || u.name || sellerId,
    gmvBirr: r2(paid.reduce((a, o) => a + o.totalBirr, 0)),
    ordersTotal: all.length,
    ordersByStatus: byStatus,
    avgOrderValueBirr: paid.length ? r2(paid.reduce((a, o) => a + o.totalBirr, 0) / paid.length) : 0,
    revenueSeries: series(all, days),
    topProducts: Object.entries(byProduct).sort((a, b) => b[1] - a[1]).slice(0, 5),
    marketMix: Object.entries(byMarket).map(([code, count]) => ({ code, count, name: MARKETS[code] ? MARKETS[code].name.en : code })),
    activeListings: listings.filter((l) => l.status === "active").length,
    draftListings: listings.filter((l) => l.status === "draft").length,
    lowStock,
    viewsTracked: views,
    conversion: views ? Math.round((paid.length / views) * 1000) / 10 : null, // orders per tracked view, %
    repeatBuyers,
    uniqueBuyers: Object.keys(buyers).length,
    rating: sellerAverageRating(state, sellerId),
    trustScore: trustScore(state, sellerId),
    badges: badgesFor(state, sellerId),
    plan: u.plan || "free",
    openDisputes: all.filter((o) => o.dispute && o.dispute.status === "open").length,
    generatedAt: new Date().toISOString(),
  };
}

export function sellerSalesReport(state, sellerId, { days = 30 } = {}) {
  const from = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const rows = Object.values(state.orders)
    .filter((o) => o.sellerId === sellerId && o.createdAt >= from && PAID_LIKE.includes(o.status))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((o) => ({
      orderId: o.id,
      date: day(o.createdAt),
      product: o.productCode,
      productLabel: (productByCode(o.productCode) || { name: { en: o.productCode } }).name.en,
      quantity: o.quantity,
      unit: o.unit,
      unitPriceBirr: o.unitPriceBirr,
      totalBirr: r2(o.totalBirr),
      method: o.method || "-",
      status: o.status,
      receipt: (state.receiptsByOrder || {})[o.id] || null,
      buyer: (state.users[o.buyerId] || {}).name || o.buyerId,
    }));
  return {
    days,
    rowCount: rows.length,
    totalBirr: r2(rows.reduce((a, x) => a + x.totalBirr, 0)),
    rows,
  };
}

// ── Admin Panel ───────────────────────────────────────────────────────────
export function adminAnalytics(state, { days = 14 } = {}) {
  const orders = Object.values(state.orders);
  const paid = orders.filter((o) => PAID_LIKE.includes(o.status));
  const users = Object.values(state.users);
  const listings = Object.values(state.listings);

  const byStatus = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;

  const categoryMix = {};
  for (const o of paid) {
    const p = productByCode(o.productCode);
    const c = p ? p.category : "other";
    categoryMix[c] = r2((categoryMix[c] || 0) + o.totalBirr);
  }
  const marketMix = {};
  for (const o of paid) {
    const m = (state.listings[o.listingId] || {}).location || "-";
    marketMix[m] = (marketMix[m] || 0) + 1;
  }
  const methods = {};
  for (const o of paid) methods[o.method || "-"] = (methods[o.method || "-"] || 0) + 1;

  const sellerGmv = {};
  for (const o of paid) sellerGmv[o.sellerId] = r2((sellerGmv[o.sellerId] || 0) + o.totalBirr);
  const topSellers = Object.entries(sellerGmv)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, gmv]) => ({
      id,
      name: (state.users[id] || {}).storeName || (state.users[id] || {}).name || id,
      gmvBirr: gmv,
      rating: sellerAverageRating(state, id),
    }));

  return {
    kpis: {
      users: users.length,
      sellers: users.filter((u) => u.role === "seller").length,
      buyers: users.filter((u) => u.role === "buyer").length,
      agents: users.filter((u) => u.role === "agent").length,
      drivers: users.filter((u) => u.role === "driver").length,
      activeListings: listings.filter((l) => l.status === "active").length,
      orders: orders.length,
      gmvBirr: r2(paid.reduce((a, o) => a + o.totalBirr, 0)),
      receipts: Object.keys(state.receipts).length,
      avgRating: state.reviews.length ? r2(state.reviews.reduce((a, x) => a + x.rating, 0) / state.reviews.length) : null,
      openDisputes: orders.filter((o) => o.dispute && o.dispute.status === "open").length,
      aiListings: listings.filter((l) => l.provenance && l.provenance.extractor && l.provenance.extractor !== "seed").length,
      edgeDevices: Object.keys(state.edgeDevices || {}).length,
    },
    ordersByStatus: byStatus,
    gmvSeries: series(orders, days),
    categoryMix: Object.entries(categoryMix).sort((a, b) => b[1] - a[1]).map(([code, gmv]) => ({ code, gmvBirr: gmv })),
    marketMix: Object.entries(marketMix).map(([code, count]) => ({ code, count, name: MARKETS[code] ? MARKETS[code].name.en : code })),
    methods,
    topSellers,
    recentAudit: (state.audit || []).slice(-15).reverse(),
    generatedAt: new Date().toISOString(),
  };
}

export function adminDailyReport(state, { days = 14 } = {}) {
  const orders = Object.values(state.orders);
  const map = {};
  for (const o of orders) {
    const k = day(o.createdAt);
    map[k] = map[k] || { orders: 0, gmvBirr: 0, reserved: 0 };
    map[k].orders += 1;
    if (PAID_LIKE.includes(o.status)) map[k].gmvBirr = r2(map[k].gmvBirr + o.totalBirr);
    if (o.status === "reserved") map[k].reserved += 1;
  }
  return Object.entries(map)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, days)
    .map(([date, v]) => ({ date, ...v }));
}

// Price intelligence: price history, trend detection, trade analytics.
// Runs entirely inside the edge isolate on data already in the durable snapshot -
// zero extra network calls (the bandwidth lesson: aggregate at the edge, ship digests).

const HISTORY_CAP = 400; // per market:product key
const TREND_BAND = 0.03; // ±3% counts as stable

export function historyKey(market, product) {
  return market + ":" + product;
}

export function recordPricePoint(state, { market, product, priceBirr, kind = "listing" }) {
  if (!state.priceHistory) state.priceHistory = {};
  if (market == null || priceBirr == null) return;
  const key = historyKey(market, product);
  const arr = (state.priceHistory[key] = state.priceHistory[key] || []);
  arr.push({ ts: new Date().toISOString(), p: priceBirr, k: kind });
  if (arr.length > HISTORY_CAP) arr.splice(0, arr.length - HISTORY_CAP);
}

export function priceStats(state, market, product) {
  const arr = (state.priceHistory && state.priceHistory[historyKey(market, product)]) || [];
  const prices = arr.map((e) => e.p);
  const n = prices.length;
  if (!n) return { n: 0, trend: "flat", key: historyKey(market, product) };
  const sorted = [...prices].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const median = n % 2 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
  // trend: latest vs the point ~7d back (or the oldest available)
  const last = arr[n - 1].p;
  const cutoff = Date.now() - 7 * 24 * 3600 * 1000;
  const older = [...arr].reverse().find((e) => new Date(e.ts).getTime() <= cutoff) || arr[0];
  const deltaPct = older.p ? Math.round(((last - older.p) / older.p) * 1000) / 10 : 0;
  const trend = deltaPct > TREND_BAND * 100 ? "up" : deltaPct < -TREND_BAND * 100 ? "down" : "flat";
  return {
    key: historyKey(market, product),
    n,
    min: sorted[0],
    max: sorted[n - 1],
    median,
    last,
    deltaPct,
    trend,
    samples: arr.slice(-5),
  };
}

export function analytics(state) {
  const orders = Object.values(state.orders);
  const paidLike = orders.filter((o) => ["paid", "dispatched", "delivered", "rated"].includes(o.status));
  const gmv = Math.round(paidLike.reduce((a, o) => a + o.totalBirr, 0) * 100) / 100;
  const byStatus = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const perDay = {};
  for (const o of orders) {
    const d = o.createdAt.slice(0, 10);
    perDay[d] = (perDay[d] || 0) + 1;
  }
  const topProducts = {};
  for (const o of orders) {
    topProducts[o.productCode] = (topProducts[o.productCode] || 0) + 1;
  }
  const listings = Object.values(state.listings);
  const ratings = state.reviews || [];
  const avgRating = ratings.length
    ? Math.round((ratings.reduce((a, r) => a + r.rating, 0) / ratings.length) * 10) / 10
    : null;
  const methods = {};
  for (const o of paidLike) methods[o.method || "-"] = (methods[o.method || "-"] || 0) + 1;
  return {
    generatedAt: new Date().toISOString(),
    gmvBirr: gmv,
    ordersTotal: orders.length,
    ordersByStatus: byStatus,
    ordersPerDay: perDay,
    topProducts: Object.entries(topProducts).sort((a, b) => b[1] - a[1]),
    listingsActive: listings.filter((l) => l.status === "active").length,
    listingsWithAIProvenance: listings.filter((l) => l.provenance && l.provenance.extractor).length,
    methods,
    avgRating,
    users: Object.keys(state.users).length,
    receiptCount: Object.keys(state.receipts).length,
  };
}

export function mystats(state, userId) {
  const mine = Object.values(state.orders).filter((o) => o.buyerId === userId || o.sellerId === userId);
  const spent = mine.filter((o) => o.buyerId === userId && ["paid", "dispatched", "delivered", "rated"].includes(o.status));
  const earned = mine.filter((o) => o.sellerId === userId && ["paid", "dispatched", "delivered", "rated"].includes(o.status));
  const given = (state.reviews || []).filter((r) => r.authorId === userId);
  const received = (state.reviews || []).filter((r) => r.targetId === userId);
  return {
    ordersAsBuyer: spent.length,
    ordersAsSeller: earned.length,
    spentBirr: Math.round(spent.reduce((a, o) => a + o.totalBirr, 0) * 100) / 100,
    earnedBirr: Math.round(earned.reduce((a, o) => a + o.totalBirr, 0) * 100) / 100,
    ratingsGiven: given.length,
    avgRatingReceived: received.length
      ? Math.round((received.reduce((a, r) => a + r.rating, 0) / received.length) * 10) / 10
      : null,
  };
}

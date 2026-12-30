// Recommendation engine - the "my recommendation features" layer.
// Scoring model (transparent by design, shown to users as reasons):
//   price .45      - cheaper than the median of the same product+market (or dictionary midpoint)
//   rating .25     - seller's average rating
//   freshness .15  - newer listings rank higher (exponential-ish decay over 48h)
//   stock .10      - more remaining quantity
//   zone .05       - matches the buyer's preferred market
// All computation happens inside the edge isolate over the durable snapshot - no extra
// network, no per-user personal data beyond market preference and trade history.

import { queryListings, remainingQty } from "./listings.js";
import { sellerAverageRating } from "./users.js";
import { productByCode, MARKETS } from "../i18n/products.js";

const WEIGHTS = { price: 0.45, rating: 0.25, freshness: 0.15, stock: 0.10, zone: 0.05 };

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function median(nums) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round(((s[mid - 1] + s[mid]) / 2) * 10) / 10;
}

// Market reference price for a product: median of active same-market listings (if enough
// samples), else the midpoint of the dictionary's price bounds (products.js guardrails).
function referencePrice(state, listing) {
  const peers = queryListings(state, { market: listing.location, product: listing.productCode })
    .filter((l) => l.id !== listing.id)
    .map((l) => l.unitPriceBirr);
  if (peers.length >= 2) return median(peers.concat([listing.unitPriceBirr]));
  const p = productByCode(listing.productCode);
  return p ? (p.priceMin + p.priceMax) / 2 : listing.unitPriceBirr;
}

export function scoreListing(state, listing, buyer = null) {
  const ref = referencePrice(state, listing) || listing.unitPriceBirr;
  const cheapness = clamp01(0.5 + 0.5 * ((ref - listing.unitPriceBirr) / (ref || 1)));
  const rating = sellerAverageRating(state, listing.sellerId);
  const ratingScore = rating == null ? 0.5 : clamp01(rating / 5);
  const ageHours = (Date.now() - new Date(listing.createdAt).getTime()) / 3600000;
  const freshness = clamp01(1 - ageHours / 48);
  const stock = clamp01(remainingQty(listing) / Math.max(1, listing.quantity || 1));
  const zone = buyer && buyer.lastMarket && buyer.lastMarket === listing.location ? 1 : 0;

  const score =
    WEIGHTS.price * cheapness +
    WEIGHTS.rating * ratingScore +
    WEIGHTS.freshness * freshness +
    WEIGHTS.stock * stock +
    WEIGHTS.zone * zone;

  const reasons = [];
  if (ref > 0 && listing.unitPriceBirr < ref * 0.95) {
    reasons.push({ key: "reasonBelowMedian", vars: { pct: Math.round(((ref - listing.unitPriceBirr) / ref) * 100) } });
  }
  if (rating != null && rating >= 4.5) {
    reasons.push({ key: "reasonTopSeller", vars: { avg: rating } });
  }
  if (ageHours < 24) {
    reasons.push({ key: "reasonFresh", vars: { age: Math.max(1, Math.round(ageHours * 60)) } });
  }
  if (zone) reasons.push({ key: "reasonZone", vars: {} });

  return { score: Math.round(score * 1000) / 1000, reasons };
}

export function recommendForBuyer(state, { buyerId = null, market = null, product = null, limit = 5 } = {}) {
  const buyer = buyerId ? state.users[buyerId] : null;
  let listings = queryListings(state, { market, product });
  if (buyer && buyer.banned) listings = [];
  const scored = listings
    .map((l) => ({ listing: l, ...scoreListing(state, l, buyer) }))
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

// Deals: ranked purely on price-cheapness (the price-hunting use case).
export function deals(state, { market = null, limit = 5 } = {}) {
  const scored = queryListings(state, { market })
    .map((l) => {
      const ref = referencePrice(state, l) || l.unitPriceBirr;
      const cheapness = clamp01(0.5 + 0.5 * ((ref - l.unitPriceBirr) / (ref || 1)));
      const reasons = [];
      if (ref > 0 && l.unitPriceBirr < ref * 0.95) {
        reasons.push({ key: "reasonBelowMedian", vars: { pct: Math.round(((ref - l.unitPriceBirr) / ref) * 100) } });
      }
      return { listing: l, score: Math.round(cheapness * 1000) / 1000, reasons };
    })
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export function similar(state, listingId, limit = 3) {
  const base = state.listings[listingId];
  if (!base) return [];
  const sameProduct = queryListings(state, { product: base.productCode }).filter((l) => l.id !== listingId && l.location !== base.location);
  const sameMarket = queryListings(state, { market: base.location }).filter((l) => l.id !== listingId && l.productCode !== base.productCode);
  return [...sameProduct, ...sameMarket]
    .sort((a, b) => a.unitPriceBirr - b.unitPriceBirr)
    .slice(0, limit);
}

export function buyAgain(state, buyerId, limit = 5) {
  const bought = Object.values(state.orders)
    .filter((o) => o.buyerId === buyerId && ["paid", "dispatched", "delivered", "rated"].includes(o.status))
    .map((o) => o.productCode);
  const unique = [...new Set(bought)];
  return unique
    .map((code) => queryListings(state, { product: code })[0])
    .filter(Boolean)
    .slice(0, limit);
}

// Trending: lifetime view + order counters per market:product (simple, honest, edge-cheap).
export function trackView(state, { market, product }) {
  if (!state.metrics) state.metrics = { views: {}, orders: {} };
  const key = market + ":" + product;
  state.metrics.views[key] = (state.metrics.views[key] || 0) + 1;
}

export function trackOrder(state, { market, product }) {
  if (!state.metrics) state.metrics = { views: {}, orders: {} };
  const key = market + ":" + product;
  state.metrics.orders[key] = (state.metrics.orders[key] || 0) + 1;
}

export function trending(state, { market = null, limit = 5 } = {}) {
  if (!state.metrics) return [];
  const rows = [];
  for (const [key, views] of Object.entries(state.metrics.views)) {
    const [m, p] = key.split(":");
    if (market && m !== market) continue;
    rows.push({ market: m, product: p, views, orders: state.metrics.orders[key] || 0, heat: views + 3 * (state.metrics.orders[key] || 0) });
  }
  return rows.sort((a, b) => b.heat - a.heat).slice(0, limit);
}

// Restock alerts: buyers subscribe to a product+market; triggered when a matching
// listing is confirmed. Sellers never trigger their own alerts.
export function setRestockAlert(state, { userId, product, market }) {
  if (!productByCode(product)) throw new Error("unknown product: " + product);
  if (market && !MARKETS[market]) throw new Error("unknown market: " + market);
  if (!state.alerts) state.alerts = [];
  const dup = state.alerts.find((a) => a.userId === userId && a.product === product && (a.market || null) === (market || null));
  if (dup) return dup;
  const alert = { userId, product, market: market || null, ts: new Date().toISOString() };
  state.alerts.push(alert);
  return alert;
}

export function matchAlerts(state, listing) {
  if (!state.alerts) return [];
  return state.alerts.filter(
    (a) => a.product === listing.productCode && (a.market == null || a.market === listing.location) && a.userId !== listing.sellerId
  );
}

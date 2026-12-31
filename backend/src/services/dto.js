// Shared DTO builders for the /api/v1 dashboard layer: one canonical shape per entity
// so every web app (customer storefront, seller dashboard, admin panel) renders the
// same truth. Prices are always ETB; every product title exists in all four languages.

import { productByCode, MARKETS, CATEGORIES, PRODUCTS } from "../i18n/products.js";
import { remainingQty } from "./listings.js";
import { sellerAverageRating } from "./users.js";

const r2 = (n) => Math.round(n * 100) / 100;

export function productCard(state, listing, { lang = "en", score = null, reasons = null } = {}) {
  const p = productByCode(listing.productCode);
  const seller = state.users[listing.sellerId] || {};
  const rating = sellerAverageRating(state, listing.sellerId);
  const remaining = remainingQty(listing);
  const card = {
    id: listing.id,
    product: listing.productCode,
    category: p ? p.category : "other",
    title: listing.titles ? listing.titles[lang] || listing.titles.en : listing.productCode,
    titles: listing.titles || null,
    price: listing.unitPriceBirr,
    unit: listing.unit,
    remaining,
    quantity: listing.quantity,
    soldQty: listing.soldQty || 0,
    market: listing.location,
    marketName: MARKETS[listing.location] ? MARKETS[listing.location].name[lang] || MARKETS[listing.location].name.en : listing.location,
    seller: {
      id: listing.sellerId,
      name: seller.storeName || seller.name || listing.sellerId,
      rating,
      verified: !!seller.verified,
    },
    priceFlag: listing.priceFlag || null,
    aiProvenance: !!(listing.provenance && listing.provenance.extractor && listing.provenance.extractor !== "seed"),
    createdAt: listing.createdAt,
    expiresAt: listing.expiresAt,
    version: listing.version || 1,
  };
  if (score !== null) card.score = Math.round(score * 100) / 100;
  if (reasons) card.reasons = reasons;
  return card;
}

export function orderCard(state, order, { lang = "en" } = {}) {
  if (!order) return null;
  const listing = state.listings[order.listingId] || {};
  const p = productByCode(order.productCode);
  const serial = (state.receiptsByOrder || {})[order.id] || null;
  const receipt = serial ? state.receipts[serial] : null;
  const buyer = state.users[order.buyerId] || {};
  const seller = state.users[order.sellerId] || {};
  return {
    id: order.id,
    listingId: order.listingId,
    product: order.productCode,
    productLabel: p ? p.name[lang] || p.name.en : order.productCode,
    category: p ? p.category : "other",
    quantity: order.quantity,
    unit: order.unit,
    unitPriceBirr: order.unitPriceBirr,
    totalBirr: r2(order.totalBirr),
    status: order.status,
    method: order.method,
    lockExpiresAt: order.lockExpiresAt || null,
    dispute: order.dispute || null,
    buyer: { id: order.buyerId, name: buyer.name || order.buyerId, phone: buyer.phone || null },
    seller: { id: order.sellerId, name: seller.storeName || seller.name || order.sellerId },
    market: listing.location || null,
    receipt: receipt
      ? { serial: receipt.serial, ts: receipt.ts, method: receipt.method, cashConfirmed: receipt.cashConfirmed }
      : null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function sellerCard(state, sellerId, { lang = "en", listings = false } = {}) {
  const u = state.users[sellerId];
  if (!u) return null;
  const mine = Object.values(state.listings).filter((l) => l.sellerId === sellerId);
  const active = mine.filter((l) => l.status === "active");
  const sold = Object.values(state.orders).filter(
    (o) => o.sellerId === sellerId && ["paid", "dispatched", "delivered", "rated"].includes(o.status)
  );
  const reviews = state.reviews.filter((r) => r.targetId === sellerId);
  return {
    id: sellerId,
    name: u.storeName || u.name || sellerId,
    ownerName: u.name || null,
    handle: u.handle || null,
    market: u.market || null,
    marketName: u.market && MARKETS[u.market] ? MARKETS[u.market].name[lang] || MARKETS[u.market].name.en : null,
    lang: u.lang,
    verified: !!u.verified,
    sellerStatus: u.sellerStatus || "approved",
    plan: u.plan || "free",
    rating: reviews.length ? r2(reviews.reduce((a, x) => a + x.rating, 0) / reviews.length) : null,
    ratingCount: reviews.length,
    tradesCompleted: sold.length,
    earnedBirr: r2(sold.reduce((a, o) => a + o.totalBirr, 0)),
    activeListings: active.length,
    memberSince: u.createdAt,
    ...(listings ? { listings: active.map((l) => productCard(state, l, { lang })) } : {}),
  };
}

export function reviewCard(state, review) {
  const author = state.users[review.authorId] || {};
  return {
    orderId: review.orderId,
    authorId: review.authorId,
    authorName: author.name || review.authorId,
    targetId: review.targetId,
    rating: review.rating,
    comment: review.comment || null,
    ts: review.ts,
  };
}

export function categoryList(state) {
  const counts = {};
  for (const l of Object.values(state.listings)) {
    if (l.status !== "active") continue;
    const p = productByCode(l.productCode);
    const c = p ? p.category : "other";
    counts[c] = (counts[c] || 0) + 1;
  }
  return CATEGORIES.filter((c) => c.code !== "other" || counts.other).map((c) => ({
    code: c.code,
    name: c.name,
    listings: counts[c.code] || 0,
    products: PRODUCTS.filter((p) => p.category === c.code).map((p) => ({
      code: p.code,
      name: p.name,
      unit: p.unit,
    })),
  }));
}

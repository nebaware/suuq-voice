// Phase 1 platform surface: seller trust, dashboard, smart search, SMS and USSD.
// Computed inside the isolate from the durable snapshot. No new runtime dependencies.

import { queryListings, remainingQty, listingCard } from "./listings.js";
import { mystats } from "./insights.js";
import { scoreListing } from "./recommend.js";
import { productByAlias, marketByAlias } from "../i18n/products.js";

const PAID = ["paid", "dispatched", "delivered", "rated"];

export function trustProfile(state, userId) {
  const user = state.users[userId];
  if (!user) return null;
  const reviews = (state.reviews || []).filter((r) => r.targetId === userId);
  const rating = reviews.length
    ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10
    : null;
  const sales = Object.values(state.orders).filter((o) => o.sellerId === userId && PAID.includes(o.status)).length;
  const activeListings = Object.values(state.listings).filter((l) => l.sellerId === userId && l.status === "active").length;
  let score = 15;
  if (user.consentVoice) score += 10;
  if (!user.banned) score += 15;
  if (rating != null) score += Math.round(rating * 8);
  score += Math.min(20, sales * 2);
  score += Math.min(10, reviews.length * 2);
  score = Math.max(0, Math.min(100, score));
  const tier = user.banned ? "suspended" : score >= 70 ? "established" : score >= 40 ? "trusted" : "new";
  return {
    userId,
    name: user.name,
    handle: user.handle || null,
    role: user.role,
    lang: user.lang,
    rating,
    reviews: reviews.length,
    sales,
    activeListings,
    score,
    tier,
    banned: Boolean(user.banned),
  };
}

export function sellerDashboard(state, userId) {
  const trust = trustProfile(state, userId);
  if (!trust) throw new Error("unknown user");
  const inventory = Object.values(state.listings)
    .filter((l) => l.sellerId === userId)
    .map((l) => {
      const remaining = remainingQty(l);
      return {
        id: l.id,
        product: l.productCode,
        market: l.location,
        price: l.unitPriceBirr,
        unit: l.unit,
        remaining,
        status: l.status,
        low: l.status === "active" && remaining <= 2,
        title: listingCard(l, state.users[userId].lang || "en"),
      };
    });
  return {
    trust,
    stats: mystats(state, userId),
    inventory,
    lowStock: inventory.filter((row) => row.low).length,
  };
}

export function adjustStock(state, { listingId, sellerId, quantity }) {
  const listing = state.listings[listingId];
  if (!listing) throw new Error("unknown listing");
  if (listing.sellerId !== sellerId) throw new Error("not your listing");
  const next = Number(quantity);
  if (!Number.isFinite(next) || next < (listing.soldQty || 0)) {
    throw new Error("quantity below sold amount");
  }
  listing.quantity = next;
  return { id: listing.id, quantity: listing.quantity, remaining: remainingQty(listing) };
}

export function smartSearch(state, { q = "", market = null, maxPrice = null, minTrust = 0, limit = 10, lang = "en" } = {}) {
  const query = String(q || "").trim();
  const product = query ? productByAlias(query) : null;
  const parsedMarket = market || (query ? marketByAlias(query) : null);
  const under = query.match(/(?:under|max|below)\s*(\d+(?:\.\d+)?)/i);
  const cap = maxPrice != null && maxPrice !== "" ? Number(maxPrice) : under ? Number(under[1]) : null;
  let listings = queryListings(state, {
    market: parsedMarket,
    product: product ? product.code : null,
  });
  if (!product && query) {
    const needle = query.toLowerCase();
    listings = listings.filter((l) => {
      const seller = state.users[l.sellerId] || {};
      return (
        l.productCode.includes(needle) ||
        Object.values(l.titles || {}).some((title) => String(title).toLowerCase().includes(needle)) ||
        String(seller.name || "").toLowerCase().includes(needle) ||
        String(seller.handle || "").toLowerCase().includes(needle)
      );
    });
  }
  if (cap != null && !Number.isNaN(cap)) listings = listings.filter((l) => l.unitPriceBirr <= cap);
  return listings
    .map((listing) => {
      const trust = trustProfile(state, listing.sellerId);
      const scored = scoreListing(state, listing, null);
      const trustBoost = ((trust ? trust.score : 0) / 100) * 0.05;
      return {
        id: listing.id,
        title: listingCard(listing, lang),
        product: listing.productCode,
        price: listing.unitPriceBirr,
        unit: listing.unit,
        market: listing.location,
        sellerId: listing.sellerId,
        seller: trust ? trust.name : listing.sellerId,
        trust: trust ? trust.score : 0,
        tier: trust ? trust.tier : "new",
        remaining: remainingQty(listing),
        score: Math.round((scored.score + trustBoost) * 1000) / 1000,
        reasons: scored.reasons,
      };
    })
    .filter((row) => row.trust >= Number(minTrust || 0))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function paymentMode(env = {}) {
  const chapaLive = Boolean(env.CHAPA_PRIVATE_KEY);
  return {
    chapa: chapaLive ? "live" : "sandbox",
    telebirr: "sandbox",
    cash: "available",
    productionReady: chapaLive,
    note: chapaLive
      ? "Chapa uses the configured private key and verifies payment server-side before fulfillment."
      : "No CHAPA_PRIVATE_KEY is set, so checkout stays in the local sandbox. telebirr remains a signed sandbox until a merchant integration is configured.",
  };
}

export function handleSms(state, { userId, text }) {
  const user = state.users[userId];
  if (!user) return { ok: false, reply: "Unknown user. Open /app and register first." };
  const raw = String(text || "").trim();
  const [cmd, ...rest] = raw.split(/\s+/);
  const command = (cmd || "HELP").toUpperCase();
  if (command === "HELP") {
    return { ok: true, reply: "SUUQ SMS: FIND mango | FIND mango under 60 | DEALS | SHOP | DASH" };
  }
  if (command === "FIND") {
    const results = smartSearch(state, { q: rest.join(" "), lang: user.lang, limit: 3 });
    if (!results.length) return { ok: true, reply: "No matches." };
    return { ok: true, reply: results.map((r) => `${r.title} · trust ${r.trust}`).join("\n") };
  }
  if (command === "DEALS") {
    const results = smartSearch(state, { lang: user.lang, limit: 3 });
    return { ok: true, reply: results.map((r) => `${r.title} · score ${r.score}`).join("\n") || "No deals." };
  }
  if (command === "SHOP" || command === "DASH") {
    const sellerId = rest[0] && state.users[rest[0]] ? rest[0] : user.role === "seller" ? user.id : null;
    if (!sellerId) return { ok: false, reply: "Send DASH <sellerId>." };
    const dash = sellerDashboard(state, sellerId);
    return {
      ok: true,
      reply: `${dash.trust.name} · ${dash.trust.tier} ${dash.trust.score} · earned ${dash.stats.earnedBirr} birr · low stock ${dash.lowStock}`,
    };
  }
  return { ok: false, reply: "Unknown SMS command. Send HELP." };
}

function ussdResults(state, query) {
  const results = smartSearch(state, { q: query, limit: 3, lang: "en" });
  if (!results.length) return "END No matches.";
  return "END " + results.map((r) => `${r.product} ${r.price} @ ${r.market}`).join("\n");
}

// Africa's Talking style: `text` is the accumulated path, segments separated by *.
export function handleUssd(state, { text = "", userId = null } = {}) {
  const parts = String(text || "").split("*").filter((part) => part !== "");
  if (!parts.length) {
    return { ok: true, response: "CON Suuq Voice\n1. Search\n2. Deals\n3. My shop" };
  }
  if (parts[0] === "1" && parts.length === 1) {
    return { ok: true, response: "CON Product or market name:" };
  }
  if (parts[0] === "1") return { ok: true, response: ussdResults(state, parts.slice(1).join(" ")) };
  if (parts[0] === "2") return { ok: true, response: ussdResults(state, "") };
  if (parts[0] === "3") {
    const user = userId ? state.users[userId] : null;
    const sellerId = user && user.role === "seller" ? user.id : "u-chaltu";
    const dash = sellerDashboard(state, sellerId);
    return { ok: true, response: `END ${dash.trust.name}\n${dash.trust.tier} ${dash.trust.score}\nListings ${dash.inventory.length}` };
  }
  return { ok: false, response: "END Unknown option. Dial again." };
}

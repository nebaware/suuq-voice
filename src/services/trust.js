// Trust & reputation v2.0: computed badges, a 0-100 trust score and public seller
// profiles. Badges are DERIVED from durable records (never hand-set): the operator
// can only add the "verified" badge after checking a vendor's kebele ID / market
// license - every other badge is earned in trade.

import { sellerAverageRating } from "./users.js";

const PAID_LIKE = ["paid", "dispatched", "delivered", "rated"];

export function sellerTrades(state, sellerId) {
  return Object.values(state.orders).filter((o) => o.sellerId === sellerId && PAID_LIKE.includes(o.status));
}

// Earned + verified badges for a seller. Display order matters for the UIs.
export function badgesFor(state, sellerId) {
  const u = state.users[sellerId];
  if (!u) return [];
  const badges = [];
  if (u.verified) badges.push({ code: "verified", label: "Verified vendor", hint: "ID checked by the operator" });
  const trades = sellerTrades(state, sellerId);
  const rating = sellerAverageRating(state, sellerId);
  const ratingCount = state.reviews.filter((r) => r.targetId === sellerId).length;
  if (rating != null && rating >= 4.5 && ratingCount >= 3) badges.push({ code: "top_rated", label: "Top rated", hint: `${rating} across ${ratingCount} reviews` });
  if (trades.length >= 10) badges.push({ code: "super_seller", label: "Super seller", hint: `${trades.length} completed trades` });
  const disputes = Object.values(state.orders).filter((o) => o.sellerId === sellerId && o.dispute && o.dispute.status === "open").length;
  if (trades.length >= 5 && disputes === 0) badges.push({ code: "clean_record", label: "Clean record", hint: "5+ trades, no open disputes" });
  if ((u.plan || "free") === "boost") badges.push({ code: "boosted", label: "Boosted", hint: "Paid promotion - ranks slightly higher" });
  return badges;
}

// Trust score 0-100. Transparent weights (documented in the dashboards):
//   rating quality 40 (needs reviews), completed trades 30, verification 15,
//   dispute-free record 15. New sellers start at 50 - neutral, not punished.
export function trustScore(state, sellerId) {
  const u = state.users[sellerId];
  if (!u) return null;
  const trades = sellerTrades(state, sellerId).length;
  const rating = sellerAverageRating(state, sellerId);
  const ratingCount = state.reviews.filter((r) => r.targetId === sellerId).length;
  const openDisputes = Object.values(state.orders).filter((o) => o.sellerId === sellerId && o.dispute && o.dispute.status === "open").length;
  const tradesOf = Object.values(state.orders).filter((o) => o.sellerId === sellerId).length || 1;

  let score = 0;
  if (ratingCount > 0) score += 40 * Math.min(1, rating / 5) * Math.min(1, ratingCount / 3);
  score += 30 * Math.min(1, trades / 15);
  if (u.verified) score += 15;
  score += 15 * (1 - Math.min(1, openDisputes / tradesOf));
  if (ratingCount === 0 && trades === 0) score = 50; // neutral start
  return Math.round(Math.min(100, Math.max(0, score)));
}

export function trustBreakdown(state, sellerId) {
  const u = state.users[sellerId];
  const trades = sellerTrades(state, sellerId).length;
  const rating = sellerAverageRating(state, sellerId);
  const ratingCount = state.reviews.filter((r) => r.targetId === sellerId).length;
  return {
    rating: rating != null && ratingCount >= 3 ? Math.min(1, rating / 5) : rating != null ? (rating / 5) * 0.7 : 0,
    trades: Math.min(1, trades / 15),
    verification: u && u.verified ? 1 : 0,
    disputes: 1 - Math.min(1, Object.values(state.orders).filter((o) => o.sellerId === sellerId && o.dispute && o.dispute.status === "open").length / Math.max(1, trades)),
  };
}

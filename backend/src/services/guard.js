// Anti-abuse guardrails: per-user rate limiting and listing hygiene.
// The rate limiter is a fixed-window counter in the durable snapshot - it works across
// isolate restarts (statelessness pattern) and needs no external service.

export class RateLimitError extends Error {
  constructor(retryAfterSec) {
    super("rate limit exceeded, retry after " + retryAfterSec + "s");
    this.retryAfterSec = retryAfterSec;
  }
}

export function rateLimit(state, userId, { windowMs = 10000, max = 20 } = {}) {
  if (!state.ratelimit) state.ratelimit = {};
  const now = Date.now();
  const b = state.ratelimit[userId] || { windowStart: now, count: 0 };
  if (now - b.windowStart > windowMs) {
    b.windowStart = now;
    b.count = 0;
  }
  b.count += 1;
  state.ratelimit[userId] = b;
  if (b.count > max) {
    const retryAfterSec = Math.max(1, Math.ceil((b.windowStart + windowMs - now) / 1000));
    throw new RateLimitError(retryAfterSec);
  }
}

// A Dire Dawa stall genuinely runs 10+ lines (produce + grains + household goods since
// the v2 catalog); the cap targets spam floods, not variety.
const MAX_ACTIVE_LISTINGS_PER_SELLER = 12;

// Throws when the seller is over the active-listing cap; returns a duplicate warning
// (same seller, product, price and market already active) that the bot shows but does not
// block on - the human confirmation is still the gate.
export function checkNewListing(state, sellerId) {
  const active = Object.values(state.listings).filter((l) => l.sellerId === sellerId && l.status === "active");
  if (active.length >= MAX_ACTIVE_LISTINGS_PER_SELLER) {
    throw new Error("LISTING_LIMIT:" + active.length);
  }
  return { activeCount: active.length };
}

export function duplicateListingWarning(state, { sellerId, productCode, unitPriceBirr, location }) {
  const dup = Object.values(state.listings).find(
    (l) =>
      l.sellerId === sellerId &&
      l.status === "active" &&
      l.productCode === productCode &&
      l.location === location &&
      Math.abs(l.unitPriceBirr - unitPriceBirr) < 0.001
  );
  return dup ? dup.id : null;
}

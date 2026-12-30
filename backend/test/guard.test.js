// Anti-abuse guard tests: rate limiting, listing cap, duplicate detection.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { seedState } from "../src/core/seed.js";
import { createDirect } from "../src/services/listings.js";
import { rateLimit, RateLimitError, checkNewListing, duplicateListingWarning } from "../src/services/guard.js";

async function boot() {
  const env = { DEMO_MODE: "1" };
  await initStore(env);
  const state = getState();
  Object.assign(state, {
    users: {}, listings: {}, orders: {}, payments: {}, deliveries: {}, receipts: {}, receiptsByOrder: {},
    reviews: [], ledger: [], audit: [], bulletin: {}, priceHistory: {}, alerts: [], ratelimit: {},
    metrics: { views: {}, orders: {} }, seq: {}, seeded: true,
  });
  seedState(state);
  await saveStore(env);
  return { env, state };
}

test("rate limit allows up to max then throws with retry seconds", async () => {
  const { state } = await boot();
  for (let i = 0; i < 3; i++) rateLimit(state, "u-x", { windowMs: 10000, max: 3 });
  assert.throws(() => rateLimit(state, "u-x", { windowMs: 10000, max: 3 }), (e) => {
    assert.ok(e instanceof RateLimitError);
    assert.ok(e.retryAfterSec >= 1);
    return true;
  });
  // a different user is unaffected
  assert.doesNotThrow(() => rateLimit(state, "u-y", { windowMs: 10000, max: 3 }));
});

test("rate limit window resets after expiry", async () => {
  const { state } = await boot();
  for (let i = 0; i < 5; i++) rateLimit(state, "u-z", { windowMs: 10000, max: 5 });
  state.ratelimit["u-z"].windowStart = Date.now() - 20000; // window elapsed
  assert.doesNotThrow(() => rateLimit(state, "u-z", { windowMs: 10000, max: 5 }));
});

test("listing cap blocks the spammy seller at 12 active listings", async () => {
  const { state } = await boot();
  // checkNewListing is called BEFORE creating each new listing: 11 active = ok
  // cap is 12 active listings (v2 catalog: stalls legitimately run 10+ lines)
  for (let i = 0; i < 11; i++) {
    createDirect(state, {
      sellerId: "u-spam", productCode: "mango", quantity: 10, unit: "kg",
      unitPriceBirr: 50 + i, location: "ashewa", langSource: "orm",
      provenance: { extractor: "test", promptVersion: "t", confirmedBy: "u-spam" },
    });
    assert.doesNotThrow(() => checkNewListing(state, "u-spam"));
  }
  createDirect(state, {
    sellerId: "u-spam", productCode: "mango", quantity: 10, unit: "kg",
    unitPriceBirr: 57, location: "ashewa", langSource: "orm",
    provenance: { extractor: "test", promptVersion: "t", confirmedBy: "u-spam" },
  });
  assert.throws(() => checkNewListing(state, "u-spam"), /LISTING_LIMIT:12/);
});

test("duplicate listing warning finds same product+price+market only", async () => {
  const { state } = await boot();
  const a = createDirect(state, {
    sellerId: "u-dup", productCode: "onion", quantity: 30, unit: "kg",
    unitPriceBirr: 58, location: "kefira", langSource: "am",
    provenance: { extractor: "test", promptVersion: "t", confirmedBy: "u-dup" },
  });
  assert.equal(duplicateListingWarning(state, { sellerId: "u-dup", productCode: "onion", unitPriceBirr: 58, location: "kefira" }), a.id);
  assert.equal(duplicateListingWarning(state, { sellerId: "u-dup", productCode: "onion", unitPriceBirr: 61, location: "kefira" }), null);
  assert.equal(duplicateListingWarning(state, { sellerId: "u-dup", productCode: "potato", unitPriceBirr: 58, location: "kefira" }), null);
});

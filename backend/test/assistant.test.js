// v2.0 assistant grounding, trust system and price suggestions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { ask } from "../src/services/assistant.js";
import { badgesFor, trustScore } from "../src/services/trust.js";
import { suggestPrice } from "../src/services/pricing.js";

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
  const call = async (method, path) => {
    const res = await router.handle(new Request("http://localhost:3000" + path, { method }), env);
    return { status: res.status, data: await res.json() };
  };
  return { router, env, state, call };
}

test("assistant answers price questions from live records and cites listings", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const a = ask(state, { question: "what is the price of mango?", lang: "en" });
  assert.equal(a.ok, true);
  assert.match(a.text, /birr/);
  assert.ok(a.sources.length >= 1 && a.sources[0].startsWith("LST-"), "cites listing ids");
});

test("assistant budget mode lists only items under the budget", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const a = ask(state, { question: "what can I get under 60 birr?", lang: "en" });
  assert.equal(a.intent, "budget");
  assert.match(a.text, /birr/);
  for (const id of a.sources) {
    const l = state.listings[id];
    assert.ok(l.unitPriceBirr <= 60, `${id} at ${l.unitPriceBirr} birr must be under 60`);
  }
});

test("assistant compares products and refuses to rank quality", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const a = ask(state, { question: "compare mango and papaya", lang: "en" });
  assert.equal(a.intent, "compare");
  assert.match(a.text, /Mango/);
  assert.match(a.text, /Papaya/);
  assert.match(a.text, /cannot rank|not recorded/i, "grounding rule: no quality claims");
});

test("assistant trust answers quote the trust score; unknown questions do not guess", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const a = ask(state, { question: "who is the most trusted seller?", lang: "en" });
  assert.equal(a.intent, "seller");
  assert.match(a.text, /trust score \d+\/100/);
  const u = ask(state, { question: "will it rain tomorrow?", lang: "en" });
  assert.equal(u.intent, "unknown");
  assert.match(u.text, /not guess|will not guess/i);
});

test("assistant expiry answer is honest when no best-before is recorded", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const a = ask(state, { question: "is the mango expiring soon?", lang: "en" });
  assert.equal(a.intent, "expiry");
  assert.match(a.text, /48h|does not record expiry/i);
});

test("assistant API is public and language-aware", async () => {
  const { call } = await boot();
  const res = await call("GET", "/api/v1/assistant?q=price%20of%20teff&lang=en");
  assert.equal(res.status, 200);
  assert.equal(res.data.ok, true);
  assert.match(res.data.text, /Teff|birr/);
});

test("trust: verified seller carries badges; scores stay in 0-100", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  for (const id of ["u-chaltu", "u-hanan", "u-mukhtar"]) {
    const score = trustScore(state, id);
    assert.ok(score >= 0 && score <= 100, `trust score for ${id} in range`);
    assert.ok(Array.isArray(badgesFor(state, id)));
  }
  assert.ok(badgesFor(state, "u-chaltu").some((b) => b.code === "verified"), "Chaltu was verified in seed v2");
  assert.ok(badgesFor(state, "u-hanan").some((b) => b.code === "boosted"), "Hanan is on the boost plan");
  // public seller profile exposes badges + reviews
  const res = await call("GET", "/api/v1/sellers/u-chaltu?lang=en");
  assert.equal(res.status, 200);
  assert.ok(res.data.seller.badges.some((b) => b.code === "verified"));
  assert.ok(Array.isArray(res.data.reviews));
});

test("price suggestions: in-range, above and below market verdicts", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const mid = suggestPrice(state, { product: "teff", market: "ashewa", priceBirr: 185 });
  assert.equal(mid.verdict, "in_range");
  assert.ok(mid.median >= 180 && mid.median <= 186, `teff median sensible (got ${mid.median})`);
  const high = suggestPrice(state, { product: "teff", market: "ashewa", priceBirr: 240 });
  assert.equal(high.verdict, "above_market");
  assert.match(high.reason, /above the ashewa median/);
  const low = suggestPrice(state, { product: "teff", market: "ashewa", priceBirr: 120 });
  assert.equal(low.verdict, "below_market");
  const unknown = suggestPrice(state, { product: "radio", market: "kefira", priceBirr: 500 });
  assert.equal(unknown.samples, 0); // no history at that market: falls back to dictionary
  assert.ok(unknown.suggestedBand);
});

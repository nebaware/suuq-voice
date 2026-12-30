// v2.0 smart search: multilingual + fuzzy matching, facets, filters, sorting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { searchListings, bigramSimilarity } from "../src/services/search.js";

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

test("bigram similarity: exact > typo > unrelated", () => {
  assert.equal(bigramSimilarity("mango", "mango"), 1);
  assert.ok(bigramSimilarity("mangoo", "mango") > 0.7);
  assert.ok(bigramSimilarity("mango", "charger") < 0.3);
});

test("the same product is found in Amharic, Afaan Oromo, Somali and typo'd English", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1"); // trigger seeding
  for (const q of ["mango", "mangoo", "ማንጎ", "maango", "Mangoo"]) {
    const out = searchListings(state, { query: q, limit: 10 });
    assert.ok(out.total >= 2, `query "${q}" should find mango listings (got ${out.total})`);
    assert.ok(out.items.every((x) => x.listing.productCode === "mango"), `"${q}" must only match mango`);
  }
  // Ge'ez onion
  const onion = searchListings(state, { query: "ሽንኩርት", limit: 10 });
  assert.ok(onion.total >= 1, "Amharic onion search");
});

test("gibberish queries return nothing instead of everything", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const out = searchListings(state, { query: "zzzqqqxxx", limit: 10 });
  assert.equal(out.total, 0);
});

test("category, market, price filters and facets work over the v2 catalog", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const grains = searchListings(state, { category: "grains", limit: 50 });
  assert.ok(grains.total >= 3, "grains category has seed listings");
  assert.ok(grains.items.every((x) => ["teff", "maize", "wheat", "rice"].includes(x.listing.productCode)));

  const cheap = searchListings(state, { maxPrice: 60, limit: 50 });
  assert.ok(cheap.items.every((x) => x.listing.unitPriceBirr <= 60));

  const ashewa = searchListings(state, { market: "ashewa", limit: 50 });
  assert.ok(ashewa.items.every((x) => x.listing.location === "ashewa"));
  assert.ok(ashewa.facets.categories.some((c) => c.code === "grains" && c.count > 0));

  const sorted = searchListings(state, { sort: "price_asc", limit: 50 });
  const prices = sorted.items.map((x) => x.listing.unitPriceBirr);
  for (let i = 1; i < prices.length; i++) assert.ok(prices[i - 1] <= prices[i], "price_asc ordering");
});

test("pagination: page 2 exists and respects limit", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const p1 = searchListings(state, { limit: 5, page: 1 });
  const p2 = searchListings(state, { limit: 5, page: 2 });
  assert.equal(p1.items.length, 5);
  assert.ok(p2.items.length > 0);
  assert.ok(p1.total >= 10, `rich seed catalog expected (total ${p1.total})`);
  assert.notEqual(p1.items[0].listing.id, p2.items[0].listing.id);
});

test("product cards carry category, seller and four-language titles", async () => {
  const { call } = await boot();
  const res = await call("GET", "/api/v1/products?limit=5&lang=am");
  assert.equal(res.status, 200);
  for (const item of res.data.items) {
    assert.ok(item.category);
    assert.ok(item.seller && item.seller.id);
    assert.equal(typeof item.price, "number");
    assert.ok(item.title);
  }
  const one = await call("GET", "/api/v1/products/" + res.data.items[0].id + "?lang=som");
  assert.equal(one.status, 200);
  assert.ok(one.data.product.titles.som);
  assert.ok(one.data.seller.name);
  assert.ok(Array.isArray(one.data.similar));
});

test("categories and markets endpoints expose the full dictionary", async () => {
  const { call } = await boot();
  const cats = (await call("GET", "/api/v1/categories")).data.categories;
  assert.ok(cats.length >= 6);
  assert.ok(cats.some((c) => c.code === "electronics" && c.listings > 0));
  assert.ok(cats.some((c) => c.code === "produce" && c.products.some((p) => p.code === "mango")));
  const markets = (await call("GET", "/api/v1/markets")).data.markets;
  assert.ok(markets.some((m) => m.code === "ashewa" && m.name.am));
});

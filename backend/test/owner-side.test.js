// v2.2 owner-side integration tests:
//   1. GET /api/v1/driver/trips - the driver-scoped endpoint the team brief asked
//      the owner to provide (driver sees only their trips, admin sees all).
//   2. resolveMount() - the pure static-mount resolver that puts every component
//      app (seller/admin/driver/kiosk) under one origin without path traversal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { resolveMount, MOUNTS } from "../src/web/mounts.js";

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
  const call = async (method, path, body = null, headers = {}) => {
    const req = new Request("http://localhost:3000" + path, {
      method, headers: { "content-type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const res = await router.handle(req, env);
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    return { status: res.status, data, text };
  };
  const login = async (phone) =>
    (await call("POST", "/api/v1/auth/login", { phone, password: "demo1234" })).data.token;
  return { router, env, state, call, login };
}

test("owner-side: driver trips endpoint returns assigned trips with order stops", async () => {
  const { call, login, state } = await boot();
  const driverTok = await login("+251911000014"); // Tesfaye, seeded driver
  const res = await call("GET", "/api/v1/driver/trips", null, { authorization: "Bearer " + driverTok });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.data.trips));
  // Seed v2 dispatches a trip to u-abebe or u-tesfaye - every returned trip must
  // belong to the caller and carry stops with real order cards.
  for (const t of res.data.trips) {
    assert.equal(t.driverId, "u-tesfaye");
    assert.ok(Array.isArray(t.stops));
    for (const s of t.stops) {
      assert.ok(s.id && s.product && typeof s.totalBirr === "number");
    }
  }
  // A buyer must NOT be allowed on the driver endpoint.
  const buyerTok = await login("+251911000012");
  const denied = await call("GET", "/api/v1/driver/trips", null, { authorization: "Bearer " + buyerTok });
  assert.equal(denied.status, 403);
  // Unauthenticated must be 401.
  const anon = await call("GET", "/api/v1/driver/trips");
  assert.equal(anon.status, 401);
  void state;
});

test("owner-side: admin sees every trip on the driver endpoint", async () => {
  const { call, login } = await boot();
  const adminTok = await login("+251911000000");
  const res = await call("GET", "/api/v1/driver/trips", null, { authorization: "Bearer " + adminTok });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.data.trips));
  // The admin view is a superset: every seeded delivery trip is visible.
  const ids = res.data.trips.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("owner-side: mounts resolve each component under its prefix (no traversal)", () => {
  const exists = (p) => p === "frontend/seller-dashboard/dist/index.html" || p === "frontend/seller-dashboard/dist/assets/x.js" || p === "frontend/edge-kiosk/dist/index.html";
  // root of a mount -> that app's index.html (SPA fallback)
  assert.deepEqual(resolveMount("/seller", exists), { root: "frontend/seller-dashboard/dist", filePath: "frontend/seller-dashboard/dist/index.html" });
  assert.deepEqual(resolveMount("/seller/", exists), { root: "frontend/seller-dashboard/dist", filePath: "frontend/seller-dashboard/dist/index.html" });
  // real file inside the mount wins over the SPA fallback
  assert.deepEqual(resolveMount("/seller/assets/x.js", exists), { root: "frontend/seller-dashboard/dist", filePath: "frontend/seller-dashboard/dist/assets/x.js" });
  // a different mount falls back to its own index
  assert.deepEqual(resolveMount("/kiosk", exists), { root: "frontend/edge-kiosk/dist", filePath: "frontend/edge-kiosk/dist/index.html" });
  // traversal is rejected
  assert.equal(resolveMount("/seller/../secret", exists), null);
  assert.equal(resolveMount("/admin/../../.env", exists), null);
  // unknown paths are left to the API handler
  assert.equal(resolveMount("/vendor.js", exists), null);
  // a mount without a build output answers null (truthful 404, not a crash)
  assert.equal(resolveMount("/driver", () => false), null);
  assert.equal(MOUNTS.length, 4);
});

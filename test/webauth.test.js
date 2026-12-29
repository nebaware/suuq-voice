// v2.0 web auth: register/login, bearer tokens, RBAC, phone normalization.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { normalizePhone, verifyPassword, hashPassword } from "../src/services/webauth.js";

async function boot() {
  const router = createApp();
  const env = { DEMO_MODE: "1", DRY_RUN: "1", AI_PROVIDER: "rules", CONSOLE_TOKEN: "demo-console", BASE_URL: "http://localhost:3000" };
  await initStore(env);
  const state = getState();
  Object.assign(state, {
    users: {}, listings: {}, orders: {}, payments: {}, deliveries: {}, receipts: {},
    receiptsByOrder: {}, reviews: [], ledger: [], audit: [], bulletin: {}, seq: {},
    ussd: {}, smsOutbox: [], edgeDevices: {}, edgeEvents: {},
    seeded: false, seededV2: false,
  });
  await saveStore(env);
  const call = async (method, path, body = null, headers = {}) => {
    const req = new Request("http://localhost:3000" + path, {
      method, headers: { "content-type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const res = await router.handle(req, env);
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
  return { router, env, state, call };
}

test("phone normalization accepts Ethiopian formats", () => {
  assert.equal(normalizePhone("0911222333"), "+251911222333");
  assert.equal(normalizePhone("+251911222333"), "+251911222333");
  assert.equal(normalizePhone("911222333"), "+251911222333");
  assert.equal(normalizePhone("12345"), null);
});

test("password hashing round-trips and rejects wrong passwords", async () => {
  const stored = await hashPassword("demo1234");
  assert.match(stored, /^pbkdf2\$100000\$/);
  assert.equal(await verifyPassword("demo1234", stored), true);
  assert.equal(await verifyPassword("demo9999", stored), false);
});

test("register -> login -> me; duplicate phone rejected", async () => {
  const { call } = await boot();
  let res = await call("POST", "/api/v1/auth/register", { name: "Test Buyer", phone: "0911222333", password: "secret1", role: "buyer", lang: "en" });
  assert.equal(res.status, 201);
  const token = res.data.token;
  assert.match(token, /^SVT\./);
  assert.equal(res.data.user.role, "buyer");

  res = await call("POST", "/api/v1/auth/login", { phone: "+251911222333", password: "secret1" });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.id, "u-911222333");

  res = await call("POST", "/api/v1/auth/register", { name: "Again", phone: "0911222333", password: "secret1" });
  assert.equal(res.status, 409);

  res = await call("GET", "/api/v1/auth/me", null, { authorization: "Bearer " + token });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.phone, "+251911222333");

  res = await call("GET", "/api/v1/auth/me");
  assert.equal(res.status, 401);
  res = await call("GET", "/api/v1/auth/me", null, { authorization: "Bearer SVT.bogus.sig" });
  assert.equal(res.status, 401);
});

test("login rejects wrong password and short registrations", async () => {
  const { call } = await boot();
  let res = await call("POST", "/api/v1/auth/login", { phone: "+251911000002", password: "wrong" });
  assert.equal(res.status, 401);
  res = await call("POST", "/api/v1/auth/register", { name: "X", phone: "0911999888", password: "123" });
  assert.equal(res.status, 400);
});

test("RBAC: buyer cannot open seller/admin surfaces; seeded roles can", async () => {
  const { call, state } = await boot();
  const buyer = (await call("POST", "/api/v1/auth/register", { name: "No Access", phone: "0911444555", password: "secret1" })).data.token;
  let res = await call("GET", "/api/v1/seller/summary", null, { authorization: "Bearer " + buyer });
  assert.equal(res.status, 403);
  res = await call("GET", "/api/v1/admin/overview", null, { authorization: "Bearer " + buyer });
  assert.equal(res.status, 403);

  // seeded seller + admin logins (password demo1234, set by seed v2)
  const seller = (await call("POST", "/api/v1/auth/login", { phone: "+251911000002", password: "demo1234" })).data;
  assert.equal(seller.user.role, "seller");
  const admin = (await call("POST", "/api/v1/auth/login", { phone: "+251911000000", password: "demo1234" })).data;
  assert.equal(admin.user.role, "admin");

  res = await call("GET", "/api/v1/seller/summary", null, { authorization: "Bearer " + seller.token });
  assert.equal(res.status, 200);
  assert.ok(res.data.summary.gmvBirr >= 0);
  res = await call("GET", "/api/v1/admin/overview", null, { authorization: "Bearer " + admin.token });
  assert.equal(res.status, 200);
  assert.ok(res.data.analytics.kpis.users >= 10);
  assert.ok(state.users["u-admin"].passwordHash);
});

test("banned user is locked out at login and per-request", async () => {
  const { call, state } = await boot();
  const tok = (await call("POST", "/api/v1/auth/register", { name: "Banned Person", phone: "0911666777", password: "secret1" })).data;
  const admin = (await call("POST", "/api/v1/auth/login", { phone: "+251911000000", password: "demo1234" })).data.token;
  let res = await call("POST", "/api/v1/admin/users/" + tok.user.id + "/ban", { banned: true }, { authorization: "Bearer " + admin });
  assert.equal(res.status, 200);
  assert.equal(res.data.user.banned, true);
  res = await call("POST", "/api/v1/auth/login", { phone: "+251911666777", password: "secret1" });
  assert.equal(res.status, 403);
  res = await call("GET", "/api/v1/auth/me", null, { authorization: "Bearer " + tok.token });
  assert.equal(res.status, 403);
});

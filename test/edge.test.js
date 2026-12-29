// v2.0 edge inventory sync: registration, signed batches, idempotency,
// optimistic-concurrency conflicts, catalog pulls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { registerDevice, syncEvents, edgeCatalogSigned, signatureBase, signDevicePayload, deviceStats } from "../src/services/edge.js";
import { createDirect } from "../src/services/listings.js";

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
  const call = async (method, path, body = null) => {
    const req = new Request("http://localhost:3000" + path, {
      method, headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const res = await router.handle(req, env);
    return { status: res.status, data: await res.json() };
  };
  return { router, env, state, call };
}

async function freshKiosk(state, listings) {
  const device = await registerDevice(state, { label: "Test kiosk", market: "ashewa", sellerId: "u-hanan" });
  const sign = async (events) => signDevicePayload(device.secret, signatureBase(device.id, events));
  return { device, sign, listings };
}

test("edge sync applies offline sales, rejects stale versions, and is idempotent", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1"); // seed

  const a = createDirect(state, { sellerId: "u-hanan", productCode: "teff", quantity: 20, unit: "kg", unitPriceBirr: 190, location: "ashewa", langSource: "am", provenance: { extractor: "test" } });
  const b = createDirect(state, { sellerId: "u-hanan", productCode: "maize", quantity: 30, unit: "kg", unitPriceBirr: 60, location: "ashewa", langSource: "am", provenance: { extractor: "test" } });
  const { device, sign } = await freshKiosk(state);

  // one valid offline sale + one based on a stale version
  const events = [
    { eventId: "ev-001", listingId: a.id, delta: 3, baseVersion: 1 },
    { eventId: "ev-002", listingId: b.id, delta: 5, baseVersion: 99 },
  ];
  let out = await syncEvents(state, { deviceId: device.id, events, signature: await sign(events) });
  assert.equal(out.results[0].status, "applied");
  assert.equal(out.results[0].applied, 3);
  assert.equal(a.soldQty, 3);
  assert.equal(a.version, 2);
  assert.equal(out.results[1].status, "conflict");
  assert.equal(out.results[1].server.version, 1);
  assert.equal(b.soldQty, 0, "conflicted event does not touch stock");

  // a dropped-response retry of the same batch: duplicates, no double-apply
  out = await syncEvents(state, { deviceId: device.id, events, signature: await sign(events) });
  assert.equal(out.results[0].status, "duplicate");
  assert.equal(out.results[1].status, "duplicate");
  assert.equal(a.soldQty, 3);

  // a second batch based on the NEW version applies (device re-based after conflict)
  const events2 = [{ eventId: "ev-003", listingId: a.id, delta: 2, baseVersion: 2 }];
  out = await syncEvents(state, { deviceId: device.id, events: events2, signature: await sign(events2) });
  assert.equal(out.results[0].status, "applied");
  assert.equal(a.soldQty, 5);

  // bad signature is rejected outright
  await assert.rejects(
    () => syncEvents(state, { deviceId: device.id, events: events2, signature: "deadbeef" }),
    /invalid device signature/
  );
});

test("edge catalog pull is signed and returns the device's market truth", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const { device } = await freshKiosk(state);
  const goodSig = await signDevicePayload(device.secret, `${device.id}|catalog|ashewa`);
  const listings = await edgeCatalogSigned(state, { deviceId: device.id, market: "ashewa", signature: goodSig });
  assert.ok(listings.length >= 3, "Ashewa has seed listings");
  assert.ok(listings.every((l) => typeof l.version === "number" && l.remaining >= 0));
  await assert.rejects(
    () => edgeCatalogSigned(state, { deviceId: device.id, market: "ashewa", signature: "nope" }),
    /invalid device signature/
  );
});

test("edge HTTP endpoints: register (demo), sync, catalog, admin device stats", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");

  let res = await call("POST", "/api/edge/register", { label: "Kefira kiosk", market: "kefira", sellerId: "u-aster" });
  assert.equal(res.status, 201);
  const deviceId = res.data.device.id;
  const secret = res.data.secret;
  assert.match(deviceId, /^EDG-\d{4}$/);
  assert.ok(secret.length >= 32);

  const target = Object.values(state.listings).find((l) => l.status === "active" && l.location === "kefira");
  const events = [{ eventId: "ev-http-1", listingId: target.id, delta: 1, baseVersion: target.version || 1 }];
  const sig = await signDevicePayload(secret, signatureBase(deviceId, events));
  res = await call("POST", "/api/edge/sync", { deviceId, events, signature: sig });
  assert.equal(res.status, 200);
  assert.equal(res.data.results[0].status, "applied");

  const catSig = await signDevicePayload(secret, `${deviceId}|catalog|kefira`);
  res = await call("GET", `/api/edge/catalog?deviceId=${deviceId}&market=kefira&signature=${catSig}`);
  assert.equal(res.status, 200);
  assert.ok(res.data.listings.some((l) => l.id === target.id));

  // the seeded kiosk + this one both show up in admin stats
  const stats = deviceStats(state);
  assert.ok(stats.devices.length >= 2);
  assert.ok(stats.eventSummary.applied >= 1);

  // production (DEMO_MODE != 1) requires an admin token to register
  const env2 = { DEMO_MODE: "0", DRY_RUN: "1", AI_PROVIDER: "rules", CONSOLE_TOKEN: "demo-console", BASE_URL: "http://localhost:3000" };
  const router = createApp();
  const res2 = await router.handle(
    new Request("http://localhost:3000/api/edge/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ label: "Sneaky kiosk" }),
    }),
    env2
  );
  assert.equal(res2.status, 401);
});

// v2.0 feature-phone channels: the USSD menu engine and the SMS command syntax.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/web/app.js";
import { initStore, saveStore, getState } from "../src/core/store.js";
import { ussdSession } from "../src/channels/ussd.js";
import { handleSmsIn } from "../src/channels/sms.js";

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
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    return { status: res.status, data, text };
  };
  return { router, env, state, call };
}

test("USSD: language -> search -> pick listing -> reserve cash-on-pickup", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const sid = "ATtid_001";
  const phone = "+251911000099";

  let reply = ussdSession(state, { sessionId: sid, phoneNumber: phone, text: "" });
  assert.match(reply, /^CON Welcome to Suuq Voice/);

  reply = ussdSession(state, { sessionId: sid, phoneNumber: phone, text: "1" }); // English
  assert.match(reply, /^CON Suuq Voice:/);

  reply = ussdSession(state, { sessionId: sid, phoneNumber: phone, text: "1*1" }); // Search
  assert.match(reply, /1=Mango 2=Tomato/);

  reply = ussdSession(state, { sessionId: sid, phoneNumber: phone, text: "1*1*1" }); // Mango
  assert.match(reply, /br\/kg/);

  reply = ussdSession(state, { sessionId: sid, phoneNumber: phone, text: "1*1*1*1" }); // first listing
  assert.match(reply, /How many kg\?/);

  reply = ussdSession(state, { sessionId: sid, phoneNumber: phone, text: "1*1*1*1*2" }); // qty 2
  assert.match(reply, /^END Reserved ORD-\d{4}\. Total \d+ birr - CASH ON PICKUP/);

  const order = Object.values(state.orders).find((o) => o.buyerId.startsWith("u-ussd-"));
  assert.ok(order, "USSD buyer order created");
  assert.equal(order.method, "cash");
  assert.equal(order.status, "awaiting_pickup");
  assert.ok(state.ussd[sid] === undefined, "session closed after END");
});

test("USSD: Amharic menu and last-order lookup", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  const sid = "ATtid_002";
  const phone = "+251911000098";
  const reply = ussdSession(state, { sessionId: sid, phoneNumber: phone, text: "2" }); // Amharic
  assert.match(reply, /ፍለጋ/);
  const last = ussdSession(state, { sessionId: "ATtid_003", phoneNumber: "+251911000012", text: "2*3" });
  assert.match(last, /^END ORD-\d{4}|^END No orders/);
});

test("USSD gateway endpoint speaks Africa's Talking format (text/plain CON/END)", async () => {
  const { call } = await boot();
  const res = await call("POST", "/api/ussd", { sessionId: "ATtid_010", serviceCode: "*384*77#", phoneNumber: "+251911000097", text: "" });
  // call() parses JSON; the endpoint replies text/plain so data.raw holds it
  assert.ok(res.data.raw && res.data.raw.startsWith("CON "), "gateway reply is CON text");
  const sim = await call("GET", "/api/ussd/simulate?text=1&sessionId=sim-9");
  assert.ok(sim.data.reply.startsWith("CON"));
});

test("SMS: SEARCH, PRICE, ORDER status, SELL draft, HELP", async () => {
  const { state, call } = await boot();
  await call("GET", "/api/v1");
  let out = handleSmsIn(state, {}, { from: "0911555000", text: "SEARCH mango" });
  assert.match(out.replies[0], /br\/kg/);
  assert.match(out.replies[0], /LST-\d{4}/);

  out = handleSmsIn(state, {}, { from: "0911555000", text: "PRICE teff" });
  assert.match(out.replies[0], /median|medians/i);

  out = handleSmsIn(state, {}, { from: "0911555000", text: "ORDER ORD-9999" });
  assert.match(out.replies[0], /not found/);

  out = handleSmsIn(state, {}, { from: "0911555001", text: "SELL mango 5 kg Ashewa 60 birr" });
  assert.match(out.replies[0], /draft LST-\d{4}/);
  assert.match(out.replies[0], /Confirm/);
  const draft = Object.values(state.listings).find((l) => l.status === "draft" && l.provenance && l.provenance.sourceVoice === "sms");
  assert.ok(draft, "SMS draft exists, unpublished (human confirm gate)");

  out = handleSmsIn(state, {}, { from: "0911555002", text: "SV HELP" });
  assert.match(out.replies[0], /SEARCH/);
  assert.ok((state.smsOutbox || []).length >= 5, "replies queued in the outbox");

  // and the endpoint round-trip
  const res = await call("POST", "/api/sms/incoming", { from: "0911555003", text: "SEARCH teff" });
  assert.equal(res.data.ok, true);
  assert.match(res.data.replies[0], /br\/kg|birr/);
});

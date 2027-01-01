import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { catalogBase, signatureBase, signHex } from "../src/edge-sign.js";
import { signatureBase as serverBase, signDevicePayload } from "../../../backend/src/services/edge.js";
import { stallCatalog } from "../src/queue.js";

globalThis.crypto ??= webcrypto;

test("kiosk signatures match the server protocol", async () => {
  const events = [
    { eventId: "ev-1", listingId: "L1", delta: 2, baseVersion: 3 },
    { eventId: "ev-2", listingId: "L2", delta: 1, baseVersion: 1 },
  ];
  const base = signatureBase("EDG-1", events);
  assert.equal(base, serverBase("EDG-1", events));
  assert.equal(await signHex("test-secret", base), await signDevicePayload("test-secret", base));
  assert.equal(await signHex("test-secret", catalogBase("EDG-1", "ashewa")),
    await signDevicePayload("test-secret", "EDG-1|catalog|ashewa"));
});

test("stall catalog contains only signed listings belonging to the selected seller", () => {
  const signed = [{ id: "L1", version: 2 }, { id: "L2" }, { id: "L3" }];
  const seller = [
    { id: "L1", seller: { id: "seller-1" } },
    { id: "L2", seller: { id: "seller-2" } },
    { id: "L4", seller: { id: "seller-1" } },
  ];
  assert.deepEqual(stallCatalog(signed, seller, "seller-1"), [signed[0]]);
});

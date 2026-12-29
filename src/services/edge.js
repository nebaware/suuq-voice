// Edge inventory synchronization v2.0 - the "Edge Computing Module" of the team
// documentation (FR-17/FR-18), built for the market-kiosk reality:
//
//   A cheap Android tablet / Raspberry Pi at a market stall records local sales even
//   when the internet is down. Events queue locally on the device; when connectivity
//   returns they are pushed here in a batch. The cloud stays AUTHORITATIVE:
//     - every event carries the listing version it was based on (optimistic concurrency)
//     - a stale baseVersion is REJECTED with the server truth (conflict, never silent merge)
//     - every eventId is idempotent (a retry after a dropped response applies once)
//     - the device authenticates with an HMAC signature over the batch
//
// This module is the server side; edge/client.js is the reference device client.

import { seqNext, audit } from "../core/store.js";

export async function registerDevice(state, { label, market, sellerId, actorId = null }) {
  if (!label || String(label).trim().length < 2) throw new Error("device label required");
  const id = seqNext(state, "edge", "EDG");
  const secret = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const device = {
    id,
    label: String(label).trim(),
    market: market || null,
    sellerId: sellerId || null, // the stall this kiosk records sales for
    secret,
    lastSyncAt: null,
    createdAt: new Date().toISOString(),
  };
  state.edgeDevices[id] = device;
  audit(state, { actorId: actorId || "system", action: "edge_device_registered", detail: `${id} (${label})` });
  return device; // secret is returned exactly once, at registration
}

export function getDevice(state, deviceId) {
  return (state.edgeDevices || {})[deviceId] || null;
}

// Deterministic signature base: identical bytes on device and server regardless of
// JSON key order or whitespace.
export function signatureBase(deviceId, events) {
  return [deviceId, ...events.map((e) => `${e.eventId}:${e.listingId}:${e.delta}:${e.baseVersion || 0}`)].join("|");
}

export async function signDevicePayload(secret, text) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyDeviceSignature(device, text, signature) {
  if (!device || !signature) return false;
  const expected = await signDevicePayload(device.secret, text);
  return expected === String(signature || "").toLowerCase();
}

// Apply a batch of offline events. Returns per-event results; never throws on a single
// bad event (the device needs to know WHICH events landed).
export async function syncEvents(state, { deviceId, events, signature }) {
  const device = getDevice(state, deviceId);
  if (!device) throw new Error("unknown device: " + deviceId);
  if (!(await verifyDeviceSignature(device, signatureBase(deviceId, events), signature))) {
    throw new Error("invalid device signature");
  }
  if (!Array.isArray(events) || !events.length) throw new Error("events array required");

  state.edgeEvents = state.edgeEvents || {};
  const results = [];
  for (const ev of events) {
    const { eventId, listingId, delta, baseVersion } = ev;
    if (!eventId || !listingId) {
      results.push({ eventId, status: "rejected", reason: "eventId and listingId required" });
      continue;
    }
    // 1) idempotency: a retried batch applies once
    if (state.edgeEvents[eventId]) {
      results.push({ eventId, status: "duplicate", previous: state.edgeEvents[eventId].status });
      continue;
    }
    const l = state.listings[listingId];
    if (!l) {
      record(state, deviceId, eventId, listingId, "error", "listing not found");
      results.push({ eventId, status: "error", reason: "listing not found" });
      continue;
    }
    const d = parseInt(delta, 10);
    if (isNaN(d) || d === 0) {
      record(state, deviceId, eventId, listingId, "error", "delta must be a non-zero integer");
      results.push({ eventId, status: "error", reason: "delta must be a non-zero integer" });
      continue;
    }
    // 2) optimistic concurrency: the cloud is authoritative
    if ((l.version || 1) !== baseVersion) {
      record(state, deviceId, eventId, listingId, "conflict", `base ${baseVersion} != server ${l.version || 1}`);
      results.push({
        eventId,
        status: "conflict",
        reason: `listing moved on: server version ${l.version || 1}, you based on ${baseVersion}`,
        server: { version: l.version || 1, remaining: Math.max(0, (l.quantity || 0) - (l.soldQty || 0)) },
      });
      continue;
    }
    // 3) apply: local sale consumes stock exactly like an online order
    const available = (l.quantity || 0) - (l.soldQty || 0);
    const applied = Math.max(0, Math.min(d, available));
    l.soldQty = (l.soldQty || 0) + applied;
    l.version = (l.version || 1) + 1;
    l.edgeUpdatedAt = new Date().toISOString();
    record(state, deviceId, eventId, listingId, "applied", `delta ${d}, applied ${applied}, now v${l.version}`);
    audit(state, {
      actorId: deviceId,
      onBehalfOf: device.sellerId,
      action: "edge_inventory_applied",
      detail: `${listingId} ${d >= 0 ? "+" : ""}${d} (applied ${applied}) -> v${l.version}`,
    });
    results.push({ eventId, status: "applied", applied, version: l.version, remaining: Math.max(0, (l.quantity || 0) - (l.soldQty || 0)) });
  }
  device.lastSyncAt = new Date().toISOString();
  return { deviceId, syncedAt: device.lastSyncAt, results };
}

function record(state, deviceId, eventId, listingId, status, detail) {
  state.edgeEvents[eventId] = {
    eventId,
    deviceId,
    listingId,
    status,
    detail,
    ts: new Date().toISOString(),
  };
}

// Catalog pull for a device: the current truth it should base future events on.
// Signed like sync (base = `${deviceId}|catalog|${market || ""}`).
export async function edgeCatalogSigned(state, { deviceId, market, signature }) {
  const device = getDevice(state, deviceId);
  if (!device) throw new Error("unknown device: " + deviceId);
  if (!(await verifyDeviceSignature(device, `${deviceId}|catalog|${market || ""}`, signature))) {
    throw new Error("invalid device signature");
  }
  return edgeCatalog(state, { market: market || device.market });
}

export function edgeCatalog(state, { market = null } = {}) {
  return Object.values(state.listings)
    .filter((l) => l.status === "active")
    .filter((l) => (market ? l.location === market : true))
    .map((l) => ({
      id: l.id,
      product: l.productCode,
      unit: l.unit,
      price: l.unitPriceBirr,
      quantity: l.quantity,
      soldQty: l.soldQty || 0,
      remaining: Math.max(0, (l.quantity || 0) - (l.soldQty || 0)),
      version: l.version || 1,
      titles: l.titles,
    }));
}

export function deviceStats(state) {
  const devices = Object.values(state.edgeDevices || {});
  const events = Object.values(state.edgeEvents || {});
  return {
    devices: devices.map((d) => ({
      id: d.id,
      label: d.label,
      market: d.market,
      sellerId: d.sellerId,
      lastSyncAt: d.lastSyncAt,
      events: events.filter((e) => e.deviceId === d.id).length,
    })),
    eventSummary: {
      applied: events.filter((e) => e.status === "applied").length,
      conflict: events.filter((e) => e.status === "conflict").length,
      duplicate: events.filter((e) => e.status === "duplicate").length,
      error: events.filter((e) => e.status === "error").length,
    },
  };
}

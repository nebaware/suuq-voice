// HMAC-SHA256 device signatures via WebCrypto - the exact same scheme as the
// server's services/edge.js (deterministic signature base; hex digest).
export const catalogBase = (deviceId, market) => deviceId + "|catalog|" + (market || "");

export const signatureBase = (deviceId, events) =>
  [deviceId, ...events.map((event) => event.eventId + ":" + event.listingId + ":" + event.delta + ":" + (event.baseVersion || 0))].join("|");

export async function signHex(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(text));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

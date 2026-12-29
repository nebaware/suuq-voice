// Payment adapters. The platform NEVER holds funds (the NBE bright line): it creates
// payment sessions on licensed rails and stores references only.
//
//   telebirr_mock  - sandbox simulation with an HMAC-signed callback; mirrors the flow of
//                    the real telebirr developer portal (preOrder -> checkout -> callback)
//                    so the production adapter is a configuration change, not a rewrite.
//   cash           - cash on pickup; receipt issued only after cash is confirmed at delivery.
//
// All state flows through orders.applyPaymentCallback (save-first, idempotent).

import { seqNext, audit } from "../core/store.js";
import { applyPaymentCallback } from "./orders.js";

export function createPaymentSession(state, { orderId = null, orderIds = null, provider = "telebirr_mock" }) {
  // v2.0: orderIds (bundle checkout from the web cart) or a single orderId.
  const ids = orderIds && orderIds.length ? orderIds : [orderId].filter(Boolean);
  if (!ids.length) throw new Error("orderId or orderIds required");
  const orders = ids.map((id) => state.orders[id]);
  if (orders.some((o) => !o)) throw new Error("order not found in bundle");
  const buyerIds = [...new Set(orders.map((o) => o.buyerId))];
  if (buyerIds.length !== 1) throw new Error("all orders in a bundle must belong to one buyer");
  if (orders.some((o) => o.status !== "reserved")) {
    const bad = orders.find((o) => o.status !== "reserved");
    throw new Error("order is not payable: " + bad.id + " (" + bad.status + ")");
  }
  const amountBirr = Math.round(orders.reduce((a, o) => a + o.totalBirr, 0) * 100) / 100;
  const ref = "TBX-" + seqNext(state, "payment", "P").slice(2);
  state.payments[ref] = {
    ref,
    provider,
    orderId: ids.length === 1 ? ids[0] : ids[0], // primary order (back-compat)
    orderIds: ids,                                // full bundle (v2.0)
    bundle: ids.length > 1,
    amountBirr,
    buyerId: buyerIds[0],
    status: "session_open",
    createdAt: new Date().toISOString(),
  };
  audit(state, { actorId: buyerIds[0], action: "payment_session_created", detail: `${ref} ${provider}${ids.length > 1 ? " bundle " + ids.join(",") : " " + ids[0]}` });
  return state.payments[ref];
}

// Verifies the HMAC-SHA256 signature of a provider callback.
// Signature = hex(HMAC_SHA256(secret, `${provider}|${ref}|${result}`))
// Signs the callback URL the same way the provider would (sandbox flow): the
// /pay/:ref page embeds this signature so the demo "Approve payment" button
// actually completes - the HMAC guard stays on for every external callback.
export async function signPaymentCallback(env, { provider, ref, result }) {
  const secret = env.PAYMENT_WEBHOOK_SECRET || "dev-payment-secret";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${provider}|${ref}|${result}`));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyPaymentSignature(env, { provider, ref, result, signature }) {
  const secret = env.PAYMENT_WEBHOOK_SECRET || "dev-payment-secret"; // set a real secret in production
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${provider}|${ref}|${result}`));
  const expected = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return expected === (signature || "").toLowerCase();
}

export async function handleProviderCallback(state, env, { provider, ref, result }) {
  return applyPaymentCallback(state, { provider, ref, result });
}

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

export function createPaymentSession(state, { orderId, provider = "telebirr_mock" }) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  if (o.status !== "reserved") throw new Error("order is not payable: " + orderId + " (" + o.status + ")");
  const ref = "TBX-" + seqNext(state, "payment", "P").slice(2);
  state.payments[ref] = {
    ref,
    provider,
    orderId,
    amountBirr: o.totalBirr,
    buyerId: o.buyerId,
    status: "session_open",
    createdAt: new Date().toISOString(),
  };
  audit(state, { actorId: o.buyerId, action: "payment_session_created", detail: `${ref} ${provider}` });
  return state.payments[ref];
}

// Verifies the HMAC-SHA256 signature of a provider callback.
// Signature = hex(HMAC_SHA256(secret, `${provider}|${ref}|${result}`))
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

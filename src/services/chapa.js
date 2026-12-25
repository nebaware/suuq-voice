// Chapa payment adapter (Ethiopian gateway, Test Mode friendly).
// API v2 facts (docs.chapa.global, verified Dec 2026):
//   - Hosted checkout: POST https://api.chapa.global/v2/payments/hosted
//       headers: Authorization: Bearer <PRIVATE_KEY>, Idempotency-Key (reused on retries)
//       body: amount in INTEGER CENTS (min 100), currency "ETB", merchant_reference <= 20 chars,
//             preferred_payment_methods e.g. ["telebirr"], customer{}, return_url, meta{order_id}
//   - Response: data.checkout_url (reference = its last path segment)
//   - Verify (MANDATORY before fulfillment): GET /v2/payments/{reference}/verify
//       -> data.status === "SUCCESS" + amount/currency/merchant_reference must match the order
//   - Redirects & webhooks are SIGNALS ONLY - we always verify server-side, then let
//     orders.applyPaymentCallback do the idempotent state transition (save-first rule).
//
// Without CHAPA_PRIVATE_KEY the adapter runs in "chapa_local" mode: a local checkout page
// with an HMAC-signed callback - same contract, zero network, keeps demos/tests offline.

import { seqNext, audit } from "../core/store.js";
import { applyPaymentCallback } from "./orders.js";

const API_BASE = "https://api.chapa.global/v2";

export function birrToCents(birr) {
  return Math.round(birr * 100);
}

async function chapaRequest(env, path, options = {}) {
  const res = await fetch(API_BASE + path, {
    ...options,
    headers: {
      Authorization: "Bearer " + env.CHAPA_PRIVATE_KEY,
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data && data.error_code ? data.error_code : res.status;
    throw new Error("chapa " + path + " failed: " + code);
  }
  return data;
}

export async function createChapaSession(state, env, { orderId }) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  if (o.status !== "reserved") throw new Error("order is not payable: " + orderId + " (" + o.status + ")");
  const buyer = state.users[o.buyerId] || {};
  const ref = "SV" + seqNext(state, "chapa", "P"); // e.g. SVP0007 - <= 20 chars, unique per session
  const idempotencyKey = ref + "-" + Date.now();

  let session = {
    ref,
    provider: "chapa_local", // offline checkout (no key configured)
    orderId,
    amountBirr: o.totalBirr,
    buyerId: o.buyerId,
    status: "session_open",
    createdAt: new Date().toISOString(),
  };

  if (env.CHAPA_PRIVATE_KEY) {
    const init = await chapaRequest(env, "/payments/hosted", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({
        amount: birrToCents(o.totalBirr), // birr -> integer cents (min 100)
        currency: "ETB",
        merchant_reference: ref,
        preferred_payment_methods: ["telebirr"],
        customer: {
          first_name: (buyer.name || "Suuq Voice buyer").split(" ")[0],
          last_name: (buyer.name || "buyer").split(" ").slice(1).join(" ") || "-",
          email: "buyer@suuqvoice.example", // demo placeholder; Chapa requires the field
          phone_number: buyer.phone || "+251900000000",
        },
        return_url: env.BASE_URL + "/app?paid=1",
        meta: { order_id: orderId, market: o.market || "" },
        customization: { title: "Suuq Voice", description: "Order " + orderId },
      }),
    });
    const checkoutUrl = init?.data?.checkout_url || "";
    const paymentReference = checkoutUrl.split("/").filter(Boolean).pop() || ref;
    session = { ...session, provider: "chapa", paymentReference, checkoutUrl };
  }

  state.payments[session.ref] = session;
  audit(state, { actorId: o.buyerId, action: "payment_session_created", detail: `${ref} ${session.provider}` });
  return session;
}

// Verify a Chapa payment server-side (the mandatory fulfillment gate).
// Returns { ok, reason?, data? } - NEVER trust the webhook body alone.
export async function verifyChapaPayment(env, { paymentReference, session }) {
  if (!env.CHAPA_PRIVATE_KEY) return { ok: false, reason: "no chapa key (local mode uses signed callback)" };
  const data = await chapaRequest(env, "/payments/" + paymentReference + "/verify");
  const d = data?.data || {};
  const expectedCents = birrToCents(session ? session.amountBirr : 0);
  if (d.status !== "SUCCESS") return { ok: false, reason: "status=" + d.status, data: d };
  if (session && Number(d.amount) !== expectedCents) return { ok: false, reason: `amount mismatch ${d.amount} != ${expectedCents}`, data: d };
  if (session && d.currency !== "ETB") return { ok: false, reason: "currency " + d.currency, data: d };
  if (session && d.merchant_reference && session.ref && d.merchant_reference !== session.ref) {
    return { ok: false, reason: "merchant_reference mismatch", data: d };
  }
  return { ok: true, data: d };
}

// Webhook/return handler: verify first, then apply (idempotent, save-first).
export async function handleChapaWebhook(state, env, { paymentReference = null, ref = null, result = null }) {
  // local mode: HMAC-signed callback carries the result directly
  if (!env.CHAPA_PRIVATE_KEY) {
    return applyPaymentCallback(state, { provider: "chapa_local", ref, result: result || "success" });
  }
  const session = Object.values(state.payments).find(
    (p) => p.paymentReference === paymentReference || p.ref === ref
  );
  if (!session) throw new Error("unknown chapa session: " + (paymentReference || ref));
  const check = await verifyChapaPayment(env, { paymentReference, session });
  return applyPaymentCallback(state, {
    provider: "chapa",
    ref: session.ref,
    result: check.ok ? "success" : "failed",
  });
}

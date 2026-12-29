// Moderation & disputes v2.0 - the operator's toolkit (PDF "Administrator Module" +
// Phase-2 "Dispute resolution" in a lightweight, audit-logged form).
// Every action writes to the durable audit log; state changes are idempotent.

import { audit } from "../core/store.js";
import { transition } from "./orders.js";
import { appendLedger } from "../core/ledger.js";

const ROLES = ["buyer", "seller", "agent", "driver", "admin"];

export function banUser(state, { userId, banned = true, actorId = "u-admin" }) {
  const u = state.users[userId];
  if (!u) throw new Error("unknown user: " + userId);
  if (u.role === "admin" && banned) throw new Error("cannot ban an admin");
  u.banned = banned !== false;
  audit(state, { actorId, action: u.banned ? "user_banned" : "user_unbanned", detail: userId });
  return u;
}

export function setRole(state, { userId, role, actorId = "u-admin" }) {
  if (!ROLES.includes(role)) throw new Error("unknown role: " + role);
  const u = state.users[userId];
  if (!u) throw new Error("unknown user: " + userId);
  const old = u.role;
  u.role = role;
  if (role === "seller" && !u.sellerStatus) u.sellerStatus = "approved";
  audit(state, { actorId, action: "user_role_changed", detail: `${userId}: ${old} -> ${role}` });
  return u;
}

export function verifySeller(state, { sellerId, verified = true, actorId = "u-admin" }) {
  const u = state.users[sellerId];
  if (!u || u.role !== "seller") throw new Error("unknown seller: " + sellerId);
  u.verified = verified !== false;
  audit(state, { actorId, action: u.verified ? "seller_verified" : "seller_unverified", detail: sellerId });
  return u;
}

export function setSellerStatus(state, { sellerId, status, actorId = "u-admin" }) {
  if (!["approved", "suspended", "pending"].includes(status)) throw new Error("status must be approved, suspended or pending");
  const u = state.users[sellerId];
  if (!u || u.role !== "seller") throw new Error("unknown seller: " + sellerId);
  u.sellerStatus = status;
  audit(state, { actorId, action: "seller_status_" + status, detail: sellerId });
  return u;
}

export function hideListing(state, { listingId, hidden = true, actorId = "u-admin" }) {
  const l = state.listings[listingId];
  if (!l) throw new Error("unknown listing: " + listingId);
  if (hidden) {
    if (l.status !== "active") throw new Error("only active listings can be hidden");
    l.status = "hidden";
  } else {
    if (l.status !== "hidden") throw new Error("listing is not hidden");
    l.status = "active";
    l.expiresAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString(); // re-arm the TTL
  }
  l.version = (l.version || 1) + 1;
  audit(state, { actorId, action: hidden ? "listing_hidden" : "listing_restored", detail: listingId });
  return l;
}

export function setPlan(state, { sellerId, plan, actorId = "u-admin" }) {
  if (!["free", "boost"].includes(plan)) throw new Error("plan must be free or boost");
  const u = state.users[sellerId];
  if (!u || u.role !== "seller") throw new Error("unknown seller: " + sellerId);
  u.plan = plan;
  audit(state, { actorId, action: "seller_plan_changed", detail: `${sellerId}: ${plan}` });
  return u;
}

export function assignAgent(state, { agentId, vendorId, actorId = "u-admin" }) {
  const a = state.users[agentId];
  if (!a || (a.role !== "agent" && a.role !== "admin")) throw new Error("unknown agent: " + agentId);
  const v = state.users[vendorId];
  if (!v || v.role !== "seller") throw new Error("on-behalf-of target must be a seller");
  a.agentFor = vendorId;
  audit(state, { actorId, action: "agent_assigned", detail: `${agentId} -> ${vendorId}` });
  return a;
}

// ── Disputes ──────────────────────────────────────────────────────────────
// Either trade party can open a dispute on a paid/dispatched/delivered order; the
// operator resolves it (refund path reuses the audited refund transition + ledger).
export function openDispute(state, { orderId, actorId, reason }) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  if (![o.buyerId, o.sellerId].includes(actorId)) throw new Error("only trade parties can open a dispute");
  if (!["paid", "dispatched", "delivered", "rated", "awaiting_pickup"].includes(o.status)) throw new Error("order is not disputable in status " + o.status);
  if (o.dispute && o.dispute.status === "open") throw new Error("a dispute is already open on " + orderId);
  if (!reason || String(reason).trim().length < 3) throw new Error("a short reason is required");
  o.dispute = {
    openedBy: actorId,
    reason: String(reason).trim().slice(0, 300),
    status: "open",
    openedAt: new Date().toISOString(),
  };
  audit(state, { actorId, action: "dispute_opened", detail: `${orderId}: ${o.dispute.reason}` });
  return o.dispute;
}

export function listDisputes(state, { status = null, mine = null } = {}) {
  return Object.values(state.orders)
    .filter((o) => o.dispute)
    .filter((o) => (status ? o.dispute.status === status : true))
    .filter((o) => (mine ? o.buyerId === mine || o.sellerId === mine : true))
    .sort((a, b) => (a.dispute.openedAt < b.dispute.openedAt ? 1 : -1))
    .map((o) => ({
      orderId: o.id,
      status: o.status,
      totalBirr: o.totalBirr,
      buyer: (state.users[o.buyerId] || {}).name || o.buyerId,
      seller: (state.users[o.sellerId] || {}).name || o.sellerId,
      product: o.productCode,
      ...o.dispute,
    }));
}

export async function resolveDispute(state, env, { orderId, resolution, note = "", actorId = "u-admin" }) {
  const o = state.orders[orderId];
  if (!o || !o.dispute) throw new Error("no dispute on " + orderId);
  if (o.dispute.status !== "open") throw new Error("dispute already " + o.dispute.status);
  if (!["refund", "dismiss"].includes(resolution)) throw new Error("resolution must be refund or dismiss");
  if (resolution === "refund") {
    if (!["paid", "dispatched", "delivered", "rated"].includes(o.status)) {
      throw new Error("order in status " + o.status + " cannot be refunded");
    }
    transition(state, orderId, "refunded", actorId);
    await appendLedger(state, {
      userId: o.buyerId,
      orderId: o.id,
      type: "refund",
      amount: o.totalBirr,
      payload: { dispute: true, note },
    });
  }
  o.dispute.status = "resolved_" + resolution;
  o.dispute.resolvedBy = actorId;
  o.dispute.resolvedAt = new Date().toISOString();
  o.dispute.resolutionNote = String(note).slice(0, 300);
  audit(state, { actorId, action: "dispute_resolved", detail: `${orderId}: ${resolution}` });
  return o.dispute;
}

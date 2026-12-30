// Two-sided ratings: after DELIVERED, both parties rate (1-5); when both have rated,
// the order closes as RATED. Averages show on seller profiles in the catalog.

import { audit } from "../core/store.js";
import { transition } from "./orders.js";

export function rate(state, { orderId, authorId, rating, comment = null }) {
  const o = state.orders[orderId];
  if (!o) throw new Error("order not found: " + orderId);
  if (!["delivered", "rated"].includes(o.status)) throw new Error("order is not rateable yet: " + orderId + " (" + o.status + ")");
  if (![o.buyerId, o.sellerId].includes(authorId)) throw new Error("only trade parties can rate");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("rating must be 1-5");

  const existing = state.reviews.find((r) => r.orderId === orderId && r.authorId === authorId);
  if (existing) throw new Error("already rated by " + authorId);

  const targetId = authorId === o.buyerId ? o.sellerId : o.buyerId;
  state.reviews.push({ orderId, authorId, targetId, rating, comment, ts: new Date().toISOString() });
  audit(state, { actorId: authorId, action: "rating_given", detail: `${orderId}: ${rating} -> ${targetId}` });

  const both = [o.buyerId, o.sellerId].every((p) => state.reviews.some((r) => r.orderId === orderId && r.authorId === p));
  if (both && o.status === "delivered") transition(state, orderId, "rated", "system");
  return state.reviews[state.reviews.length - 1];
}

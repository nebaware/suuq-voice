// Pooled bajaj delivery: one trip can bundle several nearby orders (the operator console
// bundles by zone). Drivers confirm pickup and drop-off inside the bot (FR-10/FR-11).

import { seqNext, audit } from "../core/store.js";
import { transition, TRANSITIONS } from "./orders.js";
import { appendLedger } from "../core/ledger.js";
import { confirmCash, issueReceipt } from "./receipts.js";

const FEE_PER_LEG = 15; // demo fee in birr per order leg - validate with driver associations in pilot

export function dispatchTrip(state, { orderIds, driverId, actorId }) {
  if (!orderIds.length) throw new Error("no orders to dispatch");
  const driver = state.users[driverId];
  if (!driver || (driver.role !== "driver" && driver.role !== "admin")) {
    throw new Error("dispatch target must be a driver: " + driverId);
  }
  const first = state.orders[orderIds[0]];
  if (!first) throw new Error("order not found: " + orderIds[0]);
  const listing = state.listings[first.listingId];

  const tripId = seqNext(state, "trip", "TRP");
  const trip = {
    id: tripId,
    driverId,
    orderIds: [...orderIds],
    pickupZone: listing ? listing.location : "ashewa",
    dropZone: "Dire Dawa - buyer location",
    feeBirr: FEE_PER_LEG * orderIds.length,
    status: "dispatched",
    createdAt: new Date().toISOString(),
  };
  state.deliveries[tripId] = trip;
  for (const oid of orderIds) {
    const o = state.orders[oid];
    if (!["paid", "awaiting_pickup"].includes(o.status)) {
      throw new Error(`order ${oid} is not dispatchable (${o.status})`);
    }
    transition(state, oid, "dispatched", actorId);
  }
  audit(state, { actorId, action: "trip_dispatched", detail: `${tripId}: ${orderIds.join(",")} by ${driverId}` });
  return trip;
}

export async function driverUpdate(state, { tripId, action, actorId }) {
  const trip = state.deliveries[tripId];
  if (!trip) throw new Error("trip not found: " + tripId);
  const driver = state.users[trip.driverId];
  if (actorId !== trip.driverId && driver?.role !== "admin") {
    throw new Error("only the assigned driver can update the trip");
  }
  if (action === "picked_up") {
    if (trip.status !== "dispatched") throw new Error("trip is not awaiting pickup");
    trip.status = "picked_up";
    audit(state, { actorId, action: "trip_picked_up", detail: tripId });
    return { trip, results: [] };
  }
  if (action === "delivered") {
    if (trip.status !== "picked_up") throw new Error("trip must be picked up before delivery");
    trip.status = "delivered";
    const results = [];
    for (const oid of trip.orderIds) {
      const o = state.orders[oid];
      transition(state, oid, "delivered", actorId);
      await appendLedger(state, {
        userId: o.sellerId,
        orderId: oid,
        type: "delivery_fee",
        amount: FEE_PER_LEG,
        payload: { tripId, driverId: trip.driverId },
      });
      // Cash orders: the receipt exists from reservation only as a placeholder is FALSE here -
      // cash receipts are issued and marked confirmed ONLY at delivery (payment truth rule).
      if (o.method === "cash") {
        const receipt = (state.receiptsByOrder || {})[oid]
          ? state.receipts[state.receiptsByOrder[oid]]
          : issueReceipt(state, { order: o, method: "cash" });
        confirmCash(state, { orderId: oid, actorId });
        results.push({ orderId: oid, receipt: receipt.serial });
      } else {
        results.push({ orderId: oid, receipt: (state.receiptsByOrder || {})[oid] || null });
      }
    }
    audit(state, { actorId, action: "trip_delivered", detail: tripId });
    return { trip, results };
  }
  throw new Error("unknown trip action: " + action);
}

export { TRANSITIONS };

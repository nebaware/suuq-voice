// Local sale history is retained after sync so conflicts can be reviewed.
export const saleStatus = (event) => event.status || "pending";

export const pendingSales = (queue) => queue.filter((event) => saleStatus(event) === "pending");

export function localRemaining(listing, queue) {
  const reserved = pendingSales(queue)
    .filter((event) => event.listingId === listing.id)
    .reduce((total, event) => total + event.delta, 0);
  return Math.max(0, (listing.remaining ?? listing.quantity ?? 0) - reserved);
}

// The server increments a listing version for each accepted event. Preserve
// insertion order when several sales for the same listing are queued offline.
export function makeSale(listing, quantity, queue, { stale = false } = {}) {
  const available = localRemaining(listing, queue);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > available) {
    throw new Error("Choose a whole quantity within the local stock.");
  }
  const version = pendingSales(queue)
    .filter((event) => event.listingId === listing.id)
    .reduce((expected, event) => event.baseVersion === expected ? expected + 1 : expected, listing.version || 1);
  return {
    eventId: "ev-" + crypto.randomUUID(),
    listingId: listing.id,
    delta: quantity,
    baseVersion: stale ? 999999 : version,
    status: "pending",
    ts: Date.now(),
  };
}

export function markReentered(queue, originalId, replacement) {
  const original = queue.find((event) => event.eventId === originalId);
  if (!original || saleStatus(original) !== "conflict" || original.listingId !== replacement.listingId) {
    throw new Error("This conflict is no longer available for re-entry.");
  }
  return [...queue.map((event) => event.eventId === originalId
    ? { ...event, status: "reentered", replacementId: replacement.eventId }
    : event), replacement];
}

export function applySyncResults(queue, results) {
  const byId = new Map(results.map((result) => [result.eventId, result]));
  return queue.map((event) => {
    const result = byId.get(event.eventId);
    if (!result || saleStatus(event) !== "pending") return event;
    if (result.status === "applied" || (result.status === "duplicate" && result.previous === "applied")) {
      return { ...event, status: "applied" };
    }
    if (result.status === "conflict" || (result.status === "duplicate" && result.previous === "conflict")) {
      return {
        ...event,
        status: "conflict",
        serverVersion: result.server?.version ?? event.serverVersion,
        serverRemaining: result.server?.remaining ?? event.serverRemaining,
        reason: result.reason || event.reason,
      };
    }
    return { ...event, status: "error", reason: result.reason || result.status };
  });
}

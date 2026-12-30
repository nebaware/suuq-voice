// Local sale history is retained after sync so conflicts can be reviewed.
export const saleStatus = (event) => event.status || "pending";

export const pendingSales = (queue) => queue.filter((event) => saleStatus(event) === "pending");

export function localRemaining(listing, queue) {
  const reserved = pendingSales(queue)
    .filter((event) => event.listingId === listing.id)
    .reduce((total, event) => total + event.delta, 0);
  return Math.max(0, (listing.remaining ?? listing.quantity ?? 0) - reserved);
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

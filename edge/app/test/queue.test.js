import test from "node:test";
import assert from "node:assert/strict";
import { applySyncResults, localRemaining, pendingSales } from "../src/queue.js";

const sale = (id, delta = 1) => ({ eventId: id, listingId: "L1", delta, baseVersion: 2 });

test("only pending sales reduce local stock", () => {
  const queue = [sale("a", 2), { ...sale("b", 3), status: "applied" }, { ...sale("c"), status: "conflict" }];
  assert.equal(localRemaining({ id: "L1", remaining: 8 }, queue), 6);
  assert.deepEqual(pendingSales(queue).map((event) => event.eventId), ["a"]);
});

test("sync retains conflicts and errors for review and preserves unsent sales", () => {
  const queue = [sale("a"), sale("b"), sale("c"), sale("d")];
  const next = applySyncResults(queue, [
    { eventId: "a", status: "applied" },
    { eventId: "b", status: "conflict", server: { version: 4, remaining: 7 } },
    { eventId: "c", status: "error", reason: "listing not found" },
  ]);
  assert.deepEqual(next.map((event) => event.status || "pending"), ["applied", "conflict", "error", "pending"]);
  assert.equal(next[1].serverVersion, 4);
  assert.equal(next[1].serverRemaining, 7);
  assert.equal(next[2].reason, "listing not found");
  assert.equal(queue[0].status, undefined);
});

test("a duplicate preserves the server's previous outcome", () => {
  const next = applySyncResults([sale("a"), sale("b")], [
    { eventId: "a", status: "duplicate", previous: "applied" },
    { eventId: "b", status: "duplicate", previous: "conflict" },
  ]);
  assert.deepEqual(next.map((event) => event.status), ["applied", "conflict"]);
});

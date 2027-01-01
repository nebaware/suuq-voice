import test from "node:test";
import assert from "node:assert/strict";
import { applySyncResults, localRemaining, pendingSales, makeSale, markReentered, syncPendingSales } from "../src/queue.js";
import { webcrypto } from "node:crypto";

globalThis.crypto ??= webcrypto;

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

test("offline sales reserve stock and advance the expected version in order", () => {
  const listing = { id: "L1", version: 3, remaining: 5 };
  const first = makeSale(listing, 2, []);
  const second = makeSale(listing, 3, [first]);
  assert.equal(first.baseVersion, 3);
  assert.equal(second.baseVersion, 4);
  assert.notEqual(first.eventId, second.eventId);
  assert.equal(localRemaining(listing, [first, second]), 0);
  assert.throws(() => makeSale(listing, 1, [first, second]));
  assert.throws(() => makeSale(listing, 0.5, []));
});

test("re-entry retains the conflict and queues a new ID against fresh stock", () => {
  const original = { ...sale("original"), status: "conflict" };
  const replacement = makeSale({ id: "L1", version: 6, remaining: 7 }, 2, [original]);
  const next = markReentered([original], original.eventId, replacement);
  assert.equal(next[0].status, "reentered");
  assert.equal(next[0].replacementId, replacement.eventId);
  assert.equal(next[1].baseVersion, 6);
  assert.notEqual(next[0].eventId, next[1].eventId);
  assert.throws(() => markReentered(next, original.eventId, replacement));
});

test("a deliberately stale demo sale does not poison later version predictions", () => {
  const listing = { id: "L1", version: 3, remaining: 5 };
  const stale = makeSale(listing, 1, [], { stale: true });
  const next = makeSale(listing, 1, [stale]);
  assert.equal(stale.baseVersion, 999999);
  assert.equal(next.baseVersion, 3);
});

test("a conflict blocks later projected versions for the same listing", async () => {
  const sent = [];
  const events = [sale("a"), { ...sale("b"), baseVersion: 3 }, { ...sale("c"), listingId: "L2" }];
  const results = await syncPendingSales(events, async (batch) => {
    sent.push(batch.map((event) => event.eventId));
    return batch.map((event) => ({ eventId: event.eventId, status: event.eventId === "a" ? "conflict" : "applied" }));
  });
  assert.deepEqual(sent, [["a", "c"]]);
  assert.equal(results.find((result) => result.eventId === "b").status, "conflict");
});

test("successful retries advance each listing in order", async () => {
  const sent = [];
  await syncPendingSales([sale("a"), { ...sale("b"), baseVersion: 3 }], async (batch) => {
    sent.push(batch.map((event) => event.eventId));
    return batch.map((event) => ({ eventId: event.eventId, status: "duplicate", previous: "applied" }));
  });
  assert.deepEqual(sent, [["a"], ["b"]]);
});

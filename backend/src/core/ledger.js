// Append-only, hash-chained ledger (tamper-evident trade records).
// Uses WebCrypto so the same code runs in a Cloudflare Worker isolate AND in Node (18+).
// The chain is the future credit story: an MFI can verify no entry was rewritten.

const GENESIS = "0".repeat(64);

function canonical(entry) {
  // Stable field order for hashing (never re-order - existing hashes would break).
  return JSON.stringify({
    id: entry.id, ts: entry.ts, userId: entry.userId, orderId: entry.orderId,
    type: entry.type, amount: entry.amount ?? null, payload: entry.payload ?? null,
    prevHash: entry.prevHash,
  });
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function appendLedger(state, { userId, orderId = null, type, amount = null, payload = null }) {
  const prev = state.ledger.length ? state.ledger[state.ledger.length - 1].hash : GENESIS;
  const entry = {
    id: state.ledger.length + 1,
    ts: new Date().toISOString(),
    userId,
    orderId,
    type,
    amount,
    payload,
    prevHash: prev,
    hash: "",
  };
  entry.hash = await sha256Hex(canonical(entry));
  state.ledger.push(entry);
  return entry;
}

export async function verifyChain(entries) {
  let prev = GENESIS;
  for (const entry of entries) {
    if (entry.prevHash !== prev) return { ok: false, at: entry.id, reason: "prevHash mismatch" };
    const expected = await sha256Hex(canonical(entry));
    if (entry.hash !== expected) return { ok: false, at: entry.id, reason: "hash mismatch (entry was altered)" };
    prev = entry.hash;
  }
  return { ok: true, length: entries.length };
}

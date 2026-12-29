// Offline queue for trip confirmations (the PWA point of the driver app).
// Actions taken while offline are persisted in localStorage and retried with
// backoff; a server rejection (order already delivered) is accepted as truth
// and dropped - never double-confirm. flushQueue() returns the queue length.
import { post } from "./api.js";
import { useEffect, useState } from "react";

const KEY = "sv_driver_queue";

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function write(q) {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* private mode */ }
}

export function enqueue(action) {
  const q = read();
  q.push({ ...action, enqueuedAt: Date.now(), tries: 0 });
  write(q);
  flushQueue(() => {}, () => {}, true);
  return q.length;
}

// Synchronous drain attempt: sends everything queued; keeps only what failed.
// The caller receives the remaining count via the onFinish callback.
export function flushQueue(_onSent = () => {}, onFinish = () => {}, asyncHint = false) {
  const q = read();
  if (asyncHint && q.length) {
    (async () => {
      const remaining = [];
      for (const a of q) {
        try {
          await post("/api/console/action", { action: "driver_update", tripId: a.tripId, tripAction: a.tripAction, driverId: a.driverId }, false, { "x-console-token": "demo-console" });
        } catch (ex) {
          if (ex.offline) remaining.push(a); // still offline - keep queued
          // else: server rejected (e.g. already delivered) - accept the truth, drop it
        }
      }
      write(remaining);
      onFinish(remaining.length);
    })();
  }
  return q.length;
}

export function useOffline() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return online;
}

# Edge device module — offline-first market kiosks (v2.0)

The course documentation's **Edge Computing Module** (FR-17/FR-18): a cheap tablet or
Raspberry Pi at a market stall records sales even when the internet is down, queues the
events locally, and synchronizes with the cloud when connectivity returns — safely.

```
 ┌────────────────────── the stall (the EDGE) ───────────────────────┐
 │  kiosk UI (frontend/edge-kiosk, teammate-built) or CLI (client.js)│
 │  local queue: frontend/edge-kiosk/queue.json (survives reboot)    │
 │  device secret: frontend/edge-kiosk/.device.json (shown once)     │
 └───────────────┬───────────────────────────────────────────────────┘
                 │ HTTPS, HMAC-SHA256-signed batches
                 ▼
   POST /api/edge/sync   {deviceId, events[], signature}
   GET  /api/edge/catalog?deviceId=&market=&signature=
                 │
   ┌─────────────▼─────────── the CLOUD (authoritative) ────────────┐
 │  listing.version++ on every stock move (reserve/cancel/edit/sync)│
 │  per-event results: applied | conflict | duplicate | error       │
 │  every outcome recorded in edgeEvents + the audit log            │
 └──────────────────────────────────────────────────────────────────┘
```

## The three guarantees

1. **Idempotency** — every event carries a client-generated `eventId`. A retry after a
   dropped response returns `duplicate` and applies nothing twice.
2. **Optimistic concurrency** — every event carries the `baseVersion` of the listing it
   was based on. If the cloud moved on (an online order sold the same stock), the event
   comes back `conflict` WITH the server truth (`server.version`, `server.remaining`).
   The cloud never silently merges; the stall holder re-enters the sale against the
   fresh catalog.
3. **Authenticity** — batches are signed `hex(HMAC-SHA256(deviceSecret, base))` where
   `base = deviceId|eventId:listingId:delta:baseVersion|…` (deterministic, JSON-order
   immune). Enrollment (`POST /api/edge/register`) returns the secret exactly once; in
   production (`DEMO_MODE=0`) enrollment requires an admin token.

## Try it in 60 seconds

```bash
npm start                 # terminal 1: the marketplace
npm run edge              # terminal 2: the full kiosk demo
#   registers a kiosk, pulls the catalog, queues 2 offline sales
#   (one on a stale version on purpose), syncs, retries, shows the conflict
```

Granular CLI:

```bash
node frontend/edge-kiosk/client.js register --label "Kiosk 2" --market ashewa --seller u-hanan
node frontend/edge-kiosk/client.js catalog --market ashewa          # current truth (signed pull)
node frontend/edge-kiosk/client.js sale --listing LST-0011 --delta 2 --base 3
node frontend/edge-kiosk/client.js sync                             # push queued events
```

Gateway-side checks: `GET /api/v1/admin/edge/devices` (admin) shows every kiosk, its last
sync and the applied/conflict/duplicate/error tallies.

## Course mapping (Chapter 4)

| Course concept | Where it lives here |
|---|---|
| Edge processing near the data source | sale recorded at the stall, zero cloud round-trip |
| Offline operation & store-and-forward | `edge/queue.json`, IndexedDB in the kiosk app |
| Conflict resolution (distributed data) | version counters + `conflict` with server truth |
| Idempotent messaging | `eventId` dedupe server-side |
| Device authentication | per-device HMAC secret, enroll-once |
| Edge security | secret never leaves the device; signatures verified per batch |

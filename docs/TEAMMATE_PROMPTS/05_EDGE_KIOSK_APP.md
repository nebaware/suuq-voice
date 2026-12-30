# TEAMMATE PROMPT 05 — EDGE KIOSK APP (`frontend/edge-kiosk/`)

> Paste this whole file into your AI coding agent (or use it as your own brief).
> It assumes the repo is cloned and `npm start` runs the API on http://localhost:3000.
> READ `docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md` FIRST — it is binding.

## Your mission

Build the **market kiosk application** — the on-device UI of Suuq Voice's Edge Computing
Module (the course documentation's "edge device": a cheap Android tablet or Raspberry Pi
at a stall that keeps recording sales when the internet drops). The sync engine and a
CLI reference client already exist (`frontend/edge-kiosk/client.js`, `docs/EDGE_DEVICE.md`,
`backend/src/services/edge.js`, tested in `backend/test/edge.test.js`). You wrap that engine in a
**local-first kiosk UI** and demonstrate the offline/online/conflict story beautifully —
this is the single most course-relevant component of the whole project.

## Stack & folder

- React 18 + Vite as a **local app served by the kiosk itself** (the tablet runs
  `node frontend/edge-kiosk/server.js` serving the UI + embedding the sync engine), Modular CSS.
  Alternatively a static build + the existing CLI in a terminal — but the integrated
  local server is the better demo. Folder: `frontend/edge-kiosk/`.
- Reuse `frontend/edge-kiosk/client.js` logic by importing it (export what you need) — do NOT fork the
  signing/sync code; the HMAC scheme must stay identical to `backend/src/services/edge.js`.

## How the sync model works (know it cold)

- The kiosk enrolls once: `POST /api/edge/register {label, market, sellerId}` → device id
  + secret (stored ONLY on the device, `frontend/edge-kiosk/.device.json`, git-ignored).
- Catalog pull: `GET /api/edge/catalog?deviceId=&market=&signature=` where
  `signature = hex(HMAC-SHA256(secret, "deviceId|catalog|market"))`.
- Offline sale → local event `{eventId, listingId, delta, baseVersion}` queued in
  IndexedDB/JSON. Sync: `POST /api/edge/sync {deviceId, events, signature}` with
  `signature` over `deviceId|eventId:listingId:delta:baseVersion|…`.
- Server replies per event: **applied** (stock consumed, version bumped) · **conflict**
  (the cloud moved on — server truth returned; NEVER auto-overwrite, surface it) ·
  **duplicate** (retry — idempotent) · **error**.
- The cloud is authoritative. The kiosk is the resilient edge.

## Screens

1. **Enrollment** — first run: pick market (ashewa/taiwan/kefira), seller (the stall
   owner), label → shows the device id + "keep the tablet safe" note.
2. **Sell screen (the daily driver)** — big tiles of the stall's catalog (from the last
   successful pull + local cache): tap "Teff −1kg", quantity stepper, offline works
   (queue grows), big **SYNC** button with status (pending N / syncing… / done ✓ /
   ⚠ 1 conflict).
3. **Queue view** — every local event with status (pending / applied / conflict / error),
   conflicts highlighted with the server's version + remaining and a "re-enter sale"
   flow that re-bases on the fresh catalog (pull, then queue a corrected event with a
   NEW eventId).
4. **Catalog view** — current truth: product, price, remaining, **version** (v3) and
   last-sync time; pull-to-refresh; stale indicator when > N hours since last sync.
5. **Connectivity theater (the demo)** — a visible ONLINE/OFFLINE toggle (airplane-mode
   simulation): go offline, sell 3 items, watch the queue, come back online, watch the
   sync light up, force one stale-baseVersion event to show the conflict flow. This is
   the 90-second demo that wins the serverless-and-edge course presentation.

## Non-negotiables

- Local-first: every action works offline instantly; sync is a background concern.
- Never store the device secret anywhere user-visible; never commit `.device.json`.
- Amharic + English at minimum for the kiosk UI (the stall holder's language), all four
  if cheap.
- No auto-resolution of conflicts — the human decides; the UI explains exactly what
  happened ("Cloud says 26kg left at v5; you recorded a sale against v4").

## Acceptance checklist

- [ ] Enrollment → sell offline → sync online works against `npm start`.
- [ ] Conflict flow demonstrable and recoverable (re-enter sale with fresh baseVersion).
- [ ] Duplicate push (click SYNC twice fast) is harmless — idempotency visible.
- [ ] Works on a 7" tablet viewport; big touch targets; readable in sunlight (contrast).
- [ ] README + demo script mirroring `npm run edge` (the CLI) but with UI.
- [ ] `npm test` still green (don't break the existing edge tests; add yours if useful).

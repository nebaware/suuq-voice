# TEAMMATE PROMPT 04 — DRIVER APP, PWA (`frontend/driver-app/`)

> Paste this whole file into your AI coding agent (or use it as your own brief).
> It assumes the repo is cloned and `npm start` runs the API on http://localhost:3000.
> READ `docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md` FIRST — it is binding.

## Your mission

Build the **bajaj driver app** as an installable **PWA**: pooled delivery trips with
pickup and drop-off confirmations. Phase-2 of the roadmap ("Driver app with route
optimization") starts here with the core loop; route optimization itself is explicitly
out of scope for now (mark the map panel "coming with Phase 2").

Delivery today works like this (all already implemented, tested and exposed):
the operator bundles paid orders into a **trip**; the driver confirms pickup and
delivery; buyers and sellers get notified; ratings fire after delivery. Your app is the
driver's window onto that loop.

## Stack & folder

- React 18 + Vite, Modular CSS, **PWA** (manifest + service worker — offline shell,
  queue-and-retry for confirmations). Folder: `frontend/driver-app/`.
- Dev proxy `/api` → `http://localhost:3000`.

## What the API gives you today

- `GET /api/v1/driver/trips` (Bearer, driver role; admins see all) — the dedicated trips
  endpoint, shipped in v2.2. A live pooled trip (`TRP-…`) is seeded on first boot.
- `GET /api/v1/orders?status=dispatched` (Bearer, any role) — orders on trips.
- `GET /api/console` HTML console + `POST /api/console/action` (header `x-console-token`)
  with `dispatch {orderIds, driverId}` and `driver_update {tripId, tripAction:
  "picked_up"|"delivered"}` — this is the current trip API. **Use it, don't invent one.**
- Demo token: `demo-console` (CONSOLE_TOKEN env). Driver identity: log in via
  `/api/v1/auth/login` (driver accounts exist in seed: ask the operator, or register and
  have the operator promote you with `POST /api/v1/admin/users/{id}/role {role:"driver"}`).
- Notify flow: after `delivered`, buyers get the rating keyboard in Telegram — your app
  just reports the truth; notifications are the backend's job.

## Screens

1. **Login** (phone + password) → role gate (driver/admin).
2. **My trips** — trips I'm on: call `GET /api/v1/driver/trips` directly (no workaround
   needed since v2.2). Trip card: trip id, orders (product, qty, market, buyer name, total), fee.
3. **Trip detail / run sheet** — ordered stops (one order = one stop; markets group
   naturally: ashewa → kefira → taiwan), per-stop actions:
   - **Picked up** → `driver_update {tripAction:"picked_up"}`
   - **Delivered** → `driver_update {tripAction:"delivered"}` → mark the stop green;
     show the receipt serial per delivered order.
   - Cash orders: show "collect 195 ETB cash" badge (the seller cash-confirms separately).
4. **Offline queue** (the PWA point): actions taken offline queue in IndexedDB and retry
   with a visible "syncing… / synced ✓" banner. If the backend rejects (order already
   delivered), accept the server truth and move on — never double-confirm.
5. **Earnings summary** (client-side derivation from delivered orders on my trips; label
   it "trip history" — no invented fee math beyond what trips carry: `feeBirr`).

## Non-negotiables

- Big touch targets, one-hand use, high contrast — this app is used on a moving bajaj.
- 4 languages incl. Ge'ez script rendering; ETB formatting.
- PWA installable (manifest, icons, offline shell). No map SDK required — a simple
   market-ordered list beats a fake map. If you add a map, it must work offline (static
   tiles) or degrade to the list.

## Acceptance checklist

- [ ] Login → trips → picked_up → delivered loop works end-to-end against the API
      (create a trip via the operator console or `POST /api/console/action`).
- [ ] Offline queue survives a page reload and syncs.
- [ ] Order status changes are visible (order goes `dispatched → delivered`).
- [ ] README + 3-min demo script (operator dispatches → driver runs the trip).
- [ ] File issues for any ADDITIONAL driver endpoints you need, with exact
      request/response shapes — the owner ships backend changes from issues
      (`GET /api/v1/driver/trips` itself is already live).

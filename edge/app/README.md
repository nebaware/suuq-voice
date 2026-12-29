# Suuq Voice - Stall Kiosk (owner-side skeleton, v2.2)

A **running starting point** for the team component described in
`docs/TEAMMATE_PROMPTS/05_EDGE_KIOSK_APP.md` (the full brief lives there - read it first).
The prompts are shared with the team separately as prompt files; this skeleton
implements the minimum contract so the platform runs end-to-end today.

What the skeleton already does:

- Phone + password login against the real API (`POST /api/v1/auth/login`), Bearer
  token in `localStorage`, session-expiry handling.
- Core screens wired to the **real v1 endpoints** with loading / empty / error states.
- Brand design tokens (Suuq purple #7c3aec), 4-language switcher (en complete;
  am/orm/som pilot strings, extend per the prompt).
- Same-origin relative URLs: `npm start` serves the built app at `/kiosk`
  (Node adapter + Workers static assets), `npm run dev` proxies to :3000.

## Run it

```bash
npm start            # repo root - API on :3000 (auto-seeds demo data)
cd /home/z/my-project/suuq-voice/edge/app
npm install
npm run dev          # vite dev server on :5177 with API proxy
# or build for the integrated origin:
npm run build        # then open http://localhost:3000/kiosk
```

## Demo logins (password demo1234)



## Your job (per the prompt)

The skeleton covers the minimum contract; your prompt lists the full screen set,
acceptance criteria and non-negotiables. Extend this base, keep the API contract
unchanged, and open a PR from `feat/app-<yourname>`.

## Edge behavior (the point of this component)

- Enrollment: `POST /api/edge/register` returns the device secret **once** - it is
  kept in the device's localStorage (production: secure storage).
- Catalog: `GET /api/edge/catalog` is HMAC-signed per device; the last copy is cached
  in localStorage so the stall keeps selling with no internet.
- Sales: recorded as events `{eventId, listingId, delta, baseVersion}` in a local
  queue; sync pushes them as one signed batch (`POST /api/edge/sync`).
- Conflicts: a stale `baseVersion` is rejected by the server with the cloud truth -
  the UI surfaces it and never silently overwrites. Idempotent `eventId`s make
  retries safe after a dropped response.
- The Node CLI twin lives at `edge/client.js` (same protocol, scriptable demo):
  `npm run edge`.

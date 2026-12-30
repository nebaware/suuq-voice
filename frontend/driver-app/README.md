# Suuq Voice - Driver (owner-side skeleton, v2.2)

A **running starting point** for the team component described in
`docs/TEAMMATE_PROMPTS/04_DRIVER_PWA.md` (the full brief lives there - read it first).
The prompts are shared with the team separately as prompt files; this skeleton
implements the minimum contract so the platform runs end-to-end today.

What the skeleton already does:

- Phone + password login against the real API (`POST /api/v1/auth/login`), Bearer
  token in `localStorage`, session-expiry handling.
- Core screens wired to the **real v1 endpoints** with loading / empty / error states.
- Brand design tokens (Suuq purple #7c3aec), 4-language switcher (en complete;
  am/orm/som pilot strings, extend per the prompt).
- Same-origin relative URLs: `npm start` serves the built app at `/driver`
  (Node adapter + Workers static assets), `npm run dev` proxies to :3000.

## Run it

```bash
npm start            # repo root - API on :3000 (auto-seeds demo data)
cd /home/z/my-project/suuq-voice/web/driver-app
npm install
npm run dev          # vite dev server on :5176 with API proxy
# or build for the integrated origin:
npm run build        # then open http://localhost:3000/driver
```

## Demo logins (password demo1234)

+251911000014 (Tesfaye, bajaj driver) | +251911000005 (Abebe)

## Your job (per the prompt)

The skeleton covers the minimum contract; your prompt lists the full screen set,
acceptance criteria and non-negotiables. Extend this base, keep the API contract
unchanged, and open a PR from `feat/app-<yourname>`.

## Note on trip actions

`GET /api/v1/driver/trips` (Bearer) is the driver-scoped trip list added in v2.2.
Confirmations still go through the console action API (`POST /api/console/action`,
header `x-console-token: demo-console` in demo) exactly as the prompt describes.
In production, set a real `CONSOLE_TOKEN` secret and proxy confirmations through
a driver-scoped endpoint (file an issue before changing `src/`).

## PWA

- `public/manifest.webmanifest` + `public/sw.js` (offline shell for `/driver/*`).
- Install: browser menu → "Install app" once served from the built origin.
- Offline queue: `src/offline.js` persists unsent confirmations in localStorage
  and retries on reconnect; server rejections are accepted as truth.

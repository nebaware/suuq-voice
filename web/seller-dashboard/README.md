# Suuq Voice - Seller Center (owner-side skeleton, v2.2)

A **running starting point** for the team component described in
`docs/TEAMMATE_PROMPTS/02_SELLER_DASHBOARD.md` (the full brief lives there - read it first).
The prompts are shared with the team separately as prompt files; this skeleton
implements the minimum contract so the platform runs end-to-end today.

What the skeleton already does:

- Phone + password login against the real API (`POST /api/v1/auth/login`), Bearer
  token in `localStorage`, session-expiry handling.
- Core screens wired to the **real v1 endpoints** with loading / empty / error states.
- Brand design tokens (Suuq purple #7c3aec), 4-language switcher (en complete;
  am/orm/som pilot strings, extend per the prompt).
- Same-origin relative URLs: `npm start` serves the built app at `/seller`
  (Node adapter + Workers static assets), `npm run dev` proxies to :3000.

## Run it

```bash
npm start            # repo root - API on :3000 (auto-seeds demo data)
cd /home/z/my-project/suuq-voice/web/seller-dashboard
npm install
npm run dev          # vite dev server on :5174 with API proxy
# or build for the integrated origin:
npm run build        # then open http://localhost:3000/seller
```

## Demo logins (password demo1234)

+251911000002 (Chaltu, produce) | +251911000008 (Hanan Grains, boost) | +251911000009 (Mukhtar Electronics)

## Your job (per the prompt)

The skeleton covers the minimum contract; your prompt lists the full screen set,
acceptance criteria and non-negotiables. Extend this base, keep the API contract
unchanged, and open a PR from `feat/dashboard-<yourname>`.

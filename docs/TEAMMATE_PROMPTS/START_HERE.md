# Suuq Voice — Teammate Task Pack (v3.0, 30 Dec 2026)

Six files, one per component. These briefs now LIVE IN THE REPO (`docs/TEAMMATE_PROMPTS/`)
so every collaborator reads the same version on GitHub. Paste your file (plus `00`) into
your AI coding agent.

## The v3.0 layout — two top-level folders

```
suuq-voice/
├── backend/                 ← OWNER-ONLY (API, tests, schema, wrangler)
│   ├── src/                 # the stateless serverless handler + all services
│   ├── test/                # 80 tests (npm test from the root)
│   ├── schema.sql           # D1/SQLite production schema
│   └── wrangler.toml        # Cloudflare Workers deploy config
├── frontend/                ← one folder per component owner
│   ├── customer-app/        # ★ owner's feature (complete) — read-only for teammates
│   ├── seller-dashboard/    # teammate 02
│   ├── admin-panel/         # teammate 03
│   ├── driver-app/          # teammate 04
│   └── edge-kiosk/          # teammate 05 (+ client.js reference sync client)
├── docs/                    # openapi.yaml contract · briefs · runbooks (shared, do not edit without owner)
└── scripts/                 # owner-side build/integration tooling
```

## Who owns what (never cross this line)

| # | File | Owner | Folder | Served at |
|---|---|---|---|---|
| 00 | `00_SHARED_CONTEXT.md` | **binding context — everyone reads first** | — | — |
| 01 | `01_CUSTOMER_WEB_APP.md` | **the PROJECT OWNER** (complete since v2.1 — reference implementation, read-only) | `frontend/customer-app/` | `/` |
| 02 | `02_SELLER_DASHBOARD.md` | teammate 02 | `frontend/seller-dashboard/` | `/seller` |
| 03 | `03_ADMIN_PANEL.md` | teammate 03 | `frontend/admin-panel/` | `/admin` |
| 04 | `04_DRIVER_PWA.md` | teammate 04 | `frontend/driver-app/` | `/driver` |
| 05 | `05_EDGE_KIOSK_APP.md` | teammate 05 | `frontend/edge-kiosk/` | `/kiosk` |

**Owner-only, off-limits to every teammate:** `backend/` · `frontend/customer-app/` ·
`docs/openapi.yaml` · root `package.json`, `Dockerfile`, `scripts/`. Need a backend change?
Open a GitHub Issue with the exact request/response — the owner ships it.

## Start (5 minutes)

```bash
git clone https://github.com/nebaware/suuq-voice.git && cd suuq-voice
npm start        # API on http://localhost:3000 — demo data auto-seeds
npm test         # 80 tests
```

Then open `docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md` + your numbered brief, and paste
BOTH into your AI agent (Claude, ChatGPT, Copilot, Cursor...) or follow them yourself.
Build your component: `cd frontend/<your-folder> && npm install && npm run dev`.

Demo logins — password `demo1234` for all:
admin `+251911000000` · sellers `+251911000002` (Chaltu) `+251911000008` (Hanan) `+251911000009` (Mukhtar)
· buyers `+251911000012` (Genet) `+251911000013` (Omar).

## Rules that keep the six apps mergeable

1. **Stay in your folder.** Never edit another component's folder, the `backend/`, or the
   API contract (`docs/openapi.yaml`). Need a new endpoint? Open a GitHub Issue with the
   exact request/response — do not invent a parallel backend.
2. **Branch per component:** `feat/<component>-<yourname>` → Pull Request into `main`.
   Never push to `main` directly.
3. **No fake data.** Every number on screen comes from the API. Loading skeletons, empty
   states and offline/error states are first-class — connectivity in Dire Dawa is patchy.
4. **Keep the product soul** (Section 1 of `00`): voice-first listing, four languages
   (`am`/`orm`/`som`/`en`), ETB amounts as numbers, market-agent mode, digital receipts,
   no platform-held funds.
5. **One visual language** (Section 4 of `00`): purple `#7C3AEC`-family theme from the team's
   "Mesrak Market" mockups, rebranded to Suuq Voice, Ge'ez-capable typography.

## How to hand your work back

When your dashboard is running, share your PR link (or your screen recording + the prompt
you used) in the team chat. The project owner will review and merge it, or route it back
to an AI agent with your feedback for the next iteration.

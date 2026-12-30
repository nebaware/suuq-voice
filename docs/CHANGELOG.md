# Changelog

## 3.0.0 — backend/frontend restructure + task pack in-repo (Dec 2026)

**Layout change requested by the team: two top-level folders.** Same system, same
endpoints, same 80 green tests — only paths moved:

- **`backend/`** (owner-only): `src/` (the stateless handler), `test/`, `schema.sql`,
  `wrangler.toml`. Root commands unchanged: `npm start`, `npm test`, `npm run build:web`,
  `npm run stage:static`, `npm run edge` all work from the repo root.
- **`frontend/`**: `customer-app/` (owner's feature, complete), `seller-dashboard/`,
  `admin-panel/`, `driver-app/`, and `edge/app/` → **`edge-kiosk/`** (the kiosk UI and the
  `client.js` reference sync client now live together as the device package).
- **Ownership made structural**: teammates work only inside their own
  `frontend/<component>/` folder; `backend/`, `docs/openapi.yaml`, the storefront, root
  `package.json`, `Dockerfile` and `scripts/` are owner-only (backend changes via Issues).
- **Teammate task pack regenerated** (00 shared context + briefs 01–05 + START_HERE)
  with every folder path updated, then distributed as PRIVATE per-component packages
  (each teammate gets only the shared context + their own brief; the owner's storefront
  brief is not shared). The pack is deliberately NOT committed to the repo; brief 04
  updated for the live `GET /api/v1/driver/trips` endpoint.
- Updated: Node adapter (ROOT/DIST resolution, .env path), mounts table, build/stage
  scripts, owner-side tests, Dockerfile + .dockerignore, wrangler assets path
  (`../dist-static`), README, DEPLOYMENT, SERVERLESS_EDGE, EDGE_DEVICE, DEMO, ROADMAP.

## 2.2.0 — Owner-side integration layer (Dec 2026)

**New: one origin now serves every component.** The owner built the integration glue the
six-brief team split needs, so the platform runs end-to-end from a single `npm start`:

- **Component skeletons** (React 18 + Vite, zero extra dependencies, real API, loading/
  empty/error states, brand tokens, 4-language switcher): `web/seller-dashboard/`
  (summary KPIs + revenue chart, listings with the AI voice-draft -> confirm flow, orders
  with reject/cash-confirm, sales report + CSV, trust profile), `web/admin-panel/`
  (overview KPIs, users/sellers moderation, listings, orders, disputes, daily report,
  edge devices, audit log), `web/driver-app/` (PWA: manifest + service worker, offline
  queue with retry, trip confirmations), `edge/app/` (kiosk: device enrollment, signed
  catalog cache, offline sale queue, conflict surfacing, auto-sync on reconnect).
- **Static mounts**: `src/web/mounts.js` + Node adapter serve `/seller`, `/admin`,
  `/driver`, `/kiosk` (SPA fallback per app, traversal-guarded, unit-tested). Workers
  Static Assets path: `npm run build:web && npm run stage:static` (`dist-static/`).
- **API glue**: `GET /api/v1/driver/trips` — the driver-scoped trip list the team brief
  asked for (RBAC: driver = own trips, admin = all).
- **Seeded demo trip**: a live pooled trip (paid potato + cash clothes for `u-abebe`)
  so the driver app has real content on first boot.
- Scripts: `npm run build:web`, `npm run stage:static`.
- Tests 77 -> 80 (driver-trips RBAC + mount resolver incl. traversal guard).


## 2.1.0 — Customer web storefront (Dec 2026)

**New: `web/customer-app/` — the customer-facing React storefront**, built from the team's
"Mesrak Market" purple mockups per the `01_CUSTOMER_WEB_APP.md` team brief, wired to
the real `/api/v1` (zero mock data):

- Screens: home (live category tiles, deals, trending, trust strip), faceted catalog with
  filters + paging, product detail (price-history sparkline, seller trust + badges +
  reviews, similar, qty stepper, restock alert), seller profile, client-side cart,
  checkout (telebirr sandbox / Chapa / cash on pickup; multi-item carts pay as ONE bundle
  payment), orders (state-machine timeline, receipt modal with localized `receiptText`,
  pay-now / cancel / dispute / rate), login + register (buyer/seller), profile
  (name / language / market + restock alerts), grounded assistant chat with source chips,
  and the honest "voice search (beta)" sheet (typed fallback feeds the SAME assistant
  pipeline as Telegram).
- **Four languages end to end**: full UI dictionary (`src/i18n.js`) in `en/am/orm/som`;
  `?lang=` carried in URLs and API calls; money formatted client-side (`1,250 ብር` / `1,250
  ETB`); token in `localStorage.sv_token`; guest browsing, login-gated checkout.
- Node adapter now serves the built app at `/` (same origin, relative URLs only; SPA
  fallback for storefront routes, every API/channel route untouched); v1 landing moved to
  `/about`.

**Backend fixes found while integrating (all additive, 77/77 tests green):**

- `payPage` sandbox button now embeds the HMAC signature
  (`signPaymentCallback`) — previously every sandbox "Approve payment" click failed
  signature verification (401) because the rendered form never carried a `sig`.
- Checkout URLs are relative (`/pay/<ref>`), so payment redirects work on any host
  (localhost, edge, preview) instead of a hardcoded BASE_URL.
- `/api/deals` (and other scored listings) now include `category` for correct icons.
- Assistant intents are multilingual: budget ("ከ100 ብር በታች" / "birr 100 gadii" /
  "ka yar 100 birr"), cheap-price and trusted-seller keywords in am/orm/som added —
  the suggested chips in every language now resolve to grounded answers.
- `paymentResultPage` links back to the store.

## 2.0.0 — Multi-channel platform & team integration layer (Dec 2026)

**New channels:** USSD menu engine (en/am, Africa's Talking format, `POST /api/ussd`,
simulator `/api/ussd/simulate`) and SMS command syntax (SEARCH / PRICE / ORDER / SELL /
HELP, `POST /api/sms/incoming`, dry-run outbox) — the feature-phone on-ramp.

**Web-dashboard API (`/api/v1`, OpenAPI contract `docs/openapi.yaml`):** phone+password
accounts (PBKDF2 + HMAC bearer tokens, RBAC, shared identity across bot/web); smart
multilingual fuzzy search with facets; product/seller/order DTOs in 4 languages; buyer
orders incl. bundle checkout (one telebirr session pays N orders, idempotent), cancel
with stock release, reviews, disputes; seller dashboard APIs (analytics, AI-draft
listings from text via the same extraction pipeline, price/stock edits, pause/resume,
best-before, order inbox, reject, cash-confirm, sales report + CSV); admin APIs
(overview KPIs & mixes, users/ban/roles, seller verify/suspend/plan, listing
hide/restore, disputes queue & audited refund resolution, agents, edge devices, audit).

**Trust & intelligence:** computed badges + 0-100 trust score with breakdown; price
suggestion engine (market median bands, verdicts, human-readable reasons — wired into
the bot confirmation card and the seller API); grounded AI product assistant
(price/budget/compare/trending/trust/expiry intents, cites listing ids, never invents,
`/ask` bot command + `/api/v1/assistant`).

**Edge Computing Module (FR-17/18):** offline-first kiosk inventory sync — HMAC-signed
event batches, per-event applied/conflict/duplicate/error, optimistic concurrency via
listing versions, admin device stats; reference CLI client (`npm run edge`) and
`docs/EDGE_DEVICE.md`; teammate brief for the full kiosk app.

**Foundations from the team's advanced plan:** dispute resolution, free/boost
subscription plans (badge + ranking bump), best-before expiry tagging, catalog expanded
to 7 categories / 22 products, rich seed dataset (demo web logins, paid orders with
real receipts/ledger/ratings, an open dispute, an enrolled kiosk). Teammate prompt
pack: `00_SHARED_CONTEXT.md` + 5 component briefs (shared with the team as files). Tests 36 → 71.

## 1.1.1 — deployment-ready release (Dec 2026)

Makes the running system deployable as a business, not just a demo:

- **Dockerfile + .dockerignore**: production container (node:20-alpine, healthcheck,
  `.data` volume for the durable snapshot — state outlives the container like KV outlives
  the isolate).
- **`.env.example`**: every variable documented (Telegram, Gemini, Chapa, secrets, demo
  switches); all optional — no keys still runs the full offline system.
- **Zero-dependency `.env` loader** in the Node adapter (real environment variables always
  win over the file).
- **Node adapter env pass-through** completed: `GEMINI_MODEL`, `CHAPA_PRIVATE_KEY` now
  reach the handler (the Cloudflare adapter already passes everything through).
- **`docs/DEPLOYMENT.md`**: local run, Telegram go-live (BotFather + setWebhook with
  secret_token), Cloudflare Workers step-by-step (KV, secrets, cron, D1 path, costs),
  VPS via Docker + Caddy TLS or systemd, honest payments sandbox-vs-real table
  (cash real today / Chapa real with key / telebirr requires Ethio Telecom developer
  agreement), and the business go-live checklist.

## 1.1.0 — "Complete the project" release (Dec 2026)

Upgrades the hackathon MVP to a fully running system. Zero runtime dependencies kept;
36 tests, 21-step offline demo.

### Added
- **Recommendation engine** (`src/services/recommend.js`): transparent scoring (price vs
  market median / seller rating / freshness / stock / zone) with localized reasons;
  bot commands `/foryou`, `/deals`, `/again`, catalog buttons 🔥 Deals / 🎯 For you;
  similar-listing suggestions; APIs `/api/deals`, `/api/recommendations`,
  `/api/similar/:id`, `/api/buy-again`.
- **Trending + restock alerts**: view/order counters per market:product (`/api/trending`,
  `/trending`); buyers subscribe via `/alert mango ashewa` and get notified when a matching
  listing is confirmed (seller never triggers their own alert).
- **Price intelligence** (`src/services/insights.js`): price history per market:product
  (recorded at listing publish and on trades), 7-day trend detection shown in the listing
  confirmation and bulletin; `/api/price-history`.
- **Analytics & stats**: operator analytics (`/api/analytics`, token-gated; `/analytics`
  command for admins/agents) — GMV, funnel, top products, AI-provenance share; personal
  stats (`/mystats`, `/api/mystats`).
- **Chapa payment adapter** (`src/services/chapa.js`): Chapa API v2 (verified against
  docs.chapa.global Dec 2026) — hosted checkout with birr-to-cents amounts, unique
  merchant_reference ≤20 chars, Idempotency-Key, mandatory server-side verification before
  fulfillment; without a key it runs an offline `chapa_local` sandbox (HMAC-signed
  callback) so demos never break. `POST /payments/webhook/chapa` for real webhooks
  (verify-then-fulfill).
- **Telegram Mini App storefront** (`/app`): works standalone (guest) and inside Telegram;
  `initData` validated server-side via HMAC-SHA256 keyed with "WebAppData" + auth_date
  freshness (replay guard) before personalization; tabs for Catalog / Deals / Trending /
  For you.
- **Anti-abuse guardrails** (`src/services/guard.js`): per-user fixed-window rate limits
  (durable across isolates), active-listing cap (8/seller), duplicate-listing warning.
- **Search**: `/find mango ashewa` + `/api/search` with product, market and max-price
  filters.
- New i18n strings for every feature in en/am/orm/som (completeness test extended
  automatically); second seeded vendor (Kedir) so recommendations have real competitive
  signal; price-history and metrics seed data.

### Changed
- Order payment keyboard now offers telebirr, Chapa and cash.
- Catalog bot message tracks views and shows deals/foryou/trending buttons.
- Store schema migrated in place (v1.0 snapshots keep working: priceHistory, alerts,
  ratelimit, metrics defaults filled on load).
- Listing confirmation now records the price point and shows the 7-day trend.

### Tests
36 tests: extraction (7), orders (4), receipts/ledger (5), recommendations (6),
insights (3), guard (4), Chapa (4), core-loop integration incl. all v1.1 APIs (2) and
i18n completeness (1). CI runs tests + demo.

## 1.0.0 — Hackathon MVP (Dec 2026)

Voice note → AI extraction → one-tap confirmation → multilingual listing; reservation
locks; telebirr sandbox + cash; digital receipts; pooled bajaj delivery; agent mode;
ratings; hash-chained ledger; operator console; weekly price bulletin; stateless store
(KV/disk snapshot); Cloudflare Workers + Node dual adapters; zero dependencies.

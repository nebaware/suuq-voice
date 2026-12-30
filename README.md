# Suuq Voice — voice-first AI marketplace for informal traders

**Speak it, sell it.** A vendor in Dire Dawa sends one voice note in Afaan Oromo, Amharic or
Somali; Suuq Voice transcribes it, extracts a structured listing, publishes it **in three
languages at once** after one-tap confirmation, and runs the whole trade: reservation →
telebirr (sandbox) or Chapa → digital receipt → pooled bajaj delivery → ratings → a
tamper-evident trade ledger.

This repository is the hackathon entry **and** the final project for *Recent Topics of Software
Engineering* — group theme: **Serverless and Edge Computing**.
The concept mapping is in [docs/SERVERLESS_EDGE.md](docs/SERVERLESS_EDGE.md).

**v2.0** adds the full multi-channel platform: a web-dashboard API (`/api/v1`, OpenAPI
contract) with phone+password accounts and RBAC, smart multilingual search, seller
analytics, trust badges & scores, price suggestions, a grounded AI product assistant,
dispute resolution, **USSD + SMS channels for feature phones**, and **offline-first edge
kiosk inventory sync**.

**v3.0** reorganizes the repository into **two top-level folders** — `backend/` (the
zero-dependency serverless API, owner-only) and `frontend/` (one folder per component
owner) — and commits the teammate task pack to `docs/TEAMMATE_PROMPTS/`. The ownership
rule is now structural: collaborators work inside their own `frontend/<component>/`
folder and never touch `backend/`, the API contract, or the storefront.

**v2.1** ships the customer web storefront itself: `frontend/customer-app/` (React 18 + Vite,
CSS Modules, four-language UI dictionary en/am/orm/som) — home with live categories &
deals, faceted catalog, product detail with price-history sparkline and seller trust,
cart → checkout (telebirr sandbox / Chapa / cash; multi-item = one bundle payment),
orders with the state-machine timeline + receipts, grounded assistant chat, honest
beta voice search, auth and profile. The Node adapter serves the built app at `/`
(same origin as the API); the v1 landing page lives at `/about`. The storefront is the
**project owner's feature** — brief `01_CUSTOMER_WEB_APP.md` documents it as the team's
reference implementation.

## Repository layout (v3.0)

```
suuq-voice/
├── backend/                 ← OWNER-ONLY (API, tests, schema, wrangler)
│   ├── src/                 # stateless handler: channels, services, ai, core, adapters
│   ├── test/                # 80 tests (npm test from the root)
│   ├── schema.sql           # D1/SQLite production schema
│   └── wrangler.toml        # Cloudflare Workers deploy config
├── frontend/                ← one folder per component owner
│   ├── customer-app/        # ★ owner's feature (complete) — read-only for teammates
│   ├── seller-dashboard/    # teammate 02   ├── admin-panel/   # teammate 03
│   ├── driver-app/          # teammate 04   └── edge-kiosk/     # teammate 05 (+ client.js)
├── docs/                    # openapi.yaml contract · TEAMMATE_PROMPTS/ · runbooks
└── scripts/                 # owner-side build/integration tooling
```

## Quickstart (no dependencies, no cloud account needed)

```bash
npm start        # serve http://localhost:3000 — ONE origin for every component:
                 #   / (storefront)  /seller  /admin  /driver  /kiosk  + all APIs
npm run build:web  # build all five web components (storefront + 4 dashboards/kiosk)
npm run demo     # 21-step end-to-end run incl. deals, alerts, Chapa, analytics (offline)
npm run edge     # edge-kiosk demo: offline sales -> signed sync -> conflict handling
npm test         # 80 tests: core loop, payments, search, dashboards, USSD/SMS, edge, owner-side integration
```

Optional: `cp .env.example .env` and add keys (Telegram bot, Gemini, Chapa) — every key is
optional; with none, the system runs fully offline (rules AI + payment sandboxes).

**Demo web accounts** (auto-seeded, password `demo1234` for all): admin `+251911000000` ·
sellers `+251911000002` (Chaltu, produce) `+251911000008` (Hanan, grains) `+251911000009`
(Mukhtar, electronics) · buyers `+251911000012` (Genet) `+251911000013` (Omar).

**Deployment:** the complete runbook — Telegram go-live, Cloudflare Workers (edge path),
VPS via Docker/systemd, payments sandbox-vs-real table, and the business go-live checklist —
is in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

| Surface | URL |
|---|---|
| **Customer web storefront (v2.1)** | `http://localhost:3000/` (build first: `cd frontend/customer-app && npm install && npm run build`) |
| Landing page (v1 project card) | `/about` |
| Storefront Mini App (Telegram WebApp + guest mode) | `/app` |
| Catalog (edge-cacheable, 4 languages) | `/catalog?lang=som&market=taiwan` |
| Operator console | `/console?t=demo-console` |
| Health / stats | `/api/health`, `/api/stats` |
| **API v1 index (groups + demo accounts)** | `/api/v1` — full contract: [docs/openapi.yaml](docs/openapi.yaml) |
| Auth (phone+password, bearer tokens) | `POST /api/v1/auth/login`, `/register`, `GET /api/v1/auth/me` |
| Catalog & smart search (multilingual+fuzzy, facets) | `/api/v1/products?q=ማንጎ&category=&maxprice=` |
| Sellers, trust badges & reviews | `/api/v1/sellers/:id`, `/api/v1/categories`, `/api/v1/markets` |
| Buyer orders, bundle checkout, reviews, disputes | `/api/v1/orders`, `/api/v1/checkout`, `…/reviews`, `…/dispute` |
| Seller dashboard APIs | `/api/v1/seller/summary\|listings\|orders\|analytics\|reports/sales` (CSV: `?format=csv`) |
| Admin panel APIs | `/api/v1/admin/overview\|users\|sellers\|listings\|orders\|disputes\|agents\|edge\|audit` |
| Grounded AI assistant | `/api/v1/assistant?q=what can I get under 100 birr` |
| Price suggestion (market median) | `/api/v1/price-suggestion?product=teff&market=ashewa&price=190` |
| USSD gateway (feature phones) | `POST /api/ussd` · simulator: `/api/ussd/simulate?text=1*1*1*1*2` |
| SMS gateway | `POST /api/sms/incoming` (`SEARCH mango`, `PRICE teff`, `SELL …`) · outbox `/api/sms/outbox` |
| Edge kiosk sync (HMAC-signed) | `/api/edge/register\|sync\|catalog` — demo: `npm run edge` |
| Deals / recommendations / trending / search (v1.1) | `/api/deals`, `/api/recommendations?buyer=`, `/api/trending`, `/api/search?q=mango` |
| Price intelligence / analytics / personal stats | `/api/price-history`, `/api/analytics?t=`, `/api/mystats?user=` |
| Restock alerts | `POST /api/alerts {userId, product, market}` |
| Demo simulator (the real handler) | `POST /simulate {actorId, type, payload}` |
| Checkouts | `/pay/TBX-0001` (telebirr sandbox), `/pay/SVP-0001` (Chapa local sandbox) |

## Architecture

```
 Telegram voice note ─┐
 Buyer chat/Mini App ─┤            ┌──────────────────────────────────────────┐
 Operator console  ─┼── events ─► │  Worker function (stateless, edge PoP)   │
 Payment callback  ─┤             │  channels/bot → services/* → core/store  │
 Monday cron       ─┘             └───────────────┬──────────────────────────┘
                                                 │ awaited snapshot (statelessness)
                                       ┌─────────▼─────────┐   ┌────────────────┐
                                       │ KV snapshot (MVP) │ → │ D1 SQLite prod │
                                       └───────────────────┘   │ (schema.sql)   │
                                                               └────────────────┘
  AI gateway: Gemini (cloud, free tier) ⇄ fixtures/local models (device edge, offline)
```

* **Serverless compute**: one stateless function handler, deployed as a Cloudflare Worker
  (`backend/src/adapters/cloudflare.js`) or run on Node (`backend/src/adapters/node.js`) — same code, zero
  npm dependencies, web-standard APIs only (anti-vendor-lock-in).
* **Edge storage**: durable state in Workers KV (MVP) / D1 SQLite (`backend/schema.sql`, production);
  in-isolate memory is a cache only.
* **Human-in-the-loop AI**: nothing publishes without the seller's confirmation; schema-
  validated extraction; price bounds from the market dictionary; provenance on every listing.
* **Payments**: session-based adapters — `telebirr_mock` (HMAC-signed callbacks), **Chapa**
  (Ethiopian gateway, API v2: hosted checkout in birr-cents, mandatory server-side
  verification before fulfillment, idempotency keys; runs in `chapa_local` sandbox mode
  without a key), and `cash`; the platform never holds funds (NBE bright line); receipts are
  issued **after** the order state is persisted (save-first rule).
* **Trust**: hash-chained, append-only ledger (`backend/src/core/ledger.js`), serialised receipts,
  two-sided ratings, audit log on every state change.
* **Recommendations & intelligence** (v1.1): transparent scoring engine (price vs market
  median 45%, seller rating 25%, freshness 15%, stock 10%, zone 5%) with human-readable
  reasons; trending counters; restock alerts; price-history trends feeding the bulletin;
  anti-abuse guardrails (per-user rate limits, active-listing cap, duplicate detection).

## Feature checklist (hackathon MVP scope, SDLC blueprint Tables 13/34)

| Slice | Feature | Where |
|---|---|---|
| V1 | Bot skeleton, language routing (en/am/orm/som), consent gate | `backend/src/channels/bot.js`, `backend/src/i18n/strings.js` |
| V2 | Voice note → transcript → extraction → confirmation card → 3-language listing | `backend/src/ai/*`, `backend/src/services/listings.js` |
| V3 | Catalog browse + language-matched web mirror (edge-cached) | `backend/src/web/pages.js` |
| V4 | Reservation with 60-min lock + telebirr sandbox / cash + digital receipt | `backend/src/services/orders.js`, `payments.js`, `receipts.js` |
| V5 | Pooled delivery trips with driver confirmations | `backend/src/services/deliveries.js` |
| V6 | Agent mode: on-behalf-of selling with audit | `backend/src/services/users.js` |
| V7 | Ratings + seller trade ledger (hash-chained) | `backend/src/services/ratings.js`, `backend/src/core/ledger.js` |
| V8 | Operator console + weekly multilingual price bulletin (cron) | `backend/src/web/app.js`, `backend/src/services/bulletin.js` |
| V9 | Offline demo mode, fixtures, simulator, fallbacks | `backend/src/core/seed.js`, `/simulate`, `docs/DEMO.md` |
| R1 | Recommendation engine: /foryou, /deals, /again, similar, transparent reasons | `backend/src/services/recommend.js` |
| R2 | Trending counters + restock alerts (triggered on listing confirmation) | `backend/src/services/recommend.js`, `bot.js` |
| R3 | Price intelligence: history, 7-day trends in the bulletin, market analytics | `backend/src/services/insights.js` |
| R4 | Telegram Mini App storefront with initData validation (HMAC, replay-guarded) | `backend/src/web/pages.js`, `backend/src/services/telegram-webapp.js` |
| R5 | Chapa payment adapter (API v2 verified Dec 2026) + local sandbox mode | `backend/src/services/chapa.js` |
| R6 | Anti-abuse: per-user rate limits, listing cap (8), duplicate-listing warning | `backend/src/services/guard.js` |
| R7 | Buyer/seller stats + operator analytics API | `backend/src/services/insights.js`, `bot.js` (/mystats, /analytics) |

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | live bot sending | unset → dry-run/outbox mode |
| `TELEGRAM_WEBHOOK_SECRET` | webhook secret-token check | unset → open (dev) |
| `GEMINI_API_KEY` | live speech-to-text + LLM extraction | unset → offline rules provider |
| `GEMINI_MODEL` | Gemini model for transcription/extraction | `gemini-2.0-flash` |
| `AI_PROVIDER` | `rules` (deterministic, offline) or `gemini` | `rules` |
| `CHAPA_PRIVATE_KEY` | Chapa (Ethiopia) hosted checkout - real mode | unset → `chapa_local` sandbox |
| `PAYMENT_WEBHOOK_SECRET` | HMAC secret for provider callbacks | `dev-payment-secret` |
| `AUTH_SECRET` | HMAC secret for /api/v1 bearer tokens (v2.0) | `dev-auth-secret` |
| `USSD_GATEWAY_URL` / `SMS_API_KEY` | gateway credentials (v2.0); empty → dry-run | unset |
| `CONSOLE_TOKEN` | operator console token | `demo-console` |
| `DEMO_MODE` | enables `/simulate` | `1` (set `0` in production) |
| `DATA_DIR` | disk snapshot dir (Node) | `./.data` |
| `SV_SNAPSHOT` | Workers KV binding (edge) | set in `backend/wrangler.toml` |

Never commit real tokens: `.env` / `.dev.vars` are git-ignored; on Cloudflare use
`wrangler secret put`.

## Deploy to the edge

```bash
npx wrangler login
npx wrangler kv namespace create SV_SNAPSHOT     # paste the id into wrangler.toml
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler deploy
# then: set the webhook in BotFather / via API to https://<worker>/telegram/webhook
```

## Team & context

Built as the Dire Dawa University Hackathon 2026 entry ("Ideas to Impact: Rethinking the
Future of Commerce") and the group final project for "Serverless and Edge Computing".
Project recommendation, situation analysis and the full pre-coding SDLC blueprint are in the
separate deliverable document (Suuq Voice proposal + SDLC blueprint, 4 Dec 2026).

### Building with us (collaborators & AI agents)

The web UIs follow the six-brief team split; **v2.2 ships a running owner-side skeleton
for every component**, so the platform is integrated end-to-end today and each teammate
extends their piece from a working base. Since v3.0 the briefs live IN THE REPO at
[docs/TEAMMATE_PROMPTS/](docs/TEAMMATE_PROMPTS/) — start with `START_HERE.md`.

| Component | Owner | Folder | Served at | Brief |
|---|---|---|---|---|
| Shared context (READ FIRST, binding) | everyone | — | — | [`00_SHARED_CONTEXT.md`](docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md) |
| Customer web storefront | **project owner** (complete, read-only for teammates) | `frontend/customer-app/` | `/` | [`01_CUSTOMER_WEB_APP.md`](docs/TEAMMATE_PROMPTS/01_CUSTOMER_WEB_APP.md) |
| Seller dashboard | teammate 02 | `frontend/seller-dashboard/` | `/seller` | [`02_SELLER_DASHBOARD.md`](docs/TEAMMATE_PROMPTS/02_SELLER_DASHBOARD.md) |
| Admin panel | teammate 03 | `frontend/admin-panel/` | `/admin` | [`03_ADMIN_PANEL.md`](docs/TEAMMATE_PROMPTS/03_ADMIN_PANEL.md) |
| Driver PWA | teammate 04 | `frontend/driver-app/` | `/driver` | [`04_DRIVER_PWA.md`](docs/TEAMMATE_PROMPTS/04_DRIVER_PWA.md) |
| Edge kiosk app | teammate 05 | `frontend/edge-kiosk/` | `/kiosk` | [`05_EDGE_KIOSK_APP.md`](docs/TEAMMATE_PROMPTS/05_EDGE_KIOSK_APP.md) |

**Owner-only (every teammate hands off):** `backend/` · `frontend/customer-app/` ·
`docs/openapi.yaml` · root `package.json`, `Dockerfile`, `scripts/`. Need a backend
change? Open a GitHub Issue with the exact request/response shape.

Mount wiring: `backend/src/web/mounts.js` (pure, unit-tested) + the Node adapter's static serving;
`npm run build:web && npm run stage:static` stages the identical tree for Cloudflare
Workers Static Assets (see `docs/DEPLOYMENT.md`). Demo logins are seeded automatically:
seller/driver/admin logins are listed inside each component's README. A live pooled trip
(`TRP-…`) is seeded so the driver app demo has real content on first boot.

The roadmap (status per phase) is [docs/ROADMAP.md](docs/ROADMAP.md); the edge module
design is [docs/EDGE_DEVICE.md](docs/EDGE_DEVICE.md).

## CI

The Actions workflow (full test suite + offline demo on every push/PR) is ready at
[docs/ci/ci.workflow.yml](docs/ci/ci.workflow.yml). It is kept OUT of `.github/` in the
pushed history because the available PAT lacks the `workflow` scope — enable CI by
adding that file via the GitHub web UI ("Add file" → rename path to
`.github/workflows/ci.yml`), or push it with a workflow-scoped token.

## License

MIT — see [LICENSE](LICENSE).

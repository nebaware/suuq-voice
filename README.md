# Suuq Voice — voice-first AI marketplace for informal traders

**Speak it, sell it.** A vendor in Dire Dawa sends one voice note in Afaan Oromo, Amharic or
Somali; Suuq Voice transcribes it, extracts a structured listing, publishes it **in three
languages at once** after one-tap confirmation, and runs the whole trade: reservation →
telebirr (sandbox) or cash → digital receipt → pooled bajaj delivery → ratings → a
tamper-evident trade ledger.

This repository is the hackathon MVP **and** the final project for *Recent Topics of Software
Engineering* — group theme: **Serverless and Edge Computing**.
The concept mapping is in [docs/SERVERLESS_EDGE.md](docs/SERVERLESS_EDGE.md).

## Quickstart (no dependencies, no cloud account needed)

```bash
npm start        # serve http://localhost:3000 (storefront, catalog, console, APIs)
npm run demo     # 21-step end-to-end run incl. deals, alerts, Chapa, analytics (offline)
npm test         # 36 tests: extraction, state machine, receipts, recommendations,
                 #            insights, guards, Chapa, full loop, i18n
```

Optional: `cp .env.example .env` and add keys (Telegram bot, Gemini, Chapa) — every key is
optional; with none, the system runs fully offline (rules AI + payment sandboxes).

**Deployment:** the complete runbook — Telegram go-live, Cloudflare Workers (edge path),
VPS via Docker/systemd, payments sandbox-vs-real table, and the business go-live checklist —
is in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

| Surface | URL |
|---|---|
| Landing page | `http://localhost:3000/` |
| Storefront Mini App (Telegram WebApp + guest mode) | `/app` |
| Catalog (edge-cacheable, 4 languages) | `/catalog?lang=som&market=taiwan` |
| Operator console | `/console?t=demo-console` |
| Health / stats | `/api/health`, `/api/stats` |
| Deals / recommendations / trending / search | `/api/deals`, `/api/recommendations?buyer=`, `/api/trending`, `/api/search?q=mango` |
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
  (`src/adapters/cloudflare.js`) or run on Node (`src/adapters/node.js`) — same code, zero
  npm dependencies, web-standard APIs only (anti-vendor-lock-in).
* **Edge storage**: durable state in Workers KV (MVP) / D1 SQLite (`schema.sql`, production);
  in-isolate memory is a cache only.
* **Human-in-the-loop AI**: nothing publishes without the seller's confirmation; schema-
  validated extraction; price bounds from the market dictionary; provenance on every listing.
* **Payments**: session-based adapters — `telebirr_mock` (HMAC-signed callbacks), **Chapa**
  (Ethiopian gateway, API v2: hosted checkout in birr-cents, mandatory server-side
  verification before fulfillment, idempotency keys; runs in `chapa_local` sandbox mode
  without a key), and `cash`; the platform never holds funds (NBE bright line); receipts are
  issued **after** the order state is persisted (save-first rule).
* **Trust**: hash-chained, append-only ledger (`src/core/ledger.js`), serialised receipts,
  two-sided ratings, audit log on every state change.
* **Recommendations & intelligence** (v1.1): transparent scoring engine (price vs market
  median 45%, seller rating 25%, freshness 15%, stock 10%, zone 5%) with human-readable
  reasons; trending counters; restock alerts; price-history trends feeding the bulletin;
  anti-abuse guardrails (per-user rate limits, active-listing cap, duplicate detection).

## Feature checklist (hackathon MVP scope, SDLC blueprint Tables 13/34)

| Slice | Feature | Where |
|---|---|---|
| V1 | Bot skeleton, language routing (en/am/orm/som), consent gate | `src/channels/bot.js`, `src/i18n/strings.js` |
| V2 | Voice note → transcript → extraction → confirmation card → 3-language listing | `src/ai/*`, `src/services/listings.js` |
| V3 | Catalog browse + language-matched web mirror (edge-cached) | `src/web/pages.js` |
| V4 | Reservation with 60-min lock + telebirr sandbox / cash + digital receipt | `src/services/orders.js`, `payments.js`, `receipts.js` |
| V5 | Pooled delivery trips with driver confirmations | `src/services/deliveries.js` |
| V6 | Agent mode: on-behalf-of selling with audit | `src/services/users.js` |
| V7 | Ratings + seller trade ledger (hash-chained) | `src/services/ratings.js`, `src/core/ledger.js` |
| V8 | Operator console + weekly multilingual price bulletin (cron) | `src/web/app.js`, `src/services/bulletin.js` |
| V9 | Offline demo mode, fixtures, simulator, fallbacks | `src/core/seed.js`, `/simulate`, `docs/DEMO.md` |
| R1 | Recommendation engine: /foryou, /deals, /again, similar, transparent reasons | `src/services/recommend.js` |
| R2 | Trending counters + restock alerts (triggered on listing confirmation) | `src/services/recommend.js`, `bot.js` |
| R3 | Price intelligence: history, 7-day trends in the bulletin, market analytics | `src/services/insights.js` |
| R4 | Telegram Mini App storefront with initData validation (HMAC, replay-guarded) | `src/web/pages.js`, `src/services/telegram-webapp.js` |
| R5 | Chapa payment adapter (API v2 verified Dec 2026) + local sandbox mode | `src/services/chapa.js` |
| R6 | Anti-abuse: per-user rate limits, listing cap (8), duplicate-listing warning | `src/services/guard.js` |
| R7 | Buyer/seller stats + operator analytics API | `src/services/insights.js`, `bot.js` (/mystats, /analytics) |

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
| `CONSOLE_TOKEN` | operator console token | `demo-console` |
| `DEMO_MODE` | enables `/simulate` | `1` (set `0` in production) |
| `DATA_DIR` | disk snapshot dir (Node) | `./.data` |
| `SV_SNAPSHOT` | Workers KV binding (edge) | set in `wrangler.toml` |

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

## CI

GitHub Actions config is ready at `.github/workflows/ci.yml` (tests + demo on every push). It is kept untracked in this push because the PAT used lacks the `workflow` scope — push it with a workflow-scoped token (or via the GitHub web UI "Add file") to enable CI.

## License

MIT — see [LICENSE](LICENSE).

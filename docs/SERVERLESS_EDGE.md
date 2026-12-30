# How Suuq Voice fulfils "Serverless and Edge Computing"

> Final-project concept note for the group **"Serverless and Edge Computing"** in the course
> *Recent Topics of Software Engineering*. It maps the running system to Chapter 4
> (Monolith → SOA → Microservices → FaaS · serverless characteristics and challenges ·
> edge latency/bandwidth/location · serverless design patterns · statelessness).

Suuq Voice is not a slide about serverless - it **is** a serverless, edge-first system:
a Telegram webhook invoked on a function platform, state held in durable storage outside
the compute unit, AI work routed between cloud and device edge, and a trade workflow
implemented as an orchestrated state machine. Below, every claim links to the exact code.

---

## 4.1 Where Suuq Voice sits in the evolution of architectural styles

| Style (Chapter 4.1) | Why it was considered | Suuq Voice decision |
|---|---|---|
| Monolith | simplest to build for a 6-person team | rejected: the AI layer must be swappable and the channel layer must gain USSD later |
| SOA / ESB | reuse across the organisation | not applicable to a single-product startup |
| Microservices | independent scaling per capability | **kept as module boundaries, not network hops**: `backend/src/services/*` are business capabilities (listings, orders, payments, deliveries, ratings, bulletin) behind one deployable unit |
| **FaaS** | run on events, pay per use, no server management | **the deployment target**: the entire backend is a function handler (`backend/src/web/app.js` `handle(request, env)`), deployed as a Cloudflare Worker (`backend/src/adapters/cloudflare.js`) |

The chapter's warning - "microservices (how responsibilities are organised) ≠ FaaS (how
functions execute)" - is followed exactly: capabilities are organised as modules, executed
as functions.

## 4.2 Serverless computing: the five characteristics, implemented

| Characteristic (Chapter 4.2) | Implementation in Suuq Voice |
|---|---|
| **1. No server management** | No VM to provision. Deployment = `wrangler deploy` of `backend/src/adapters/cloudflare.js`; local demo = `npm start` (Node adapter). No OS updates, no capacity planning. |
| **2. Automatic scaling** | One isolate per PoP handles 1 or 10,000 concurrent webhooks. Market-day peaks (paydays, festivals) scale without configuration - subject to provider limits, which we respect (free tier: 100k requests/day). |
| **3. Pay-per-use** | Cost is per invocation + KV writes; at pilot scale (100 vendors) the computed cost is **≈ 0 birr/month on free tiers** (cost model, Table 33 of the SDLC blueprint). Compare the VM alternative: paying 24/7 for idle capacity. |
| **4. Event-driven execution** | Every entry point is an event: `POST /telegram/webhook` (voice note), `GET /payments/callback/:provider` (payment), `POST /api/console/action` (operator), `scheduled()` cron (Monday price bulletin), `/simulate` (demo). |
| **5. Stateless function design** | The isolate keeps state **only as a warm cache** (`backend/src/core/store.js` header comment says this explicitly). Every mutation ends with `await saveStore(env)` → durable snapshot to the bound KV namespace (`SV_SNAPSHOT`) or `DATA_DIR/state.json`. An isolate that dies between requests loses nothing. |

### The six serverless challenges - and what we did about each

| Challenge (Chapter 4.2) | Suuq Voice mitigation |
|---|---|
| **Cold starts** | Zero-dependency bundle (no npm install at all) → milliseconds-scale isolate initialisation; per-clip AI results cached in state so retries never re-pay latency; the latency budget (NFR-1: ≤10 s p50 voice→confirmation) tolerates one cold path. |
| **Vendor lock-in** | Business logic uses only **web-standard APIs** (`Request`/`Response`, `fetch`, `WebCrypto`). The same `createApp()` runs on Cloudflare Workers **and** plain Node (`backend/src/adapters/node.js`) - a second provider is an adapter file, not a rewrite. AI providers are likewise routed (`backend/src/ai/transcribe.js`, `backend/src/ai/extract.js`). |
| **Debugging** | One orchestrated flow (not scattered functions) + structured audit trail: every state change writes `state.audit` (who/what/when/on-behalf-of, NFR-8); `GET /api/ledger` verifies the chain; `scripts/demo.js` reproduces the whole flow offline for diagnosis. |
| **Testing** | Functions are pure enough to test without the cloud: 19 tests run with `node --test`, including a full core-loop integration test that drives the real handler through `Request` objects - no triggers, no network. The simulator endpoint (`/simulate`) exercises the production path itself. |
| **Security** | Least-privilege by construction: the worker holds only its own secrets (env/KV); webhook secret-token check (`TELEGRAM_WEBHOOK_SECRET`); HMAC-verified payment callbacks (`backend/src/services/payments.js`); console behind a token; no sensitive data in logs (voice transcripts truncated to 200 chars in provenance). |
| **Cost** | Pay-per-use is genuinely cheaper here because traffic is bursty (market hours), the payload is small (voice notes ~10-50 KB Opus; messages are text), and heavy AI work runs on free tiers or offline. The cost model with assumptions is in the SDLC blueprint (Table 33). |

## 4.3 Edge computing: latency, bandwidth and location

| Concept (Chapter 4.3) | Suuq Voice application |
|---|---|
| **Latency** | Telegram webhooks and the catalog are served from the Cloudflare PoP nearest the user (Africa South / Europe routes for Ethiopia), instead of a single distant origin server. The latency-critical path (voice → listing card, ≤10 s p50) is budgeted stage by stage (blueprint §10.3). |
| **Bandwidth** | The edge does **selection, not bulk transfer** - the security-camera principle: we never push raw audio or full databases around. 15 s of Opus voice ≈ 10-50 KB; the catalog page is static HTML with `cache-control: public, max-age=30` so repeat buyers are served at the edge without re-computation; the weekly bulletin compresses market state into one message. |
| **Location** | Data is processed close to where it is created: the vendor's voice is turned into text and validated at the edge function before anything is stored; voice clips get a 30-day TTL (privacy by location-of-processing + deletion duty, Proclamation 1321/2024). |
| **Device edge (the irrigation-controller analogy)** | The **agent laptop is our local controller**: degradation-ladder step 3 runs ASR (faster-whisper) and extraction (local Gemma) entirely offline, and the read-only web mirror keeps trade visible when the channel is down. Like the farm controller, essential operation continues during an internet interruption - by design (blueprint §11.6). |

### Edge development considerations (Chapter 4.3, 1-6)

1. **Limited resources** - the worker is a zero-dependency ES module; memory footprint is a JSON state object; heavy AI is delegated to cloud AI or the laptop edge, not the isolate.
2. **Network connectivity** - offline fallback chain: Gemini → local models → manual mode → read-only mirror (blueprint §11.6, rehearsed in the demo runbook).
3. **Data synchronisation** - the isolate cache is rebuilt from the durable snapshot on every cold start; snapshot writes are awaited at mutation boundaries, so a request that returns has persisted; the ledger's hash chain detects any replay/sync corruption.
4. **Security** - remote device = the worker itself: secret-token webhook, HMAC callbacks, token-gated console, no secrets in code (`.env`/`.dev.vars` are git-ignored).
5. **Updates & maintenance** - one deploy command updates every PoP at once (`wrangler deploy`); CI runs tests + demo on every push (`.github/workflows/ci.yml`).
6. **Consistency & coordination** - the order state machine is the single coordinator: concurrent reservation attempts either fit in stock or are rejected (`only N left`); payment callbacks are idempotent; the ledger is append-only.

## 4.4 Serverless design patterns, realised

| Pattern (Chapter 4.4) | Suuq Voice implementation |
|---|---|
| **Serverless API** (client → gateway → function → database) | Telegram chat / web browser → `POST /telegram/webhook`, `/api/*` routes → `handle(request, env)` in the Worker → durable state (KV now, D1 SQLite in production via `backend/schema.sql`). |
| **Event-driven processing** | Payment confirmation arrives as a signed callback event; delivery updates as driver events; the bulletin runs on a cron event; the buyer's confirmation arrives asynchronously after reservation (the chat reply does not block on the payment provider). |
| **Function orchestration** | The order workflow (reserved → paid → dispatched → delivered → rated, with cancel/expiry/refund branches and retry-safe callbacks) is orchestrated by one deterministic state machine: `backend/src/services/orders.js` (`TRANSITIONS`, `transition`, `sweepOrders`). |
| **Statelessness** | `backend/src/core/store.js`: in-isolate memory is a cache; durable state lives in KV/disk. No handler reads another handler's memory - exactly the "avoid expecting data in Function 1's temporary memory" rule. |
| **Milestone-1 rule: save first, then publish** | `applyPaymentCallback` (orders.js): the order state is transitioned and audit-marked `order_state_persisted` **before** the ledger entry and receipt (`receipt_issued`) are created. The integration test asserts the audit order explicitly. |

## Tutorial equivalent (Chapter 4.6)

The chapter's tutorial created "a simple serverless function" on Lambda/Azure. Our equivalent,
runnable without any cloud account:

```bash
npm start                      # the function serves http://localhost:3000
curl http://localhost:3000/api/health
node scripts/demo.js           # the function processes a full trade event chain
```

Deploying the same function to a real function platform:

```bash
npx wrangler login
npx wrangler kv namespace create SV_SNAPSHOT   # put the id into wrangler.toml
npx wrangler secret put TELEGRAM_BOT_TOKEN     # + GEMINI_API_KEY etc. as needed
npx wrangler deploy                            # runs at the edge, pay-per-use
```

## Cloud vs serverless vs edge - Suuq Voice summary table

| Dimension | Suuq Voice choice | Why |
|---|---|---|
| Where code runs | Function platform at edge PoPs (Cloudflare Workers); laptop for offline demo | latency for Ethiopian users + no-server-management + free tier without a payment card |
| Where state lives | KV snapshot (MVP) → D1 SQLite (production schema ready) | statelessness pattern; state must outlive any isolate |
| Where AI runs | Cloud AI (Gemini, free tier) with device-edge fallback (faster-whisper + Gemma on the agent laptop) | the edge vs cloud trade-off from Chapter 4.3: cloud has the big models, the device works offline |
| What crosses the network | transcript-sized payloads, receipts, bulletin digests - never bulk audio or raw databases | bandwidth lesson |
| What stays local | vendor confirmation decisions, agent laptop fallback, market dictionary | latency lesson + connectivity lesson |

## v1.1 note: the recommendation engine is an edge-native feature

The recommendations/deals/trending layer (`backend/src/services/recommend.js`) was built to prove a
specific serverless claim: **personalization does not require a big backend**. The scoring
model (price vs market median, seller rating, freshness, stock, zone) computes entirely
inside the function invocation from data already in the durable snapshot - no extra network
calls, no per-user profile server, no dedicated database. Trending counters and restock
alerts are just more rows in the same snapshot. This is the "do selection at the edge, ship
digests" principle applied to intelligence, not just to static assets. The Chapa adapter
(`backend/src/services/chapa.js`) follows the same pattern: one adapter file, and the sandbox mode
(`chapa_local`) keeps the payment flow testable with zero network - the degradation-ladder
philosophy extended to money.

## Honest limitations (what the instructor should probe)

- The MVP uses one KV snapshot key - correct for demo scale, not for concurrent multi-region writes; the production path is the D1 schema (`backend/schema.sql`) with per-entity tables, which the store interface already mirrors.
- `wrangler dev/deploy` is exercised by the team, not in CI (CI runs the Node path of the same handler); the two adapters share 100% of business logic by construction.
- Voice clips are not persisted in the demo (fixtures only); the R2 binding in `backend/wrangler.toml` is the prepared production path with the 30-day TTL deletion job.


## v2.0 additions (how the new modules map to the course concepts)

| Course concept (Chapter 4) | v2.0 module |
|---|---|
| Serverless API pattern (API Gateway -> function) | `/api/v1` route table over the SAME stateless handler; one deployment unit for bot + web + gateways |
| Event-driven processing (queues) | payment bundle callbacks fan out per-order state changes + notifications; SMS outbox; edge sync batches |
| Function orchestration / durable workflow | order state machine extended: cancel-with-release, dispute -> refund (audited, ledgered), cash-confirm issues receipt at hand-over |
| Statelessness | bearer tokens are stateless HMACs (no session store); every dashboard read computes from the awaited snapshot |
| Edge computing (device layer) | `backend/src/services/edge.js` + `frontend/edge-kiosk/client.js`: offline queue, store-and-forward, idempotency (eventId), optimistic concurrency (listing version), per-device HMAC auth |
| Security (least privilege) | RBAC roles on every `/api/v1` route; PBKDF2 passwords; demo vs production enrollment gates (`DEMO_MODE=0` requires admin to enroll devices) |
| Vendor lock-in mitigation | still one handler, zero dependencies, web-standard APIs only — verified by the 71-test suite on Node and by `wrangler deploy` on Workers |

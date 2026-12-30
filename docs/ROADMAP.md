# Suuq Voice — product roadmap (adapted from the team's 12-month advanced plan)

The team's strategy document proposed a 6-phase, 12-month evolution. This file maps that
plan onto **what is actually in the codebase today** (v2.0) and what remains. Status
legend: ✅ shipped & tested · 🟡 foundation shipped, depth pending · ⬜ planned.

## Phase 1 — Core platform enhancement (months 1–2)

| Feature | Status | Where |
|---|---|---|
| Seller dashboard w/ analytics | ✅ API (GMV, series, funnel, top products, low stock) — UI is teammate prompt 02 | `backend/src/services/dashboard.js`, `/api/v1/seller/*` |
| Smart search & discovery | ✅ multilingual + fuzzy (Ge'ez & Latin), facets, filters, sort | `backend/src/services/search.js`, `/api/v1/products` |
| Enhanced profiles & trust | ✅ badges, 0–100 trust score, public seller pages, verification | `backend/src/services/trust.js`, `/api/v1/sellers/:id` |
| Real payment integration | ✅ Chapa (real mode w/ key, verified server-side) + telebirr sandbox; bundle checkout | `backend/src/services/chapa.js`, `payments.js`, `/api/v1/checkout` |
| SMS & USSD channels | ✅ full USSD menu engine (en/am) + SMS command syntax | `backend/src/channels/ussd.js`, `sms.js`, `/api/ussd`, `/api/sms` |
| Web accounts (phone+password, RBAC) | ✅ PBKDF2 + bearer tokens, shared identity across bot/web | `backend/src/services/webauth.js` |
| AI product assistant | ✅ grounded QA (price/budget/compare/trust/expiry) w/ citations | `backend/src/services/assistant.js`, `/api/v1/assistant` |
| Price optimization (light) | ✅ market-median suggestions with reasons | `backend/src/services/pricing.js` |
| Customer storefront (web) | ✅ owner-built v2.1 (React+Vite, 4 languages, full commerce loop) — owner-owned, read-only for teammates | `frontend/customer-app/` |

## Phase 2 — Advanced operations (months 3–4)

| Feature | Status | Where |
|---|---|---|
| Driver app | 🟡 pooled trips + confirmations shipped (`deliveries.js`, console actions); PWA is teammate prompt 04 | `frontend/driver-app/` |
| Route optimization | ⬜ planned (driver prompt reserves the panel) | — |
| Dispute resolution | ✅ open/resolve (refund path audited + ledgered) | `backend/src/services/moderation.js` |
| Subscriptions & premium | 🟡 free/boost plans + boosted badge + ranking bump live; billing/self-serve pending | `moderation.setPlan`, `recommend.js` |
| Cooperative & B2B marketplace | ⬜ planned (agent mode + wholesale listings are the seeds) | — |

## Phase 3 — Intelligence & automation (months 5–6)

| Feature | Status | Where |
|---|---|---|
| AI price optimization | 🟡 transparent suggestions shipped; automated repricing pending | `pricing.js` |
| Predictive analytics & BI | 🟡 trends, GMV series, category/market mix shipped (`insights.js`, `dashboard.js`); forecasting pending | — |
| Automated marketing campaigns | ⬜ planned (restock alerts + bulletin are the primitives) | `bulletin.js` |
| Quality assurance / certification | ⬜ planned (verified badge + reviews are the primitives) | — |

## Phase 4 — Expansion & integration (months 7–9)

| Feature | Status | Where |
|---|---|---|
| Multi-city expansion | ⬜ markets are a first-class dimension already (add rows to `MARKETS`) | `i18n/products.js` |
| Third-party API | 🟡 full REST contract + OpenAPI published; API keys/rate tiers pending | `docs/openapi.yaml` |
| Social commerce / live shopping | ⬜ planned (Telegram channels are the natural substrate) | — |

## Phase 5 — Enterprise (months 10–12)

White-label, advanced analytics, enterprise governance — ⬜ planned. The stateless
handler + KV/D1 storage split is the deliberate enabler.

## Continuous — security & performance

| Item | Status |
|---|---|
| Password hashing (PBKDF2-SHA256), HMAC tokens, RBAC | ✅ |
| Signed webhooks (payments, edge devices, Telegram secret) | ✅ |
| Rate limits, listing caps, duplicate detection | ✅ |
| Audit log on every state change; hash-chained ledger | ✅ |
| Secret hygiene (.env/.dev-vars ignored; wrangler secrets) | ✅ |
| Mobile apps | 🟡 PWA strategy (driver + storefront); native ⬜ |
| Internationalization | ✅ 4 languages today; 7-language plan ⬜ |

## Business model (from the team plan, unchanged)

Year-1 targets: $500K GMV, 1,000 sellers, $25K revenue; path to profitability month 18;
$225K total investment. Revenue lines enabled by this codebase: boost subscriptions
(seller ranking), agent network fees, and (later) API tiers — **never** escrow/float
income (NBE line).

# Suuq Voice — SHARED CONTEXT (read this first, every teammate, every AI agent)

v3.0 layout (30 Dec 2026). You are one of several collaborators building on **Suuq Voice**,
the winning-track project of the DDU Hackathon 2026 and the group final project for
*Serverless and Edge Computing*. This file is the single source of truth about the platform.
Your component prompt (01–05) tells you exactly what YOU build. **Read both before writing
any code.**

---

## 1. What Suuq Voice is (and must remain)

**Speak it, sell it.** A voice-first AI marketplace for informal traders in Dire Dawa,
Ethiopia. A vendor sends ONE voice note in **Afaan Oromo, Amharic or Somali** to a Telegram
bot; AI transcribes it, extracts a structured listing, and after **one-tap human
confirmation** publishes it **in three languages at once**. Buyers reserve, pay via
**telebirr (sandbox) or Chapa**, get a **serialized digital receipt**, goods move by
**pooled bajaj delivery**, both sides **rate**, and every trade lands in a **hash-chained
ledger**. Feature-phone users reach the same market via **USSD and SMS**. Market kiosks
sync inventory **offline-first at the edge**.

**This is NOT a generic e-commerce site.** The soul of the product:

| Uniqueness | Never remove |
|---|---|
| Voice-first listing (AI proposes, human confirms) | every seller surface must expose it |
| 4 languages: `am` (Ge'ez script), `orm`, `som`, `en` | every user-facing string, `?lang=` switcher |
| Dire Dawa markets: ashewa, taiwan, kefira | market is a first-class filter everywhere |
| Money is **ETB (birr)**, numbers, never formatted strings | format client-side ("1,250 ETB" / "ብር") |
| Market agents sell on behalf of feature-phone vendors | agent mode + audit trail |
| The platform NEVER holds funds (NBE regulatory line) | no wallet, no escrow, no "balance" UI |
| Digital receipts + hash-chained ledger | receipt serials `SV-YYYYMMDD-NNNN` are sacred |
| Offline tolerance everywhere (patchy connectivity is normal) | assume fetches fail; cache, retry, degrade |

## 2. What already exists (do not rebuild)

The backend is **complete and tested (80/80 tests green)**. Clone the repo, then from the
ROOT:

```bash
npm install   # nothing to install at the root - zero dependencies, but harmless
npm start     # ONE origin on http://localhost:3000: storefront /, /seller /admin /driver /kiosk + all APIs
npm test      # 80 tests (backend suite)
```

The repository is split into **two top-level folders**:

- **`backend/`** — the zero-dependency serverless API (`src/`, `test/`, `schema.sql`,
  `wrangler.toml`). **Owner-only.** Teammates never edit backend code; they request
  endpoints through GitHub Issues and the owner ships them.
- **`frontend/`** — the five web components, one folder per teammate (see section 3).

- **API contract:** `docs/openapi.yaml` (every endpoint, request, response). Live index:
  `GET http://localhost:3000/api/v1` lists groups + demo accounts.
- **Demo logins** (password `demo1234` for all):
  admin `+251911000000` · sellers `+251911000002` (Chaltu, produce) `…008` (Hanan, grains,
  plan=boost) `…009` (Mukhtar, electronics, verified) · buyers `…012` (Genet) `…013` (Omar)
- **Channels already live:** Telegram bot (`/telegram/webhook`), USSD (`POST /api/ussd`,
  try `GET /api/ussd/simulate?text=1*1`), SMS (`POST /api/sms/incoming`).
- **Serverless/edge architecture:** one stateless handler → Cloudflare Worker (edge PoP,
  `backend/src/adapters/cloudflare.js`) or Node (`backend/src/adapters/node.js`); durable
  state in Workers KV / disk snapshot; edge kiosks sync via HMAC-signed batches
  (reference client: `frontend/edge-kiosk/client.js`, run with `npm run edge`).
- **Data model (DTO shapes in `backend/src/services/dto.js`):** users, listings (4-lang
  titles, version counter), orders (state machine below), payments, receipts, reviews,
  ledger, disputes, edge devices. Product catalog spans 7 categories (produce, grains,
  pulses, spices, household, electronics, textiles) — see `GET /api/v1/categories`.

**Order state machine** (show these statuses, in this vocabulary):
```
reserved → paid | awaiting_pickup | cancelled | expired
paid → dispatched | refunded
awaiting_pickup → dispatched | cancelled
dispatched → delivered | failed
delivered → rated
```

## 3. Repo discipline (how the team works)

- **Monorepo with two top-level folders.** Your app lives in its own folder under
  `frontend/` — do not touch other folders:
  - customer storefront → `frontend/customer-app/` (**owner's feature — complete, read-only for teammates**)
  - seller dashboard → `frontend/seller-dashboard/`
  - admin panel → `frontend/admin-panel/`
  - driver app → `frontend/driver-app/`
  - edge kiosk app → `frontend/edge-kiosk/`
  - never edit `backend/`, `docs/openapi.yaml`, root `package.json`, `Dockerfile`, or
    `scripts/` — those are the owner's integration layer.
- **Branch:** `feat/<component>-<yourname>` → PR to `main`. Never push to `main` directly.
- **Stack (agreed, mirrors the course documentation):** React 18 + **Vite**, **Modular CSS**
  (CSS Modules or plain scoped stylesheets — no heavyweight UI framework; small utility
  libs like `recharts` for charts are fine). JavaScript or TypeScript — match the folder's
  existing choice; for a new folder use JavaScript + JSDoc unless your prompt says otherwise.
- **No fake data.** Every number on screen comes from the API. If an endpoint is missing,
  file an issue in the repo describing exactly what you need — do not invent a parallel backend.
- **Never commit secrets.** The API is local/demo; the only secret you may hardcode for
  dev is nothing. Tokens come from login at runtime.
- Icons/emoji are fine; product photos: use the bundled `/static` placeholders or CSS
  gradients (no hotlinked external images — offline-first).

## 4. Design language (from the team's shared "Mesrak Market" mockups)

The team's designers shared dashboard mockups (purple theme). Keep that visual direction,
**rebranded to Suuq Voice**:

- **Primary:** deep purple `#7C3AEC`, hover `#6D28D9`; accent `#F59E0B` (market-warm amber);
  success `#10B981`, danger `#EF4444`.
- Backgrounds: `#F8F7FC` light lavender; cards white, radius 14px, soft shadow
  `0 1px 3px rgba(28,25,57,.08)`.
- Sidebar navigation (dark purple `#1E1B4B` or white with purple highlights), top bar with
  global search + language switcher + user chip.
- Typography: system stack + `"Noto Sans Ethiopic"` (Ge'ez script MUST render — test with
  `ማንጎ`, `ቲማቲም`). Numerals: tabular for tables.
- Brand mark: a **microphone + market stall** glyph; wordmark "Suuq Voice" with the tagline
  "Speak it, sell it." / "ተናገር፣ ሻጠ።"
- Empty states, loading skeletons and error states are first-class (connectivity is not
  guaranteed in Dire Dawa).

## 5. Glossary (use these words in UI copy)

suuq = market · kiosk/agent = a market agent who lists on behalf of feature-phone vendors ·
telebirr = Ethio Telecom mobile money · Chapa = Ethiopian payment gateway ·
bajaj = the three-wheeler used for pooled delivery · kuratu = second-hand clothes ·
birr / ETB / ብር = currency.

## 6. The one-slide pitch (for your README)

> In Dire Dawa's informal markets, trade runs on voice, trust and cash. Suuq Voice turns a
> voice note into a trilingual listing, a reservation, a telebirr/Chapa payment, a serial
> digital receipt and a ratings-backed reputation — serverless at the edge, on any phone.

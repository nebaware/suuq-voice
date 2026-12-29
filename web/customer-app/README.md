# Suuq Voice — Customer Storefront (`web/customer-app/`)

The customer-facing web app of **Suuq Voice** — the voice-first, four-language marketplace
for Dire Dawa's informal traders. Built from the team's "Mesrak Market" purple mockups,
rebranded to Suuq Voice, and wired to the REAL backend API (`/api/v1`) — **zero mock data**.

**Speak it, sell it.** ("ተናገር፣ ሻጠ።" · "Dubbadhi, gurgudhi." · "Ku hadal, iibi.")

## Run

```bash
# 1. API + storefront (production-style: the Node adapter serves this app's build)
npm install            # in web/customer-app/ (React/Vite only; the backend has zero deps)
npm run build          # outputs dist/ — served by `npm start` at the repo root

# from the repo root:
npm start              # http://localhost:3000 — storefront at "/", API at /api/*

# 2. Hot-reload development (optional)
npm run dev            # vite on :5173, proxies /api + /pay + /payments to :3000
```

Demo logins (password `demo1234`): buyers `+251911000012` (Genet), `+251911000013` (Omar);
sellers `+251911000002` (Chaltu), `+251911000008` (Hanan, plan=boost), `+251911000009`
(Mukhtar, verified). Guest browsing works without login; checkout requires it.

## Screens (all against the live API)

| Screen | Route | API |
|---|---|---|
| Home: hero, category tiles (live counts), deals, trending, trust strip | `/` | `/api/v1/categories`, `/api/deals`, `/api/trending` |
| Catalog: market/category/price/sort filters + facet counts + paging | `/browse` | `/api/v1/products` |
| Product: price-history sparkline, seller trust + badges + reviews, similar, qty stepper, restock alert | `/product/:id` | `/api/v1/products/:id`, `/api/v1/sellers/:id`, `/api/price-history`, `/api/v1/alerts` |
| Seller profile: trust score bar, badges, listings, reviews | `/store/:id` | `/api/v1/sellers/:id` |
| Cart (client-side, localStorage) | `/cart` | — |
| Checkout: telebirr sandbox / Chapa / cash; multi-item = ONE bundle payment | `/checkout` | `POST /api/v1/checkout` → `/pay/:ref` |
| Orders: state-machine timeline, receipt modal, pay / cancel / dispute / rate | `/orders` | `/api/v1/orders`, `/:id`, `/:id/pay|cancel|dispute|reviews` |
| Auth: login / register (buyer or seller) | `/login`, `/register` | `/api/v1/auth/*` |
| Profile: name, language, market + restock alerts | `/profile` | `GET/PATCH /api/v1/auth/me`, `/api/v1/alerts` |
| Ask the market (grounded assistant) + voice search (beta) | floating UI | `GET /api/v1/assistant` |

## Non-negotiables honored

- **4 languages** (`am` Ge'ez · `orm` · `som` · `en`): full UI dictionary in `src/i18n.js`,
  switcher in the top bar, `?lang=` carried in URLs, API called with `?lang=` so
  product/market/category names come back localized. Ethiopic renders via the system
  font stack (`Noto Sans Ethiopic`/Kefa/Ebrima fallbacks) — no webfont dependency.
- **Money is ETB numbers**, formatted client-side (`1,250 ETB` / `1,250 ብር`).
- **No wallet/balance/escrow UI** (NBE line): payments are checkout links + receipts only.
- **Order vocabulary** matches the API state machine exactly
  (`reserved → paid | awaiting_pickup → dispatched → delivered → rated` …).
- **Offline-tolerant**: skeleton loaders, empty states, error states with retry everywhere;
  same-origin relative URLs so it works on any host unchanged.
- Token in `localStorage.sv_token` (`Authorization: Bearer SVT…`), auto-cleared on 401.

## Demo script (3 min, the acceptance one)

1. Home → switch language to አማርኛ (hero + tiles re-render in Ge'ez).
2. Search `ማንጎ` → catalog with facets → open the first product.
3. Reserve 2 → cart → checkout with the demo buyer → telebirr sandbox → approve.
4. Orders → status PAID, receipt serial → "Receipt" modal shows the localized receipt text.
5. Ask the market: "What can I get under 100 birr?" → grounded answer + source chips.
6. Voice sheet → type "cheapest mango in ashewa" → sources → switch to Afaan Oromoo.

## Known gaps

- Product photos use category icon tiles (no image pipeline in the backend yet).
- Voice search on web records but cannot upload like Telegram; the typed fallback uses the
  identical assistant pipeline (labeled "beta", honest by design).
- Checkout redirect uses the backend-rendered `/pay/:ref` sandbox page (per the shared
  contract); an in-app payment screen is Phase-2 polish.
- Translations are pilot translations pending native-speaker review (same note as the
  backend product dictionary).

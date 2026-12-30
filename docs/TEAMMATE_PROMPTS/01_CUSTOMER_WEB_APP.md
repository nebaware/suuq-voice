# TEAMMATE PROMPT 01 — CUSTOMER WEB STOREFRONT (`frontend/customer-app/`) — COMPLETE, OWNER-OWNED

> Status since v2.1 (and moved to `frontend/customer-app/` in the v3.0 layout):
> **this component is DONE and it is the project owner's personal feature.**
> READ `docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md` FIRST — it is binding.

## What this means for you

- **Do not open PRs against `frontend/customer-app/`.** The storefront is the owner's
  flagship feature (see the ownership table in `START_HERE.md`); only the owner commits to it.
- **Do read it.** It is the reference implementation of every team rule: real-API-only
  wiring, i18n dictionary pattern, token handling, skeleton/empty/error states, the purple
  design language, Vite config with the `/api` proxy. Copy its *patterns* into your own
  component folder — not its code files.
- If the team assigned you to "the customer app", your actual energy goes to your numbered
  component (02–05); storefront ideas go to the owner as GitHub Issues (e.g. wishlist,
  coupon codes, delivery-zone picker) and the owner decides.

## What already exists (so you don't re-plan it)

React 18 + Vite, CSS Modules, four-language UI dictionary (`am` Ge'ez / `orm` / `som` / `en`),
all against the live `/api/v1` — zero mock data:

| Screen | Route | API |
|---|---|---|
| Home: hero, category tiles (live counts), deals, trending, trust strip | `/` | `/api/v1/categories`, `/api/deals`, `/api/trending` |
| Catalog: market/category/price/sort filters + facet counts + paging | `/browse` | `/api/v1/products` |
| Product: price-history sparkline, seller trust + badges + reviews, similar, qty stepper, restock alert | `/product/:id` | `/api/v1/products/:id`, `/api/v1/sellers/:id`, `/api/price-history`, `/api/v1/alerts` |
| Seller profile: trust score bar, badges, listings, reviews | `/store/:id` | `/api/v1/sellers/:id` |
| Cart (client-side, localStorage) | `/cart` | — |
| Checkout: telebirr sandbox / Chapa / cash; multi-item = ONE bundle payment | `/checkout` | `POST /api/v1/checkout` → `/pay/:ref` |
| Orders: state-machine timeline, receipt modal, pay / cancel / dispute / rate | `/orders` | `/api/v1/orders`, `/:id`, `/:id/pay\|cancel\|dispute\|reviews` |
| Auth: login / register (buyer or seller) | `/login`, `/register` | `/api/v1/auth/*` |
| Profile: name, language, market + restock alerts | `/profile` | `GET/PATCH /api/v1/auth/me`, `/api/v1/alerts` |
| "Ask the market" grounded assistant + voice search (beta) | floating UI | `GET /api/v1/assistant` |

Run it: from the repo root `npm start` (serves the built storefront at `/`), or hot-reload
with `cd frontend/customer-app && npm install && npm run dev` (port 5173, proxies `/api`
and `/pay` to :3000).

Demo logins (password `demo1234`): buyers `+251911000012` (Genet), `+251911000013` (Omar).

## The 3-minute demo it already passes

1. Home → switch language to አማርኛ (hero + tiles re-render in Ge'ez).
2. Search `ማንጎ` → catalog with facets → open the first product.
3. Reserve 2 → cart → checkout with the demo buyer → telebirr sandbox → approve.
4. Orders → receipt serial visible → ask the assistant "what can I get under 100 birr?".

## If the owner ever asks you to help here

It happens only by explicit instruction, as a reviewed PR with the owner's sign-off, and
never touches: `src/i18n.js` (the language dictionary), `src/api.js` (the request layer),
or any checkout/payment screen. Those are the owner's files inside the owner's feature.

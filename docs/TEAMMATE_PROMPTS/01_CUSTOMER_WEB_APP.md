# TEAMMATE PROMPT 01 — CUSTOMER WEB STOREFRONT (`web/customer-app/`)

> Paste this whole file into your AI coding agent (or use it as your own brief).
> It assumes the repo is cloned and `npm start` runs the API on http://localhost:3000.
> READ `docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md` FIRST — it is binding.

## Your mission

Build the **customer-facing web storefront** of Suuq Voice: the shopping experience the
team's designers mocked up as "Mesrak Market — Smart Shopping Dashboard / E-Commerce UI"
(purple theme, banner + category tiles + product grid + cart + checkout + orders + AI
assistant chat). You adapt that design language to **Suuq Voice's** reality: a trilingual
Dire Dawa produce-and-goods marketplace where listings are born from voice notes, money is
ETB, and every product shows its live market, stock and seller trust.

## Stack & folder

- React 18 + Vite, Modular CSS (CSS Modules). No UI framework (MUI/Antd are rejected in review).
- Charts: none needed here except maybe price sparklines (recharts allowed).
- Folder: `web/customer-app/` (create it; include its own `package.json`, `vite.config.js`).
- Dev proxy: `/api` → `http://localhost:3000` (Vite `server.proxy`). Token in
  `localStorage` (`sv_token`), sent as `Authorization: Bearer …`.

## Screens (from the team's mockups, adapted)

1. **Landing / Home** (mockup: hero banner "Smart Shopping, Bigger Savings!")
   - Hero: "Speak it, sell it." + subline in the active language; CTA "Browse the market".
   - Category tiles row (from `GET /api/v1/categories` — icons: produce 🥭, grains 🌾,
     pulses 🫘, spices 🌶️, household 🧺, electronics 🔌, textiles 👕) with live counts.
   - **Trending products** (`GET /api/trending?limit=8`) and **Deals** (`GET /api/deals?limit=8&lang=`).
   - Trust strip: "Verified vendors · Digital receipts · telebirr & Chapa · Cash on pickup".
2. **Catalog / search results** (`GET /api/v1/products?q=&market=&category=&maxprice=&sort=&page=&lang=`)
   - Left filters: market (ashewa/taiwan/kefira), category, max price slider, sort
     (recommended / price / newest). Facet counts come from the response `facets`.
   - Product card: localized title, price "45 ETB/kg", remaining stock badge ("5kg left"),
     market chip, seller name + ★rating + ✓verified badge, "Reserve" button.
   - **Voice search button** (🎙): opens a sheet that records audio, and — since browsers
     restrict bots — offers the fallback "type what you'd say" box that calls the SAME
     pipeline: `POST /simulate` is NOT for customers; use `GET /api/v1/assistant?q=`
     for natural queries and `/api/v1/products?q=` for keyword ones. Label it honestly
     ("voice search (beta)") — on Telegram the same query is fully voice.
3. **Product detail** (`GET /api/v1/products/{id}?lang=`)
   - Title, price, unit, remaining, market, seller card with **badges + trust score**
     (`GET /api/v1/sellers/{sellerId}`), similar listings row, price-history sparkline
     (`GET /api/price-history?market=&product=`), "Reserve N" stepper.
   - Seller reviews list from the sellers endpoint.
4. **Cart & checkout**
   - Cart is client-side (localStorage). Checkout screen: review items → choose payment
     (telebirr sandbox / Chapa / cash on pickup) → `POST /api/v1/checkout`
     `{items:[{listingId, qty}], method}` → redirect to `payment.checkoutUrl`
     (open `/pay/TBX-…` page) or show cash instructions. Multi-item carts produce ONE
     bundle payment — show the combined total.
   - Guest mode: browsing works without login; checkout requires it
     (`POST /api/v1/auth/login` / `register` with phone + password).
5. **Orders** (`GET /api/v1/orders`) — status timeline using the state-machine vocabulary
   (reserved → paid → dispatched → delivered → rated), receipt serial + "View receipt"
   (`GET /api/v1/orders/{id}` returns localized `receiptText`), **Cancel** while reserved,
   **Dispute** button on paid+, **Rate 1–5** after delivered (`POST /api/v1/orders/{id}/reviews`).
6. **AI assistant** (mockup: chat window) — floating chat bubble "Ask the market":
   `GET /api/v1/assistant?q=&lang=`. Suggested chips: "Cheapest mango?", "What can I get
   under 100 birr?", "Most trusted seller?". Render the `sources` listing ids as
   clickable chips that open the product page. The assistant is grounded — never add
   claims the API didn't return.
7. **Auth screens** (mockups: login/register) — phone + password, register as buyer/seller
   (registering as seller offers store name + market pick), language picker with native
   names (አማርኛ / Afaan Oromoo / Soomaali / English).
8. **Profile** (`GET/PATCH /api/v1/auth/me`) — name, language, market; my restock alerts
   (`POST /api/v1/alerts`, show confirmation toast).

## Non-negotiables

- Language switcher in the top bar; ALL strings in 4 languages (keep a `src/i18n/`
  dictionary; Ge'ez script must render — test with ማንጎ). `?lang=` / user lang drives API labels.
- ETB formatting client-side: `1,250 ETB` (en), `1,250 ብር` (am).
- No wallet/balance/escrow UI anywhere (NBE line). Payments = checkout link + receipt.
- Empty/loading/error states everywhere; the API is local and fast but pretend it's flaky.
- Mobile-first responsive (most buyers are on phones); the Telegram Mini App already
  exists — your app is the full web experience and must still work at 360px width.

## Acceptance checklist (definition of done)

- [ ] `npm run dev` inside `web/customer-app/` serves the storefront against `npm start` at :3000.
- [ ] Home, catalog w/ filters+facets, product detail, cart, checkout (all 3 payment paths),
      orders with cancel/dispute/rate, assistant chat, login/register, profile — all wired to real API.
- [ ] 4-language switcher works on every screen; Ethiopic renders correctly.
- [ ] Reserve → pay (telebirr sandbox) → order shows PAID + receipt serial end-to-end.
- [ ] No mock/hardcoded product data; all money from API; no console errors.
- [ ] README.md in your folder: how to run, what's done, known gaps.
- [ ] Demo script (3 min): search "ማንጎ" → product → reserve 2 → telebirr checkout → orders →
      assistant "under 100 birr" → switch language to Afaan Oromoo.

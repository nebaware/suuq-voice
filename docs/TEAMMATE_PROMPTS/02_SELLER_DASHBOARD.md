# TEAMMATE PROMPT 02 — SELLER DASHBOARD (`frontend/seller-dashboard/`)

> Paste this whole file into your AI coding agent (or use it as your own brief).
> It assumes the repo is cloned and `npm start` runs the API on http://localhost:3000.
> READ `docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md` FIRST — it is binding.

## Your mission

Build the **Seller Center**: the web dashboard where a Dire Dawa vendor runs their stall.
The team's designers mocked this up as "Mesrak Market Seller Dashboard suite" (purple
sidebar suite: Dashboard, Products, Inventory, Orders, Sales Report). You adapt it to
Suuq Voice — where the **voice note is the primary way a listing is born**, prices get
market-median hints, stock versions sync with offline kiosks, and every seller has a
visible trust score and badges.

Login as a demo seller: `+251911000002` (Chaltu, produce, verified) or
`+251911000008` (Hanan Grains, plan=boost) — password `demo1234`.

## Stack & folder

- React 18 + Vite, Modular CSS, `recharts` for the charts. Folder: `frontend/seller-dashboard/`.
- Dev proxy `/api` → `http://localhost:3000`; Bearer token from login in `localStorage`.

## Screens (from the mockup suite, adapted)

1. **Dashboard home** — `GET /api/v1/seller/summary?days=14`
   - KPI cards: Total sales (GMV, ETB, +trend vs prior period from `revenueSeries`),
     Orders (count by status chips), Avg order value, Rating ★, **Trust score /100** with
     the badge row (verified ✓, top rated, super seller, boosted…).
   - Revenue chart (area, per-day `revenueSeries`), Top products bar list (`topProducts`),
     **Low stock alerts** list (`lowStock` — remaining ≤ 20%: "Potato 3kg left — restock?").
   - Open disputes count → links to Orders/Disputes tab.
2. **Products** — `GET /api/v1/seller/listings?status=`
   - Tabs: Active / Drafts (need your confirm!) / Paused / Expired.
   - Row: localized title, price, stock (sold/total), market, version chip (v3), status.
   - **"New listing" flows — build BOTH:**
     a. **Voice-style (the soul of Suuq Voice):** a big 🎙 panel: type-or-dictate the same
        sentence a vendor would speak ("mango 20 kg Ashewa 65 birr" — browser SpeechRecognition
        when available, textarea fallback) → `POST /api/v1/seller/listings {text}` → the AI
        draft card appears with extracted product/qty/price/market + duplicate warning +
        **price check verdict** → "Confirm & publish" (`POST .../{id}/confirm`). Show the
        four language titles the platform generated (🇬🇧🇪🇹🇴🇷🇸🇴) — that moment IS the demo.
     b. **Form mode:** product picker (from `GET /api/v1/categories` → product codes),
        qty, price, market → `POST /api/v1/seller/listings {product, quantity, unitPriceBirr, market}` → confirm.
   - Row actions: **Edit price/stock** (`PATCH .../{id}` — show the version bump), **Pause/
     Resume** (`PATCH {status:"pause"|"resume"}`), **Best-before date** for perishables
     (`POST .../{id}/expiry {expiresAt}` — powers the assistant's expiry answers).
3. **Inventory** — merge into Products or separate tab (mockup has it separate):
   - Current stock table with **remaining vs sold**, low-stock highlighting, and a
     "Kiosk sync" column showing `version` (this is the number offline kiosks base their
     sales on — mention it in the tooltip; operators see devices in the admin panel).
   - Restock hint: `GET /api/v1/price-suggestion?product=&market=` for the seller's top
     products — "Teff median today: 182 ETB (trend flat)".
4. **Orders** — `GET /api/v1/seller/orders?status=`
   - Tabs by status (mockup: Pending/Processing/Shipped/Delivered → use OUR vocabulary:
     reserved / awaiting_pickup / paid / dispatched / delivered / rated / cancelled / refunded).
   - Row: order id, product, qty, total, buyer first name, market, method, receipt serial.
   - Actions: **Reject** reserved orders (`POST .../reject` — releases the stock lock),
     **Cash confirmed** for awaiting_pickup cash orders (`POST .../cash-confirm` → issues
     the digital receipt — show the serial toast), **Dispute** on paid+.
   - Order drawer: full detail `GET /api/v1/orders/{id}` incl. localized receipt text.
5. **Sales report** — `GET /api/v1/seller/reports/sales?days=30`
   - Summary (rows, total ETB) + table (date, product, qty, unit price, total, method,
     status, receipt) + **Export CSV** button — link to `?format=csv` (browser download).
6. **My profile / plan** — `GET/PATCH /api/v1/auth/me` + trust breakdown
   (`GET /api/v1/sellers/{myId}`): show badges + score + what raises it (reviews, trades,
     verification, dispute-free record). Plan card (Free / Boost — billing is NOT in scope;
     show "contact operator to upgrade", no fake checkout).

## Non-negotiables

- **Nothing publishes without the seller's confirm** — mirror that in the UX: drafts are
  prominent, confirm is explicit, the AI-draft card shows exactly what was extracted.
- All money ETB formatted client-side; all strings 4 languages (top-bar switcher);
  Ge'ez renders (test: ማንጎ, ጤፍ).
- No escrow/wallet UI; receipts are read-only serials, never editable.
- Suspended sellers get `403 seller account is suspended` — render that state politely.

## Acceptance checklist (definition of done)

- [ ] All 6 screens wired to the real API; zero mock data.
- [ ] Voice-style listing flow: text → AI draft (4-language titles + price check) →
      confirm → appears in Active. This is the money shot of the whole project.
- [ ] Edit price bumps the version chip; pause hides it from the customer storefront
      (verify against `GET /api/v1/products`).
- [ ] Reject releases stock (verify remaining goes back up).
- [ ] CSV export downloads.
- [ ] README.md in your folder: run instructions, done list, gaps.
- [ ] Demo script (3 min): login Hanan → voice-style new listing → confirm → edit price →
      orders → cash-confirm → sales report export → trust score panel.

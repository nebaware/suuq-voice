# TEAMMATE PROMPT 03 — ADMIN PANEL (`frontend/admin-panel/`)

> Paste this whole file into your AI coding agent (or use it as your own brief).
> It assumes the repo is cloned and `npm start` runs the API on http://localhost:3000.
> READ `docs/TEAMMATE_PROMPTS/00_SHARED_CONTEXT.md` FIRST — it is binding.

## Your mission

Build the **Operator/Admin Panel**: mission control for the marketplace. The team's
designers mocked this up as "Mesrak Market Admin Panel" (purple suite: Dashboard with
KPIs + sales trend + activity feed, Users, Seller approvals, Product management, Reports).
You adapt it to Suuq Voice: operators approve/verify/suspend sellers, moderate listings,
resolve disputes with audited refunds, manage market agents and **edge kiosks**, and watch
the whole serverless marketplace breathe.

Login as the demo operator: `+251911000000` / `demo1234` (role `admin`).

## Stack & folder

- React 18 + Vite, Modular CSS, `recharts` for charts. Folder: `frontend/admin-panel/`.
- Dev proxy `/api` → `http://localhost:3000`; Bearer token in `localStorage`.
- RBAC note: every `/api/v1/admin/*` route requires the admin token — handle 403 with a
  clean "operator access only" screen.

## Screens (from the mockup suite, adapted)

1. **Dashboard** — `GET /api/v1/admin/overview?days=14`
   - KPI cards: Users, Sellers, Orders, GMV (ETB), Receipts, Avg rating, **Open disputes**,
     **AI listings** (share of listings born from the voice pipeline), **Edge kiosks**.
   - GMV + orders chart (per-day `gmvSeries`), category mix donut (`categoryMix`), market
     mix, top sellers table (with ★ ratings), **recent audit feed** (every action in the
     system: listing_confirmed, order_paid, cash_confirmed, dispute_resolved…).
   - Daily table `GET /api/v1/admin/reports/daily?days=14`.
2. **Users** — `GET /api/v1/admin/users?q=&role=`
   - Search (name/phone/store), role filter, status chips (banned/verified/sellerStatus).
   - Actions: **Ban / Unban** (`POST .../users/{id}/ban`), **Change role**
     (`POST .../users/{id}/role` — buyer/seller/agent/driver/admin; guard: the API refuses
     to ban admins). Show phones masked except to operators (this IS the operator view).
3. **Sellers / approvals** — `GET /api/v1/admin/sellers`
   - Cards or table with trust score, badges, plan, rating, trades.
   - Actions: **Verify** (`POST .../sellers/{id}/verify` — grants the ✓ verified badge),
     **Approve / Suspend** (`POST .../sellers/{id}/status` — suspended sellers cannot
     publish; say so in the UI), **Set plan** free/boost (`POST .../sellers/{id}/plan`).
   - Mockup has an "Approvals" queue with counts — model suspended/pending/approved as tabs.
4. **Products / moderation** — `GET /api/v1/admin/listings?q=&status=`
   - All listings incl. hidden/paused/expired. Actions: **Hide / Restore**
     (`POST .../listings/{id}/hide` — hidden listings vanish from the storefront).
   - Link each row to its public product page (`/products/{id}` on the customer app or
     just show the card inline).
5. **Orders & disputes** — `GET /api/v1/admin/orders?status=` and `GET /api/v1/admin/disputes?status=open`
   - Orders table with full filters (status vocabulary from the state machine).
   - **Dispute queue** (this is where trust is defended): open disputes with reason,
     buyer, seller, amount, age. Resolve actions: **Refund** (audited, writes a refund
     entry to the hash-chained ledger — show the resulting order status `refunded`) or
     **Dismiss** (`POST .../disputes/{orderId}/resolve {resolution, note}`).
6. **Agents & drivers** — `GET /api/v1/admin/agents`
   - Market agents (who sell on behalf of feature-phone vendors) and bajaj drivers.
   - **Assign agent → vendor** (`POST .../agents/{id}/assign {vendorId}`) — the audit
     trail records it; agent mode is how non-smartphone sellers join the marketplace.
7. **Edge kiosks** — `GET /api/v1/admin/edge/devices`
   - Device cards: id, label, market, seller, **last sync**, event counts
     (applied/conflict/duplicate/error). A "conflicts" count > 0 should glow — it means a
     kiosk tried to sell stock that had moved; the operator nudges that stall.
8. **Audit trail** — `GET /api/v1/admin/audit` — full feed, filterable by action string.

## Non-negotiables

- Every destructive action (ban, suspend, hide, refund) shows a confirm dialog that
  states the consequence plainly ("Refund 195 ETB to Genet — order ORD-0007 becomes
  refunded and a ledger entry is written").
- Money ETB, 4-language switcher (operators default to English but Amharic must work),
  Ge'ez script renders.
- No fake "delete user" or "edit order" buttons — the API deliberately has none; the audit
  log and hash-chained ledger are the integrity story. Show, don't rewrite.
- Read-only views must degrade gracefully if data is empty (fresh deployments).

## Acceptance checklist (definition of done)

- [ ] All 8 screens wired to the real API, zero mock data, RBAC handled.
- [ ] Ban → that user's login fails (verify via the API or customer app).
- [ ] Suspend seller → their publish attempt 403s; verify → badge appears on the
      customer storefront's seller profile.
- [ ] Refund dispute → order `refunded` + audit entry visible in the feed.
- [ ] Kiosk page renders the seeded devices (run `npm run edge` to generate more events).
- [ ] README.md in your folder: run instructions, done list, gaps.
- [ ] Demo script (3 min): overview → verify a seller → hide a listing → resolve the
      seeded teff dispute with refund → audit feed shows it all.

# Demo & presentation runbook

## A. Course presentation (5 minutes, "Serverless and Edge Computing")

1. **Framing (30 s).** "Our project is the Suuq Voice MVP from the DDU Hackathon — and it is
   built the way Chapter 4 says modern systems should be built: serverless compute, edge
   delivery, stateless functions, orchestrated workflows."
2. **Serverless API pattern (60 s).** `npm start`, open `http://localhost:3000/health` and
   `/catalog?lang=som`. Point out: one function handler (`backend/src/web/app.js`), no server to
   manage, catalog cached at the edge.
3. **Event-driven + stateless (60 s).** `npm run demo` — walk the printed steps: voice-note
   event → AI draft → confirmation → reservation → payment callback → receipt → delivery →
   ratings. Show `backend/src/core/store.js`: state is snapshotted OUTSIDE the isolate after every
   mutation ("isolate memory is only a cache" — the statelessness pattern).
4. **Orchestration + save-first (60 s).** Open `backend/src/services/orders.js`: the order state
   machine = the function-orchestration pattern; `applyPaymentCallback` persists order state
   BEFORE issuing the receipt (the Milestone-1 rule, asserted by the tests).
5. **Edge trade-offs (60 s).** Show `docs/SERVERLESS_EDGE.md` §4.3: latency/bandwidth/location
   mapping, the offline laptop = the irrigation-controller analogy, vendor lock-in answered by
   running the same handler on Cloudflare AND Node.
6. **Close (30 s).** `npm test` — 36 tests green including the full loop; zero runtime
   dependencies; deploy is one command (`npx wrangler deploy`).
7. **Optional v1.1 wow moment (45 s).** `npm run demo` steps 14-21: the deals engine ranks
   the cheaper vendor with a localized reason, a restock alert fires when a new avocado
   listing is confirmed, the Chapa sandbox completes a payment, and the analytics API shows
   GMV + top products — all computed inside the edge isolate.

## B. Hackathon use (48-hour build plan is in the SDLC blueprint §13)

1. **Create the bot** with @BotFather → `TELEGRAM_BOT_TOKEN`.
2. **Local rehearsal:** `npm start`; simulate flows with `POST /simulate` (no token needed).
3. **Go live:** deploy to Cloudflare (`npx wrangler deploy`), set the webhook:
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<worker>/telegram/webhook`
   with `secret_token` = your `TELEGRAM_WEBHOOK_SECRET`.
4. **Demo-day fallbacks (rehearse!):**
   - Live AI stalls → fixtures + rules provider already power the demo (no network needed);
   - Telegram unreachable → web catalog mirror + Mini App `/app` + `/simulate` on the laptop;
   - telebirr sandbox fails → Chapa local sandbox or cash-on-pickup (receipt confirmed at delivery).
5. **Record the fallback video** before demo day (2 minutes, no network) — this is the one
   runbook item the team must produce themselves.

## C. Resetting demo data

```bash
rm -rf .data && npm start      # Node: fresh seed on next boot
# Cloudflare: KV console -> delete the "state" key in SV_SNAPSHOT
```

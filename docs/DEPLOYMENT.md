# Deployment guide — Suuq Voice from laptop to live business

This is the operational runbook. The architecture rationale is in
[SERVERLESS_EDGE.md](SERVERLESS_EDGE.md); product docs are in the README.

**What is already production-shaped in the code:** one stateless handler, durable snapshot
outside the process, HMAC-verified payment callbacks (idempotent, save-first), hash-chained
ledger, consent gate, audit log, rate limits, edge-cacheable catalog, health endpoint.

---

## A. Run locally (2 minutes, no cloud account, no keys)

```bash
npm start          # http://localhost:3000  (landing, /catalog, /console?t=demo-console)
npm run demo       # 21-step end-to-end core loop printed — offline proof
npm test           # 36 tests green
```

Optional: `cp .env.example .env` and edit — every key is optional; with no keys the system
runs the deterministic offline AI + payment sandboxes (the degradation ladder).

Talk to the running system without Telegram:

```bash
curl -s localhost:3000/api/health
curl -s -X POST localhost:3000/simulate -H 'content-type: application/json' \
  -d '{"actorId":"u-chaltu","type":"voice_note","fixtureId":"orm_mango"}'
curl -s "localhost:3000/api/deals?lang=en"
```

## B. Go live on Telegram (works from a laptop first)

1. **Create the bot:** message @BotFather → `/newbot` → copy the token.
2. **Configure `.env`:** set `TELEGRAM_BOT_TOKEN`, a random `TELEGRAM_WEBHOOK_SECRET`,
   `BASE_URL` to your public HTTPS URL, `DEMO_MODE=0`. (`DRY_RUN` auto-disables when a
   bot token is present.)
3. **Expose the webhook** over HTTPS — either deploy (C or D below), or while testing from
   a laptop run your own tunnel and set `BASE_URL` to it.
4. **Register the webhook:**

```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d "url=$BASE_URL/telegram/webhook" \
  -d "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
  -d "allowed_updates=[\"message\",\"callback_query\"]"
```

5. **Verify:** open the bot in Telegram → `/start` → choose language → press *I agree* →
   send `/catalog`. Check `GET /api/health` and the operator console.
6. **Live voice (optional):** set `AI_PROVIDER=gemini` + `GEMINI_API_KEY`. Real voice notes
   then transcribe via Gemini (free tier); with no key/no network the fixtures + rules
   provider keep the product usable (documented degradation, not a failure).

## C. Deploy to Cloudflare Workers — the serverless/edge path

This is the path that matches the course theme: stateless function at edge PoPs, KV for
durable state, cron trigger for the Monday bulletin.

```bash
npx wrangler login
npx wrangler kv namespace create SV_SNAPSHOT     # put the id into wrangler.toml
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put PAYMENT_WEBHOOK_SECRET   # a NEW random value, not the dev default
npx wrangler secret put CONSOLE_TOKEN            # a NEW random value
npx wrangler secret put GEMINI_API_KEY           # optional, live voice
npx wrangler secret put CHAPA_PRIVATE_KEY        # optional, real Chapa checkout
```

In `backend/wrangler.toml` set `DEMO_MODE = "0"` and `AI_PROVIDER = "gemini"` for production, then:

```bash
npx wrangler deploy        # -> https://suuq-voice.<your-subdomain>.workers.dev
```

Then register the Telegram webhook against the workers.dev URL (step B.4). The Monday
04:00 UTC price-bulletin cron is already declared in `[triggers]`.

**Production database (beyond the pilot):** the MVP snapshots to one KV key — correct for
pilot scale, single-writer. For concurrent multi-region growth create D1 and run
`npx wrangler d1 execute suuq-db --file backend/schema.sql`, then uncomment the `[[d1_databases]]`
binding in `backend/wrangler.toml`; the store interface (`backend/src/core/store.js`) already mirrors the
per-entity schema, and `backend/src/adapters/cloudflare.js` is where the KV→D1 swap lands.

**Costs:** Workers free tier covers a city pilot; the paid plan (~$5/mo) removes daily
request limits. KV free tier is generous for snapshot writes at this scale.

## D. Deploy to a VPS (Docker or systemd)

**Docker (recommended):**

```bash
cp .env.example .env && nano .env        # DEMO_MODE=0, BASE_URL=https://api.your-domain.et
docker build -t suuq-voice .
docker run -d --name suuq-voice --restart unless-stopped -p 127.0.0.1:3000:3000 \
  --env-file .env -v suuq-data:/app/.data suuq-voice
```

Terminate TLS in front (Caddy example — automatic HTTPS):

```
api.your-domain.et {
  reverse_proxy 127.0.0.1:3000
}
```

**systemd (no Docker):**

```ini
# /etc/systemd/system/suuq-voice.service
[Unit]
Description=Suuq Voice
After=network-online.target
[Service]
WorkingDirectory=/opt/suuq-voice
EnvironmentFile=/opt/suuq-voice/.env
ExecStart=/usr/bin/node backend/src/adapters/node.js
Restart=always
User=suuq
[Install]
WantedBy=multi-user.target
```

Then: `systemctl enable --now suuq-voice`. Back up the `.data/state.json` snapshot
(that file IS the business record: ledger, receipts, listings, ratings).

## E. Payments: what is sandbox now, what is real

| Rail | Status in this codebase | To go live |
|---|---|---|
| **Cash on pickup** | Fully real today | Nothing to do — receipt confirmed at delivery |
| **Chapa** | Real gateway integration (API v2, verified against docs Dec 2026). Without a key it runs the offline `chapa_local` sandbox | Register at developer.chapa.co (test keys free) → set `CHAPA_PRIVATE_KEY` → point their webhook at `POST https://…/payments/webhook/chapa` → go-live needs their business KYC |
| **telebirr** | `telebirr_mock` is an honest SANDBOX SIMULATION (HMAC-signed callbacks, same state machine, no real money) | Real telebirr requires the Ethio Telecom super-app developer agreement (business license, KYB, portal onboarding). The adapter seam is `backend/src/services/payments.js` — the real provider implements the same session+callback contract, and nothing else changes |

Platform-side the money rule is already respected: Suuq Voice never holds funds
(the NBE bright line), every payment is provider-scoped, receipts are issued only after
the order state is persisted, and the ledger records each transition.

## F. Go-live checklist (turning the pilot into the business)

1. `DEMO_MODE=0` (disables `/simulate`), new random `PAYMENT_WEBHOOK_SECRET` and `CONSOLE_TOKEN`.
2. TLS everywhere; `BASE_URL` matches the public certificate.
3. Uptime monitor on `GET /api/health` (any free checker).
4. Backup plan: nightly export of the KV `state` key (Workers) or `.data/state.json` (VPS).
5. Onboard the first market: agents register vendors through the bot (consent gate → voice
   listing); seed prices for the pilot markets via `/api/listings` or a run of `scripts/seed.js`.
6. Train operators on `/console` (dispatch trips, confirm cash) and `/bulletin` (Monday prices).
7. Review `state.audit` weekly — every privileged action is there by design.

**Known limits (say them out loud, fix when they bite):** single-region writer (→ D1 path),
voice clips not persisted in the MVP (R2 binding prepared with the 30-day TTL design),
telegram get-file requires the bot to download audio within Telegram's limits (20 MB via
bot API — voice notes are far below that).


## v2.0 channels & edge runbook

### USSD (feature phones)
1. Register the callback URL with your aggregator (Africa's Talking or compatible):
   `POST https://<deployment>/api/ussd` — replies are `CON`/`END` plain text.
2. Local testing without any gateway: `GET /api/ussd/simulate?text=1*1*1*1*2`.
3. Set `USSD_GATEWAY_URL` if the aggregator requires callback registration via API.
   USSD trades settle **cash on pickup** by design (no payment rails on GSM menus).

### SMS (feature phones)
1. Point the gateway webhook to `POST https://<deployment>/api/sms/incoming`
   (body `{from, text}` — AT-compatible).
2. Outbound replies queue in `/api/sms/outbox` in dry-run; poll it from the gateway
   relay or set `SMS_API_KEY` + `SMS_SENDER_ID` when the provider is live.

### Edge kiosks
1. On the tablet/Pi: `node frontend/edge-kiosk/client.js register --label "Ashewa kiosk 01" --market ashewa --seller u-hanan`
   (production `DEMO_MODE=0` requires an operator token for enrollment).
2. Daily driver: the kiosk app (teammate brief 05) or the CLI
   (`sale`, `sync`, `catalog`). Secrets live only in `frontend/edge-kiosk/.device.json` (git-ignored).
3. Operators watch device health at `GET /api/v1/admin/edge/devices` (conflicts glow).

### One origin, six components (Workers Static Assets)

The Node adapter serves the storefront at `/` plus `/seller`, `/admin`, `/driver`,
`/kiosk`. Workers deploys serve the identical layout through Static Assets:

```bash
npm run build:web     # builds all five web components
npm run stage:static  # stages dist-static/ (storefront root + 4 mounts)
```

Uncomment the `[assets]` block in `backend/wrangler.toml` (it points at `dist-static/` with
`run_worker_first` keeping `/api/*` and the webhook on the isolate), then
`npx wrangler deploy`. Non-API routes never hit the Worker - they come from the
edge cache, which is exactly the "serve UI from the edge, compute at the edge" story.

### Web dashboards (teammates)
- Contract: `docs/openapi.yaml`. Briefs: `docs/TEAMMATE_PROMPTS/` (in-repo since v3.0).
- Set `AUTH_SECRET` to a strong random value per deployment (rotating it revokes all
  web sessions — cheap and safe).
- CORS: same-origin via the dev proxy in production serve the built apps from the same
  domain, or add your allowed origins in front of the worker (recommended for the pilot).

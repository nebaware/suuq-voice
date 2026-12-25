// Application assembly: one stateless handler, every route, every guardrail.
// This single `handle(request, env)` is what both the Cloudflare Worker and the Node
// adapter expose - write once, run at the edge or on a laptop (anti-lock-in).

import { createRouter, json, html, readJson } from "../core/router.js";
import { initStore, saveStore, getState, audit } from "../core/store.js";
import { seedState, seedListings } from "../core/seed.js";
import { appendLedger, verifyChain } from "../core/ledger.js";
import { handleUpdate, notifyUser, rateKeyboard } from "../channels/bot.js";
import { transition } from "../services/orders.js";
import { dispatchTrip, driverUpdate } from "../services/deliveries.js";
import { createPaymentSession, verifyPaymentSignature, handleProviderCallback } from "../services/payments.js";
import { buildBulletin } from "../services/bulletin.js";
import { queryListings, createDirect } from "../services/listings.js";
import { landingPage, catalogPage, payPage, paymentResultPage } from "./pages.js";

export function createApp() {
  const router = createRouter();

  const wrap = (fn) => async ({ request, env, params, url }) => {
    await initStore(env);
    env.state = getState();
    // Auto-seed on first boot of a fresh deployment (demo data; production replaces this
    // with the D1 migration path - see schema.sql).
    if (!env.state.seeded) {
      seedState(env.state);
      seedListings(env.state, { listingsService: { createDirect: (input) => createDirect(env.state, input) } });
      env.state.seeded = true;
      await saveStore(env);
    }
    env.outbox = env.outbox || [];
    return fn({ request, env, params, url });
  };

  // ── health & landing ─────────────────────────────────────────────────
  router.add("GET", "/", wrap(({ env }) => landingPage(env)));
  router.add("GET", "/health", wrap(() => json({ ok: true, service: "suuq-voice", time: new Date().toISOString() })));
  router.add("GET", "/stats", wrap(({ env }) => stats(env)));
  router.add("GET", "/api/stats", wrap(({ env }) => stats(env)));

  // ── web surfaces (edge-cacheable) ────────────────────────────────────
  router.add("GET", "/catalog", wrap(({ url, env }) => catalogPage(env, {
    lang: url.searchParams.get("lang") || "am",
    market: url.searchParams.get("market"),
  })));
  router.add("GET", "/m/:market", wrap(({ params, url, env }) => catalogPage(env, {
    lang: url.searchParams.get("lang") || "am",
    market: params.market,
  })));

  // ── Telegram webhook (the Serverless API pattern) ─────────────────────
  router.add("POST", "/telegram/webhook", wrap(async ({ request, env }) => {
    const secret = env.TELEGRAM_WEBHOOK_SECRET;
    if (secret) {
      const header = request.headers.get("x-telegram-bot-api-secret-token");
      if (header !== secret) return json({ ok: false, error: "bad webhook secret" }, 401);
    }
    const update = await readJson(request);
    const outbox = [];
    env.outbox = outbox;
    await handleUpdate(update, env);
    await saveStore(env);
    return json({ ok: true, outbox });
  }));

  // ── demo simulator: drives the REAL handler with synthetic updates ────
  router.add("POST", "/simulate", wrap(async ({ request, env }) => {
    if (env.DEMO_MODE !== "1") return json({ ok: false, error: "simulator disabled (DEMO_MODE=0)" }, 403);
    const body = await readJson(request);
    const actorId = body.actorId || "u-chaltu";
    const actor = env.state.users[actorId] || { id: actorId, role: "seller", lang: "am" };
    const update = buildSyntheticUpdate(body, actor);
    const outbox = [];
    env.outbox = outbox;
    await handleUpdate(update, env);
    await saveStore(env);
    return json({ ok: true, outbox, actor: { id: actorId, role: actor.role, lang: actor.lang } });
  }));

  // ── payments ─────────────────────────────────────────────────────────
  router.add("GET", "/pay/:ref", wrap(({ params, env }) => {
    const session = env.state.payments[params.ref];
    if (!session) return json({ ok: false, error: "unknown payment session" }, 404);
    return payPage(env, session);
  }));
  router.add("GET", "/payments/callback/:provider", wrap(async ({ params, url, env }) => {
    const ref = url.searchParams.get("ref") || "";
    const result = url.searchParams.get("result") || "failed";
    const sig = url.searchParams.get("sig") || "";
    const okSig = await verifyPaymentSignature(env, { provider: params.provider, ref, result, signature: sig });
    if (!okSig) return json({ ok: false, error: "invalid callback signature" }, 401);
    const { order, receipt, idempotent } = await handleProviderCallback(env.state, env, {
      provider: params.provider,
      ref,
      result,
    });
    await saveStore(env);
    if (order && receipt) {
      // notify buyer + seller that payment truth landed (no screenshots needed)
      await notifyUser(env, order.buyerId, t_paid(receipt.serial));
      await notifyUser(env, order.sellerId, t_sold(order));
    }
    return paymentResultPage(env, { ref, paid: result === "success" && !!receipt, orderId: order ? order.id : null, serial: receipt ? receipt.serial : null });
  }));

  // ── operator console (JSON APIs; UI in pages via /console) ────────────
  router.add("GET", "/api/listings", wrap(({ url, env }) => json({
    ok: true,
    listings: queryListings(env.state, {
      market: url.searchParams.get("market"),
      product: url.searchParams.get("product"),
    }),
  })));
  router.add("GET", "/api/orders", wrap(({ env }) => json({ ok: true, orders: Object.values(env.state.orders) })));
  router.add("GET", "/api/receipt/:serial", wrap(({ params, env }) => {
    const r = env.state.receipts[params.serial];
    return r ? json({ ok: true, receipt: r }) : json({ ok: false, error: "unknown serial" }, 404);
  }));
  router.add("GET", "/api/bulletin", wrap(({ url, env }) => {
    const market = url.searchParams.get("market") || "ashewa";
    const lang = url.searchParams.get("lang") || "am";
    const b = buildBulletin(env.state, market, lang);
    return json({ ok: true, bulletin: b });
  }));
  router.add("GET", "/api/ledger", wrap(async ({ env }) => {
    const v = await verifyChain(env.state.ledger);
    return json({ ok: true, verify: v, entries: env.state.ledger.slice(-10) });
  }));

  router.add("POST", "/api/console/action", wrap(async ({ request, env }) => {
    const token = request.headers.get("x-console-token") || "";
    if (token !== (env.CONSOLE_TOKEN || "demo-console")) {
      return json({ ok: false, error: "unauthorized" }, 401);
    }
    const body = await readJson(request);
    const outbox = [];
    env.outbox = outbox;
    let result = null;
    switch (body.action) {
      case "dispatch": {
        result = dispatchTrip(env.state, {
          orderIds: body.orderIds,
          driverId: body.driverId || "u-abebe",
          actorId: "u-admin",
        });
        for (const oid of body.orderIds) {
          await notifyUser(env, env.state.orders[oid].buyerId, "🛺 " + tripText(result));
        }
        break;
      }
      case "driver_update": {
        result = await driverUpdate(env.state, { tripId: body.tripId, action: body.tripAction, actorId: body.driverId || "u-abebe" });
        for (const r of result.results) {
          const o = env.state.orders[r.orderId];
          await notifyUser(env, o.buyerId, "📦 Delivered! Rate your trade:", rateKeyboard(r.orderId));
          await notifyUser(env, o.sellerId, "📦 Order " + r.orderId + " delivered. Cash confirmed: " + (o.method === "cash" ? "yes" : "n/a"));
        }
        break;
      }
      case "refund": {
        result = transition(env.state, body.orderId, "refunded", "u-admin");
        await appendLedger(env.state, {
          userId: env.state.orders[body.orderId].buyerId,
          orderId: body.orderId,
          type: "refund",
          amount: env.state.orders[body.orderId].totalBirr,
        });
        break;
      }
      case "ban": {
        const u = env.state.users[body.userId];
        if (!u) throw new Error("unknown user");
        u.banned = body.banned !== false;
        audit(env.state, { actorId: "u-admin", action: u.banned ? "user_banned" : "user_unbanned", detail: body.userId });
        result = u;
        break;
      }
      case "agent_for": {
        const a = env.state.users[body.agentId];
        if (!a) throw new Error("unknown agent");
        a.agentFor = body.vendorId;
        audit(env.state, { actorId: "u-admin", action: "agent_assigned", detail: `${body.agentId} -> ${body.vendorId}` });
        result = a;
        break;
      }
      default:
        throw new Error("unknown console action: " + body.action);
    }
    await saveStore(env);
    return json({ ok: true, result, outbox });
  }));

  // Simple console UI (token via ?t=; demo default "demo-console")
  router.add("GET", "/console", wrap(({ url, env }) => {
    const token = url.searchParams.get("t") || "";
    if (token !== (env.CONSOLE_TOKEN || "demo-console")) return html("<h1>401</h1>", 401);
    const s = env.state;
    const rows = Object.values(s.orders)
      .slice(-20)
      .reverse()
      .map((o) => `<tr><td>${o.id}</td><td>${o.productCode}</td><td>${o.quantity}${o.unit}</td><td>${o.totalBirr}</td><td>${o.status}</td><td>${o.method || "-"}</td></tr>`)
      .join("");
    const trips = Object.values(s.deliveries)
      .slice(-10)
      .reverse()
      .map((tr) => `<tr><td>${tr.id}</td><td>${tr.orderIds.join(", ")}</td><td>${tr.status}</td><td>${tr.feeBirr} birr</td></tr>`)
      .join("");
    return page_console_body(`
      <h1>Operator console <span class="badge">demo</span></h1>
      <p class="muted">Disputes, dispatch and bans are audit-logged (NFR-8). Token: ?t=...</p>
      <h2>Recent orders</h2>
      <div class="overflow-x"><table><tr><th>Order</th><th>Product</th><th>Qty</th><th>Total</th><th>Status</th><th>Method</th></tr>${rows}</table></div>
      <h2>Delivery trips</h2>
      <div class="overflow-x"><table><tr><th>Trip</th><th>Orders</th><th>Status</th><th>Fee</th></tr>${trips}</table></div>
      <h2>API actions</h2>
      <p class="muted">POST /api/console/action with header x-console-token. Actions: dispatch, driver_update, refund, ban, agent_for.</p>
    `);
  }));

  return router;
}

function stats(env) {
  const s = env.state;
  return json({
    users: Object.keys(s.users).length,
    listings: Object.keys(s.listings).length,
    orders: Object.keys(s.orders).length,
    receipts: Object.keys(s.receipts).length,
    trips: Object.keys(s.deliveries).length,
    ledgerEntries: s.ledger.length,
    auditEvents: s.audit.length,
  });
}

function t_paid(serial) {
  return "✅ Payment confirmed. Receipt " + serial + " issued - no screenshots needed.";
}
function t_sold(order) {
  return "💰 Sold: " + order.quantity + order.unit + " " + order.productCode + " for " + order.totalBirr + " birr (" + order.id + ")";
}
function tripText(trip) {
  return "Trip " + trip.id + " dispatched: " + trip.orderIds.join(", ") + " · driver confirms pickup & drop-off";
}
function page_console_body(body) {
  return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Console · Suuq Voice</title><style>
:root { --accent:#D4875A; --line:#DDD0C8; }
body { font-family: -apple-system, "Segoe UI", Roboto, "Noto Sans Ethiopic", sans-serif; color:#1A2330; margin:0; }
.wrap { max-width: 960px; margin: 0 auto; padding: 24px 16px; }
h1 { margin: 8px 0; } .badge { background:#F8F0EB; border:1px solid var(--line); border-radius:99px; padding:2px 10px; font-size:.8rem; color:#92400E; }
table { border-collapse: collapse; width: 100%; font-size: .92rem; }
th { text-align:left; background: var(--accent); color:#fff; padding:8px 10px; } td { border-bottom:1px solid var(--line); padding:8px 10px; }
.muted { color:#687078; font-size:.85rem; } .overflow-x { overflow-x:auto; }
</style></head><body><div class="wrap">${body}</div></body></html>`);
}

// Synthetic Telegram-shaped updates for /simulate (demo & tests).
function buildSyntheticUpdate(body, actor) {
  const base = {
    update_id: Math.floor(Math.random() * 1e9),
    from: { id: 1000 + Math.abs(hashCode(actor.id)), username: actor.handle ? actor.handle.replace("@", "") : actor.id, first_name: actor.name },
    chat: { id: 1000 + Math.abs(hashCode(actor.id)) },
  };
  if (body.type === "voice_note") {
    return { ...base, message: { ...base, from: base.from, chat: base.chat, voice: { file_id: "fixture:" + (body.fixtureId || "orm_mango"), duration: 14 } } };
  }
  if (body.type === "callback") {
    return { ...base, callback_query: { data: body.data, from: base.from, message: { chat: { id: base.chat.id } } } };
  }
  return { ...base, message: { ...base, from: base.from, chat: base.chat, text: body.text || "/start" } };
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) | 0;
  return h;
}

// /api/v1 - the dashboard API layer (v2.0): the integration contract for the three
// web front-ends the team is building on top of Suuq Voice:
//   • Customer storefront  (React web app - shopping, checkout, assistant)
//   • Seller dashboard     (analytics, listings, inventory, orders, reports)
//   • Admin panel          (users, sellers, moderation, disputes, reports)
// Plus the channel endpoints (USSD gateway, SMS gateway) and the edge-device sync API.
//
// Conventions (kept identical everywhere - see docs/openapi.yaml):
//   - auth: "Authorization: Bearer SVT..." tokens from POST /api/v1/auth/login
//   - errors: { ok: false, error: "<message>" } with a truthful HTTP status
//   - money: birr, numbers (never pre-formatted strings); the client formats
//   - language: ?lang=en|am|orm|som picks the display language of names/titles

import { json, readJson } from "../core/router.js";
import { saveStore } from "../core/store.js";
import * as auth from "../services/webauth.js";
import { ApiError } from "../services/webauth.js";
import { productCard, orderCard, sellerCard, reviewCard, categoryList } from "../services/dto.js";
import { searchListings } from "../services/search.js";
import { queryListings, createDraft, confirmListing, updateListing, setListingExpiry } from "../services/listings.js";
import { reserve, cancelOrder, choosePayment } from "../services/orders.js";
import { createPaymentSession } from "../services/payments.js";
import { createChapaSession } from "../services/chapa.js";
import { rate } from "../services/ratings.js";
import { recordPricePoint } from "../services/insights.js";
import { ask } from "../services/assistant.js";
import { suggestPrice } from "../services/pricing.js";
import { sellerAnalytics, sellerSalesReport, adminAnalytics, adminDailyReport } from "../services/dashboard.js";
import { badgesFor, trustScore, trustBreakdown } from "../services/trust.js";
import * as mod from "../services/moderation.js";
import { setRestockAlert } from "../services/recommend.js";
import { registerDevice, syncEvents, edgeCatalogSigned, deviceStats, signatureBase } from "../services/edge.js";
import { ussdSession } from "../channels/ussd.js";
import { handleSmsIn } from "../channels/sms.js";
import { extractListing } from "../ai/extract.js";
import { checkNewListing, duplicateListingWarning } from "../services/guard.js";
import { receiptText } from "../services/receipts.js";
import { confirmCash } from "../services/receipts.js";
import { MARKETS, productByCode, productByAlias } from "../i18n/products.js";

const SELLER_ROLES = ["seller", "agent", "admin"];
const num = (v) => (v === null || v === undefined || v === "" ? null : parseFloat(v));

export function mountApiV1(router, wrap) {
  // Central error funnel: ApiError keeps its status; anything else is a 500.
  const h = (fn) =>
    wrap(async (ctx) => {
      try {
        const res = await fn(ctx);
        await saveStore(ctx.env);
        return res;
      } catch (err) {
        if (err instanceof ApiError) return json({ ok: false, error: err.message }, err.status);
        console.error("api/v1 error:", err);
        return json({ ok: false, error: String((err && err.message) || err) }, 500);
      }
    });

  const me = (state, env, request, url, roles = null) =>
    auth.requireUser(state, env, request, { url, roles });

  // ── index (discoverability for teammates) ───────────────────────────────
  router.add("GET", "/api/v1", h(({ env }) => json({
    ok: true,
    service: "suuq-voice",
    version: "2.0.0",
    contract: "docs/openapi.yaml",
    groups: ["auth", "catalog", "orders", "seller", "admin", "assistant", "channels", "edge"],
    demoAccounts: { note: 'password "demo1234" for all seeded accounts', admin: "+251911000000", seller: "+251911000002", buyer: "+251911000012" },
  })));

  // ── auth ────────────────────────────────────────────────────────────────
  router.add("POST", "/api/v1/auth/register", h(async ({ request, env }) => {
    const body = await readJson(request);
    const user = await auth.register(env.state, body);
    const token = await auth.makeToken(env, user);
    return json({ ok: true, token, user: auth.publicUser(user) }, 201);
  }));
  router.add("POST", "/api/v1/auth/login", h(async ({ request, env }) => {
    const body = await readJson(request);
    const user = await auth.login(env.state, body);
    const token = await auth.makeToken(env, user);
    return json({ ok: true, token, user: auth.publicUser(user) });
  }));
  router.add("GET", "/api/v1/auth/me", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url);
    return json({ ok: true, user: auth.publicUser(user) });
  }));
  router.add("PATCH", "/api/v1/auth/me", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url);
    const body = await readJson(request);
    if (body.name && String(body.name).trim().length >= 2) user.name = String(body.name).trim();
    if (["en", "am", "orm", "som"].includes(body.lang)) user.lang = body.lang;
    if (body.storeName && user.role === "seller") user.storeName = String(body.storeName).trim();
    if (MARKETS[body.market]) user.market = body.market;
    env.state.audit.push({ ts: new Date().toISOString(), actorId: user.id, onBehalfOf: null, action: "profile_updated", detail: user.id });
    return json({ ok: true, user: auth.publicUser(user) });
  }));

  // ── catalog (public) ────────────────────────────────────────────────────
  router.add("GET", "/api/v1/products", h(({ url, env }) => {
    const lang = url.searchParams.get("lang") || "en";
    const out = searchListings(env.state, {
      query: url.searchParams.get("q"),
      market: url.searchParams.get("market"),
      category: url.searchParams.get("category"),
      minPrice: num(url.searchParams.get("minprice")),
      maxPrice: num(url.searchParams.get("maxprice")),
      sort: url.searchParams.get("sort") || "recommended",
      page: parseInt(url.searchParams.get("page") || "1", 10),
      limit: Math.min(50, parseInt(url.searchParams.get("limit") || "20", 10)),
    });
    return json({
      ok: true,
      total: out.total, page: out.page, limit: out.limit, facets: out.facets,
      items: out.items.map(({ listing, relevance }) => {
        const card = productCard(env.state, listing, { lang });
        if (url.searchParams.get("q")) card.relevance = relevance;
        return card;
      }),
    });
  }));
  router.add("GET", "/api/v1/products/:id", h(({ params, url, env }) => {
    const lang = url.searchParams.get("lang") || "en";
    const l = env.state.listings[params.id];
    if (!l) throw new ApiError(404, "listing not found: " + params.id);
    const others = queryListings(env.state, { product: l.productCode }).filter((x) => x.id !== l.id).slice(0, 3);
    return json({
      ok: true,
      product: productCard(env.state, l, { lang }),
      similar: others.map((x) => productCard(env.state, x, { lang })),
      seller: sellerCard(env.state, l.sellerId, { lang }),
    });
  }));
  router.add("GET", "/api/v1/categories", h(({ env }) => json({ ok: true, categories: categoryList(env.state) })));
  router.add("GET", "/api/v1/markets", h(() => json({
    ok: true,
    markets: Object.entries(MARKETS).map(([code, m]) => ({ code, name: m.name })),
  })));
  router.add("GET", "/api/v1/sellers/:id", h(({ params, url, env }) => {
    const lang = url.searchParams.get("lang") || "en";
    const card = sellerCard(env.state, params.id, { lang, listings: true });
    if (!card) throw new ApiError(404, "seller not found");
    return json({
      ok: true,
      seller: { ...card, badges: badgesFor(env.state, params.id), trustScore: trustScore(env.state, params.id), trustBreakdown: trustBreakdown(env.state, params.id) },
      reviews: env.state.reviews.filter((r) => r.targetId === params.id).slice(-20).reverse().map((r) => reviewCard(env.state, r)),
    });
  }));
  router.add("GET", "/api/v1/price-suggestion", h(({ url, env }) => {
    const product = productByAlias(url.searchParams.get("product") || "");
    const market = MARKETS[url.searchParams.get("market")] ? url.searchParams.get("market") : null;
    const price = num(url.searchParams.get("price"));
    if (!product) throw new ApiError(400, "product required (name or code)");
    return json({ ok: true, suggestion: suggestPrice(env.state, { product: product.code, market: market || "ashewa", priceBirr: price ?? 0 }) });
  }));

  // ── assistant (public, grounded) ───────────────────────────────────────
  router.add("GET", "/api/v1/assistant", h(({ url, env }) => {
    const q = url.searchParams.get("q") || "";
    const lang = url.searchParams.get("lang") || "en";
    return json({ ok: true, ...ask(env.state, { question: q, lang }) });
  }));

  // ── orders (buyer) ─────────────────────────────────────────────────────
  router.add("POST", "/api/v1/orders", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url);
    const body = await readJson(request);
    const qty = parseInt(body.qty || "1", 10);
    const order = reserve(env.state, { listingId: body.listingId, buyerId: user.id, qty });
    const l = env.state.listings[body.listingId];
    if (l) recordPricePoint(env.state, { market: l.location, product: l.productCode, priceBirr: l.unitPriceBirr, kind: "order" });
    return json({ ok: true, order: orderCard(env.state, order, { lang: user.lang }) }, 201);
  }));
  router.add("POST", "/api/v1/checkout", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url);
    const body = await readJson(request);
    if (!Array.isArray(body.items) || !body.items.length) throw new ApiError(400, "items[] required: [{listingId, qty}]");
    const orders = body.items.map((it) => reserve(env.state, { listingId: it.listingId, buyerId: user.id, qty: parseInt(it.qty || "1", 10) }));
    if (orders.length > 1) {
      // multi-item cart: one bundle payment session covering all reserved orders
      const session = createPaymentSession(env.state, { orderIds: orders.map((o) => o.id), provider: "telebirr_mock" });
      return json({
        ok: true,
        orders: orders.map((o) => orderCard(env.state, o, { lang: user.lang })),
        payment: { provider: "telebirr_mock", ref: session.ref, amountBirr: session.amountBirr, checkoutUrl: "/pay/" + session.ref },
      }, 201);
    }
    const order = orders[0];
    const method = body.method === "chapa" ? "chapa_local" : body.method === "cash" ? "cash" : "telebirr_mock";
    if (method === "cash") {
      choosePayment(env.state, { orderId: order.id, method: "cash", actorId: user.id });
      return json({ ok: true, orders: [orderCard(env.state, order, { lang: user.lang })], payment: { provider: "cash" } }, 201);
    }
    if (method === "chapa_local") {
      const session = await createChapaSession(env.state, env, { orderId: order.id });
      return json({ ok: true, orders: [orderCard(env.state, order, { lang: user.lang })], payment: { provider: "chapa_local", ref: session.ref, amountBirr: session.amountBirr, checkoutUrl: session.checkoutUrl || "/pay/" + session.ref } }, 201);
    }
    const session = createPaymentSession(env.state, { orderId: order.id, provider: "telebirr_mock" });
    return json({ ok: true, orders: [orderCard(env.state, order, { lang: user.lang })], payment: { provider: "telebirr_mock", ref: session.ref, amountBirr: session.amountBirr, checkoutUrl: "/pay/" + session.ref } }, 201);
  }));
  router.add("GET", "/api/v1/orders", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url);
    const status = url.searchParams.get("status");
    let orders = Object.values(env.state.orders).filter((o) => o.buyerId === user.id);
    if (status) orders = orders.filter((o) => o.status === status);
    return json({ ok: true, orders: orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((o) => orderCard(env.state, o, { lang: user.lang })) });
  }));
  router.add("GET", "/api/v1/orders/:id", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url);
    const requestedLang = url.searchParams.get("lang");
    const lang = ["en", "am", "orm", "som"].includes(requestedLang) ? requestedLang : user.lang || "am";
    const o = env.state.orders[params.id];
    if (!o) throw new ApiError(404, "order not found");
    if (o.buyerId !== user.id && o.sellerId !== user.id && user.role !== "admin") throw new ApiError(403, "not your order");
    const serial = (env.state.receiptsByOrder || {})[o.id];
    return json({
      ok: true,
      order: orderCard(env.state, o, { lang }),
      receiptText: serial ? receiptText(env.state, serial, lang) : null,
    });
  }));
  router.add("POST", "/api/v1/orders/:id/pay", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url);
    const o = env.state.orders[params.id];
    if (!o) throw new ApiError(404, "order not found");
    if (o.buyerId !== user.id) throw new ApiError(403, "not your order");
    const body = await readJson(request);
    const method = body.method === "chapa" ? "chapa_local" : body.method === "cash" ? "cash" : "telebirr_mock";
    if (method === "cash") {
      choosePayment(env.state, { orderId: o.id, method: "cash", actorId: user.id });
      return json({ ok: true, payment: { provider: "cash", note: "pay the seller at pickup; the receipt is confirmed at hand-over" } });
    }
    if (method === "chapa_local") {
      const session = await createChapaSession(env.state, env, { orderId: o.id });
      return json({ ok: true, payment: { provider: "chapa_local", ref: session.ref, amountBirr: session.amountBirr, checkoutUrl: session.checkoutUrl || "/pay/" + session.ref } });
    }
    const session = createPaymentSession(env.state, { orderId: o.id, provider: "telebirr_mock" });
    return json({ ok: true, payment: { provider: "telebirr_mock", ref: session.ref, amountBirr: session.amountBirr, checkoutUrl: "/pay/" + session.ref } });
  }));
  router.add("POST", "/api/v1/orders/:id/cancel", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url);
    const o = env.state.orders[params.id];
    if (!o) throw new ApiError(404, "order not found");
    if (o.buyerId !== user.id && o.sellerId !== user.id && user.role !== "admin") throw new ApiError(403, "not your order");
    const order = cancelOrder(env.state, { orderId: params.id, actorId: user.id });
    return json({ ok: true, order: orderCard(env.state, order, { lang: user.lang }) });
  }));
  router.add("POST", "/api/v1/orders/:id/reviews", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url);
    const body = await readJson(request);
    const review = rate(env.state, { orderId: params.id, authorId: user.id, rating: parseInt(body.rating, 10), comment: body.comment || null });
    return json({ ok: true, review: reviewCard(env.state, review) }, 201);
  }));
  router.add("POST", "/api/v1/orders/:id/dispute", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url);
    const body = await readJson(request);
    const dispute = mod.openDispute(env.state, { orderId: params.id, actorId: user.id, reason: body.reason });
    return json({ ok: true, dispute }, 201);
  }));
  router.add("POST", "/api/v1/alerts", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url);
    const body = await readJson(request);
    const alert = setRestockAlert(env.state, { userId: user.id, product: body.product, market: body.market || null });
    return json({ ok: true, alert }, 201);
  }));

  // ── seller dashboard ───────────────────────────────────────────────────
  const sellerGuard = (user) => {
    if (!SELLER_ROLES.includes(user.role)) throw new ApiError(403, "seller role required");
    if (user.role === "seller" && user.sellerStatus === "suspended") throw new ApiError(403, "your seller account is suspended - contact the operator");
  };

  router.add("GET", "/api/v1/seller/summary", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    return json({ ok: true, summary: sellerAnalytics(env.state, user.id, { days: parseInt(url.searchParams.get("days") || "14", 10) }) });
  }));
  router.add("GET", "/api/v1/seller/listings", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const status = url.searchParams.get("status");
    const lang = user.lang || "en";
    let rows = Object.values(env.state.listings).filter((l) => l.sellerId === user.id);
    if (status) rows = rows.filter((l) => l.status === status);
    return json({
      ok: true,
      listings: rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((l) => productCard(env.state, l, { lang })),
    });
  }));
  router.add("POST", "/api/v1/seller/listings", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    sellerGuard(user);
    const body = await readJson(request);
    if (body.text) {
      // The SAME extraction pipeline as a voice note - AI proposes, human confirms.
      const extraction = extractListing(body.text, body.lang || null);
      if (!extraction.draft.product || extraction.draft.unitPriceBirr == null) {
        throw new ApiError(422, "could not extract a listing - try: mango 20 kg Ashewa 65 birr");
      }
      checkNewListing(env.state, user.id);
      const listing = createDraft(env.state, {
        sellerId: user.id,
        extraction,
        langSource: body.lang || user.lang || "am",
        provenance: { sourceVoice: "web-typed", transcript: String(body.text).slice(0, 200), promptVersion: "1" },
      });
      const dupId = duplicateListingWarning(env.state, { sellerId: user.id, productCode: listing.productCode, unitPriceBirr: listing.unitPriceBirr, location: listing.location });
      return json({ ok: true, mode: "ai-draft", listing: productCard(env.state, listing, { lang: user.lang || "en" }), duplicateOf: dupId, hint: "confirm via POST /api/v1/seller/listings/{id}/confirm" }, 201);
    }
    for (const k of ["product", "quantity", "unitPriceBirr"]) if (body[k] == null) throw new ApiError(400, k + " required");
    const p = productByCode(body.product) || productByAlias(String(body.product));
    if (!p) throw new ApiError(400, "unknown product: " + body.product);
    checkNewListing(env.state, user.id);
    const extraction = { draft: { product: p.code, quantity: parseInt(body.quantity, 10), unit: p.unit, unitPriceBirr: parseFloat(body.unitPriceBirr), location: MARKETS[body.market] ? body.market : user.market || "ashewa" }, extractor: "web-form", confidence: 100, priceFlag: null };
    const listing = createDraft(env.state, {
      sellerId: user.id,
      extraction,
      langSource: body.lang || user.lang || "am",
      provenance: { sourceVoice: "web-form", extractor: "web-form", promptVersion: "1" },
    });
    return json({ ok: true, mode: "form-draft", listing: productCard(env.state, listing, { lang: user.lang || "en" }), hint: "confirm via POST /api/v1/seller/listings/{id}/confirm" }, 201);
  }));
  router.add("POST", "/api/v1/seller/listings/:id/confirm", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const l = env.state.listings[params.id];
    if (!l || l.sellerId !== user.id) throw new ApiError(404, "listing not found");
    const confirmed = confirmListing(env.state, { listingId: params.id, actorId: user.id });
    recordPricePoint(env.state, { market: confirmed.location, product: confirmed.productCode, priceBirr: confirmed.unitPriceBirr, kind: "listing" });
    return json({ ok: true, listing: productCard(env.state, confirmed, { lang: user.lang || "en" }), priceCheck: suggestPrice(env.state, { product: confirmed.productCode, market: confirmed.location, priceBirr: confirmed.unitPriceBirr }) });
  }));
  router.add("PATCH", "/api/v1/seller/listings/:id", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const body = await readJson(request);
    const { listing, changes } = updateListing(env.state, {
      listingId: params.id,
      sellerId: user.id,
      unitPriceBirr: body.unitPriceBirr != null ? body.unitPriceBirr : null,
      quantity: body.quantity != null ? body.quantity : null,
      status: body.status || null,
      actorId: user.id,
    });
    if (changes.unitPriceBirr) {
      recordPricePoint(env.state, { market: listing.location, product: listing.productCode, priceBirr: listing.unitPriceBirr, kind: "listing" });
    }
    return json({ ok: true, listing: productCard(env.state, listing, { lang: user.lang || "en" }), changes });
  }));
  router.add("POST", "/api/v1/seller/listings/:id/expiry", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const body = await readJson(request);
    const l = setListingExpiry(env.state, { listingId: params.id, sellerId: user.id, expiresAt: body.expiresAt });
    return json({ ok: true, listing: productCard(env.state, l, { lang: user.lang || "en" }) });
  }));
  router.add("GET", "/api/v1/seller/orders", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const status = url.searchParams.get("status");
    let rows = Object.values(env.state.orders).filter((o) => o.sellerId === user.id);
    if (status) rows = rows.filter((o) => o.status === status);
    return json({ ok: true, orders: rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((o) => orderCard(env.state, o, { lang: user.lang || "en" })) });
  }));
  router.add("POST", "/api/v1/seller/orders/:id/reject", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const o = env.state.orders[params.id];
    if (!o || o.sellerId !== user.id) throw new ApiError(404, "order not found");
    const order = cancelOrder(env.state, { orderId: params.id, actorId: user.id });
    return json({ ok: true, order: orderCard(env.state, order) });
  }));
  router.add("POST", "/api/v1/seller/orders/:id/cash-confirm", h(async ({ request, env, url, params }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const o = env.state.orders[params.id];
    if (!o || o.sellerId !== user.id) throw new ApiError(404, "order not found");
    if (o.method !== "cash") throw new ApiError(400, "not a cash order");
    const receipt = confirmCash(env.state, { orderId: params.id, actorId: user.id });
    return json({ ok: true, receipt });
  }));
  router.add("GET", "/api/v1/seller/analytics", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    return json({ ok: true, analytics: sellerAnalytics(env.state, user.id, { days: parseInt(url.searchParams.get("days") || "14", 10) }) });
  }));
  router.add("GET", "/api/v1/seller/reports/sales", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    const report = sellerSalesReport(env.state, user.id, { days: parseInt(url.searchParams.get("days") || "30", 10) });
    if (url.searchParams.get("format") === "csv") {
      const header = "orderId,date,product,quantity,unit,unitPriceBirr,totalBirr,method,status,receipt";
      const rows = report.rows.map((r) => [r.orderId, r.date, r.product, r.quantity, r.unit, r.unitPriceBirr, r.totalBirr, r.method, r.status, r.receipt || ""].join(","));
      return new Response([header, ...rows].join("\n"), { headers: { "content-type": "text/csv; charset=utf-8" } });
    }
    return json({ ok: true, report });
  }));
  router.add("GET", "/api/v1/seller/disputes", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, SELLER_ROLES);
    return json({ ok: true, disputes: mod.listDisputes(env.state, { mine: user.id }) });
  }));

  // ── admin panel ────────────────────────────────────────────────────────
  router.add("GET", "/api/v1/admin/overview", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    return json({ ok: true, analytics: adminAnalytics(env.state, { days: parseInt(url.searchParams.get("days") || "14", 10) }) });
  }));
  router.add("GET", "/api/v1/admin/users", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    const q = (url.searchParams.get("q") || "").toLowerCase();
    const role = url.searchParams.get("role");
    let users = Object.values(env.state.users);
    if (role) users = users.filter((u) => u.role === role);
    if (q) users = users.filter((u) => (u.name || "").toLowerCase().includes(q) || (u.phone || "").includes(q) || (u.storeName || "").toLowerCase().includes(q));
    return json({ ok: true, users: users.map(auth.publicUser) });
  }));
  router.add("POST", "/api/v1/admin/users/:id/ban", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const u = mod.banUser(env.state, { userId: params.id, banned: body.banned !== false, actorId: admin.id });
    return json({ ok: true, user: auth.publicUser(u) });
  }));
  router.add("POST", "/api/v1/admin/users/:id/role", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const u = mod.setRole(env.state, { userId: params.id, role: body.role, actorId: admin.id });
    return json({ ok: true, user: auth.publicUser(u) });
  }));
  router.add("GET", "/api/v1/admin/sellers", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    const sellers = Object.values(env.state.users).filter((u) => u.role === "seller");
    return json({
      ok: true,
      sellers: sellers.map((s) => ({ ...auth.publicUser(s), badges: badgesFor(env.state, s.id), trustScore: trustScore(env.state, s.id) })),
    });
  }));
  router.add("POST", "/api/v1/admin/sellers/:id/verify", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const u = mod.verifySeller(env.state, { sellerId: params.id, verified: body.verified !== false, actorId: admin.id });
    return json({ ok: true, seller: auth.publicUser(u) });
  }));
  router.add("POST", "/api/v1/admin/sellers/:id/status", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const u = mod.setSellerStatus(env.state, { sellerId: params.id, status: body.status, actorId: admin.id });
    return json({ ok: true, seller: auth.publicUser(u) });
  }));
  router.add("POST", "/api/v1/admin/sellers/:id/plan", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const u = mod.setPlan(env.state, { sellerId: params.id, plan: body.plan, actorId: admin.id });
    return json({ ok: true, seller: auth.publicUser(u) });
  }));
  router.add("GET", "/api/v1/admin/listings", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    const status = url.searchParams.get("status");
    const q = (url.searchParams.get("q") || "").toLowerCase();
    let rows = Object.values(env.state.listings);
    if (status) rows = rows.filter((l) => l.status === status);
    if (q) rows = rows.filter((l) => l.productCode.includes(q) || ((env.state.users[l.sellerId] || {}).name || "").toLowerCase().includes(q));
    return json({ ok: true, listings: rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 100).map((l) => productCard(env.state, l, { lang: "en" })) });
  }));
  router.add("POST", "/api/v1/admin/listings/:id/hide", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const l = mod.hideListing(env.state, { listingId: params.id, hidden: body.hidden !== false, actorId: admin.id });
    return json({ ok: true, listing: productCard(env.state, l, { lang: "en" }) });
  }));
  router.add("GET", "/api/v1/admin/orders", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    const status = url.searchParams.get("status");
    let rows = Object.values(env.state.orders);
    if (status) rows = rows.filter((o) => o.status === status);
    return json({ ok: true, orders: rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 200).map((o) => orderCard(env.state, o)) });
  }));
  router.add("GET", "/api/v1/admin/disputes", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    return json({ ok: true, disputes: mod.listDisputes(env.state, { status: url.searchParams.get("status") }) });
  }));
  router.add("POST", "/api/v1/admin/disputes/:orderId/resolve", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const dispute = await mod.resolveDispute(env.state, env, { orderId: params.orderId, resolution: body.resolution, note: body.note || "", actorId: admin.id });
    return json({ ok: true, dispute });
  }));
  router.add("GET", "/api/v1/admin/reports/daily", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    return json({ ok: true, days: adminDailyReport(env.state, { days: parseInt(url.searchParams.get("days") || "14", 10) }) });
  }));
  router.add("GET", "/api/v1/admin/agents", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    const agents = Object.values(env.state.users).filter((u) => u.role === "agent" || u.role === "driver");
    return json({ ok: true, agents: agents.map((a) => ({ ...auth.publicUser(a), agentFor: a.agentFor || null })) });
  }));
  router.add("POST", "/api/v1/admin/agents/:id/assign", h(async ({ request, env, url, params }) => {
    const admin = await me(env.state, env, request, url, ["admin"]);
    const body = await readJson(request);
    const a = mod.assignAgent(env.state, { agentId: params.id, vendorId: body.vendorId, actorId: admin.id });
    return json({ ok: true, agent: { ...auth.publicUser(a), agentFor: a.agentFor } });
  }));
  router.add("GET", "/api/v1/admin/edge/devices", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    return json({ ok: true, edge: deviceStats(env.state) });
  }));
  router.add("GET", "/api/v1/admin/audit", h(async ({ request, env, url }) => {
    await me(env.state, env, request, url, ["admin"]);
    return json({ ok: true, audit: (env.state.audit || []).slice(-100).reverse() });
  }));

  // ── driver app (PWA): trips assigned to me (v2.2 owner-side glue; the driver
  // prompt asked teams to file this endpoint as an issue - here it is, owner-built,
  // so every team builds against the same contract instead of inventing one).
  router.add("GET", "/api/v1/driver/trips", h(async ({ request, env, url }) => {
    const user = await me(env.state, env, request, url, ["driver", "admin"]);
    const mine = Object.values(env.state.deliveries)
      .filter((t) => user.role === "admin" || t.driverId === user.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const trips = mine.map((t) => ({
      id: t.id,
      status: t.status,
      driverId: t.driverId,
      pickupZone: t.pickupZone || null,
      dropZone: t.dropZone || null,
      feeBirr: t.feeBirr || 0,
      createdAt: t.createdAt,
      stops: t.orderIds.map((oid) => orderCard(env.state, env.state.orders[oid], { lang: user.lang || "en" })).filter(Boolean),
    }));
    return json({ ok: true, trips });
  }));

  // ── channels: USSD gateway (Africa's Talking format) ───────────────────
  router.add("POST", "/api/ussd", wrap(async ({ request, env }) => {
    let body = {};
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("form")) {
      const form = await request.formData();
      body = { sessionId: form.get("sessionId"), serviceCode: form.get("serviceCode"), phoneNumber: form.get("phoneNumber"), text: form.get("text") };
    } else {
      body = await readJson(request);
    }
    if (!body.sessionId && !body.text && !body.phoneNumber) {
      const url = new URL(request.url);
      body = { sessionId: url.searchParams.get("sessionId"), phoneNumber: url.searchParams.get("phoneNumber"), text: url.searchParams.get("text") };
    }
    const reply = ussdSession(env.state, body);
    await saveStore(env);
    return new Response(reply, { headers: { "content-type": "text/plain; charset=utf-8" } });
  }));
  router.add("GET", "/api/ussd/simulate", wrap(({ url, env }) => {
    const reply = ussdSession(env.state, {
      sessionId: url.searchParams.get("sessionId") || "sim-1",
      phoneNumber: url.searchParams.get("phone") || "+251911000099",
      text: url.searchParams.get("text") || "",
    });
    return json({ ok: true, reply });
  }));

  // ── channels: SMS gateway ──────────────────────────────────────────────
  router.add("POST", "/api/sms/incoming", wrap(async ({ request, env }) => {
    const body = await readJson(request);
    const out = handleSmsIn(env.state, env, { from: body.from || body.sender || "", text: body.text || body.message || "" });
    await saveStore(env);
    return json({ ok: true, replies: out.replies });
  }));
  router.add("GET", "/api/sms/outbox", wrap(({ url, env }) => {
    const all = env.state.smsOutbox || [];
    const to = url.searchParams.get("to");
    const rows = to ? all.filter((m) => m.to === to) : all;
    return json({ ok: true, outbox: rows.slice(-50) });
  }));

  // ── edge device API (HMAC-signed) ──────────────────────────────────────
  router.add("POST", "/api/edge/register", h(async ({ request, env, url }) => {
    if (env.DEMO_MODE !== "1") {
      // production: only the operator may enroll devices
      await auth.requireUser(env.state, env, request, { url, roles: ["admin"] });
    }
    const body = await readJson(request);
    const device = await registerDevice(env.state, body);
    return json({ ok: true, device: { id: device.id, label: device.label, market: device.market, sellerId: device.sellerId }, secret: device.secret, note: "store the secret on the device - it is shown once" }, 201);
  }));
  router.add("POST", "/api/edge/sync", h(async ({ request, env }) => {
    const body = await readJson(request);
    const out = await syncEvents(env.state, { deviceId: body.deviceId, events: body.events, signature: body.signature });
    return json(out);
  }));
  router.add("GET", "/api/edge/catalog", h(async ({ url, env }) => {
    const deviceId = url.searchParams.get("deviceId");
    const listings = await edgeCatalogSigned(env.state, {
      deviceId,
      market: url.searchParams.get("market"),
      signature: url.searchParams.get("signature"),
    });
    return json({ ok: true, listings, signatureBase: `${deviceId}|catalog|${url.searchParams.get("market") || ""}` });
  }));
}

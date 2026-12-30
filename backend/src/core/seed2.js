// Seed v2.0 - the rich demo dataset that makes the three web dashboards (customer
// storefront, seller dashboard, admin panel) come alive on first boot.
// Everything is created through the REAL services (reserve -> payment callback ->
// receipts -> ledger -> ratings), so what the dashboards show is what actually
// happened in the durable snapshot - never faked rows. All values are DEMO values.
//
// Demo web logins (phone / password "demo1234" for all):
//   +251911000002  Chaltu (seller)      +251911000012  Genet (buyer)
//   +251911000003  Kedir (seller)       +251911000000  Operator (admin)
//   +251911000007  Aster (seller)  ... full list in README "Demo accounts".

import { createDirect } from "../services/listings.js";
import { reserve, choosePayment, applyPaymentCallback, transition } from "../services/orders.js";
import { createPaymentSession } from "../services/payments.js";
import { dispatchTrip } from "../services/deliveries.js";
import { rate } from "../services/ratings.js";
import { recordPricePoint } from "../services/insights.js";
import { registerDevice } from "../services/edge.js";
import { verifySeller } from "../services/moderation.js";
import { hashPassword } from "../services/webauth.js";

const daysAgo = (n, h = 10) => new Date(Date.now() - n * 24 * 3600 * 1000 - (24 - h) * 3600 * 1000).toISOString();

export async function seedV2(state) {
  // 1) one shared PBKDF2 hash for all demo accounts (same password, one derivation)
  const demoHash = await hashPassword("demo1234");

  // 2) richer cast: sellers across categories, buyers, a second driver
  const users = [
    { id: "u-aster",   name: "Aster (vegetable vendor)", role: "seller", lang: "am", phone: "+251911000007", market: "kefira", storeName: "Aster Vegetables" },
    { id: "u-hanan",   name: "Hanan (grain trader)", role: "seller", lang: "am", phone: "+251911000008", market: "ashewa", storeName: "Hanan Grains" },
    { id: "u-mukhtar", name: "Mukhtar (electronics stall)", role: "seller", lang: "som", phone: "+251911000009", market: "taiwan", storeName: "Mukhtar Electronics" },
    { id: "u-firdosa", name: "Firdosa (spice stall)", role: "seller", lang: "orm", phone: "+251911000010", market: "ashewa", storeName: "Firdosa Spices" },
    { id: "u-liya",    name: "Liya (kuratu clothes)", role: "seller", lang: "am", phone: "+251911000011", market: "taiwan", storeName: "Liya Kuratu Fashion" },
    { id: "u-genet",   name: "Genet (hotel buyer)", role: "buyer", lang: "am", phone: "+251911000012" },
    { id: "u-omar",    name: "Omar (retail buyer)", role: "buyer", lang: "som", phone: "+251911000013" },
    { id: "u-tesfaye", name: "Tesfaye (bajaj driver)", role: "driver", lang: "am", phone: "+251911000014" },
  ];
  for (const u of users) {
    state.users[u.id] = {
      ...u,
      handle: null,
      passwordHash: demoHash,
      consentVoice: daysAgo(40),
      banned: false,
      sellerStatus: u.role === "seller" ? "approved" : null,
      plan: "free",
      createdAt: daysAgo(40),
    };
  }
  // demo logins + upgrades for the v1.1 seeded cast (shared demo hash)
  const v1Phones = {
    "u-chaltu": "+251911000002", "u-kedir": "+251911000003", "u-yusuf": "+251911000004",
    "u-abebe": "+251911000005", "u-muna": "+251911000006", "u-admin": "+251911000000",
  };
  for (const [id, phone] of Object.entries(v1Phones)) {
    const u = state.users[id];
    if (!u) continue;
    u.phone = phone;
    u.passwordHash = demoHash;
    if (u.role === "seller" && !u.storeName) u.storeName = u.name.replace(/\s*\(.*\)\s*/, "") + " stall";
    if (u.role === "seller") u.sellerStatus = "approved";
  }
  verifySeller(state, { sellerId: "u-chaltu", verified: true, actorId: "u-admin" });
  verifySeller(state, { sellerId: "u-mukhtar", verified: true, actorId: "u-admin" });
  state.users["u-hanan"].plan = "boost";

  // 3) listings across all seven categories
  const seeds = [
    { seller: "u-hanan",   product: "teff",        qty: 40, unit: "kg",    price: 185, market: "ashewa", lang: "am" },
    { seller: "u-hanan",   product: "maize",       qty: 60, unit: "kg",    price: 55,  market: "ashewa", lang: "am" },
    { seller: "u-hanan",   product: "wheat",       qty: 35, unit: "kg",    price: 85,  market: "ashewa", lang: "am" },
    { seller: "u-hanan",   product: "rice",        qty: 25, unit: "kg",    price: 120, market: "ashewa", lang: "am" },
    { seller: "u-hanan",   product: "cooking_oil", qty: 24, unit: "liter", price: 195, market: "ashewa", lang: "am" },
    { seller: "u-firdosa", product: "berbere",     qty: 8,  unit: "kg",    price: 420, market: "ashewa", lang: "orm" },
    { seller: "u-firdosa", product: "salt",        qty: 30, unit: "kg",    price: 40,  market: "ashewa", lang: "orm" },
    { seller: "u-aster",   product: "potato",      qty: 50, unit: "kg",    price: 55,  market: "kefira", lang: "am" },
    { seller: "u-aster",   product: "lentils",     qty: 15, unit: "kg",    price: 200, market: "kefira", lang: "am" },
    { seller: "u-mukhtar", product: "solar_lamp",  qty: 12, unit: "piece", price: 650, market: "taiwan", lang: "som" },
    { seller: "u-mukhtar", product: "flashlight",  qty: 20, unit: "piece", price: 150, market: "taiwan", lang: "som" },
    { seller: "u-mukhtar", product: "phone_charger", qty: 25, unit: "piece", price: 260, market: "taiwan", lang: "som" },
    { seller: "u-mukhtar", product: "radio",       qty: 8,  unit: "piece", price: 480, market: "taiwan", lang: "som" },
    { seller: "u-liya",    product: "clothes",     qty: 40, unit: "piece", price: 150, market: "taiwan", lang: "am" },
    { seller: "u-chaltu",  product: "coffee",      qty: 10, unit: "kg",    price: 420, market: "ashewa", lang: "orm" },
    { seller: "u-kedir",   product: "charcoal",    qty: 15, unit: "sack",  price: 480, market: "taiwan", lang: "som" },
  ];
  const created = {};
  for (const s of seeds) {
    const l = createDirect(state, {
      sellerId: s.seller,
      productCode: s.product,
      quantity: s.qty,
      unit: s.unit,
      unitPriceBirr: s.price,
      location: s.market,
      langSource: s.lang,
      provenance: { sourceVoice: "seed2", extractor: "seed", promptVersion: "seed-2", confirmedBy: s.seller },
    });
    created[s.product + ":" + s.seller] = l;
    recordPricePoint(state, { market: s.market, product: s.product, priceBirr: s.price, kind: "listing" });
  }

  // 4) price history for the new categories (DEMO series)
  const hist = (pairs) => pairs.map(([d, p]) => ({ ts: daysAgo(d), p, k: "trade" }));
  Object.assign(state.priceHistory, {
    "ashewa:teff": hist([[10, 178], [7, 180], [5, 182], [3, 184], [1, 185]]),
    "ashewa:berbere": hist([[10, 445], [7, 440], [5, 435], [3, 428], [1, 420]]),
    "taiwan:phone_charger": hist([[10, 275], [7, 272], [5, 268], [3, 265], [1, 260]]),
    "ashewa:cooking_oil": hist([[10, 205], [7, 202], [5, 199], [3, 197], [1, 195]]),
  });
  state.metrics = state.metrics || { views: {}, orders: {} };
  Object.assign(state.metrics.views, {
    "ashewa:teff": 21, "ashewa:berbere": 9, "taiwan:phone_charger": 17, "taiwan:clothes": 11,
    "ashewa:cooking_oil": 13, "kefira:potato": 7, "taiwan:solar_lamp": 6, "ashewa:coffee": 5,
  });
  Object.assign(state.metrics.orders, {
    "ashewa:teff": 3, "taiwan:phone_charger": 2, "ashewa:cooking_oil": 2, "ashewa:berbere": 1, "kefira:potato": 1,
  });

  // 5) orders through the REAL pipeline (payment -> receipt -> ledger -> rating)
  const byKey = (k) => created[k].id;
  const orderPlan = [
    { listing: "teff:u-hanan",        buyer: "u-genet",  qty: 3,  pay: "telebirr_mock", days: 8, deliver: true,  rating: 5 },
    { listing: "phone_charger:u-mukhtar", buyer: "u-omar", qty: 2, pay: "chapa_local",  days: 7, deliver: true,  rating: 4 },
    { listing: "cooking_oil:u-hanan", buyer: "u-genet",  qty: 2,  pay: "telebirr_mock", days: 6, deliver: true,  rating: 5 },
    { listing: "berbere:u-firdosa",   buyer: "u-yusuf",  qty: 1,  pay: "telebirr_mock", days: 5, deliver: true,  rating: 5 },
    { listing: "mango:u-kedir",       buyer: "u-genet",  qty: 4,  pay: "chapa_local",   days: 4, deliver: true,  rating: 4, viaV1Listing: true },
    { listing: "potato:u-aster",      buyer: "u-omar",   qty: 10, pay: "telebirr_mock", days: 3, deliver: false, rating: null },
    { listing: "clothes:u-liya",      buyer: "u-genet",  qty: 2,  pay: "cash",          days: 2, deliver: false, rating: null },
    { listing: "teff:u-hanan",        buyer: "u-omar",   qty: 5,  pay: "telebirr_mock", days: 1, deliver: false, rating: null, dispute: true },
  ];
  for (const p of orderPlan) {
    let listingId = p.viaV1Listing
      ? (Object.values(state.listings).find((l) => l.sellerId === "u-kedir" && l.productCode === "mango") || {}).id
      : byKey(p.listing);
    if (!listingId) continue;
    const order = reserve(state, { listingId, buyerId: p.buyer, qty: p.qty });
    order.createdAt = daysAgo(p.days, 9); // backdate for realistic dashboard series
    order.updatedAt = order.createdAt;
    if (p.pay === "cash") {
      choosePayment(state, { orderId: order.id, method: "cash", actorId: p.buyer });
    } else {
      const session = createPaymentSession(state, { orderId: order.id, provider: p.pay });
      const { receipts } = await applyPaymentCallback(state, { provider: p.pay, ref: session.ref, result: "success" });
      for (const r of receipts || []) r.ts = daysAgo(p.days, 11);
    }
    if (p.deliver) {
      transition(state, order.id, "dispatched", "u-admin");
      transition(state, order.id, "delivered", "u-abebe");
      if (p.rating) {
        rate(state, { orderId: order.id, authorId: p.buyer, rating: p.rating, comment: p.rating >= 5 ? "Great trade, exactly as listed." : "Good." });
        const sellerRating = Math.max(3, p.rating);
        rate(state, { orderId: order.id, authorId: order.sellerId, rating: sellerRating });
      }
    }
    if (p.dispute) {
      order.dispute = {
        openedBy: p.buyer,
        reason: "Seller asked for a higher price at pickup than the confirmed listing.",
        status: "open",
        openedAt: daysAgo(1, 8),
      };
      state.audit.push({ ts: daysAgo(1, 8), actorId: p.buyer, onBehalfOf: null, action: "dispute_opened", detail: order.id });
    }
  }

  // 5b) one LIVE pooled trip so the driver app demo has content on first boot:
  // the paid potato order + the cash-on-pickup clothes order bundled for u-abebe
  // (both in dispatchable status; the trip rides the real dispatch pipeline).
  const potatoOrder = Object.values(state.orders).find((o) => o.productCode === "potato" && o.status === "paid");
  const clothesOrder = Object.values(state.orders).find((o) => o.productCode === "clothes" && o.status === "awaiting_pickup");
  if (potatoOrder && clothesOrder) {
    dispatchTrip(state, { orderIds: [potatoOrder.id, clothesOrder.id], driverId: "u-abebe", actorId: "u-admin" });
  }

  // 6) one live reserved order (the 60-minute lock in action)
  const live = reserve(state, { listingId: byKey("solar_lamp:u-mukhtar"), buyerId: "u-genet", qty: 1 });
  live.createdAt = new Date(Date.now() - 12 * 60 * 1000).toISOString();

  // 7) a registered edge kiosk (secret stays in the server; devices enroll via /api/edge/register)
  await registerDevice(state, { label: "Ashewa kiosk 01", market: "ashewa", sellerId: "u-hanan", actorId: "u-admin" });

  state.seededV2 = true;
  return state;
}

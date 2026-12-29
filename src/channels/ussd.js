// USSD channel v2.0 - the feature-phone on-ramp (Phase-1 "SMS & USSD channels").
// A trader or buyer with ANY phone (no smartphone, no Telegram, no data) reaches the
// marketplace through the carrier USSD menu. The gateway (Africa's Talking format, the
// de-facto standard for East-African integrations) POSTs each menu step here; we answer
// with "CON <menu>" to continue or "END <text>" to close the session.
//
// Sessions live in the durable snapshot keyed by the gateway sessionId (statelessness:
// any isolate can serve any step). Language: English + Amharic (USSD is 7-bit GSM -
// Ge'ez script is sent as-is by Ethiopian aggregators; both variants are kept short).

import { PRODUCTS, productByCode, MARKETS } from "../i18n/products.js";
import { queryListings, remainingQty } from "../services/listings.js";
import { reserve, choosePayment } from "../services/orders.js";
import { ensureUser } from "../services/users.js";
import { bigramSimilarity } from "../services/search.js";

const MENU_TIMEOUT_MS = 3 * 60 * 1000;

const L = {
  en: {
    welcome: "CON Welcome to Suuq Voice\n1) English\n2) Amharic",
    main: "CON Suuq Voice:\n1) Search produce\n2) Best prices\n3) My last order\n4) Sell (agent line)\n0) Exit",
    enterProduct: "CON Enter a product (e.g. 1=Mango 2=Tomato 3=Onion 4=Banana 5=Teff 6=Berbere 7=Oil 8=Charger)",
    noListings: "END Nothing listed right now. Dial again later - sellers restock daily.",
    pick: (rows) => "CON " + rows.map((r, i) => `${i + 1}) ${r.label}`).join("\n") + "\n0) Back",
    reserveHowMany: (unit, remaining) => `CON How many ${unit}? (max ${remaining})`,
    reserved: (id, total) => `END Reserved ${id}. Total ${total} birr - CASH ON PICKUP, stock held 60 min. Seller will call you.`,
    lastOrder: (o) => `END ${o ? `${o.id}: ${o.status.replace(/_/g, " ")}, ${o.totalBirr} birr` : "No orders yet on this phone."}`,
    agentLine: "END To sell by voice: visit the market agent kiosk or call the agent line. Agents list for you with full audit trail.",
    invalid: "END Invalid choice. Dial again.",
    thanks: "END Thank you for using Suuq Voice.",
  },
  am: {
    welcome: "CON እንኳን ወደ ሱቅ ድምጽ በደህና መጡ\n1) እንግሊዝኛ\n2) አማርኛ",
    main: "CON ሱቅ ድምጽ፦\n1) ፍለጋ\n2) ጥሩ ዋጋ\n3) የመጨረሻ ትዕዛዝ\n4) ሽያጭ (ወኪል)\n0) ውጣ",
    enterProduct: "CON ምርት ይምረጡ (1=ማንጎ 2=ቲማቲም 3=ሽንኩርት 4=ሙዝ 5=ጤፍ 6=በርበሬ 7=ዘይት 8=ቻርጅር)",
    noListings: "END አሁን ዝርዝር የለም። በኋላ ደውሉ።",
    pick: (rows) => "CON " + rows.map((r, i) => `${i + 1}) ${r.label}`).join("\n") + "\n0) ተመለስ",
    reserveHowMany: (unit, remaining) => `CON ስንት ${unit}? (እስከ ${remaining})`,
    reserved: (id, total) => `END ${id} ተይዟል። ጠቅላላ ${total} ብር - በእጅ መክፈል። ሻጁ ይደውልልዎታል።`,
    lastOrder: (o) => `END ${o ? `${o.id}: ${o.status.replace(/_/g, " ")}, ${o.totalBirr} ብር` : "እስካሁን ትዕዛዝ የለም።"}`,
    agentLine: "END በድምጽ ለመሸጥ የገበያ ወኪል ኪዮስክ ይጎብኙ።",
    invalid: "END የተሳሳተ ምርጫ። እንደገና ይደውሉ።",
    thanks: "END እናመሰግናለን።",
  },
};

const QUICK_PRODUCTS = ["mango", "tomato", "onion", "banana", "teff", "berbere", "cooking_oil", "phone_charger"];

export function ussdSession(state, { sessionId, serviceCode, phoneNumber, text }) {
  const now = Date.now();
  if (!state.ussd) state.ussd = {};
  let sess = state.ussd[sessionId];
  if (!sess || now - sess.ts > MENU_TIMEOUT_MS) {
    // First dial (or expired session): find a product by name anywhere in the dialed
    // string, or fall back to the welcome/language menu.
    sess = state.ussd[sessionId] = { sessionId, phone: phoneNumber, lang: null, node: "welcome", ctx: {}, ts: now };
  }
  sess.ts = now;
  const steps = String(text || "").split("*").filter(Boolean);

  // walk from the welcome node
  if (!sess.lang) {
    if (steps.length === 0) return L.en.welcome;
    const choice = steps[steps.length - 1];
    sess.lang = choice === "2" ? "am" : "en";
    if (steps.length === 1) return L[sess.lang].main;
    steps.shift();
  }
  const t = L[sess.lang] || L.en;
  const node = sess.ctx.node || "main";
  const last = steps[steps.length - 1] || "";

  // re-enter at a saved node with one new answer
  switch (node) {
    case "search_product": return pickProduct(state, sess, t, last);
    case "pick_listing": return pickListing(state, sess, t, last);
    case "how_many": return doReserve(state, sess, t, last);
    default: break;
  }

  // main menu dispatch
  switch (last) {
    case "1": {
      sess.ctx.node = "search_product";
      return t.enterProduct;
    }
    case "2": {
      // best prices: cheapest 3 across all markets
      const rows = bestPriceRows(state);
      if (!rows.length) return t.noListings;
      return t.pick(rows.slice(0, 3));
    }
    case "3": {
      const u = userByPhone(state, phoneNumber);
      const mine = u ? Object.values(state.orders).filter((o) => o.buyerId === u.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) : [];
      return t.lastOrder(mine[0] || null);
    }
    case "4": return t.agentLine;
    case "0": return t.thanks;
    default: return sess.lang && steps.length ? t.invalid : t.main;
  }
}

function bestPriceRows(state) {
  const byProduct = {};
  for (const l of queryListings(state, {})) {
    if (remainingQty(l) <= 0) continue;
    if (!byProduct[l.productCode] || l.unitPriceBirr < byProduct[l.productCode].unitPriceBirr) byProduct[l.productCode] = l;
  }
  return Object.values(byProduct)
    .sort((a, b) => a.unitPriceBirr - b.unitPriceBirr)
    .slice(0, 4)
    .map((l) => ({ label: `${productByCode(l.productCode).name.en} ${l.unitPriceBirr}br (${MARKETS[l.location].name.en})`, listing: l }));
}

function pickProduct(state, sess, t, answer) {
  const idx = parseInt(answer, 10);
  let code = null;
  if (!isNaN(idx) && idx >= 1 && idx <= QUICK_PRODUCTS.length) {
    code = QUICK_PRODUCTS[idx - 1];
  } else {
    // free-text product over USSD is rare; try a fuzzy name match
    let best = null, bestScore = 0;
    for (const p of PRODUCTS) {
      const s = Math.max(bigramSimilarity(answer, p.name.en), bigramSimilarity(answer, p.code));
      if (s > bestScore) { bestScore = s; best = p; }
    }
    if (bestScore >= 0.4) code = best.code;
  }
  if (!code) return t.invalid;
  const rows = queryListings(state, { product: code })
    .filter((l) => remainingQty(l) > 0)
    .sort((a, b) => a.unitPriceBirr - b.unitPriceBirr)
    .slice(0, 3)
    .map((l) => ({ label: `${l.unitPriceBirr}br/${l.unit} ${remainingQty(l)}${l.unit} left (${(state.users[l.sellerId] || {}).name || "seller"})`, listing: l }));
  if (!rows.length) return t.noListings;
  sess.ctx.node = "pick_listing";
  sess.ctx.rows = rows.map((r) => r.listing.id);
  return t.pick(rows);
}

function pickListing(state, sess, t, answer) {
  if (answer === "0") { sess.ctx.node = null; return t.main; }
  const idx = parseInt(answer, 10);
  const ids = sess.ctx.rows || [];
  if (isNaN(idx) || idx < 1 || idx > ids.length) return t.invalid;
  const l = state.listings[ids[idx - 1]];
  if (!l || l.status !== "active" || remainingQty(l) <= 0) return t.noListings;
  sess.ctx.node = "how_many";
  sess.ctx.listingId = l.id;
  return t.reserveHowMany(l.unit, remainingQty(l));
}

function doReserve(state, sess, t, answer) {
  const qty = parseInt(answer, 10);
  const l = state.listings[sess.ctx.listingId];
  if (!l) return t.invalid;
  if (isNaN(qty) || qty <= 0 || qty > remainingQty(l)) return t.reserveHowMany(l.unit, remainingQty(l));
  const buyer = ensureUser(state, { id: "u-ussd-" + String(sess.phone).replace(/\D/g, "").slice(-9), name: "USSD " + sess.phone });
  buyer.phone = sess.phone;
  const order = reserve(state, { listingId: l.id, buyerId: buyer.id, qty });
  choosePayment(state, { orderId: order.id, method: "cash", actorId: buyer.id }); // USSD trades settle cash-on-pickup
  state.audit.push({ ts: new Date().toISOString(), actorId: buyer.id, onBehalfOf: null, action: "ussd_order", detail: `${order.id} via ${sess.sessionId}` });
  delete state.ussd[sess.sessionId];
  return t.reserved(order.id, order.totalBirr);
}

function userByPhone(state, phone) {
  return Object.values(state.users).find((u) => u.phone === phone) || null;
}

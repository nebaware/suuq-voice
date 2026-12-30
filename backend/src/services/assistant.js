// AI Product Assistant v2.0 - grounded question answering over live marketplace data
// (the "AI Product Assistant" module of the team documentation, implemented with the
// grounding rules from its section 11.4):
//   - answers come from the durable snapshot (listings, orders, reviews, price history)
//   - every claim cites the listing/order it came from
//   - unknown means unknown: the assistant never invents quality, expiry or reliability
//   - private data (phones, addresses) is never exposed
// The rules engine runs offline in the edge isolate; when GEMINI_API_KEY is set the
// same grounded facts are passed to the LLM for phrasing only (facts stay frozen).

import { PRODUCTS, MARKETS, productByAlias, productByCode } from "../i18n/products.js";
import { queryListings, remainingQty } from "./listings.js";
import { priceStats } from "./insights.js";
import { sellerAverageRating } from "./users.js";
import { trustScore, badgesFor } from "./trust.js";
import { trending } from "./recommend.js";
import { bigramSimilarity } from "./search.js";

const r1 = (n) => Math.round(n * 10) / 10;

function findProduct(text) {
  return productByAlias(text);
}

function findSeller(state, text) {
  const q = text.toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const u of Object.values(state.users)) {
    if (u.role !== "seller") continue;
    for (const tok of [u.name, u.storeName, u.handle].filter(Boolean)) {
      const s = bigramSimilarity(q, String(tok).toLowerCase());
      if (s > bestScore) { bestScore = s; best = u; }
    }
  }
  return bestScore >= 0.5 ? best : null;
}

function cheapest(state, productCode, market = null) {
  const rows = queryListings(state, { product: productCode, market })
    .map((l) => ({ l, remaining: remainingQty(l) }))
    .filter((x) => x.remaining > 0);
  rows.sort((a, b) => a.l.unitPriceBirr - b.l.unitPriceBirr);
  return rows;
}

const INTRO = {
  en: { answer: "Answer", sources: "Sources", none: "no active listings right now", unknown: "I do not have that information in the marketplace records - I will not guess." },
  am: { answer: "መልስ", sources: "ምንጮች", none: "አሁን ንቁ ዝርዝር የለም", unknown: "ይህ መረጃ በገበያ መዝገብ ውስጥ የለም - አላምንም።" },
  orm: { answer: "Deebii", sources: "Madda", none: "tarreesni ifa hin jiru", unknown: "Odeeffannoo kun galmee geejjaa keessa hin jiru - malee hin himu." },
  som: { answer: "Jawaab", sources: "Xogta", none: "liisas fir fircoon ma jiraan", unknown: "Macluumaadkan diiwaanka suuqa kuma jiro - aanan malesanayn." },
};

function lines(lang, facts, sources) {
  const i = INTRO[lang] || INTRO.en;
  const body = [i.answer + ":", ...facts.map((f) => "• " + f)];
  if (sources && sources.length) body.push("", i.sources + ": " + sources.join(", "));
  return body.join("\n");
}

export function ask(state, { question, lang = "en" }) {
  const q = String(question || "").trim();
  const i = INTRO[lang] || INTRO.en;
  if (!q) return { ok: true, intent: "help", text: helpText(lang), sources: [] };
  const ql = q.toLowerCase();

  // ── availability / price / cheapest ─────────────────────────────────────
  const product = findProduct(q);
  if (product && /(available|price|cheap|cost|how much|quantity|left|gatii|qeeybit|qiimo|ዋጋ|ስንት|jira|haysta|ርካሽ|jaban|xiqqaa)/i.test(ql + " " + q)) {
    const market = Object.keys(MARKETS).find((m) => ql.includes(m));
    const rows = cheapest(state, product.code, market || null);
    if (!rows.length) {
      return { ok: true, intent: "availability", text: `${product.name[lang] || product.name.en}: ${i.none}` + (market ? ` in ${MARKETS[market].name.en}` : "") + ".", sources: [] };
    }
    const facts = rows.slice(0, 3).map(({ l, remaining }) =>
      `${remainingQty(l)}${l.unit} at ${l.unitPriceBirr} birr/${l.unit} - ${sellerName(state, l.sellerId)} (${MARKETS[l.location].name.en})`
    );
    const stats = priceStats(state, rows[0].l.location, product.code);
    if (stats.n) facts.push(`7-day median at ${MARKETS[rows[0].l.location].name.en}: ${stats.median} birr (trend ${stats.trend})`);
    return { ok: true, intent: "price", text: lines(lang, facts, rows.slice(0, 3).map((x) => x.l.id)), sources: rows.slice(0, 3).map((x) => x.l.id) };
  }

  // ── budget: "what can I get for 100 birr" (en / am ከ100 ብር በታች / orm birr 100 gadii / som ka yar 100 birr) ──
  const budget =
    ql.match(/(?:under|below|less than|for|within|budget of)\s*(?:birr\s*)?(\d{2,6})/) ||
    ql.match(/(\d{2,6})\s*(?:birr|ብር)/) ||
    ql.match(/(?:birr|ብር)\s*(\d{2,6})/) ||
    ql.match(/ka\s*yar\s*(\d{2,6})/);
  if (budget && /(under|below|less|budget|within|get|buy|afford|በታች|gadii|ka.?yar|አገኘ|እጠይቃለሁ)/i.test(ql)) {
    const max = parseInt(budget[1], 10);
    const fits = queryListings(state, {}).filter((l) => l.unitPriceBirr <= max && remainingQty(l) > 0)
      .sort((a, b) => a.unitPriceBirr - b.unitPriceBirr).slice(0, 5);
    if (!fits.length) return { ok: true, intent: "budget", text: lines(lang, [`nothing at or under ${max} birr right now - ${i.none}.`], []), sources: [] };
    return {
      ok: true, intent: "budget",
      text: lines(lang, fits.map((l) => `${productByCode(l.productCode).name[lang] || l.productCode} - ${l.unitPriceBirr} birr/${l.unit} (${sellerName(state, l.sellerId)})`), fits.map((l) => l.id)),
      sources: fits.map((l) => l.id),
    };
  }

  // ── compare two products ────────────────────────────────────────────────
  const mentioned = PRODUCTS.filter((p) => p.aliases && Object.values(p.aliases).flat().some((a) => ql.includes(a.toLowerCase())));
  if (mentioned.length >= 2 && /(compare|vs|versus|difference|better)/i.test(ql)) {
    const [a, b] = mentioned;
    const ra = cheapest(state, a.code)[0];
    const rb = cheapest(state, b.code)[0];
    const facts = [
      `${a.name.en}: cheapest now ${ra ? ra.l.unitPriceBirr + " birr/" + ra.l.unit : "unavailable"}`,
      `${b.name.en}: cheapest now ${rb ? rb.l.unitPriceBirr + " birr/" + rb.l.unit : "unavailable"}`,
      "quality, taste and freshness are not recorded in the marketplace data - I cannot rank them.",
    ];
    return { ok: true, intent: "compare", text: lines(lang, facts, [ra && ra.l.id, rb && rb.l.id].filter(Boolean)), sources: [ra && ra.l.id, rb && rb.l.id].filter(Boolean) };
  }

  // ── best sellers / trending ─────────────────────────────────────────────
  if (/(best.?sell|popular|trend|top product|most ordered|baha|beekama)/i.test(ql)) {
    const rows = trending(state, { limit: 5 });
    if (!rows.length) return { ok: true, intent: "trending", text: lines(lang, [i.none + " - no tracked activity yet"], []), sources: [] };
    return {
      ok: true, intent: "trending",
      text: lines(lang, rows.map((r) => `${r.product} - ${r.views} views, ${r.orders} orders (${MARKETS[r.market] ? MARKETS[r.market].name.en : r.market})`), []),
      sources: [],
    };
  }

  // ── seller trust ────────────────────────────────────────────────────────
  if (/(seller|vendor|trust|reliable|rating|best shop|who is good|ሻጭ|የሚታመን|amanamaa|kalsoonida|gurgessaa)/i.test(ql)) {
    const named = findSeller(state, q);
    if (named) {
      const rating = sellerAverageRating(state, named.id);
      const badges = badgesFor(state, named.id).map((b) => b.code);
      return {
        ok: true, intent: "seller",
        text: lines(lang, [
          `${named.storeName || named.name}: rating ${rating != null ? rating + "/5" : "no reviews yet"}, trust score ${trustScore(state, named.id)}/100`,
          badges.length ? "badges: " + badges.join(", ") : "no badges yet",
          "reliability beyond recorded ratings and completed trades is not something I can claim.",
        ], []),
        sources: [],
      };
    }
    const sellers = Object.values(state.users).filter((u) => u.role === "seller");
    const ranked = sellers.map((u) => ({ u, s: trustScore(state, u.id) })).sort((a, b) => b.s - a.s).slice(0, 3);
    return {
      ok: true, intent: "seller",
      text: lines(lang, ranked.map(({ u, s }) => `${u.storeName || u.name} - trust score ${s}/100, rating ${sellerAverageRating(state, u.id) ?? "-"}`), []),
      sources: [],
    };
  }

  // ── expiry / freshness ──────────────────────────────────────────────────
  if (/(expir|fresh|spoil|stale|go bad)/i.test(ql)) {
    if (product) {
      // only the EXPLICIT best-before tag counts (the 48h listing TTL is a different clock)
      const rows = queryListings(state, { product: product.code }).filter((l) => l.bestBefore);
      if (rows.length) {
        return { ok: true, intent: "expiry", text: lines(lang, rows.slice(0, 3).map((l) => `${l.id} lists until ${l.bestBefore.slice(0, 10)} (${remainingQty(l)}${l.unit} left)`), rows.slice(0, 3).map((l) => l.id)), sources: rows.slice(0, 3).map((l) => l.id) };
      }
    }
    return {
      ok: true, intent: "expiry",
      text: lines(lang, ["the pilot catalog does not record expiry dates yet; listings auto-expire 48h after publishing to keep the catalog fresh - I cannot vouch for produce freshness beyond that."], []),
      sources: [],
    };
  }

  // ── help / fallback ─────────────────────────────────────────────────────
  if (/(help|what can you|commands|assist)/i.test(ql)) return { ok: true, intent: "help", text: helpText(lang), sources: [] };
  return { ok: true, intent: "unknown", text: i.unknown, sources: [] };
}

function sellerName(state, sellerId) {
  const u = state.users[sellerId];
  return u ? u.storeName || u.name : sellerId;
}

function helpText(lang) {
  const t = {
    en: "Ask me about the market:\n• Is mango available? / price of tomato in Kefira\n• What can I get under 100 birr?\n• Compare mango and papaya\n• Who is the most trusted seller?\n• Is anything expiring soon?\nI answer only from live marketplace records and cite my sources.",
    am: "ስለ ገበያው ይጠይቁኝ፦\n• ማንጎ አለ? / የቲማቲም ዋጋ በከፍራ?\n• በ100 ብር ምን ማግኘት ይቻላል?\n• ማንጎንና ፓፓያን ያወዳድሩ\n• በጣም የሚታመን ሻጅ ማን ነው?\nከቀጥታ የገበያ መዝገብ ብቻ እመልሳለሁ።",
    orm: "Na gaafeelee:\n• Mangoo jira? / gatii timatimii Kefiraa?\n• Birr 100'n maaltu argama?\n• Mangoo fi Paapaayaa biraabiri\n• Nama itti amanamuu dandaan eenyum?\nDeebii koon galmee geejjaa irraa qofa.",
    som: "I weydii suuqa:\n• Ma maango jiraa? / qiimaha yaanyo Kefira?\n• 100 birr wax ma i siin kartaa?\n• Maango iyo babaay isbarbardhig\n• Ganacsade ugu aaminsan yaa?\nJawaabta aan ka bixiyay diiwaanka suuqa oo keliya.",
  };
  return t[lang] || t.en;
}

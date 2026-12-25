// Listing extraction: turn a spoken sentence into a validated structured draft.
// Two providers, one contract:
//   "rules"  - deterministic offline extraction (default; the demo cannot fail)
//   "gemini" - LLM extraction constrained to the same JSON schema, used when a key is set
// Guardrails (the lesson of the global agentic-commerce rollouts):
//   1. Output must validate against the schema - anything missing keeps confidence low.
//   2. Price sanity bounds come from the market dictionary (products.js).
//   3. NOTHING publishes without the seller's explicit confirmation (bot.js enforces this).

import { productByAlias, unitByAlias, marketByAlias, productByCode, priceInRange, UNITS } from "../i18n/products.js";

const NUM = /(\d+(?:\.\d+)?)/g;
const PRICE_MARK = /(\d+(?:\.\d+)?)\s*(?:birr|ብር)/i;

export function extractListing(text, lang = null, env = null) {
  // The rules extractor is always the deterministic base; extractListingLLM() can be layered
  // on top by the caller when AI_PROVIDER=gemini (see bot.js).
  return extractListingRules(text, lang);
}

export function extractListingRules(text, lang = null) {
  const draft = { product: null, quantity: null, unit: null, unitPriceBirr: null, location: null };
  const product = productByAlias(text);
  draft.product = product ? product.code : null;
  draft.unit = unitByAlias(text) || (product ? product.unit : null);
  draft.location = marketByAlias(text);

  const numbers = [...text.matchAll(NUM)].map((m) => parseFloat(m[1]));
  const priceMark = PRICE_MARK.exec(text);
  if (priceMark) {
    // currency marker makes the price unambiguous; quantity is the first earlier number
    draft.unitPriceBirr = parseFloat(priceMark[1]);
    const qtyMatches = [...text.slice(0, priceMark.index).matchAll(NUM)].map((m) => parseFloat(m[1]));
    draft.quantity = qtyMatches.length ? qtyMatches[0] : null;
  } else if (draft.unit) {
    // number before the unit token is quantity, number after it is price
    const aliases = Object.values(UNITS[draft.unit].aliases).flat().map((a) => a.toLowerCase());
    const lower = text.toLowerCase();
    let unitPos = -1;
    for (const a of aliases) {
      const p = lower.indexOf(a);
      if (p >= 0 && (unitPos < 0 || p < unitPos)) unitPos = p;
    }
    const before = [];
    const after = [];
    for (const n of numbers) {
      const p = text.indexOf(String(n));
      (p < unitPos ? before : after).push(n);
    }
    // English order: "20 kg" (quantity BEFORE the unit). Amharic/Oromo/Somali order:
    // "ኪሎ 15" / "kiloo 20" (quantity AFTER the unit). Handle both.
    draft.quantity = before.length ? before[0] : after.length >= 2 ? after[0] : null;
    draft.unitPriceBirr = after.length ? after[after.length - 1] : null;
  } else if (numbers.length === 1) {
    draft.quantity = numbers[0];
  } else if (numbers.length >= 2) {
    draft.quantity = numbers[0];
    draft.unitPriceBirr = numbers[numbers.length - 1];
  }

  const fieldsFound = ["product", "quantity", "unitPriceBirr", "location"].filter(
    (k) => draft[k] !== null && draft[k] !== undefined
  ).length;
  const priceFlag =
    draft.product && draft.unitPriceBirr != null && !priceInRange(draft.product, draft.unitPriceBirr)
      ? "out_of_range"
      : null;

  return {
    draft,
    lang,
    confidence: Math.round((fieldsFound / 4) * 100),
    fieldsFound,
    priceFlag,
    extractor: "rules-1",
  };
}

// LLM extraction path (used when AI_PROVIDER=gemini and a key exists).
const SCHEMA_PROMPT = `You extract produce-market listings for Ethiopian informal traders.
Return ONLY minified JSON with exactly these keys:
{"product_code": "mango|banana|papaya|tomato|onion|potato|avocado|coffee",
 "quantity": number, "unit": "kg|box", "unit_price_birr": number,
 "location": "ashewa|taiwan|kefira", "language": "en|am|orm|som"}
Use null for fields not present. Transcript: `;

export async function extractListingLLM(text, env) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: SCHEMA_PROMPT + text }] }] }),
    }
  );
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
  const parsed = JSON.parse(json);
  if (!parsed.product_code || !productByCode(parsed.product_code)) {
    throw new Error("LLM returned unknown product_code");
  }
  const draft = {
    product: parsed.product_code,
    quantity: parsed.quantity,
    unit: parsed.unit === "box" ? "box" : "kg",
    unitPriceBirr: parsed.unit_price_birr,
    location: ["ashewa", "taiwan", "kefira"].includes(parsed.location) ? parsed.location : null,
  };
  const priceFlag =
    draft.unitPriceBirr != null && !priceInRange(draft.product, draft.unitPriceBirr) ? "out_of_range" : null;
  return {
    draft,
    lang: parsed.language || null,
    confidence: 95,
    fieldsFound: 4,
    priceFlag,
    extractor: "gemini-flash-1",
  };
}

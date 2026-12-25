// Weekly multilingual price bulletin (the absorbed SuuqPrice feature): aggregates active
// listings per market into a digest that keeps the channel open between market days.
// Called by the Monday cron trigger (wrangler.toml), the /bulletin command, and the web API.

import { sweepListings, queryListings } from "./listings.js";
import { MARKETS } from "../i18n/products.js";
import { productLabel } from "../ai/translate.js";

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round(((s[mid - 1] + s[mid]) / 2) * 10) / 10;
}

export function buildBulletin(state, marketId, lang = "am") {
  sweepListings(state);
  const listings = queryListings(state, { market: marketId });
  const byProduct = {};
  for (const l of listings) {
    (byProduct[l.productCode] = byProduct[l.productCode] || []).push(l.unitPriceBirr);
  }
  const rows = Object.entries(byProduct).map(([code, prices]) => ({
    product: code,
    label: productLabel(code, lang),
    n: prices.length,
    min: Math.min(...prices),
    max: Math.max(...prices),
    median: median(prices),
  }));
  const market = MARKETS[marketId];
  const header = { en: "Weekly price bulletin", am: "የሳምንቱ የዋጋ ዘገባ", orm: "Gatii torbanallee", som: "Qiimaha toddobaadlaha" };
  const text =
    `${header[lang] || header.am} - ${market.name[lang] || market.name.en}\n` +
    rows
      .map((r) => `${r.label}: ${r.min}-${r.max} birr (${r.median} mid, ${r.n} listings)`)
      .join("\n") || "";
  const bulletin = {
    marketId,
    lang,
    generatedAt: new Date().toISOString(),
    rows,
    text: rows.length ? text : `${header[lang] || header.am} - ${market.name[lang] || market.name.en}\n(no active listings)`,
  };
  state.bulletin[marketId + ":" + lang] = bulletin;
  return bulletin;
}

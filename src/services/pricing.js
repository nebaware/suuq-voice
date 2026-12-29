// Price suggestion engine v2.0 (Phase-3 "AI pricing" in its transparent, honest form).
// When a seller drafts a listing - by voice, chat or the web dashboard - we compare the
// price against the market's recent price history and say, in plain words:
//   in-range / above market / below market, the 7-day median, and the suggested band.
// It is a DECISION AID: the seller always confirms the final price (human-in-the-loop).

import { priceStats } from "./insights.js";
import { productByCode } from "../i18n/products.js";

const BAND = 0.1; // ±10% of the median = "in range"

export function suggestPrice(state, { product, market, priceBirr }) {
  const p = productByCode(product);
  const stats = priceStats(state, market, product);
  const out = {
    product,
    market,
    priceBirr,
    samples: stats.n,
    median: stats.median != null ? stats.median : null,
    trend: stats.trend, // up | down | flat
    deltaPct: stats.deltaPct != null ? stats.deltaPct : null,
    verdict: "unknown",
    suggestedBand: null,
    reason: null,
  };
  if (stats.n === 0 || stats.median == null) {
    if (p) {
      const mid = (p.priceMin + p.priceMax) / 2;
      out.verdict = priceBirr > p.priceMax ? "above_range" : priceBirr < p.priceMin ? "below_range" : "in_dictionary_range";
      out.suggestedBand = [p.priceMin, p.priceMax];
      out.reason = `no trade history yet for ${market}:${product}; checked against the pilot dictionary range ${p.priceMin}-${p.priceMax} birr`;
    } else {
      out.reason = "no reference data for this product yet - price is yours to set";
    }
    return out;
  }
  const median = stats.median;
  out.suggestedBand = [Math.round(median * (1 - BAND)), Math.round(median * (1 + BAND))];
  const diffPct = Math.round(((priceBirr - median) / median) * 1000) / 10;
  if (Math.abs(diffPct) <= BAND * 100) {
    out.verdict = "in_range";
    out.reason = `right at the ${market} market median (${median} birr, ${stats.n} recent points, 7-day trend ${stats.trend})`;
  } else if (diffPct > 0) {
    out.verdict = "above_market";
    out.reason = `${diffPct}% above the ${market} median of ${median} birr - buyers see this in the deals ranking; consider ${out.suggestedBand[1]} birr or less`;
  } else {
    out.verdict = "below_market";
    out.reason = `${Math.abs(diffPct)}% below the ${market} median of ${median} birr - great for quick sales, double-check you profit at this price`;
  }
  return out;
}

// Compact hint line for the bot confirmation card.
export function priceHint(state, listing) {
  const s = suggestPrice(state, { product: listing.productCode, market: listing.location, priceBirr: listing.unitPriceBirr });
  if (s.verdict === "in_range" || s.verdict === "in_dictionary_range") return null; // nothing to flag
  const emoji = s.verdict === "above_market" || s.verdict === "above_range" ? "📈" : "📉";
  const median = s.median != null ? ` (market median ${s.median} birr)` : "";
  return `${emoji} Price check: ${s.verdict.replace(/_/g, " ")}${median} - ${s.suggestedBand ? `usual band ${s.suggestedBand[0]}-${s.suggestedBand[1]} birr` : ""}`;
}

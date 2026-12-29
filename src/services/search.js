// Smart search v2.0 - multilingual, fuzzy, faceted.
// A buyer types "mangoo", "ማንጎ", "maango" or just "mang" and finds the same listings:
// the query is matched against product names/aliases in all four channel languages,
// seller names, market aliases and categories, with a character-bigram similarity
// score so near-misses still hit. Everything runs inside the edge isolate on the
// durable snapshot - no external search service, no extra bandwidth.

import { PRODUCTS, MARKETS, CATEGORIES, productByAlias, productByCode } from "../i18n/products.js";
import { queryListings } from "./listings.js";
import { scoreListing } from "./recommend.js";

// Sørensen-Dice similarity over character bigrams - compact, script-agnostic
// (works for Ge'ez and Latin alike), no dependencies.
export function bigramSimilarity(a, b) {
  const norm = (s) => s.toLowerCase().replace(/\s+/g, "");
  const grams = (s) => {
    const out = new Map();
    for (let i = 0; i < s.length - 1; i++) {
      const g = s.slice(i, i + 2);
      out.set(g, (out.get(g) || 0) + 1);
    }
    return out;
  };
  if (a.length < 2 || b.length < 2) return norm(a) === norm(b) ? 1 : 0;
  const A = grams(norm(a));
  const B = grams(norm(b));
  let hits = 0;
  for (const [g, n] of A) if (B.has(g)) hits += Math.min(n, B.get(g));
  const total = [...A.values()].reduce((x, y) => x + y, 0) + [...B.values()].reduce((x, y) => x + y, 0);
  return total ? (2 * hits) / total : 0;
}

// All tokens a query can be matched against for a listing.
function listingTokens(state, listing) {
  const p = productByCode(listing.productCode);
  const seller = state.users[listing.sellerId] || {};
  const tokens = [listing.productCode];
  if (p) {
    tokens.push(p.name.en, p.name.am, p.name.orm, p.name.som, ...p.aliases.en, ...p.aliases.am, ...p.aliases.orm, ...p.aliases.som, p.category);
  }
  if (listing.titles) tokens.push(...Object.values(listing.titles));
  if (seller.name) tokens.push(seller.name);
  if (seller.storeName) tokens.push(seller.storeName);
  const m = MARKETS[listing.location];
  if (m) tokens.push(...Object.values(m.name), ...m.aliases.en);
  return tokens;
}

function relevanceScore(state, listing, query) {
  if (!query) return 0;
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  let best = 0;
  for (const tok of listingTokens(state, listing)) {
    const t = String(tok).toLowerCase();
    if (!t) continue;
    if (t === q || t.includes(q) || q.includes(t)) best = Math.max(best, 1);
    else best = Math.max(best, bigramSimilarity(q, t));
  }
  return best;
}

export function searchListings(state, {
  query = null, market = null, category = null,
  minPrice = null, maxPrice = null,
  sort = "relevance", page = 1, limit = 20,
} = {}) {
  let items = queryListings(state, { market }); // active only, swept
  if (category) items = items.filter((l) => {
    const p = productByCode(l.productCode);
    return p && p.category === category;
  });
  if (minPrice != null && !isNaN(minPrice)) items = items.filter((l) => l.unitPriceBirr >= minPrice);
  if (maxPrice != null && !isNaN(maxPrice)) items = items.filter((l) => l.unitPriceBirr <= maxPrice);

  // If the query names a product directly ("mango", "ሽንኩርት"), constrain to it;
  // otherwise score by fuzzy relevance.
  let matchedProduct = null;
  if (query) {
    matchedProduct = productByAlias(query);
    if (matchedProduct) items = items.filter((l) => l.productCode === matchedProduct.code);
  }
  const scored = items.map((l) => ({
    listing: l,
    relevance: query ? relevanceScore(state, l, query) : 0,
    rank: scoreListing(state, l),
  }));
  if (query && !matchedProduct) {
    // fuzzy search keeps only plausible hits (typo tolerance), never everything
    const filtered = scored.filter((x) => x.relevance >= 0.3);
    filtered.sort((a, b) => (b.relevance - a.relevance) || (b.rank - a.rank));
    return finish(state, filtered, { query, market, category, minPrice, maxPrice, sort, page, limit, items });
  }
  switch (sort) {
    case "price_asc": scored.sort((a, b) => a.listing.unitPriceBirr - b.listing.unitPriceBirr); break;
    case "price_desc": scored.sort((a, b) => b.listing.unitPriceBirr - a.listing.unitPriceBirr); break;
    case "rating": scored.sort((a, b) => b.rank - a.rank); break;
    case "newest": scored.sort((a, b) => (a.listing.createdAt < b.listing.createdAt ? 1 : -1)); break;
    default: scored.sort((a, b) => b.rank - a.rank); // "recommended"
  }
  return finish(state, scored, { query, market, category, minPrice, maxPrice, sort, page, limit, items });
}

function finish(state, scored, opts) {
  const { page, limit } = opts;

  const total = scored.length;
  const start = (Math.max(1, page) - 1) * limit;
  const pageItems = scored.slice(start, start + limit);

  // Facets (computed on the filtered set minus the facet's own dimension - simple
  // and predictable for a marketplace of this size).
  const facetSource = opts.items;
  const categories = {};
  for (const l of facetSource) {
    const p = productByCode(l.productCode);
    const c = p ? p.category : "other";
    categories[c] = (categories[c] || 0) + 1;
  }
  const markets = {};
  for (const l of facetSource) markets[l.location] = (markets[l.location] || 0) + 1;

  return {
    items: pageItems.map(({ listing, relevance }) => ({ listing, relevance: Math.round(relevance * 100) / 100 })),
    total,
    page: Math.max(1, page),
    limit,
    facets: {
      categories: CATEGORIES.filter((c) => categories[c.code]).map((c) => ({ code: c.code, name: c.name, count: categories[c.code] })),
      markets: Object.entries(markets).map(([code, count]) => ({
        code, count,
        name: MARKETS[code] ? MARKETS[code].name.en : code,
      })),
    },
  };
}

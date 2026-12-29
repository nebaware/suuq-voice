// Listings: draft -> confirmed -> active -> expired/sold, with AI provenance.
// A listing only becomes visible after the seller's explicit confirmation (FR-03):
// the AI proposes, the human disposes.

import { seqNext, audit } from "../core/store.js";
import { listingTranslations, renderTitle } from "../ai/translate.js";

const LISTING_TTL_HOURS = 48;

export function createDraft(state, { sellerId, extraction, langSource, provenance, onBehalfOf = null }) {
  const id = seqNext(state, "listing", "LST");
  const now = new Date().toISOString();
  const listing = {
    id,
    sellerId,
    productCode: extraction.draft.product,
    quantity: extraction.draft.quantity,
    unit: extraction.draft.unit,
    unitPriceBirr: extraction.draft.unitPriceBirr,
    location: extraction.draft.location || "ashewa",
    status: "draft",
    langSource: langSource || "am",
    titles: listingTranslations(extraction.draft),
    provenance: { ...provenance, extractor: extraction.extractor, priceFlag: extraction.priceFlag },
    priceFlag: extraction.priceFlag,
    confidence: extraction.confidence,
    soldQty: 0,
    createdAt: now,
    expiresAt: new Date(Date.now() + LISTING_TTL_HOURS * 3600 * 1000).toISOString(),
  };
  state.listings[id] = listing;
  audit(state, { actorId: sellerId, onBehalfOf, action: "listing_draft_created", detail: id });
  return listing;
}

export function confirmListing(state, { listingId, actorId, onBehalfOf = null }) {
  const l = state.listings[listingId];
  if (!l) throw new Error("listing not found: " + listingId);
  if (l.status !== "draft") throw new Error("listing is not a draft: " + listingId + " (" + l.status + ")");
  l.status = "active";
  l.provenance.confirmedBy = actorId;
  l.provenance.confirmedAt = new Date().toISOString();
  audit(state, { actorId, onBehalfOf, action: "listing_confirmed", detail: listingId });
  return l;
}

// Seed / direct creation path (bypasses the confirmation card; provenance marks it).
export function createDirect(state, { sellerId, productCode, quantity, unit, unitPriceBirr, location, langSource, provenance }) {
  const id = seqNext(state, "listing", "LST");
  const now = new Date().toISOString();
  const draft = { product: productCode, quantity, unit, unitPriceBirr, location };
  state.listings[id] = {
    id,
    sellerId,
    productCode,
    quantity,
    unit,
    unitPriceBirr,
    location,
    status: "active",
    langSource,
    titles: listingTranslations(draft),
    provenance,
    priceFlag: null,
    confidence: 100,
    soldQty: 0,
    createdAt: now,
    expiresAt: new Date(Date.now() + LISTING_TTL_HOURS * 3600 * 1000).toISOString(),
  };
  return state.listings[id];
}

export function sweepListings(state) {
  const now = Date.now();
  for (const l of Object.values(state.listings)) {
    if (l.status === "active" && new Date(l.expiresAt).getTime() < now) l.status = "expired";
  }
}

// Demo seed listings expire after 48 hours. In DEMO_MODE, renew them so a laptop
// left running past the weekend still has a catalog to search.
export function renewSeedListings(state) {
  const horizon = new Date(Date.now() + LISTING_TTL_HOURS * 3600 * 1000).toISOString();
  let renewed = 0;
  for (const listing of Object.values(state.listings)) {
    if (!listing.provenance || listing.provenance.extractor !== "seed") continue;
    if (listing.status !== "expired" && new Date(listing.expiresAt).getTime() >= Date.now()) continue;
    listing.status = "active";
    listing.expiresAt = horizon;
    renewed += 1;
  }
  return renewed;
}

export function queryListings(state, { market = null, product = null } = {}) {
  sweepListings(state);
  return Object.values(state.listings)
    .filter((l) => l.status === "active")
    .filter((l) => (market ? l.location === market : true))
    .filter((l) => (product ? l.productCode === product : true))
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
}

export function remainingQty(listing) {
  return Math.max(0, (listing.quantity || 0) - (listing.soldQty || 0));
}

export function listingCard(listing, lang = "am") {
  return renderTitle(
    { product: listing.productCode, quantity: remainingQty(listing), unit: listing.unit, unitPriceBirr: listing.unitPriceBirr, location: listing.location },
    lang
  );
}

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
    version: 1,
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
    version: 1,
    createdAt: now,
    expiresAt: new Date(Date.now() + LISTING_TTL_HOURS * 3600 * 1000).toISOString(),
  };
  return state.listings[id];
}

// Seller-side updates from the web dashboard (v2.0): price/stock changes and pause/
// resume. Every change bumps the version (edge devices re-base on the new truth) and
// a price change feeds the price-intelligence history.
export function updateListing(state, { listingId, sellerId, unitPriceBirr = null, quantity = null, status = null, actorId = null }) {
  const l = state.listings[listingId];
  if (!l) throw new Error("listing not found: " + listingId);
  if (l.sellerId !== sellerId) throw new Error("not your listing: " + listingId);
  if (!["draft", "active", "paused"].includes(l.status)) throw new Error("listing is " + l.status + " and can no longer be edited");
  const changes = {};
  if (unitPriceBirr != null) {
    const p = parseFloat(unitPriceBirr);
    if (isNaN(p) || p <= 0) throw new Error("price must be a positive number");
    if (Math.abs(p - l.unitPriceBirr) > 0.001) {
      changes.unitPriceBirr = { from: l.unitPriceBirr, to: Math.round(p * 100) / 100 };
      l.unitPriceBirr = Math.round(p * 100) / 100;
    }
  }
  if (quantity != null) {
    const q = parseInt(quantity, 10);
    if (isNaN(q) || q < (l.soldQty || 0)) throw new Error(`quantity must be >= already sold (${l.soldQty || 0})`);
    if (q !== l.quantity) {
      changes.quantity = { from: l.quantity, to: q };
      l.quantity = q;
    }
  }
  if (status != null) {
    if (status === "pause" && l.status === "active") { l.status = "paused"; changes.status = "paused"; }
    else if (status === "resume" && l.status === "paused") {
      l.status = "active";
      l.expiresAt = new Date(Date.now() + LISTING_TTL_HOURS * 3600 * 1000).toISOString();
      changes.status = "active";
    } else throw new Error("cannot switch status " + l.status + " -> " + status);
  }
  if (!Object.keys(changes).length) throw new Error("nothing to change");
  l.version = (l.version || 1) + 1;
  l.updatedAt = new Date().toISOString();
  audit(state, { actorId: actorId || sellerId, action: "listing_updated", detail: `${listingId} ${JSON.stringify(changes)} -> v${l.version}` });
  return { listing: l, changes };
}

// Expiry-date support (v2.0): sellers can tag perishables with a best-before date;
// the assistant answers expiry questions ONLY from this recorded field.
export function setListingExpiry(state, { listingId, sellerId, expiresAt, actorId = null }) {
  const l = state.listings[listingId];
  if (!l) throw new Error("listing not found: " + listingId);
  if (l.sellerId !== sellerId) throw new Error("not your listing: " + listingId);
  const d = new Date(expiresAt);
  if (isNaN(d.getTime())) throw new Error("expiresAt must be an ISO date");
  l.expiresAt = d.toISOString();
  l.bestBefore = d.toISOString(); // TTL vs best-before are different clocks
  l.version = (l.version || 1) + 1;
  audit(state, { actorId: actorId || sellerId, action: "listing_expiry_set", detail: `${listingId} best-before ${l.bestBefore}` });
  return l;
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

// Every stock move (reserve/cancel/edge sync/update) bumps the listing version -
// this is the optimistic-concurrency token edge devices base their events on.
export function listingVersion(listing) {
  return listing.version || 1;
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

// SMS channel v2.0 - command syntax for feature phones (works with ANY phone, no app).
// Incoming webhook (gateway or the operator's Android relay) POSTs {from, text};
// replies are queued in state.smsOutbox and pushed to the gateway in dry-run mode.
// Commands (case-insensitive, prefix "SV" also accepted):
//   SEARCH mango            -> cheapest 3 listings
//   PRICE tomato            -> market median + trend
//   ORDER ORD-0007          -> order status
//   SELL <text>             -> creates a DRAFT listing (the seller confirms on Telegram
//                              or at the agent kiosk - nothing publishes without consent)
//   HELP                    -> command list

import { productByAlias, productByCode, MARKETS } from "../i18n/products.js";
import { queryListings, remainingQty, createDraft } from "../services/listings.js";
import { extractListing } from "../ai/extract.js";
import { priceStats } from "../services/insights.js";
import { ensureUser } from "../services/users.js";
import { checkNewListing } from "../services/guard.js";

export function handleSmsIn(state, env, { from, text }) {
  const phone = String(from || "").replace(/[^\d+]/g, "");
  const raw = String(text || "").trim();
  if (!phone || !raw) return { replies: [] };
  const user = ensureUser(state, { id: "u-sms-" + phone.replace(/\D/g, "").slice(-9), name: "SMS " + phone });
  user.phone = phone;

  const m = raw.match(/^(?:sv\s+)?(search|price|order|sell|help| Assistance|start)(?:\s+([\s\S]+))?$/i);
  const cmd = m ? m[1].toLowerCase() : null;
  const rest = (m && m[2] ? m[2] : "").trim();
  const replies = [];

  if (cmd === "search") {
    const p = productByAlias(rest);
    if (!p) {
      replies.push("SV: product not recognized. Try: mango, tomato, onion, teff, berbere, oil, charger.");
    } else {
      const rows = queryListings(state, { product: p.code })
        .filter((l) => remainingQty(l) > 0)
        .sort((a, b) => a.unitPriceBirr - b.unitPriceBirr)
        .slice(0, 3);
      replies.push(
        rows.length
          ? "SV " + p.name.en + ":\n" + rows.map((l) => `${l.unitPriceBirr}br/${l.unit} (${MARKETS[l.location].name.en}) ${l.id}`).join("\n") + "\nReply ORDER <id> after reserving, or use USSD."
          : "SV: no " + p.name.en + " listed right now."
      );
    }
  } else if (cmd === "price") {
    const p = productByAlias(rest);
    if (!p) {
      replies.push("SV: product not recognized. Try: mango, tomato, teff, berbere.");
    } else {
      const stats = Object.keys(MARKETS)
        .map((mk) => ({ mk, s: priceStats(state, mk, p.code) }))
        .filter((x) => x.s.n > 0)
        .sort((a, b) => a.s.median - b.s.median);
      replies.push(
        stats.length
          ? "SV " + p.name.en + " medians: " + stats.map((x) => `${MARKETS[x.mk].name.en} ${x.s.median}br (${x.s.trend})`).join(", ")
          : "SV: no price history for " + p.name.en + " yet."
      );
    }
  } else if (cmd === "order") {
    const id = (rest.match(/ORD-\d{4}/i) || [])[0];
    const o = id ? state.orders[id.toUpperCase()] : null;
    if (!o || o.buyerId !== user.id) replies.push("SV: order not found on this phone.");
    else {
      const serial = (state.receiptsByOrder || {})[o.id];
      replies.push(`SV ${o.id}: ${o.status.replace(/_/g, " ")}, ${o.totalBirr} birr${serial ? ", receipt " + serial : ""}.`);
    }
  } else if (cmd === "sell") {
    // Draft-only: extraction runs, publication waits for the human confirm gate.
    try {
      checkNewListing(state, user.id);
      const extraction = extractListing(rest, null);
      if (!extraction.draft.product || extraction.draft.unitPriceBirr == null) {
        replies.push("SV: could not read that. Format: SELL mango 20 kg Ashewa 65 birr");
      } else {
        const listing = createDraft(state, {
          sellerId: user.id,
          extraction,
          langSource: "en",
          provenance: { sourceVoice: "sms", transcript: rest.slice(0, 200), promptVersion: "1" },
        });
        replies.push(`SV: draft ${listing.id} created (${productByCode(listing.productCode).name.en} ${listing.unitPriceBirr}br). Confirm on Telegram or at the agent kiosk to publish.`);
      }
    } catch (err) {
      replies.push("SV: " + String(err.message).slice(0, 120));
    }
  } else {
    replies.push("SV commands:\nSEARCH <product>\nPRICE <product>\nORDER <ORD-1234>\nSELL mango 20 kg Ashewa 65 birr\nUSSD: *384*77#");
  }

  if (!state.smsOutbox) state.smsOutbox = [];
  for (const body of replies) {
    state.smsOutbox.push({ to: phone, text: body, ts: new Date().toISOString() });
    if (state.smsOutbox.length > 400) state.smsOutbox.splice(0, state.smsOutbox.length - 400);
  }
  state.audit.push({ ts: new Date().toISOString(), actorId: user.id, onBehalfOf: null, action: "sms_command", detail: cmd || "unrecognized" });
  return { replies };
}

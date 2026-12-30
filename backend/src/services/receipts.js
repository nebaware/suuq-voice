// Digital receipts - the screenshot economy, replaced by serialised server records.
// Every receipt is stored server-side with the payment reference; both parties can pull it
// by serial from the chat or the operator console. There is nothing to edit.

import { seqNext, audit } from "../core/store.js";
import { MARKETS } from "../i18n/products.js";
import { productLabel } from "../ai/translate.js";

export function issueReceipt(state, { order, providerRef = null, method = null }) {
  const serial = seqNext(state, "receipt", "SV", true); // SV-20261204-0001
  const seller = state.users[order.sellerId];
  const buyer = state.users[order.buyerId];
  const listing = state.listings[order.listingId];
  const receipt = {
    serial,
    orderId: order.id,
    ts: new Date().toISOString(),
    items: [
      {
        product: order.productCode,
        quantity: order.quantity,
        unit: order.unit,
        unitPriceBirr: order.unitPriceBirr,
      },
    ],
    totalBirr: order.totalBirr,
    method: method || order.method,
    providerRef,
    parties: { seller: seller ? seller.handle || seller.id : order.sellerId, buyer: buyer ? buyer.handle || buyer.id : order.buyerId },
    market: listing ? listing.location : null,
    cashConfirmed: false,
  };
  state.receipts[serial] = receipt;
  state.receiptsByOrder = state.receiptsByOrder || {};
  state.receiptsByOrder[order.id] = serial;
  audit(state, { actorId: "system", action: "receipt_issued", detail: `${serial} for ${order.id}` });
  return receipt;
}

export function confirmCash(state, { orderId, actorId = "driver" }) {
  const order = state.orders[orderId];
  if (!order) throw new Error("order not found: " + orderId);
  let serial = (state.receiptsByOrder || {})[orderId];
  // v2.0: cash orders get their digital receipt exactly here - at hand-over, when the
  // cash is confirmed by the party who received it (screenshot economy, cash edition).
  if (!serial) {
    const receipt = issueReceipt(state, { order, providerRef: null, method: "cash" });
    serial = receipt.serial;
  }
  state.receipts[serial].cashConfirmed = true;
  audit(state, { actorId, action: "cash_confirmed", detail: serial });
  return state.receipts[serial];
}

export function receiptText(state, serial, lang = "am") {
  const r = state.receipts[serial];
  if (!r) return null;
  const item = r.items[0];
  const market = r.market ? MARKETS[r.market].name[lang] || MARKETS[r.market].name.en : "-";
  const lines = {
    en: [`RECEIPT ${r.serial}`, `${item.product} - ${item.quantity}${item.unit} x ${item.unitPriceBirr} birr`, `Total: ${r.totalBirr} birr`, `Market: ${market}`, `${r.method === "cash" ? "Cash on pickup" + (r.cashConfirmed ? " (confirmed)" : "") : "Paid via " + r.method}`],
    am: [`ማረጋገጫ ${r.serial}`, `${productLabel(item.product, "am")} - ${item.quantity}${item.unit} × ${item.unitPriceBirr} ብር`, `ጠቅላላ፦ ${r.totalBirr} ብር`, `ገበያ፦ ${market}`, r.method === "cash" ? "ጥሬ ገንዘብ (ስጦታ ላይ)" : "በ" + r.method + " ተከፍሏል"],
    orm: [`Ragaan ${r.serial}`, `${productLabel(item.product, "orm")} - ${item.quantity}${item.unit} × ${item.unitPriceBirr} birr`, `Waliin galuu: ${r.totalBirr} birr`, `Geejba: ${market}`, r.method === "cash" ? "Maallaqa kibxa irraa" : "Kaffaalame " + r.method],
    som: [`Rasid ${r.serial}`, `${productLabel(item.product, "som")} - ${item.quantity}${item.unit} × ${item.unitPriceBirr} birr`, `Wadarta: ${r.totalBirr} birr`, `Suuqa: ${market}`, r.method === "cash" ? "Lacag marka la qaadiyo" : "La bixiyay " + r.method],
  };
  return (lines[lang] || lines.am).join("\n");
}

// Money & dates. Money is ETB numbers from the API, formatted CLIENT-SIDE
// ("1,250 ETB" in en/orm/som, "1,250 ብር" in am) - never pre-formatted strings.

export function fmtETB(n, lang) {
  const grouped = Math.round(n * 100) / 100;
  const num = grouped.toLocaleString("en-US");
  return lang === "am" ? num + " ብር" : num + " ETB";
}

export function fmtQtyRemaining(card, lang) {
  if (!card || card.remaining === null || card.remaining === undefined) return "";
  const unitWord = card.unit || "";
  return card.remaining + " " + unitWord + " " + (lang === "am" ? "ቀርቷል" : lang === "orm" ? "hafan" : lang === "som" ? "harsan" : "left");
}

export function fmtDate(iso, lang) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(lang === "am" ? "am-ET" : lang === "som" ? "so-SO" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(iso).slice(0, 10);
  }
}

export function stars(rating) {
  if (rating === null || rating === undefined) return null;
  const full = Math.round(rating);
  return "★".repeat(Math.max(1, Math.min(5, full))) + "☆".repeat(5 - Math.max(1, Math.min(5, full)));
}

export function categoryIcon(code) {
  return (
    {
      produce: "🥭",
      grains: "🌾",
      pulses: "🫘",
      spices: "🌶️",
      household: "🧺",
      electronics: "🔌",
      textiles: "👕",
      other: "🛒",
    }[code] || "🛒"
  );
}

export function statusTone(status) {
  if (status === "paid" || status === "delivered" || status === "rated") return "good";
  if (status === "reserved" || status === "awaiting_pickup" || status === "dispatched") return "info";
  if (status === "cancelled" || status === "expired" || status === "refunded") return "bad";
  return "info";
}

// Order state machine (must match docs/openapi.yaml vocabulary):
// reserved → paid | awaiting_pickup | cancelled | expired
// paid → dispatched | refunded · awaiting_pickup → dispatched | cancelled
// dispatched → delivered | failed · delivered → rated
export const TIMELINE = ["reserved", "paid", "awaiting_pickup", "dispatched", "delivered", "rated"];

export function timelineIndex(status) {
  const i = TIMELINE.indexOf(status);
  if (status === "awaiting_pickup") return 2; // parallel track after paid-or-cash
  if (i >= 0) return i;
  return -1;
}

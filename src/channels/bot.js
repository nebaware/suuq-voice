// The Telegram bot handler: every update flows through the exact production pipeline
// (consent -> transcription -> extraction -> human confirmation -> publish). The /simulate
// endpoint and the demo script drive THIS handler, not a separate mock path.

import { send, kb } from "./telegram.js";
import { t } from "../i18n/strings.js";
import { MARKETS, productByCode } from "../i18n/products.js";
import { ensureUser, setLang, giveVoiceConsent, hasVoiceConsent, sellerAverageRating, resolveOnBehalfOf } from "../services/users.js";
import { createDraft, confirmListing, queryListings, listingCard, remainingQty, sweepListings } from "../services/listings.js";
import { reserve, choosePayment, sweepOrders } from "../services/orders.js";
import { createPaymentSession } from "../services/payments.js";
import { receiptText } from "../services/receipts.js";
import { rate } from "../services/ratings.js";
import { buildBulletin } from "../services/bulletin.js";
import { extractListing, extractListingLLM } from "../ai/extract.js";
import { transcribe } from "../ai/transcribe.js";

function langOf(user) {
  return user && user.lang ? user.lang : "am";
}

export async function handleUpdate(update, env) {
  sweepListings(env.state);
  sweepOrders(env.state);

  if (update.callback_query) return handleCallback(update, env);
  if (!update.message) return;

  const msg = update.message;
  const chatId = msg.chat && msg.chat.id;
  const from = msg.from || {};
  const user = ensureUser(env.state, {
    id: String(from.id || chatId),
    handle: from.username ? "@" + from.username : null,
    name: [from.first_name, from.last_name].filter(Boolean).join(" ") || null,
  });
  user.chatId = chatId;
  const lang = langOf(user);

  // voice note -> listing flow (consent is enforced BEFORE any audio leaves the chat)
  if (msg.voice || msg.audio) {
    return handleVoice(msg, user, env, lang);
  }
  const text = (msg.text || "").trim();
  if (!text) return;

  if (text.startsWith("/")) return handleCommand(text, user, env, lang);
  // free text that looks like a listing goes through the same extraction pipeline
  if (/\d/.test(text)) return proposeListing(env, user, lang, { transcript: text, source: "typed", extractorNote: "typed" });
  await send(env, { chatId, text: t("unknownCommand", lang) });
}

// ── commands ─────────────────────────────────────────────────────────────
async function handleCommand(text, user, env, lang) {
  const chatId = user.chatId;
  const [cmd, ...args] = text.split(/\s+/);
  switch (cmd) {
    case "/start": {
      if (!hasVoiceConsent(user)) {
        await send(env, {
          chatId,
          text: t("welcome", lang) + "\n\n" + t("consentAsk", lang),
          keyboard: kb([{ text: "✅ I agree / እሴ / Ana godha / Waan ogolah", data: "consent_ok" }]),
        });
        return;
      }
      await send(env, { chatId, text: t("welcome", lang) + "\n\n" + t("helpText", lang) });
      return;
    }
    case "/lang": {
      const l = (args[0] || "").replace("lang:", "");
      if (["en", "am", "orm", "som"].includes(l)) {
        setLang(env.state, user.id, l);
        await send(env, { chatId, text: t("langSet", l), keyboard: kb([{ text: t("catalogHeader", l, { market: "" }).trim() || "Catalog", data: "catalog" }]) });
      } else {
        await send(env, { chatId, text: t("chooseLang", lang), keyboard: kb([
          [{ text: "English", data: "lang:en" }, { text: "አማርኛ", data: "lang:am" }],
          [{ text: "Afaan Oromoo", data: "lang:orm" }, { text: "Soomaali", data: "lang:som" }],
        ]) });
      }
      return;
    }
    case "/catalog": {
      const market = MARKETS[args[0]] ? args[0] : null;
      await sendCatalog(env, user, lang, market);
      return;
    }
    case "/ledger": {
      const mine = Object.values(env.state.orders).filter((o) => o.sellerId === user.id || o.buyerId === user.id);
      const rows = mine.map((o) => `${o.id} · ${o.productCode} ${o.quantity}${o.unit} · ${o.totalBirr} birr · ${o.status}`).join("\n");
      const avg = sellerAverageRating(env.state, user.id);
      await send(env, {
        chatId,
        text: t("ledgerHeader", lang) + "\n" + (rows || "-") + (avg ? `\n★ ${avg}` : ""),
      });
      return;
    }
    case "/bulletin": {
      const market = MARKETS[args[0]] ? args[0] : "ashewa";
      const b = buildBulletin(env.state, market, lang);
      await send(env, { chatId, text: b.text });
      return;
    }
    case "/privacy": {
      await send(env, { chatId, text: "Voice consent: " + (hasVoiceConsent(user) ? "GRANTED" : "none") + ". Audio deleted after 30 days. Press /start to re-consent." });
      return;
    }
    case "/help": {
      await send(env, { chatId, text: t("helpText", lang) });
      return;
    }
    default:
      await send(env, { chatId, text: t("unknownCommand", lang) });
  }
}

// ── voice / typed listing flow ───────────────────────────────────────────
async function handleVoice(msg, user, env, lang) {
  const chatId = user.chatId;
  if (!hasVoiceConsent(user)) {
    await send(env, {
      chatId,
      text: t("consentNeeded", lang),
      keyboard: kb([{ text: "✅ I agree / እሴ / Ana godha / Waan ogolah", data: "consent_ok" }]),
    });
    return;
  }
  await send(env, { chatId, text: t("voiceReceived", lang) });

  let transcript = null;
  let source = "voice";
  const fileId = msg.voice ? msg.voice.file_id : msg.audio.file_id;
  if (fileId && fileId.startsWith("fixture:")) {
    const fixture = env.state.fixtures[fileId.slice("fixture:".length)];
    if (fixture) return proposeListing(env, user, lang, { fixture, source: "fixture" });
  }
  try {
    const tr = await transcribe({ env, fileId, fixture: null });
    transcript = tr.text;
    source = tr.source;
  } catch (err) {
    await send(env, { chatId, text: t("extractionFailed", lang) });
    return;
  }
  return proposeListing(env, user, lang, { transcript, source });
}

async function proposeListing(env, user, lang, { fixture = null, transcript = null, source = "voice" }) {
  const chatId = user.chatId;
  let extraction;
  try {
    if (fixture) {
      transcript = fixture.transcript;
      extraction = extractListing(fixture.transcript, fixture.lang);
    } else {
      extraction = extractListing(transcript, null);
    }
    if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY && !fixture) {
      try {
        extraction = await extractListingLLM(transcript, env);
      } catch (err) {
        console.error("LLM extraction failed, using rules:", err);
      }
    }
  } catch (err) {
    await send(env, { chatId, text: t("extractionFailed", lang) });
    return;
  }
  if (!extraction.draft.product || extraction.draft.unitPriceBirr == null) {
    await send(env, { chatId, text: t("extractionFailed", lang) });
    return;
  }

  const onBehalfOf = user.role === "seller" ? user.id : null;
  const sellerId = resolveOnBehalfOf(env.state, user, user.role === "agent" ? user.agentFor || null : null);
  const listing = createDraft(env.state, {
    sellerId,
    extraction,
    langSource: fixture ? fixture.lang : lang,
    provenance: { sourceVoice: source, transcript: (transcript || "").slice(0, 200), promptVersion: "1" },
    onBehalfOf,
  });
  await send(env, {
    chatId,
    text:
      t("listingProposed", lang) +
      "\n\n" +
      listingCard(listing, lang) +
      (listing.priceFlag ? "\n⚠️ " + t("listingOutOfRange", lang) : "") +
      (user.role === "agent" ? "\n" + t("agentOnBehalf", lang, { agent: user.handle || user.id, vendor: sellerId }) : "") +
      "\n\nListing " + listing.id + " · Product: " + listing.productCode + " · Confidence: " + listing.confidence + "%",
    keyboard: kb([
      [{ text: "✅ Confirm", data: "confirm:" + listing.id }, { text: "❌ Discard", data: "discard:" + listing.id }],
    ]),
  });
}

// ── catalog ──────────────────────────────────────────────────────────────
export async function sendCatalog(env, user, lang, market = null) {
  const listings = queryListings(env.state, { market });
  if (!listings.length) {
    await send(env, { chatId: user.chatId, text: t("noListings", lang) });
    return;
  }
  const rows = listings.slice(0, 6).map((l) => {
    const title = listingCard(l, lang);
    return { text: `${title} · ${remainingQty(l)}${l.unit} left`, data: "reserve:" + l.id };
  });
  await send(env, {
    chatId: user.chatId,
    text: t("catalogHeader", lang, { market: market ? MARKETS[market].name[lang] || market : "Dire Dawa" }),
    keyboard: kb(rows),
  });
}

// ── inline button callbacks ──────────────────────────────────────────────
async function handleCallback(update, env) {
  const cq = update.callback_query;
  const data = cq.data || "";
  const from = cq.from || {};
  const user = ensureUser(env.state, {
    id: String(from.id),
    handle: from.username ? "@" + from.username : null,
    name: [from.first_name].filter(Boolean).join(" ") || null,
  });
  user.chatId = cq.message && cq.message.chat ? cq.message.chat.id : user.chatId;
  const lang = langOf(user);
  const chatId = user.chatId;
  const [action, arg1, arg2] = data.split(":");

  switch (action) {
    case "consent_ok": {
      giveVoiceConsent(env.state, user.id);
      await send(env, { chatId, text: t("consentGiven", lang) + "\n\n" + t("helpText", lang) });
      return;
    }
    case "lang": {
      setLang(env.state, user.id, arg1);
      await send(env, { chatId, text: t("langSet", arg1) });
      return;
    }
    case "catalog": {
      await sendCatalog(env, user, langOf(user), null);
      return;
    }
    case "confirm": {
      const l = confirmListing(env.state, { listingId: arg1, actorId: user.id });
      const p = productByCode(l.productCode);
      await send(env, {
        chatId,
        text:
          t("listingConfirmed", lang) +
          "\n\n🇬🇧 " + l.titles.en + "\n🇪🇹 " + l.titles.am + "\n🇴🇷 " + l.titles.orm + "\n🇸🇴 " + l.titles.som +
          (p ? `\n\nUsual range: ${p.priceMin}-${p.priceMax} birr/${l.unit}` : ""),
      });
      return;
    }
    case "discard": {
      const l = env.state.listings[arg1];
      if (l && l.status === "draft") l.status = "expired";
      await send(env, { chatId, text: "Draft discarded." });
      return;
    }
    case "reserve": {
      try {
        const o = reserve(env.state, { listingId: arg1, buyerId: user.id, qty: 1 });
        await send(env, {
          chatId,
          text:
            t("reserved", lang) + "\n\n" + o.id + " · " + o.quantity + o.unit + " · " + o.totalBirr + " birr",
          keyboard: kb([
            [{ text: "📱 Pay with telebirr (sandbox)", data: "pay_telebirr:" + o.id }],
            [{ text: "💵 Cash on pickup", data: "pay_cash:" + o.id }],
          ]),
        });
      } catch (err) {
        await send(env, { chatId, text: "⚠️ " + err.message });
      }
      return;
    }
    case "pay_telebirr": {
      try {
        const session = createPaymentSession(env.state, { orderId: arg1, provider: "telebirr_mock" });
        await send(env, {
          chatId,
          text: "telebirr sandbox checkout:\n" + session.amountBirr + " birr\n" + env.BASE_URL + "/pay/" + session.ref,
        });
      } catch (err) {
        await send(env, { chatId, text: "⚠️ " + err.message });
      }
      return;
    }
    case "pay_cash": {
      try {
        choosePayment(env.state, { orderId: arg1, method: "cash", actorId: user.id });
        await send(env, { chatId, text: "💵 Cash on pickup. The seller holds the stock for you; the receipt is confirmed at hand-over." });
      } catch (err) {
        await send(env, { chatId, text: "⚠️ " + err.message });
      }
      return;
    }
    case "rate": {
      try {
        rate(env.state, { orderId: arg1, authorId: user.id, rating: parseInt(arg2, 10) });
        await send(env, { chatId, text: "⭐ " + arg2 + "/5 - " + t("delivered", lang) });
      } catch (err) {
        await send(env, { chatId, text: "⚠️ " + err.message });
      }
      return;
    }
    default:
      await send(env, { chatId, text: t("unknownCommand", lang) });
  }
}

// Notify users about state changes (payment confirmed, dispatched, delivered).
export async function notifyUser(env, userId, text, keyboard = null) {
  const u = env.state.users[userId];
  if (!u || !u.chatId) return;
  await send(env, { chatId: u.chatId, text, keyboard });
}

export function rateKeyboard(orderId) {
  return kb([[1, 2, 3, 4, 5].map((n) => ({ text: "⭐" + n, data: `rate:${orderId}:${n}` }))]);
}

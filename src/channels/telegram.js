// Telegram Bot API client (web-standard fetch only - runs in a Worker isolate or Node).
// DRY_RUN / demo mode collects messages into an outbox instead of sending, which makes
// the whole bot testable and demoable without a bot token or internet connection.

const API = "https://api.telegram.org/bot";

export async function send(env, { chatId, text, keyboard = null, parseMode = "HTML" }) {
  const payload = {
    chat_id: chatId,
    text,
    parse_mode: parseMode,
    disable_web_page_preview: true,
  };
  if (keyboard) {
    payload.reply_markup = { inline_keyboard: keyboard };
  }
  if (!env.TELEGRAM_BOT_TOKEN || env.DRY_RUN === "1") {
    if (env.outbox) env.outbox.push({ chatId, text, keyboard });
    return { ok: true, dry: true };
  }
  const res = await fetch(`${API}${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

const toBtn = (b) =>
  typeof b === "string" ? { text: b, callback_data: b } : { text: b.text, callback_data: b.data };

export function kb(rows) {
  // Accepts both [[btn, btn], ...] and a flat [btn, btn, ...]
  return rows.map((row) => (Array.isArray(row) ? row.map(toBtn) : [toBtn(row)]));
}

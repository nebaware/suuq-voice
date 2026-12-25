// Telegram Mini App initData validation (web-standard crypto, both runtimes).
// Algorithm (Telegram docs, verified): 
//   secret_key = HMAC_SHA256(key="WebAppData", message=BOT_TOKEN)
//   computed   = HMAC_SHA256(key=secret_key, message=data_check_string)
// where data_check_string = all initData fields except "hash", sorted by name, joined "\n".
// The auth_date must be recent (replay protection). Compare in constant time.

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function timingSafeEqualHex(aHex, bHex) {
  const a = hexToBytes(aHex);
  const b = hexToBytes(bHex);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hmac(keyBytes, message) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return new Uint8Array(mac);
}

export async function validateInitData(env, initData, { maxAgeSec = 86400 } = {}) {
  if (!initData || !env.TELEGRAM_BOT_TOKEN) return { ok: false, reason: "missing initData or bot token (guest mode)" };
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "no hash" };
  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .map(([k, v]) => k + "=" + v)
    .sort()
    .join("\n");

  const encoder = new TextEncoder();
  const secret = await hmac(encoder.encode("WebAppData"), env.TELEGRAM_BOT_TOKEN);
  const computed = await hmac(secret, dataCheckString);
  const computedHex = [...computed].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (!timingSafeEqualHexHex(hash, computedHex)) return { ok: false, reason: "hash mismatch" };

  const authDate = parseInt(params.get("auth_date") || "0", 10);
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return { ok: false, reason: "auth_date stale" };

  let user = null;
  try { user = JSON.parse(params.get("user") || "null"); } catch { user = null; }
  return { ok: true, user };
}

// helper so both hex inputs go through the same byte compare
function timingSafeEqualHexHex(a, b) {
  return timingSafeEqualHex(String(a).toLowerCase(), String(b).toLowerCase());
}

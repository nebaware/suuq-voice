// Web dashboard authentication (v2.0): phone + password accounts for the React web
// apps (customer storefront, seller dashboard, admin panel), issuing HMAC-signed
// bearer tokens. Bot users and web users share ONE identity store: a web account is
// just a user record with a phone + passwordHash, so ratings, orders and consent
// carry across channels. Password hashing uses PBKDF2-SHA256 via WebCrypto - the
// same crypto.subtle API that already runs in the Worker and in Node.

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const enc = new TextEncoder();

function b64url(bytes) {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(text));
  return b64url(mac);
}

// PBKDF2 password hashing (100k iterations, 16-byte salt, stored as
// "pbkdf2$<iterations>$<saltB64url>$<hashB64url>").
export async function hashPassword(password, saltBytes = null) {
  const salt = saltBytes || crypto.getRandomValues(new Uint8Array(16));
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    baseKey,
    256
  );
  return `pbkdf2$100000$${b64url(salt)}$${b64url(bits)}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith("pbkdf2$")) return false;
  const [, iterStr, saltB64, ] = stored.split("$");
  const salt = fromB64url(saltB64);
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: parseInt(iterStr, 10), hash: "SHA-256" },
    baseKey,
    256
  );
  return b64url(bits) === stored.split("$")[3];
}

// Normalize Ethiopian phone numbers to +2519XXXXXXXX / +2517XXXXXXXX.
export function normalizePhone(phone) {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  let m = digits.match(/^\+251(9|7)\d{8}$/);
  if (m) return digits;
  m = digits.match(/^0(9|7)\d{8}$/);
  if (m) return "+251" + digits.slice(1);
  m = digits.match(/^(9|7)\d{8}$/);
  if (m) return "+251" + digits;
  return null;
}

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    handle: u.handle || null,
    phone: u.phone || null,
    role: u.role,
    lang: u.lang,
    market: u.market || null,
    storeName: u.storeName || null,
    verified: !!u.verified,
    sellerStatus: u.sellerStatus || (u.role === "seller" ? "approved" : null),
    plan: u.plan || "free",
    banned: !!u.banned,
    createdAt: u.createdAt,
  };
}

// Register a web account. Roles: buyer or seller (admins/agents/drivers are provisioned
// by an admin - never self-registered). Telegram users can "claim" their account later
// by setting a phone+password; identity merges via the same user record.
export async function register(state, { name, phone, password, role = "buyer", lang = "am", market = null, storeName = null }) {
  if (!name || String(name).trim().length < 2) throw new ApiError(400, "name is required");
  const norm = normalizePhone(phone);
  if (!norm) throw new ApiError(400, "valid Ethiopian phone required (09xxxxxxxx / +2519xxxxxxxx)");
  if (!password || String(password).length < 6) throw new ApiError(400, "password must be at least 6 characters");
  if (!["buyer", "seller"].includes(role)) throw new ApiError(400, "role must be buyer or seller");
  if (!["en", "am", "orm", "som"].includes(lang)) lang = "am";

  const existing = Object.values(state.users).find((u) => u.phone === norm);
  if (existing) throw new ApiError(409, "an account with this phone already exists - log in instead");

  const id = "u-" + norm.slice(-9); // deterministic, human-readable, stable across channels
  if (state.users[id]) throw new ApiError(409, "account already exists - log in");
  const user = {
    id,
    handle: null,
    name: String(name).trim(),
    phone: norm,
    passwordHash: await hashPassword(password),
    role,
    lang,
    market: role === "seller" ? market || "ashewa" : null,
    storeName: role === "seller" ? storeName || String(name).trim() + " stall" : null,
    sellerStatus: role === "seller" ? "approved" : null, // v2 pilot: auto-approve; admin can suspend
    plan: "free",
    consentVoice: null,
    banned: false,
    createdAt: new Date().toISOString(),
  };
  state.users[id] = user;
  state.audit.push({ ts: new Date().toISOString(), actorId: id, onBehalfOf: null, action: "web_registered", detail: role + " " + norm });
  return user;
}

export async function login(state, { phone, password }) {
  const norm = normalizePhone(phone);
  if (!norm) throw new ApiError(400, "valid phone required");
  const user = Object.values(state.users).find((u) => u.phone === norm);
  if (!user || !user.passwordHash) throw new ApiError(401, "invalid phone or password");
  if (!(await verifyPassword(password, user.passwordHash))) throw new ApiError(401, "invalid phone or password");
  if (user.banned) throw new ApiError(403, "account suspended - contact the operator");
  return user;
}

// Bearer token: "SVT.<base64url payload>.<hmac>". Short-lived, stateless - fits the
// serverless model (no server-side session store needed; revocation = ban flag).
export async function makeToken(env, user, ttlHours = 24 * 14) {
  const secret = env.AUTH_SECRET || "dev-auth-secret";
  const payload = { uid: user.id, role: user.role, exp: Date.now() + ttlHours * 3600 * 1000 };
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await hmac(secret, body);
  return "SVT." + body + "." + sig;
}

export async function verifyToken(env, token) {
  if (!token || !token.startsWith("SVT.")) return null;
  const [ , body, sig ] = token.split(".");
  const secret = env.AUTH_SECRET || "dev-auth-secret";
  const expected = await hmac(secret, body);
  if (sig !== expected) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body)));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

// Route guard: reads "authorization: Bearer SVT..." (or ?token= for convenience),
// loads the user, enforces roles. Returns the user; throws ApiError on failure.
export async function requireUser(state, env, request, { url = null, roles = null } = {}) {
  let token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token && url) token = url.searchParams.get("token") || "";
  if (!token) throw new ApiError(401, "missing bearer token (login first)");
  const payload = await verifyToken(env, token);
  if (!payload) throw new ApiError(401, "invalid or expired token");
  const user = state.users[payload.uid];
  if (!user) throw new ApiError(401, "unknown user");
  if (user.banned) throw new ApiError(403, "account suspended");
  if (roles && !roles.includes(user.role)) throw new ApiError(403, "requires role: " + roles.join(" or "));
  return user;
}

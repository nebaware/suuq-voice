// Users, roles, consent and agent (on-behalf-of) support.

export function ensureUser(state, { id, handle = null, name = null, role = "buyer", lang = "am" }) {
  // Reconcile by Telegram username first: a returning vendor keeps their canonical
  // account (seeded or previously created) - consent, role and reputation carry over.
  if (handle) {
    const existing = Object.values(state.users).find((u) => u.handle === handle);
    if (existing) {
      if (!existing.handle) existing.handle = handle;
      return existing;
    }
  }
  if (!state.users[id]) {
    state.users[id] = { id, handle, name: name || handle || id, role, lang, consentVoice: null, banned: false, createdAt: new Date().toISOString() };
  } else {
    const u = state.users[id];
    if (handle && !u.handle) u.handle = handle;
    if (name && !u.name) u.name = name;
  }
  return state.users[id];
}

export function setLang(state, userId, lang) {
  const u = state.users[userId];
  if (u && ["en", "am", "orm", "som"].includes(lang)) u.lang = lang;
  return u ? u.lang : null;
}

export function giveVoiceConsent(state, userId) {
  const u = state.users[userId];
  if (!u) return false;
  u.consentVoice = new Date().toISOString();
  return true;
}

export function withdrawVoiceConsent(state, userId) {
  const u = state.users[userId];
  if (!u) return false;
  u.consentVoice = null;
  return true;
}

export function hasVoiceConsent(user) {
  return Boolean(user && user.consentVoice);
}

// Agent mode: agents and admins may act on behalf of a vendor; every action is audit-logged
// with the on-behalf-of identity (FR-12). Returns the effective seller id or throws.
export function resolveOnBehalfOf(state, actor, vendorId = null) {
  if (!vendorId) return actor.id;
  if (actor.role !== "agent" && actor.role !== "admin") {
    throw new Error("only agents and admins may act on behalf of another user");
  }
  const vendor = state.users[vendorId];
  if (!vendor || vendor.role !== "seller") throw new Error("on-behalf-of target must be a seller");
  return vendorId;
}

export function sellerAverageRating(state, sellerId) {
  const rs = state.reviews.filter((r) => r.targetId === sellerId);
  if (!rs.length) return null;
  return Math.round((rs.reduce((a, r) => a + r.rating, 0) / rs.length) * 10) / 10;
}

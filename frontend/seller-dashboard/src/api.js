// API client - identical pattern to the customer storefront (web/customer-app):
// relative URLs only (same origin as the serverless handler), Bearer token in
// localStorage, unauthorized hook for session expiry.
const TOKEN_KEY = "sv_token";

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
}

export function setToken(t) {
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
}

let unauthorizedListeners = [];
export function onUnauthorized(fn) {
  unauthorizedListeners.push(fn);
  return () => (unauthorizedListeners = unauthorizedListeners.filter((f) => f !== fn));
}

export async function api(path, { method = "GET", body, auth = false, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h["content-type"] = "application/json";
  if (auth) {
    const t = getToken();
    if (t) h["authorization"] = "Bearer " + t;
  }
  let res;
  try {
    res = await fetch(path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw { status: 0, message: "network-failed", offline: true };
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON body */ }
  if (!res.ok) {
    if (res.status === 401 && auth) unauthorizedListeners.forEach((f) => f());
    throw { status: res.status, message: (data && data.error) || "request-failed" };
  }
  return data;
}

export async function getBlob(path, auth = false) {
  const headers = {};
  if (auth) {
    const token = getToken();
    if (token) headers.authorization = "Bearer " + token;
  }
  let response;
  try {
    response = await fetch(path, { headers });
  } catch {
    throw { status: 0, message: "network-failed", offline: true };
  }
  if (!response.ok) {
    let data = null;
    try { data = await response.json(); } catch { /* non-JSON error body */ }
    if (response.status === 401 && auth) unauthorizedListeners.forEach((fn) => fn());
    throw { status: response.status, message: (data && data.error) || "request-failed" };
  }
  return response.blob();
}

export const get = (path, auth = false) => api(path, { auth });
export const post = (path, body, auth = true, headers = {}) => api(path, { method: "POST", body, auth, headers });
export const patch = (path, body, auth = true) => api(path, { method: "PATCH", body, auth });

export const fmtBirr = (n, lang = "en") => {
  if (n === null || n === undefined || isNaN(n)) return "-";
  const locale = { en: "en-ET", am: "am-ET", orm: "om-ET", som: "so-SO" }[lang] || "en-ET";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n) + " ETB";
};
export const fmtDate = (ts, lang = "en") => {
  if (!ts) return "-";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return String(ts).slice(0, 10);
  const locale = { en: "en-ET", am: "am-ET", orm: "om-ET", som: "so-SO" }[lang] || "en-ET";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(date);
};

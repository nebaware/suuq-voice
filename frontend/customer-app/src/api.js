// API client. Relative URLs only - same origin as the serverless handler, so the
// app works unchanged on localhost, an edge host, or behind the preview gateway.
// Token in localStorage (sv_token), sent as "Authorization: Bearer SVT...".

const TOKEN_KEY = "sv_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setToken(t) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode */
  }
}

let unauthorizedListeners = [];

export function onUnauthorized(fn) {
  unauthorizedListeners.push(fn);
  return () => (unauthorizedListeners = unauthorizedListeners.filter((f) => f !== fn));
}

export async function api(path, { method = "GET", body, auth = false } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (auth) {
    const t = getToken();
    if (t) headers["authorization"] = "Bearer " + t;
  }
  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw { status: 0, message: "network-failed", offline: true };
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) {
    if (res.status === 401 && auth) unauthorizedListeners.forEach((f) => f());
    throw { status: res.status, message: (data && data.error) || "request-failed" };
  }
  return data;
}

export const get = (path, auth = false) => api(path, { auth });
export const post = (path, body, auth = true) => api(path, { method: "POST", body, auth });
export const patch = (path, body, auth = true) => api(path, { method: "PATCH", body, auth });

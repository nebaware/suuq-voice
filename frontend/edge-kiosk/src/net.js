// Minimal fetch helpers (kiosk keeps zero dependencies).
export async function getJson(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, message: (data && data.error) || "request-failed" };
  return data;
}

export async function postJson(path, body, token) {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = "Bearer " + token;
  const res = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, message: (data && data.error) || "request-failed" };
  return data;
}

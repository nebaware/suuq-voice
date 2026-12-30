// Minimal fetch helpers (kiosk keeps zero dependencies).
export async function getJson(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, message: (data && data.error) || "request-failed" };
  return data;
}

export async function postJson(path, body) {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, message: (data && data.error) || "request-failed" };
  return data;
}

// Minimal request router over web-standard Request/Response.
// Works identically in a Cloudflare Worker and in the Node adapter - no framework lock-in
// (an explicit mitigation of the vendor-lock-in challenge covered in docs/SERVERLESS_EDGE.md).

export function createRouter() {
  const routes = [];

  function add(method, pattern, handler) {
    // pattern like "/payments/callback/:provider" -> regex with named params
    const keys = [];
    const regex = new RegExp(
      "^" +
        pattern
          .split("/")
          .map((seg) => {
            if (seg.startsWith(":")) {
              keys.push(seg.slice(1));
              return "([^/]+)";
            }
            return seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          })
          .join("/") +
        "$"
    );
    routes.push({ method, regex, keys, handler });
  }

  async function handle(request, env, ctx = null) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();
    for (const r of routes) {
      if (r.method !== method && !(r.method === "GET" && method === "HEAD")) continue;
      const m = r.regex.exec(path);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      try {
        return await r.handler({ request, env, ctx, params, url });
      } catch (err) {
        console.error("route error", path, err);
        return json({ ok: false, error: String((err && err.message) || err) }, 500);
      }
    }
    return json({ ok: false, error: "not found", path }, 404);
  }

  return { add, handle, routes };
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

export function html(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", ...headers },
  });
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

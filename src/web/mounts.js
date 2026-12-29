// v2.2 (owner-side integration): static mounting for the six team components.
//
// One origin, many apps - the Suuq Voice monorepo ships several small front-ends:
//   "/"        web/customer-app        (storefront, shipped first in v2.1)
//   "/seller"  web/seller-dashboard    (Seller Center skeleton - team 02 extends it)
//   "/admin"   web/admin-panel         (Ops panel skeleton - team 03 extends it)
//   "/driver"  web/driver-app          (driver PWA skeleton - team 04 extends it)
//   "/kiosk"   edge/app                (edge kiosk local UI - team 05 extends it)
//
// The resolution is a pure function so tests can exercise it without a dist folder:
// a mount matches when the URL path equals the prefix or lives under it; inside a
// mount the real file wins (content-hashed assets), anything else falls back to that
// app's index.html (SPA routing). Path traversal is rejected (candidate must stay
// inside the mount root). On Cloudflare Workers the same layout is served through
// Workers Static Assets - scripts/stage-static.mjs stages the identical tree.

export const MOUNTS = [
  { prefix: "/seller", dir: "web/seller-dashboard" },
  { prefix: "/admin", dir: "web/admin-panel" },
  { prefix: "/driver", dir: "web/driver-app" },
  { prefix: "/kiosk", dir: "edge/app" },
];

/**
 * @param {string} urlPath - pathname from the request (e.g. "/seller/assets/x.js")
 * @param {(p: string) => boolean} exists - fs.existsSync on the candidate
 * @returns {{root: string, filePath: string} | null}
 */
export function resolveMount(urlPath, exists) {
  for (const m of MOUNTS) {
    if (urlPath === m.prefix || urlPath.startsWith(m.prefix + "/")) {
      const rel = urlPath === m.prefix ? "" : urlPath.slice(m.prefix.length + 1);
      const root = m.dir + "/dist";
      if (rel) {
        const candidate = root + "/" + rel;
        if (!candidate.startsWith(root) || rel.includes("..")) return null; // traversal guard
        if (exists(candidate)) return { root, filePath: candidate };
      }
      const index = root + "/index.html";
      if (exists(index)) return { root, filePath: index };
      return null; // app not built yet - let the API handler answer (truthful 404)
    }
  }
  return null;
}

// Read-only web surfaces: landing page, edge-cached catalog mirror, market page and the
// mock telebirr checkout page. Zero external assets - works on 2G (NFR-2) and offline.

import { html } from "../core/router.js";
import { queryListings, remainingQty, listingCard } from "../services/listings.js";
import { sellerAverageRating } from "../services/users.js";
import { MARKETS } from "../i18n/products.js";

const STYLE = `
  :root { --ink:#1A2330; --accent:#D4875A; --line:#DDD0C8; --surface:#F8F0EB; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, "Noto Sans Ethiopic", sans-serif;
         color:#1A2330; margin:0; background:#fff; }
  .wrap { max-width: 900px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: clamp(1.5rem, 5vw, 2.2rem); margin: 8px 0; }
  .tag { color:#687078; font-size:.95rem; }
  .badge { display:inline-block; background:var(--surface); border:1px solid var(--line);
           color:#92400E; border-radius:99px; padding:2px 10px; font-size:.8rem; }
  .card { border:1px solid var(--line); border-left:4px solid var(--accent); border-radius:10px;
          padding:12px 14px; margin:10px 0; }
  .muted { color:#687078; font-size:.85rem; }
  table { border-collapse: collapse; width: 100%; font-size: .92rem; }
  th { text-align:left; background:var(--accent); color:#fff; padding:8px 10px; }
  td { border-bottom:1px solid var(--line); padding:8px 10px; vertical-align: top; }
  a { color:#2B5473; }
  .btn { display:inline-block; background:var(--accent); color:#fff; border:0; border-radius:8px;
         padding:10px 18px; font-size:1rem; text-decoration:none; }
  .overflow-x { overflow-x: auto; }
  @media (max-width: 640px) { .wrap { padding: 16px 10px 40px; } th, td { padding:6px 6px; } }
`;

function page(title, body, cacheSeconds = 0) {
  const headers = cacheSeconds
    ? { "cache-control": `public, max-age=${cacheSeconds}` } // edge/CDN cacheable (bandwidth lesson)
    : {};
  return html(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Suuq Voice</title>
<style>${STYLE}</style>
</head><body><div class="wrap">${body}</div></body></html>`, 200, headers);
}

export function landingPage(env) {
  return page("Speak it, sell it", `
    <h1>Suuq Voice <span class="badge">serverless · edge</span></h1>
    <p class="tag">A voice-first AI marketplace for Dire Dawa's informal traders. Speak it, sell it.</p>
    <div class="card">
      <b>How it works</b>
      <ol>
        <li>A vendor sends a <b>voice note</b> in Afaan Oromo, Amharic or Somali.</li>
        <li>The AI builds a structured listing - the vendor confirms with one tap.</li>
        <li>It publishes in <b>three languages</b> at once; buyers reserve and pay via telebirr (sandbox) or cash.</li>
        <li>One bajaj trip delivers bundled orders; a <b>verifiable digital receipt</b> replaces screenshot fraud.</li>
        <li>Ratings and a hash-chained ledger build the vendor's trade record.</li>
      </ol>
    </div>
    <p><a class="btn" href="/catalog">Open the catalog</a> &nbsp; <a href="/api/health">health</a> · <a href="/api/stats">stats</a></p>
    <p class="muted">Final project for "Recent Topics of Software Engineering" - group theme: Serverless and Edge Computing. See docs/SERVERLESS_EDGE.md in the repository for the concept mapping.</p>
  `);
}

export function catalogPage(env, { lang = "am", market = null } = {}) {
  const listings = queryListings(env.state, { market });
  const marketName = market && MARKETS[market] ? MARKETS[market].name[lang] || MARKETS[market].name.en : "all Dire Dawa";
  const cards = listings
    .map((l) => {
      const seller = env.state.users[l.sellerId];
      const avg = sellerAverageRating(env.state, l.sellerId);
      return `<div class="card"><b>${listingCard(l, lang)}</b><br>
        <span class="muted">seller ${seller ? seller.name : l.sellerId}${avg ? " · ★ " + avg : ""} · ${remainingQty(l)}${l.unit} left · ${l.id} · published ${new Date(l.createdAt).toISOString().slice(0, 10)}</span></div>`;
    })
    .join("") || `<p>No active listings right now.</p>`;
  const marketLinks = Object.keys(MARKETS)
    .map((m) => `<a href="/catalog?market=${m}&lang=${lang}">${MARKETS[m].name.en}</a>`)
    .join(" · ");
  return page("Catalog", `
    <h1>Catalog <span class="badge">${marketName}</span></h1>
    <p class="muted">Languages: <a href="/catalog?lang=am&market=${market || ""}">አማርኛ</a> · <a href="/catalog?lang=orm&market=${market || ""}">Afaan Oromoo</a> · <a href="/catalog?lang=som&market=${market || ""}">Soomaali</a> · <a href="/catalog?lang=en&market=${market || ""}">English</a></p>
    <p class="muted">${marketLinks}</p>
    ${cards}
    <p class="muted">This page is served with cache-control so the edge network can serve repeat requests near the buyer (bandwidth lesson, Chapter 4.3).</p>
  `, 30);
}

export function payPage(env, session) {
  const order = env.state.orders[session.orderId];
  return page("telebirr sandbox checkout", `
    <h1>telebirr <span class="badge">SANDBOX</span></h1>
    <p class="tag">This is a <b>simulation</b> of the telebirr checkout for the hackathon demo. No real money moves.</p>
    <div class="card">
      <table><tr><th>Field</th><th>Value</th></tr>
        <tr><td>Order</td><td>${session.orderId}</td></tr>
        <tr><td>Product</td><td>${order ? order.productCode : "-"}</td></tr>
        <tr><td>Amount</td><td>${session.amountBirr} birr</td></tr>
        <tr><td>Reference</td><td>${session.ref}</td></tr>
      </table>
    </div>
    <form method="GET" action="/payments/callback/telebirr_mock">
      <input type="hidden" name="ref" value="${session.ref}">
      <input type="hidden" name="result" value="success">
      <button class="btn" type="submit">✅ Approve payment (sandbox)</button>
    </form>
  `);
}

export function paymentResultPage(env, { ref, paid, orderId, serial }) {
  return page(paid ? "Payment confirmed" : "Payment failed", `
    <h1>${paid ? "✅ Payment confirmed" : "⚠️ Payment failed"}</h1>
    ${paid ? `<p>Receipt <b>${serial || "-"}</b> was issued to both chats. No screenshots needed.</p>` : "<p>The payment was not completed. The reservation lock is still active.</p>"}
    <p class="muted">reference ${ref} · order ${orderId || "-"}</p>
  `);
}

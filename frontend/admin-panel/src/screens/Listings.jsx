// Listings: cross-seller moderation with hide/unhide.
import React, { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "../ui.jsx";

export default function Listings({ toast }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("active");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");

  const load = () => {
    setErr(""); setRows(null);
    const p = new URLSearchParams();
    if (status) p.set("status", status);
    if (q) p.set("q", q);
    get("/api/v1/admin/listings?" + p.toString(), true)
      .then((r) => setRows(r.listings))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, [status]);

  const hide = async (id, hidden) => {
    try { await post("/api/v1/admin/listings/" + id + "/hide", { hidden: !hidden }); toast(hidden ? "Unhidden" : "Hidden from market"); load(); }
    catch (ex) { toast(ex.message); }
  };

  return (
    <Card title="Listings">
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <input placeholder="Search product / seller" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 260 }} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: 160 }}>
          {["active", "draft", "paused", "expired", ""].map((s) => <option key={s || "all"} value={s}>{s || "all"}</option>)}
        </select>
        <button className="btn primary" onClick={load}>Search</button>
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!err && !rows && <Loading />}
      {!err && rows && rows.length === 0 && <Empty text="Nothing here" />}
      {!err && rows && rows.length > 0 && (
        <div className="wrap"><table>
          <thead><tr><th>Listing</th><th>Seller</th><th>Price</th><th>Market</th><th>v</th><th>AI</th><th></th></tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td>{l.title || l.product} <span className="muted small">#{l.id}</span>{l.priceFlag ? <Badge tone="warn"> {l.priceFlag}</Badge> : null}</td>
                <td>{l.seller && l.seller.name}</td>
                <td>{l.price} ETB</td>
                <td>{l.marketName || l.market}</td>
                <td><Badge tone="dim">v{l.version || 1}</Badge></td>
                <td>{l.aiProvenance ? <Badge tone="ok">voice</Badge> : <span className="muted small">-</span>}</td>
                <td><button className="btn sm" onClick={() => hide(l.id, l.hidden)}>{l.hidden ? "Unhide" : "Hide"}</button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {toast}
    </Card>
  );
}

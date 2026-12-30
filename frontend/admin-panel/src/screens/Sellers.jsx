// Sellers: verification queue, pause/approve, plan change (billing is operator-side).
import React, { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "../ui.jsx";

export default function Sellers({ toast }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setRows(null);
    get("/api/v1/admin/sellers", true)
      .then((r) => setRows(r.sellers))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  const act = async (id, path, body, msg) => {
    try { await post("/api/v1/admin/sellers/" + id + "/" + path, body); toast(msg); load(); }
    catch (ex) { toast(ex.message); }
  };

  return (
    <Card title="Sellers" right="trust score updates automatically from trades, reviews and disputes">
      {err && <ErrorBox text={err} onRetry={load} />}
      {!err && !rows && <Loading />}
      {!err && rows && rows.length === 0 && <Empty text="No sellers" />}
      {!err && rows && rows.length > 0 && (
        <div className="wrap"><table>
          <thead><tr><th>Seller</th><th>Market</th><th>Trust</th><th>Badges</th><th>Status</th><th>Plan</th><th></th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td>{s.storeName || s.name} <span className="muted small">{s.id}</span></td>
                <td>{s.market || "-"}</td>
                <td>{s.trustScore}<span className="muted"> /100</span></td>
                <td>{(s.badges || []).map((b) => <Badge key={b} tone="ok">{b}</Badge>)}</td>
                <td><Badge tone={s.sellerStatus === "approved" ? "ok" : s.sellerStatus === "paused" ? "warn" : "dim"}>{s.sellerStatus}</Badge></td>
                <td><Badge tone={s.plan === "boost" ? "ok" : "dim"}>{s.plan}</Badge></td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn sm primary" onClick={() => act(s.id, "verify", { verified: !s.verified }, s.verified ? "Verification revoked" : "Seller verified")}>
                    {s.verified ? "Unverify" : "Verify"}
                  </button>{" "}
                  <button className="btn sm" onClick={() => act(s.id, "status", { status: s.sellerStatus === "paused" ? "approved" : "paused" }, "Status updated")}>
                    {s.sellerStatus === "paused" ? "Resume" : "Pause"}
                  </button>{" "}
                  <button className="btn sm" onClick={() => act(s.id, "plan", { plan: s.plan === "boost" ? "free" : "boost" }, "Plan updated")}>
                    {s.plan === "boost" ? "Downgrade" : "Boost"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {toast}
    </Card>
  );
}

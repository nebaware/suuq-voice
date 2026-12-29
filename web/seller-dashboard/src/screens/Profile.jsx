// My store: profile, plan (billing NOT in scope), trust breakdown.
import React, { useEffect, useState } from "react";
import { get, fmtBirr } from "../api.js";
import { Card, Badge, Loading, ErrorBox } from "../ui.jsx";

export default function Profile({ me }) {
  const [seller, setSeller] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    get("/api/v1/sellers/" + me.id, true)
      .then((r) => setSeller(r.seller))
      .catch((e) => setErr(e.message));
  }, [me.id]);

  if (err) return <ErrorBox text={err} />;
  if (!seller) return <Loading />;
  const tb = seller.trustBreakdown || {};

  return (
    <div className="grid two">
      <Card title="Store">
        <table><tbody>
          <tr><td>Store name</td><td>{seller.name || me.name}</td></tr>
          <tr><td>Owner</td><td>{seller.ownerName || "-"}</td></tr>
          <tr><td>Phone</td><td>{me.phone || "-"}</td></tr>
          <tr><td>Verified</td><td>{seller.verified ? <Badge tone="ok">verified</Badge> : <Badge tone="warn">pending</Badge>}</td></tr>
          <tr><td>Plan</td><td><Badge>{seller.plan || "free"}</Badge> <span className="muted small">contact operator to upgrade (billing out of scope)</span></td></tr>
          <tr><td>Trades completed</td><td>{seller.tradesCompleted}</td></tr>
          <tr><td>Rating</td><td>{seller.rating ? "★ " + seller.rating.toFixed(1) + " (" + seller.ratingCount + ")" : "-"}</td></tr>
        </tbody></table>
      </Card>
      <Card title="Trust score" right={(seller.badges || []).map((x) => <Badge key={x} tone="ok">{x}</Badge>)}>
        <h2 style={{ display: "block" }}>{seller.trustScore}<span className="muted"> /100</span></h2>
        {Object.entries(tb).map(([k, v]) => (
          <div className="bars" key={k}><div className="row"><span>{k}</span><span className="muted small">{Math.round(v * 100) + "%"}</span><span className="track"><span className="fill" style={{ width: Math.min(100, Math.round(v * 100)) + "%" }} /></span></div></div>
        ))}
        <div className="muted small" style={{ marginTop: 10 }}>
          Reviews, completed trades, verification and a dispute-free record raise the score.
        </div>
      </Card>
    </div>
  );
}

// Ops overview: platform KPIs, GMV trend, order mix, top sellers, audit feed.
import React, { useEffect, useState } from "react";
import { get, fmtBirr } from "../api.js";
import { Card, KPI, Badge, Loading, ErrorBox, Bars, Area } from "../ui.jsx";

export default function Overview() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setD(null);
    get("/api/v1/admin/overview?days=14", true)
      .then((r) => setD(r.analytics))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!d) return <Loading />;
  const k = d.kpis;

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label="GMV (14d)" value={fmtBirr(k.gmvBirr)} />
        <KPI label="Orders" value={k.orders} />
        <KPI label="Users" value={k.users} sub={k.sellers + " sellers / " + k.buyers + " buyers / " + k.drivers + " drivers"} />
        <KPI label="Active listings" value={k.activeListings} sub={k.aiListings + " AI-created"} />
        <KPI label="Open disputes" value={k.openDisputes} sub={k.openDisputes ? <Badge tone="err">attention</Badge> : null} />
        <KPI label="Avg rating" value={k.avgRating ? "\u2605 " + k.avgRating.toFixed(2) : "-"} />
        <KPI label="Edge devices" value={k.edgeDevices} sub={k.receipts + " receipts issued"} />
      </div>

      <Card title="Order volume & GMV (14 days)">
        <Area points={(d.gmvSeries || []).map((p) => ({ date: p.date, value: p.revenueBirr }))} height={100} />
        <div className="muted small">{Object.entries(d.ordersByStatus || {}).map(([k2, v]) => k2 + ": " + v).join("  \u00B7  ")}</div>
      </Card>

      <div className="grid two">
        <Card title="Top sellers by GMV">
          <table><tbody>
            {d.topSellers.map((s) => (
              <tr key={s.id}><td>{s.name}</td><td>{fmtBirr(s.gmvBirr)}</td><td>{s.rating ? "\u2605 " + s.rating.toFixed(1) : "-"}</td></tr>
            ))}
          </tbody></table>
        </Card>
        <Card title="Payment methods">
          <Bars items={Object.entries(d.methods || {})} />
        </Card>
      </div>

      <Card title="Recent audit trail" right="last 15 events (tamper-evident ledger behind it)">
        <table><tbody>
          {d.recentAudit.map((a, i) => (
            <tr key={i}><td className="small">{String(a.ts).slice(0, 16).replace("T", " ")}</td><td><Badge tone="dim">{a.action}</Badge></td><td className="small">{a.actorId}</td><td className="muted small">{a.detail}</td></tr>
          ))}
        </tbody></table>
      </Card>
    </div>
  );
}

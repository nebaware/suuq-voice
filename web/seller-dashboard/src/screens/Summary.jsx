// Dashboard home: KPIs, revenue area chart, top products, low stock, trust.
import React, { useEffect, useState } from "react";
import { get, fmtBirr } from "../api.js";
import { Card, KPI, Badge, Loading, Empty, ErrorBox, Bars, Area } from "../ui.jsx";

export default function Summary({ me }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setData(null);
    get("/api/v1/seller/summary?days=14", true)
      .then((r) => setData(r.summary))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!data) return <Loading />;
  const s = data;

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label="Total sales (14d)" value={fmtBirr(s.gmvBirr)} />
        <KPI label="Orders" value={s.ordersTotal} sub={Object.entries(s.ordersByStatus || {}).map(([k, v]) => k + ": " + v).join(" / ") || "-"} />
        <KPI label="Avg order" value={fmtBirr(s.avgOrderValueBirr)} />
        <KPI label="Rating" value={s.rating ? "\u2605 " + s.rating.toFixed(1) : "-"} sub={s.uniqueBuyers + " buyers"} />
        <KPI label="Trust score" value={s.trustScore + "/100"} sub={String((s.badges || []).length) + " badges"} />
      </div>

      <Card title="Revenue (14 days)" right={fmtBirr(s.gmvBirr) + " total"}>
        <Area points={(s.revenueSeries || []).map((p) => ({ date: p.date, value: p.revenueBirr }))} />
      </Card>

      <div className="grid two">
        <Card title="Top products">
          {s.topProducts.length ? <Bars items={s.topProducts.map(([p, v]) => [p, v])} unit=" ETB" /> : <Empty text="No paid orders yet" />}
        </Card>
        <Card title="Low stock alerts" right={s.lowStock.length + " items"}>
          {s.lowStock.length === 0 ? <Empty text="Stock is healthy" /> : (
            <table><tbody>
              {s.lowStock.map((x) => (
                <tr key={x.id}>
                  <td>{x.product}</td>
                  <td><Badge tone="warn">{x.remaining} {x.unit} left</Badge></td>
                  <td className="muted small">restock hint: <a href="#products">price-suggestion</a></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </Card>
      </div>

      <div className="grid two">
        <Card title="Market mix">
          {s.marketMix.length ? <Bars items={s.marketMix.map((m) => [m.name || m.code, m.count])} /> : <Empty text="-" />}
        </Card>
        <Card title="Store health">
          <table><tbody>
            <tr><td>Active listings</td><td>{s.activeListings}</td></tr>
            <tr><td>Drafts to confirm</td><td>{s.draftListings ? <Badge tone="warn">{s.draftListings}</Badge> : "0"}</td></tr>
            <tr><td>Views tracked</td><td>{s.viewsTracked}</td></tr>
            <tr><td>Conversion</td><td>{s.conversion === null ? "-" : s.conversion + "%"}</td></tr>
            <tr><td>Repeat buyers</td><td>{s.repeatBuyers}</td></tr>
            <tr><td>Badges</td><td>{(s.badges || []).map((b) => <Badge key={b} tone="ok">{b}</Badge>)}</td></tr>
          </tbody></table>
        </Card>
      </div>
    </div>
  );
}

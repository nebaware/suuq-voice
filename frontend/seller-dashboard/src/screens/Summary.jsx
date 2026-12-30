// Dashboard home: KPIs, revenue area chart, top products, low stock, trust.
import React, { useEffect, useState } from "react";
import { get, fmtBirr } from "../api.js";
import { Card, KPI, Badge, Loading, Empty, ErrorBox, Bars, Area } from "../ui.jsx";

function salesTrend(points) {
  const previous = points.slice(0, -7).reduce((sum, point) => sum + point.revenueBirr, 0);
  const current = points.slice(-7).reduce((sum, point) => sum + point.revenueBirr, 0);
  if (previous === 0) {
    return { current, label: current > 0 ? "New sales vs prior week" : "No sales yet", tone: current > 0 ? "up" : "flat" };
  }
  const change = ((current - previous) / previous) * 100;
  return {
    current,
    label: `${change > 0 ? "+" : ""}${change.toFixed(1)}% vs prior week`,
    tone: change > 0 ? "up" : change < 0 ? "down" : "flat",
  };
}

function statusTone(status) {
  if (["delivered", "rated", "paid"].includes(status)) return "ok";
  if (["reserved", "awaiting_pickup", "dispatched"].includes(status)) return "warn";
  return "dim";
}

export default function Summary({ onNavigate }) {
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
  const series = s.revenueSeries || [];
  const trend = salesTrend(series);
  const revenue14d = series.reduce((sum, point) => sum + point.revenueBirr, 0);
  const openDisputes = s.openDisputes || 0;

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label="Total sales (last 7 days)" value={fmtBirr(trend.current)} sub={<span className={"sales-trend " + trend.tone}>{trend.label}</span>} />
        <div className="card kpi">
          <div className="muted small" style={{ fontWeight: 600 }}>Orders</div>
          <div className="num">{s.ordersTotal}</div>
          <div className="kpi-statuses">
            {Object.entries(s.ordersByStatus || {}).length
              ? Object.entries(s.ordersByStatus).map(([status, count]) => (
                <Badge key={status} tone={statusTone(status)}>{status.replace(/_/g, " ")} {count}</Badge>
              ))
              : <span className="muted small">No orders yet</span>}
          </div>
        </div>
        <KPI label="Avg order" value={fmtBirr(s.avgOrderValueBirr)} />
        <KPI label="Rating" value={s.rating ? "\u2605 " + s.rating.toFixed(1) : "-"} sub={s.uniqueBuyers + " buyers"} />
        <div className="card kpi">
          <div className="muted small" style={{ fontWeight: 600 }}>Trust score</div>
          <div className="num">{s.trustScore ?? "-"}/100</div>
          <div className="badge-row">
            {(s.badges || []).length
              ? s.badges.map((badge) => (
                <span key={badge.code} title={badge.hint}>
                  <Badge tone="ok">{badge.code === "verified" ? "✓ " : ""}{badge.label}</Badge>
                </span>
              ))
              : <span className="muted small">Earn badges through reviews, trades, and verification</span>}
          </div>
        </div>
      </div>

      <div className={"disputes-link" + (openDisputes > 0 ? " attention" : "")}>
        <span><Badge tone={openDisputes > 0 ? "warn" : "dim"}>{openDisputes} open dispute{openDisputes === 1 ? "" : "s"}</Badge></span>
        <button className="btn sm" onClick={() => onNavigate("orders")}>View in Orders</button>
      </div>

      <Card title="Revenue by day (14 days)" right={fmtBirr(revenue14d) + " in 14 days"}>
        <Area points={series.map((p) => ({ date: p.date, value: p.revenueBirr }))} />
        {series.length > 0 && (
          <div className="chart-dates">
            <span>{series[0].date}</span>
            <span>{series[series.length - 1].date}</span>
          </div>
        )}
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
                  <td>{x.product.charAt(0).toUpperCase() + x.product.slice(1)}</td>
                  <td><Badge tone="warn">{x.remaining} {x.unit} left</Badge></td>
                  <td><button className="btn sm" onClick={() => onNavigate("products")}>Restock</button></td>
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
          </tbody></table>
        </Card>
      </div>
    </div>
  );
}

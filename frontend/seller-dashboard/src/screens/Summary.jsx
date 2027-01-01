// Dashboard home: KPIs, revenue area chart, top products, low stock, trust.
import React, { useEffect, useState } from "react";
import { get, fmtBirr, fmtDate } from "../api.js";
import { Card, KPI, Badge, Loading, Empty, ErrorBox, Bars, Area } from "../ui.jsx";
import { translateBadge, translateMarket, translateProduct, translateStatus, useLang } from "../i18n.js";

function salesTrend(points, t) {
  const previous = points.slice(0, -7).reduce((sum, point) => sum + point.revenueBirr, 0);
  const current = points.slice(-7).reduce((sum, point) => sum + point.revenueBirr, 0);
  if (previous === 0) {
    return { current, label: current > 0 ? t("newSalesTrend") : t("noSalesYet"), tone: current > 0 ? "up" : "flat" };
  }
  const change = ((current - previous) / previous) * 100;
  return {
    current,
    label: t("trendVsPriorWeek", { change: `${change > 0 ? "+" : ""}${change.toFixed(1)}` }),
    tone: change > 0 ? "up" : change < 0 ? "down" : "flat",
  };
}

function statusTone(status) {
  if (["delivered", "rated", "paid"].includes(status)) return "ok";
  if (["reserved", "awaiting_pickup", "dispatched"].includes(status)) return "warn";
  return "dim";
}

export default function Summary({ onNavigate }) {
  const { t, lang } = useLang();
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
  const trend = salesTrend(series, t);
  const revenue14d = series.reduce((sum, point) => sum + point.revenueBirr, 0);
  const openDisputes = s.openDisputes || 0;

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label={t("salesLast7")} value={fmtBirr(trend.current, lang)} sub={<span className={"sales-trend " + trend.tone}>{trend.label}</span>} />
        <div className="card kpi">
          <div className="muted small" style={{ fontWeight: 600 }}>{t("orders")}</div>
          <div className="num">{s.ordersTotal}</div>
          <div className="kpi-statuses">
            {Object.entries(s.ordersByStatus || {}).length
              ? Object.entries(s.ordersByStatus).map(([status, count]) => (
                <Badge key={status} tone={statusTone(status)}>{translateStatus(status, lang)} {count}</Badge>
              ))
              : <span className="muted small">{t("noOrders")}</span>}
          </div>
        </div>
        <KPI label={t("avgOrder")} value={fmtBirr(s.avgOrderValueBirr, lang)} />
        <KPI label={t("rating")} value={s.rating ? "\u2605 " + s.rating.toFixed(1) : "-"} sub={t("buyersCount", { count: s.uniqueBuyers })} />
        <div className="card kpi">
          <div className="muted small" style={{ fontWeight: 600 }}>{t("trustScore")}</div>
          <div className="num">{s.trustScore ?? "-"}/100</div>
          <div className="badge-row">
            {(s.badges || []).length
              ? s.badges.map((badge) => (
                <span key={badge.code} title={translateBadge(badge.code, lang)}>
                  <Badge tone="ok">{badge.code === "verified" ? "✓ " : ""}{translateBadge(badge.code, lang)}</Badge>
                </span>
              ))
              : <span className="muted small">{t("earnBadges")}</span>}
          </div>
        </div>
      </div>

      <div className={"disputes-link" + (openDisputes > 0 ? " attention" : "")}>
        <span><Badge tone={openDisputes > 0 ? "warn" : "dim"}>{openDisputes === 1 ? t("openDisputes", { count: openDisputes }) : t("openDisputesPlural", { count: openDisputes })}</Badge></span>
        <button className="btn sm" onClick={() => onNavigate("orders")}>{t("viewOrders")}</button>
      </div>

      <Card title={t("revenue14")} right={t("in14Days", { amount: fmtBirr(revenue14d, lang) })}>
        <Area points={series.map((p) => ({ date: p.date, value: p.revenueBirr }))} />
        {series.length > 0 && (
          <div className="chart-dates">
            <span>{fmtDate(series[0].date, lang)}</span>
            <span>{fmtDate(series[series.length - 1].date, lang)}</span>
          </div>
        )}
      </Card>

      <div className="grid two">
        <Card title={t("topProducts")}>
          {s.topProducts.length ? <Bars items={s.topProducts.map(([p, v]) => [translateProduct(p, lang), v])} unit=" ETB" /> : <Empty text={t("noPaidOrders")} />}
        </Card>
        <Card title={t("lowStockAlerts")} right={t("itemCount", { count: s.lowStock.length })}>
          {s.lowStock.length === 0 ? <Empty text={t("stockHealthy")} /> : (
            <table><tbody>
              {s.lowStock.map((x) => (
                <tr key={x.id}>
                  <td>{translateProduct(x.product, lang)}</td>
                  <td><Badge tone="warn">{t("unitsLeft", { count: x.remaining, unit: x.unit })}</Badge></td>
                  <td><button className="btn sm" onClick={() => onNavigate("products")}>{t("restock")}</button></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </Card>
      </div>

      <div className="grid two">
        <Card title={t("marketMix")}>
          {s.marketMix.length ? <Bars items={s.marketMix.map((m) => [translateMarket(m.code, lang), m.count])} /> : <Empty text="-" />}
        </Card>
        <Card title={t("storeHealth")}>
          <table><tbody>
            <tr><td>{t("activeListings")}</td><td>{s.activeListings}</td></tr>
            <tr><td>{t("draftsToConfirm")}</td><td>{s.draftListings ? <Badge tone="warn">{s.draftListings}</Badge> : "0"}</td></tr>
            <tr><td>{t("viewsTracked")}</td><td>{s.viewsTracked}</td></tr>
            <tr><td>{t("conversion")}</td><td>{s.conversion === null ? "-" : s.conversion + "%"}</td></tr>
            <tr><td>{t("repeatBuyers")}</td><td>{s.repeatBuyers}</td></tr>
          </tbody></table>
        </Card>
      </div>
    </div>
  );
}

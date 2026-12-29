// Sparkline from /api/price-history stats: {n, min, max, median, last, deltaPct,
// trend, samples:[{ts, p}]}. Hand-rolled SVG - no chart dependency needed.

import { fmtETB } from "../format.js";
import { useApp } from "../store.jsx";
import styles from "./ProductDetail.module.css";

export function Sparkline({ stats, lang }) {
  const { t } = useApp();
  const samples = stats.samples || [];
  if (!samples.length) return null;

  const W = 320;
  const H = 72;
  const pad = 6;
  const prices = samples.map((s) => s.p);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = Math.max(0.001, max - min);
  const pts = samples.map((s, i) => {
    const x = pad + (i / Math.max(1, samples.length - 1)) * (W - pad * 2);
    const y = H - pad - ((s.p - min) / span) * (H - pad * 2);
    return [x, y];
  });
  const path = pts.map(([x, y], i) => (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
  const last = pts[pts.length - 1];
  const trendColor = stats.trend === "up" ? "var(--bad)" : stats.trend === "down" ? "var(--good)" : "var(--muted)";

  return (
    <div className={styles.sparkBox}>
      <div className="sparkRow">
        <span className="chip chipGhost">
          {t("minLabel")} {fmtETB(stats.min, lang)}
        </span>
        <span className="chip chipGhost">
          {t("medianLabel")} {fmtETB(stats.median, lang)}
        </span>
        <span className="chip chipGhost">
          {t("maxLabel")} {fmtETB(stats.max, lang)}
        </span>
        <span className="chip" style={{ background: trendColor, color: "#fff" }}>
          {stats.trend === "up" ? "▲ " + t("trendUp") : stats.trend === "down" ? "▼ " + t("trendDown") : "= " + t("trendFlat")}
        </span>
      </div>
      <svg viewBox={"0 0 " + W + " " + H} className={styles.sparkSvg} role="img" aria-label="price history">
        <path d={path + " L" + last[0].toFixed(1) + " " + (H - 2) + " L" + pts[0][0].toFixed(1) + " " + (H - 2) + " Z"} fill="rgba(124,58,237,0.10)" stroke="none" />
        <path d={path} fill="none" stroke="var(--purple)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={last[0]} cy={last[1]} r="3.5" fill="var(--purple-deep)" />
      </svg>
    </div>
  );
}

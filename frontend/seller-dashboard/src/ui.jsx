// Tiny shared presentational helpers (skeleton scope - stays dependency-free; the
// teammate prompts may add a chart library in the full builds).
import React, { useEffect, useMemo, useState } from "react";
import { translateError, useLang } from "./i18n.js";

export function Card({ title, right, children, className = "" }) {
  return (
    <section className={"card " + className}>
      {(title || right) && (
        <h2>{title}{right && <span className="muted small" style={{ fontWeight: 400 }}>{right}</span>}</h2>
      )}
      {children}
    </section>
  );
}

export function KPI({ label, value, sub }) {
  return (
    <div className="card kpi">
      <div className="muted small" style={{ fontWeight: 600 }}>{label}</div>
      <div className="num">{value}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}

export function Badge({ tone = "", children }) {
  return <span className={"badge " + tone}>{children}</span>;
}

export function Loading({ text = "Loading" }) {
  const { t } = useLang();
  return <div className="state spin"><span className="spin-dot" />{text === "Loading" ? t("loading") : text}…</div>;
}

export function Empty({ text }) {
  return <div className="state">{text}</div>;
}

export function ErrorBox({ text, onRetry }) {
  const { t, lang } = useLang();
  return (
    <div className="banner err" style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
      <span>{translateError(text, lang)}</span>
      {onRetry && <button className="btn sm" onClick={onRetry}>{t("retry")}</button>}
    </div>
  );
}

export function Bars({ items, unit = "" }) {
  if (!items.length) return null;
  const max = Math.max(...items.map(([, v]) => v)) || 1;
  return (
    <div className="bars">
      {items.map(([label, v]) => (
        <div className="row" key={label}>
          <span>{label}</span>
          <span className="muted small">{v}{unit}</span>
          <span className="track"><span className="fill" style={{ width: Math.round((v / max) * 100) + "%" }} /></span>
        </div>
      ))}
    </div>
  );
}

// Minimal SVG area chart for revenue/gmv series [{date, value}] - a chart library
// can replace this in the full team builds; the skeleton stays dependency-free.
export function Area({ points, height = 120 }) {
  const { t } = useLang();
  const path = useMemo(() => {
    if (!points.length) return null;
    const max = Math.max(...points.map((p) => p.value)) || 1;
    const W = 600, H = height, PAD = 6;
    const step = points.length > 1 ? (W - PAD * 2) / (points.length - 1) : 0;
    const y = (v) => H - PAD - (v / max) * (H - PAD * 2);
    const pts = points.map((p, i) => [PAD + i * step, y(p.value)]);
    const line = pts.map(([x, yy], i) => (i ? "L" : "M") + x.toFixed(1) + " " + yy.toFixed(1)).join(" ");
    const area = line + " L" + (W - PAD) + " " + (H - PAD) + " L" + PAD + " " + (H - PAD) + " Z";
    return { line, area, max, W, H };
  }, [points, height]);
  if (!path) return <Empty text={t("noData")} />;
  return (
    <svg viewBox={"0 0 " + path.W + " " + path.H} style={{ width: "100%", height }} role="img" aria-label={t("trendChart")}>
      <path d={path.area} fill="var(--brand-soft)" />
      <path d={path.line} fill="none" stroke="var(--brand)" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function useToast() {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(""), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? <div className="toast">{msg}</div> : null;
  return [setMsg, node];
}

export function LangPicker({ lang, setLang }) {
  const { t } = useLang();
  const names = { en: "English", am: "አማርኛ", orm: "Afaan Oromoo", som: "Soomaali" };
  return (
    <label className="language-picker">
      <span className="small muted">{t("language")}</span>
      <select aria-label={t("language")} value={lang} onChange={(event) => setLang(event.target.value)}>
        {Object.entries(names).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select>
    </label>
  );
}

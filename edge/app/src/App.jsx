// Edge Kiosk local UI - owner-side skeleton (v2.2). Team 05 extends this per
// docs/TEAMMATE_PROMPTS/05_EDGE_KIOSK_APP.md. The kiosk keeps working when the
// internet is down: sales queue locally and sync as signed batches later.
import React, { useCallback, useEffect, useState } from "react";
import { useLang } from "./i18n.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "./ui.jsx";
import { signHex } from "./edge-sign.js";
import { getJson, postJson } from "./net.js";

const DEV_KEY = "sv_kiosk_device";
const QUEUE_KEY = "sv_kiosk_queue";
const CATALOG_KEY = "sv_kiosk_catalog";

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export default function App() {
  const { t, lang, setLang } = useLang();
  const [device, setDevice] = useState(() => load(DEV_KEY, null));
  const [catalog, setCatalog] = useState(() => load(CATALOG_KEY, [])); // last known cloud truth
  const [queue, setQueue] = useState(() => load(QUEUE_KEY, [])); // offline sale events
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [conflicts, setConflicts] = useState([]);
  const [toast, toastNode] = useToast();

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);

  // Local remaining = cloud truth minus everything queued while offline.
  const remainingOf = useCallback((l) => {
    const queuedDelta = queue.filter((e) => e.listingId === l.id).reduce((a, e) => a + e.delta, 0);
    return Math.max(0, (l.remaining ?? l.quantity ?? 0) - queuedDelta);
  }, [queue]);

  const pullCatalog = useCallback(async () => {
    if (!device) return;
    const sig = await signHex(device.secret, device.id + "|catalog|" + (device.market || ""));
    try {
      const r = await getJson("/api/edge/catalog?deviceId=" + encodeURIComponent(device.id) + "&market=" + encodeURIComponent(device.market || "") + "&signature=" + sig);
      setCatalog(r.listings || []);
      save(CATALOG_KEY, r.listings || []);
    } catch { /* offline: the cached catalog on this device keeps the stall selling */ }
  }, [device]);

  const sync = useCallback(async () => {
    if (!device || !queue.length || !navigator.onLine) return;
    const base = [device.id, ...queue.map((e) => e.eventId + ":" + e.listingId + ":" + e.delta + ":" + (e.baseVersion || 0))].join("|");
    const signature = await signHex(device.secret, base);
    try {
      const results = await postJson("/api/edge/sync", { deviceId: device.id, events: queue, signature });
      const arr = results.results || [];
      const bad = arr.filter((r) => r.status === "conflict" || r.status === "error");
      const applied = arr.filter((r) => r.status === "applied").length;
      const dup = arr.filter((r) => r.status === "duplicate").length;
      const badIds = new Set(bad.map((r) => r.eventId));
      setQueue((q) => { const rest = q.filter((e) => !badIds.has(e.eventId)); save(QUEUE_KEY, rest); return rest; });
      setConflicts(bad);
      if (applied || dup) toast(applied + " synced" + (dup ? ", " + dup + " already known" : ""));
      if (bad.length) toast(bad.length + " conflict(s) - re-enter against the fresh catalog");
      pullCatalog(); // refresh cloud truth (also resolves local remaining)
    } catch { /* stay offline; queue is durable on this device */ }
  }, [device, queue, pullCatalog, toast]);

  // Auto-sync when connectivity returns.
  useEffect(() => { if (online && device && queue.length) sync(); }, [online]); // eslint-disable-line

  useEffect(() => { if (device) pullCatalog(); }, [device]); // eslint-disable-line

  const recordSale = (l) => {
    const ev = { eventId: "ev-" + Date.now() + "-" + Math.random().toString(16).slice(2, 8), listingId: l.id, delta: 1, baseVersion: l.version || 1, ts: Date.now() };
    setQueue((q) => { const next = [...q, ev]; save(QUEUE_KEY, next); return next; });
    toast("Recorded: 1 x " + (l.product) + " - will sync" + (online ? " now" : " when back online"));
  };

  if (!device) return <Enroll onEnroll={(d) => { save(DEV_KEY, d); setDevice(d); }} />;

  return (
    <div className="main" style={{ maxWidth: 1100, margin: "0 auto" }}>
      <div className="topbar">
        <h1>{t("kioskTitle")} <Badge tone="dim">{device.id}</Badge></h1>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Badge tone={online ? "ok" : "err"}>{online ? "online" : "offline - selling continues"}</Badge>
          <Badge tone={queue.length ? "warn" : "dim"}>{queue.length} {t("queued")}</Badge>
          <button className="btn primary" onClick={sync} disabled={!online || !queue.length}>{t("sync")}</button>
          <button className="btn" onClick={() => { save(DEV_KEY, null); save(QUEUE_KEY, []); setDevice(null); setQueue([]); }}>Reset device</button>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {["en", "am", "orm", "som"].map((c) => (
              <button key={c} className={c === lang ? "on" : ""} onClick={() => setLang(c)}>{c.toUpperCase()}</button>
            ))}
          </div>
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="banner err">
          Conflict policy: the cloud is authoritative. {conflicts.length} event(s) were rejected (stale base version). They stay visible here until re-entered against the fresh catalog below.
          <button className="btn sm" style={{ marginLeft: 10 }} onClick={() => setConflicts([])}>acknowledge</button>
        </div>
      )}

      <Card title="Catalog (cached on device)" right={online ? "live" : "offline copy"}>
        {catalog.length === 0 ? <Empty text="No catalog yet - connect once to pull cloud truth" /> : (
          <div className="grid two">
            {catalog.map((l) => (
              <div key={l.id} className="card">
                <h2>{(l.titles && (l.titles[lang] || l.titles.en)) || l.product}</h2>
                <div className="muted">{l.price} ETB / {l.unit} <Badge tone="dim">v{l.version || 1}</Badge></div>
                <div style={{ margin: "8px 0" }}>
                  {remainingOf(l) > 0
                    ? <span>remaining on this device: <b>{remainingOf(l)}</b></span>
                    : <Badge tone="warn">sold out locally</Badge>}
                </div>
                <button className="btn primary" style={{ minHeight: 48, width: "100%" }} disabled={remainingOf(l) <= 0} onClick={() => recordSale(l)}>
                  {t("recordSale")}
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
      {toastNode}
    </div>
  );
}

function Enroll({ onEnroll }) {
  const { t } = useLang();
  const [label, setLabel] = useState("");
  const [market, setMarket] = useState("ashewa");
  const [sellerId, setSellerId] = useState("u-hanan");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await postJson("/api/edge/register", { label, market, sellerId });
      // The secret is returned exactly once - store it on the device (localStorage here).
      onEnroll({ id: r.device.id, label: r.device.label, market: r.device.market, sellerId: r.device.sellerId, secret: r.secret });
    } catch (ex) { setErr(ex.message || "registration failed"); } finally { setBusy(false); }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brandline"><span className="dot">SV</span><div><h1>{t("kioskTitle")}</h1><div className="muted small">edge device enrollment (secret shown once)</div></div></div>
        {err && <div className="banner err">{err}</div>}
        <div className="field" style={{ marginTop: 12 }}>
          <label>Device label</label>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ashewa kiosk 02" required />
        </div>
        <div className="field">
          <label>Market</label>
          <select value={market} onChange={(e) => setMarket(e.target.value)}>
            <option value="ashewa">Ashewa</option><option value="kefira">Kefira</option><option value="taiwan">Taiwan</option>
          </select>
        </div>
        <div className="field">
          <label>Stall (seller id)</label>
          <input value={sellerId} onChange={(e) => setSellerId(e.target.value)} placeholder="u-hanan" />
        </div>
        <button className="btn primary" style={{ width: "100%" }} disabled={busy}>{busy ? "..." : t("register")}</button>
        <div className="muted small" style={{ marginTop: 10 }}>
          Demo mode allows direct enrollment; in production only an operator account may enroll devices.
        </div>
      </form>
    </div>
  );
}

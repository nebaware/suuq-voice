import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "./i18n.js";
import { Badge } from "./ui.jsx";
import { signHex } from "./edge-sign.js";
import { getJson, postJson } from "./net.js";
import { applySyncResults, makeSale, markReentered, pendingSales } from "./queue.js";
import { CatalogView, QueueView, SellView } from "./KioskViews.jsx";

const DEV_KEY = "sv_kiosk_device";
const QUEUE_KEY = "sv_kiosk_queue";
const CATALOG_KEY = "sv_kiosk_catalog";
const SYNC_KEY = "sv_kiosk_last_sync";

const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

export default function App() {
  const { t, lang, setLang } = useLang();
  const [device, setDevice] = useState(() => load(DEV_KEY, null));
  const [catalog, setCatalog] = useState(() => load(CATALOG_KEY, []));
  const [queue, setQueue] = useState(() => load(QUEUE_KEY, []));
  const queueRef = useRef(queue);
  const [lastSync, setLastSync] = useState(() => load(SYNC_KEY, null));
  const [connected, setConnected] = useState(() => navigator.onLine);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const online = connected && !simulatedOffline;
  const [view, setView] = useState("sell");
  const [reentry, setReentry] = useState(null);
  const busy = useRef(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const up = () => setConnected(true);
    const down = () => setConnected(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);

  const updateQueue = useCallback((next) => {
    try {
      save(QUEUE_KEY, next);
      queueRef.current = next;
      setQueue(next);
      return true;
    } catch {
      setError("Device storage is unavailable. The sale could not be saved.");
      return false;
    }
  }, []);

  const pullCatalog = useCallback(async () => {
    if (!device || !online) throw new Error("Connect to refresh the catalog.");
    const signature = await signHex(device.secret, device.id + "|catalog|" + (device.market || ""));
    const response = await getJson("/api/edge/catalog?deviceId=" + encodeURIComponent(device.id) +
      "&market=" + encodeURIComponent(device.market || "") + "&signature=" + signature);
    const listings = response.listings || [];
    const now = new Date().toISOString();
    save(CATALOG_KEY, listings);
    save(SYNC_KEY, now);
    setCatalog(listings);
    setLastSync(now);
    return listings;
  }, [device, online]);

  const sync = useCallback(async () => {
    const pending = pendingSales(queueRef.current);
    if (!device || !online || !pending.length || busy.current) return;
    busy.current = true;
    setIsSyncing(true);
    setError("");
    try {
      const base = [device.id, ...pending.map((event) =>
        event.eventId + ":" + event.listingId + ":" + event.delta + ":" + (event.baseVersion || 0))].join("|");
      const signature = await signHex(device.secret, base);
      const response = await postJson("/api/edge/sync", { deviceId: device.id, events: pending, signature });
      // If refreshing fails, leave events pending for an idempotent retry.
      await pullCatalog();
      updateQueue(applySyncResults(queueRef.current, response.results || []));
    } catch (ex) {
      setError(ex.message || "Sync failed. Sales remain saved on this device.");
    } finally {
      busy.current = false;
      setIsSyncing(false);
    }
  }, [device, online, pullCatalog, updateQueue]);

  useEffect(() => {
    if (!device || !online) return;
    if (pendingSales(queueRef.current).length) sync();
    else pullCatalog().catch((ex) => setError(ex.message || "Could not refresh catalog."));
  }, [device, online, sync, pullCatalog]);

  const refresh = async () => {
    setRefreshing(true);
    setError("");
    try { return await pullCatalog(); }
    catch (ex) { setError(ex.message || "Could not refresh catalog."); return null; }
    finally { setRefreshing(false); }
  };

  const recordSale = (listing, quantity, options = {}) => {
    if (busy.current) return false;
    try {
      const sale = makeSale(listing, quantity, queueRef.current, options);
      const next = options.originalId
        ? markReentered(queueRef.current, options.originalId, sale)
        : [...queueRef.current, sale];
      if (!updateQueue(next)) return false;
      setError("");
      if (options.originalId) { setReentry(null); setView("queue"); }
      return true;
    } catch (ex) { setError(ex.message); return false; }
  };

  const reviewConflict = async (event) => {
    const fresh = await refresh();
    if (!fresh) return;
    if (!fresh.some((listing) => listing.id === event.listingId)) {
      setError("This listing is no longer in the cloud catalog.");
      return;
    }
    setReentry(event);
    setView("sell");
  };

  if (!device) return <Enroll onEnroll={(d) => { save(DEV_KEY, d); setDevice(d); }} />;

  return (
    <main className="main kiosk-app">
      <header className="topbar">
        <div><div className="muted small">Suuq Voice</div><h1>{t("kioskTitle")} <Badge tone="dim">{device.id}</Badge></h1></div>
        <div className="kiosk-actions">
          <Badge tone={online ? "ok" : "err"}>{online ? "Online" : "Offline"}</Badge>
          <button className="btn" onClick={() => { setSimulatedOffline(!simulatedOffline); setError(""); }}
            disabled={!connected || isSyncing} aria-pressed={simulatedOffline}>
            {simulatedOffline ? "End offline simulation" : "Simulate offline"}
          </button>
          <button className="btn primary" onClick={sync}
            disabled={!online || !pendingSales(queue).length || isSyncing}>{isSyncing ? "Syncing…" : t("sync")}</button>
        </div>
      </header>
      <div className="kiosk-navigation">
        <nav className="tabs" aria-label="Kiosk screens">
          {["sell", "queue", "catalog"].map((item) => <button key={item} className={view === item ? "on" : ""}
            aria-current={view === item ? "page" : undefined}
            onClick={() => { setView(item); setReentry(null); }}>{item[0].toUpperCase() + item.slice(1)}
            {item === "queue" && " (" + pendingSales(queue).length + ")"}</button>)}
        </nav>
        <div className="tabs" aria-label="Language">{["en", "am", "orm", "som"].map((code) =>
          <button key={code} className={code === lang ? "on" : ""} onClick={() => setLang(code)}>{code.toUpperCase()}</button>)}</div>
      </div>
      {error && <div className="banner err" role="alert">{error}</div>}
      {!online && <div className="banner warn" role="status">Offline. Sales are saved on this device until you sync.</div>}
      {view === "sell" && <SellView catalog={catalog} queue={queue} lang={lang} onSale={recordSale}
        disabled={isSyncing || refreshing} reentry={reentry} onCancel={() => { setReentry(null); setView("queue"); }} />}
      {view === "queue" && <QueueView queue={queue} catalog={catalog} lang={lang}
        onReenter={reviewConflict} canRefresh={online && !refreshing && !isSyncing} />}
      {view === "catalog" && <CatalogView catalog={catalog} lang={lang} lastSync={lastSync}
        online={online} onRefresh={refresh} refreshing={refreshing || isSyncing} />}
    </main>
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

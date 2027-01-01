import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "./i18n.js";
import { languageCodes } from "./messages.js";
import { Badge } from "./ui.jsx";
import { catalogBase, signatureBase, signHex } from "./edge-sign.js";
import { getJson, postJson } from "./net.js";
import { applySyncResults, makeSale, markReentered, pendingSales, stallCatalog, syncPendingSales } from "./queue.js";
import { CatalogView, QueueView, SellView } from "./KioskViews.jsx";

const DEV_KEY = "sv_kiosk_device";
const QUEUE_KEY = "sv_kiosk_queue";
const CATALOG_KEY = "sv_kiosk_stall_catalog_v2";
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
      setError("storageError");
      return false;
    }
  }, []);

  const pullCatalog = useCallback(async () => {
    if (!device || !online) throw new Error("Connect to refresh the catalog.");
    const signature = await signHex(device.secret, catalogBase(device.id, device.market));
    const response = await getJson("/api/edge/catalog?deviceId=" + encodeURIComponent(device.id) +
      "&market=" + encodeURIComponent(device.market || "") + "&signature=" + signature);
    const seller = await getJson("/api/v1/sellers/" + encodeURIComponent(device.sellerId));
    const listings = stallCatalog(response.listings || [], seller.seller?.listings || [], device.sellerId);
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
      const results = await syncPendingSales(pending, async (batch) => {
        const signature = await signHex(device.secret, signatureBase(device.id, batch));
        const response = await postJson("/api/edge/sync", { deviceId: device.id, events: batch, signature });
        return response.results;
      });
      // If refreshing fails, leave events pending for an idempotent retry.
      const fresh = await pullCatalog();
      const listings = new Map(pending.map((event) => [event.eventId, event.listingId]));
      const reviewed = results.map((result) => {
        if (result.status !== "conflict" && !(result.status === "duplicate" && result.previous === "conflict")) return result;
        const listing = fresh.find((item) => item.id === listings.get(result.eventId));
        return { ...result, server: result.server || (listing && { version: listing.version, remaining: listing.remaining }) };
      });
      updateQueue(applySyncResults(queueRef.current, reviewed));
    } catch (ex) {
      setError("syncError");
    } finally {
      busy.current = false;
      setIsSyncing(false);
    }
  }, [device, online, pullCatalog, updateQueue]);

  useEffect(() => {
    if (!device || !online) return;
    if (pendingSales(queueRef.current).length) sync();
    else pullCatalog().catch((ex) => setError("refreshError"));
  }, [device, online, sync, pullCatalog]);

  const refresh = async () => {
    setRefreshing(true);
    setError("");
    try { return await pullCatalog(); }
    catch (ex) { setError("refreshError"); return null; }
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
    } catch (ex) { setError("quantityError"); return false; }
  };

  const reviewConflict = async (event) => {
    const fresh = await refresh();
    if (!fresh) return;
    if (!fresh.some((listing) => listing.id === event.listingId)) {
      setError("missingListing");
      return;
    }
    setReentry(event);
    setView("sell");
  };

  if (!device) return <Enroll t={t} lang={lang} setLang={setLang} onEnroll={(d) => { save(DEV_KEY, d); setDevice(d); }} />;

  return (
    <main className="main kiosk-app">
      <header className="topbar">
        <div><div className="muted small">Suuq Voice</div><h1>{t("kioskTitle")} <Badge tone="dim">{device.id}</Badge></h1></div>
        <div className="kiosk-actions">
          <Badge tone={online ? "ok" : "err"}>{t(online ? "online" : "offline")}</Badge>
          <button className="btn" onClick={() => { setSimulatedOffline(!simulatedOffline); setError(""); }}
            disabled={!connected || isSyncing} aria-pressed={simulatedOffline}>
            {t(simulatedOffline ? "endSimulation" : "simulate")}
          </button>
          <button className="btn primary" onClick={sync}
            disabled={!online || !pendingSales(queue).length || isSyncing}>{t(isSyncing ? "syncing" : "sync")}</button>
        </div>
      </header>
      <div className="kiosk-navigation">
        <nav className="tabs" aria-label={t("screens")}>
          {["sell", "queue", "catalog"].map((item) => <button key={item} className={view === item ? "on" : ""}
            aria-current={view === item ? "page" : undefined}
            onClick={() => { setView(item); setReentry(null); }}>{t(item)}
            {item === "queue" && " (" + pendingSales(queue).length + ")"}</button>)}
        </nav>
        <LanguagePicker lang={lang} setLang={setLang} t={t} />
      </div>
      {error && <div className="banner err" role="alert">{t(error)}</div>}
      {!online && <div className="banner warn" role="status">{t("offlineNotice")}</div>}
      {view === "sell" && <SellView catalog={catalog} queue={queue} lang={lang} t={t} onSale={recordSale}
        disabled={isSyncing || refreshing} reentry={reentry} onCancel={() => { setReentry(null); setView("queue"); }} />}
      {view === "queue" && <QueueView queue={queue} catalog={catalog} lang={lang} t={t}
        onReenter={reviewConflict} canRefresh={online && !refreshing && !isSyncing} />}
      {view === "catalog" && <CatalogView catalog={catalog} lang={lang} t={t} lastSync={lastSync}
        online={online} onRefresh={refresh} refreshing={refreshing || isSyncing} />}
    </main>
  );
}

function LanguagePicker({ lang, setLang, t }) {
  const names = { en: "English", am: "አማርኛ", orm: "Afaan Oromoo", som: "Soomaali" };
  return <div className="tabs language-picker" aria-label={t("language")}>{languageCodes.map((code) =>
    <button key={code} className={code === lang ? "on" : ""} aria-pressed={code === lang}
      onClick={() => setLang(code)}>{names[code]}</button>)}</div>;
}

function Enroll({ onEnroll, t, lang, setLang }) {
  const [label, setLabel] = useState("");
  const [market, setMarket] = useState("ashewa");
  const [sellerId, setSellerId] = useState("u-hanan");
  const [operatorToken, setOperatorToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await postJson("/api/edge/register", { label, market, sellerId }, operatorToken.trim());
      setOperatorToken("");
      // The secret is returned exactly once - store it on the device (localStorage here).
      onEnroll({ id: r.device.id, label: r.device.label, market: r.device.market, sellerId: r.device.sellerId, secret: r.secret });
    } catch (ex) { setErr("registerError"); } finally { setBusy(false); }
  };

  return (
    <div className="login-wrap">
      <div className="enrollment-wrap"><LanguagePicker lang={lang} setLang={setLang} t={t} />
      <form className="login-card" onSubmit={submit}>
        <div className="brandline"><span className="dot">SV</span><div><h1>{t("kioskTitle")}</h1><div className="muted small">{t("enrollment")}</div></div></div>
        {err && <div className="banner err">{t(err)}</div>}
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="device-label">{t("deviceLabel")}</label>
          <input id="device-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ashewa kiosk 02" required />
        </div>
        <div className="field">
          <label htmlFor="market">{t("market")}</label>
          <select id="market" value={market} onChange={(e) => setMarket(e.target.value)}>
            <option value="ashewa">Ashewa</option><option value="kefira">Kefira</option><option value="taiwan">Taiwan</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="seller">{t("seller")}</label>
          <input id="seller" value={sellerId} onChange={(e) => setSellerId(e.target.value)} placeholder="u-hanan" required />
        </div>
        <div className="field">
          <label htmlFor="operator-token">{t("operatorToken")}</label>
          <input id="operator-token" type="password" autoComplete="off" value={operatorToken}
            onChange={(e) => setOperatorToken(e.target.value)} />
        </div>
        <button className="btn primary" style={{ width: "100%" }} disabled={busy}>{busy ? "..." : t("register")}</button>
        <div className="muted small" style={{ marginTop: 10 }}>
          {t("enrollmentHelp")}<p>{t("safeNote")}</p>
        </div>
      </form></div>
    </div>
  );
}

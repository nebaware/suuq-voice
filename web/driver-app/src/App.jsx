// Driver PWA - owner-side skeleton (v2.2). Team 04 extends this per
// docs/TEAMMATE_PROMPTS/04_DRIVER_PWA.md (route optimization is Phase 2).
import React, { useEffect, useState } from "react";
import { get, post, getToken, setToken, onUnauthorized } from "./api.js";
import { useLang } from "./i18n.js";
import { useToast, LangPicker } from "./ui.jsx";
import Login from "./Login.jsx";
import Trips from "./screens/Trips.jsx";
import History from "./screens/History.jsx";
import { flushQueue, useOffline } from "./offline.js";

export default function App() {
  const { t, lang, setLang } = useLang();
  const [user, setUser] = useState(() => (getToken() ? null : "anon"));
  const [view, setView] = useState("trips");
  const [toast, toastNode] = useToast();
  const online = useOffline();
  const [queueLen, setQueueLen] = useState(0);

  useEffect(() => onUnauthorized(() => { setToken(""); setUser("anon"); }), []);
  useEffect(() => {
    if (user || user === "anon") return;
    get("/api/v1/auth/me", true)
      .then((res) => setUser(res.user))
      .catch(() => { setToken(""); setUser("anon"); });
  }, [user]);

  // Offline-first: queued confirmations retry whenever connectivity returns
  // (and right after boot). The server truth always wins - a rejected action
  // (e.g. already delivered) leaves the queue without re-confirming.
  const bump = () => {
    setQueueLen(flushQueue()); // current queue size, synchronously
    flushQueue(() => {}, (n) => setQueueLen(n), true); // drain attempt, then show what remains
  };
  useEffect(() => { if (user && user !== "anon") bump(); }, [user, online]);

  if (user === "anon") {
    return (
      <Login
        title="Driver App"
        hint="+251911000014 | +251911000005"
        onLogin={(u) => { if (u.role === "driver" || u.role === "admin") setUser(u); else window.alert("Driver accounts only (ask the operator to promote you)."); }}
      />
    );
  }
  if (!user) return <div className="state spin"><span className="spin-dot" />Resuming session…</div>;

  const views = {
    trips: { el: <Trips me={user} toast={toast} onChanged={bump} />, label: t("navTrips") },
    history: { el: <History me={user} />, label: t("navEarnings") },
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo"><span className="dot">SV</span> Suuq Voice</div>
        <nav>
          {Object.entries(views).map(([k, v]) => (
            <button key={k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{v.label}</button>
          ))}
        </nav>
        <div className="small" style={{ color: "#8f86a8" }}>{user.name}</div>
        <button onClick={() => { setToken(""); setUser("anon"); }}>Log out</button>
      </aside>
      <main className="main">
        <div className="topbar">
          <h1>{views[view].label}</h1>
          <LangPicker lang={lang} setLang={setLang} />
        </div>
        {queueLen > 0 && <div className="banner warn">syncing… {queueLen} confirmation{queueLen > 1 ? "s" : ""} queued offline</div>}
        {!online && <div className="banner warn">offline - actions are queued and retry automatically</div>}
        {views[view].el}
        {toastNode}
      </main>
    </div>
  );
}

// Ops Admin Panel - owner-side skeleton (v2.2). Team 03 extends this per
// docs/TEAMMATE_PROMPTS/03_ADMIN_PANEL.md (charts, filters, bulk actions).
import React, { useEffect, useState } from "react";
import { get, getToken, setToken, onUnauthorized } from "./api.js";
import { useLang } from "./i18n.js";
import { useToast, LangPicker } from "./ui.jsx";
import Login from "./Login.jsx";
import Overview from "./screens/Overview.jsx";
import Users from "./screens/Users.jsx";
import Sellers from "./screens/Sellers.jsx";
import Listings from "./screens/Listings.jsx";
import Orders from "./screens/Orders.jsx";
import Disputes from "./screens/Disputes.jsx";
import Reports from "./screens/Reports.jsx";
import Devices from "./screens/Devices.jsx";
import Audit from "./screens/Audit.jsx";

export default function App() {
  const { t, lang, setLang } = useLang();
  const [user, setUser] = useState(() => (getToken() ? null : "anon"));
  const [view, setView] = useState("overview");
  const [toast, toastNode] = useToast();

  useEffect(() => onUnauthorized(() => { setToken(""); setUser("anon"); }), []);

  useEffect(() => {
    if (user || user === "anon") return;
    get("/api/v1/auth/me", true)
      .then((res) => setUser(res.user))
      .catch(() => { setToken(""); setUser("anon"); });
  }, [user]);

  if (user === "anon") {
    return (
      <Login
        title="Ops Admin Panel"
        hint="+251911000000"
        onLogin={(u) => { if (u.role === "admin") setUser(u); else window.alert("This panel is for operator (admin) accounts."); }}
      />
    );
  }
  if (!user) return <div className="state spin"><span className="spin-dot" />Resuming session…</div>;

  const views = {
    overview: { el: <Overview />, label: t("navOverview") },
    users: { el: <Users toast={toast} />, label: t("navUsers") },
    sellers: { el: <Sellers toast={toast} />, label: t("navSellers") },
    listings: { el: <Listings toast={toast} />, label: t("navListings") },
    orders: { el: <Orders toast={toast} />, label: t("navOrders") },
    disputes: { el: <Disputes toast={toast} />, label: t("navDisputes") },
    reports: { el: <Reports />, label: t("navReports") },
    devices: { el: <Devices toast={toast} />, label: t("navDevices") },
    audit: { el: <Audit />, label: t("navAudit") },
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
        {views[view].el}
        {toastNode}
      </main>
    </div>
  );
}

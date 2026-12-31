// Seller Center - owner-side skeleton (v2.2). Team 02 extends this per
// docs/TEAMMATE_PROMPTS/02_SELLER_DASHBOARD.md (full screen set + recharts).
import React, { useEffect, useState } from "react";
import { get, getToken, setToken, onUnauthorized } from "./api.js";
import { useLang } from "./i18n.js";
import { Loading, useToast, LangPicker } from "./ui.jsx";
import Login from "./Login.jsx";
import Summary from "./screens/Summary.jsx";
import Inventory from "./screens/Inventory.jsx";
import Products from "./screens/Products.jsx";
import Orders from "./screens/Orders.jsx";
import Report from "./screens/Report.jsx";
import Profile from "./screens/Profile.jsx";

export default function App() {
  const { t, lang, setLang } = useLang();
  const [user, setUser] = useState(() => {
    try { return getToken() ? null : "anon"; } catch { return "anon"; }
  });
  const [meLoaded, setMeLoaded] = useState(!getToken());
  const [view, setView] = useState("dashboard");
  const [toast, toastNode] = useToast();

  useEffect(() => onUnauthorized(() => { setToken(""); setUser("anon"); }), []);

  // Session resume: a stored token is validated against /auth/me before use.
  useEffect(() => {
    if (user || meLoaded) return;
    get("/api/v1/auth/me", true)
      .then((res) => { setUser(res.user); setMeLoaded(true); })
      .catch(() => { setToken(""); setUser("anon"); setMeLoaded(true); });
  }, [user, meLoaded]);

  if (!user || user === "anon") return <LoginGate onLogin={setUser} />;
  const views = {
    dashboard: { el: <Summary onNavigate={setView} />, label: t("navDashboard") },
    inventory: { el: <Inventory />, label: t("navInventory") },
    products: { el: <Products me={user} toast={toast} />, label: t("navProducts") },
    orders: { el: <Orders me={user} toast={toast} />, label: t("navOrders") },
    report: { el: <Report me={user} />, label: t("navReport") },
    profile: { el: <Profile me={user} onUserUpdated={setUser} setLang={setLang} />, label: t("navProfile") },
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
        <div className="small" style={{ color: "#8f86a8" }}>{user.storeName || user.name}</div>
        <button onClick={() => { setToken(""); setUser("anon"); }}>{t("logout")}</button>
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

function LoginGate({ onLogin }) {
  const { t } = useLang();
  const [roleErr, setRoleErr] = useState(false);
  return (
    <>
      <Login
        title={t("sellerCenter")}
        hint="+251911000002 | +251911000008 | +251911000009"
        onLogin={(u) => { if (u.role === "seller" || u.role === "admin") onLogin(u); else setRoleErr(true); }}
      />
      {roleErr && <div className="banner err" style={{ maxWidth: 380, margin: "10px auto" }}>{t("sellerOnly")}</div>}
    </>
  );
}

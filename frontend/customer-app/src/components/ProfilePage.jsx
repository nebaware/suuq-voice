import { useEffect, useState } from "react";
import { get, patch, post } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { LANGS } from "../i18n.js";
import styles from "./AuthPage.module.css";

export function ProfilePage() {
  const { t, lang, user, login, setLang, logout, notify } = useApp();
  const [name, setName] = useState("");
  const [market, setMarket] = useState("");
  const [markets, setMarkets] = useState([]);
  const [alertProduct, setAlertProduct] = useState("");
  const [alertMarket, setAlertMarket] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/login?next=/profile&lang=" + lang);
      return;
    }
    setName(user.name || "");
    setMarket(user.market || "");
    get("/api/v1/markets")
      .then((d) => setMarkets(d.markets || []))
      .catch(() => {});
  }, [user]);

  if (!user) return null;

  const save = async () => {
    setBusy(true);
    try {
      const d = await patch("/api/v1/auth/me", { name, lang, market: market || null }, true);
      // keep the same token, refresh the stored user shape
      const fresh = { ...user, ...d.user };
      try { localStorage.setItem("sv_user", JSON.stringify(fresh)); } catch {}
      setLang(d.user.lang || lang, { fromProfile: true });
      notify(t("saved"));
    } catch (e) {
      notify(e.message || t("error"), "warn");
    }
    setBusy(false);
  };

  const setAlert = async () => {
    if (!alertProduct.trim()) return;
    setBusy(true);
    try {
      await post("/api/v1/alerts", { product: alertProduct.trim(), market: alertMarket || null }, true);
      notify(t("alertOk"));
      setAlertProduct("");
    } catch (e) {
      notify(e.message || t("error"), "warn");
    }
    setBusy(false);
  };

  return (
    <div style={{ maxWidth: 560 }}>
      <h1>{t("profileTitle")}</h1>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="field">
          <label>{t("fullName")}</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label>{t("languageLabel")}</label>
          <select
            className="select"
            value={lang}
            onChange={(e) => {
              setLang(e.target.value);
            }}
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>{t("market")}</label>
          <select className="select" value={market} onChange={(e) => setMarket(e.target.value)}>
            <option value="">{t("allMarkets")}</option>
            {markets.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name[lang] || m.name.en}
              </option>
            ))}
          </select>
        </div>
        <button className="btn" disabled={busy} onClick={save}>
          {t("save")}
        </button>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: "1rem" }}>🔔 {t("alertsTitle")}</h2>
        <div className="field">
          <label>{t("alertProductLabel")}</label>
          <input className="input" value={alertProduct} onChange={(e) => setAlertProduct(e.target.value)} placeholder="mango / ማንጎ / maango" />
        </div>
        <div className="field">
          <label>{t("market")}</label>
          <select className="select" value={alertMarket} onChange={(e) => setAlertMarket(e.target.value)}>
            <option value="">{t("allMarkets")}</option>
            {markets.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name[lang] || m.name.en}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btnAmber" disabled={busy} onClick={setAlert}>
          {t("alertBtn")}
        </button>
      </div>

      <button className="btn btnDanger" onClick={() => { logout(); navigate("/?lang=" + lang); }}>
        {t("navLogout")}
      </button>
    </div>
  );
}

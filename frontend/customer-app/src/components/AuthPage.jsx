import { useState } from "react";
import { post } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { LANGS } from "../i18n.js";
import styles from "./AuthPage.module.css";

export function AuthPage({ mode = "login" }) {
  const { t, lang, setLang, login, notify } = useApp();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("buyer");
  const [storeName, setStoreName] = useState("");
  const [regLang, setRegLang] = useState(lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const next = () => {
    const n = new URLSearchParams(window.location.search).get("next");
    return n && n.startsWith("/") ? n : "/";
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") {
        const d = await post("/api/v1/auth/login", { phone, password }, false);
        login(d.token, d.user);
        notify(t("navLogin") + " ✓ " + (d.user.name || ""));
      } else {
        const body = { name, phone, password, role, lang: regLang };
        if (role === "seller") body.storeName = storeName || null;
        const d = await post("/api/v1/auth/register", body, false);
        login(d.token, d.user);
        notify(t("createAccount") + " ✓");
      }
      navigate(next() + "?lang=" + (mode === "login" ? lang : regLang));
    } catch (err) {
      setError(err.message === "invalid phone or password" ? t("wrongCreds") : err.message || t("error"));
    }
    setBusy(false);
  };

  return (
    <div className={styles.wrap}>
      <div className="card" style={{ maxWidth: 460, width: "100%" }}>
        <h1>{mode === "login" ? t("loginTitle") : t("registerTitle")}</h1>
        <form onSubmit={submit}>
          {mode === "register" && (
            <>
              <div className="field">
                <label>{t("fullName")}</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
              </div>
              <div className={styles.roleRow}>
                <span style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--muted)" }}>{t("iAm")}</span>
                <label className={styles.role + (role === "buyer" ? " " + styles.roleOn : "")}>
                  <input type="radio" name="role" checked={role === "buyer"} onChange={() => setRole("buyer")} />
                  🛒 {t("roleBuyer")}
                </label>
                <label className={styles.role + (role === "seller" ? " " + styles.roleOn : "")}>
                  <input type="radio" name="role" checked={role === "seller"} onChange={() => setRole("seller")} />
                  🏪 {t("roleSeller")}
                </label>
              </div>
              {role === "seller" && (
                <div className="field">
                  <label>{t("storeNameLabel")}</label>
                  <input className="input" value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Chaltu's stall" />
                </div>
              )}
              <div className="field">
                <label>{t("languageLabel")}</label>
                <select className="select" value={regLang} onChange={(e) => setRegLang(e.target.value)}>
                  {LANGS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.native}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          <div className="field">
            <label>{t("phoneLabel")}</label>
            <input
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              placeholder="+251911000012"
              inputMode="tel"
              autoComplete="tel"
            />
          </div>
          <div className="field">
            <label>{t("passwordLabel")}</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </div>
          {error && <p className="chip chipBad" style={{ display: "block", textAlign: "center", padding: 8, marginBottom: 10 }}>{error}</p>}
          <button className="btn" disabled={busy} style={{ width: "100%", padding: 12 }}>
            {busy ? "…" : mode === "login" ? t("loginTitle") : t("createAccount")}
          </button>
        </form>
        {mode === "login" && (
          <p style={{ fontSize: "0.8rem", color: "var(--muted)", textAlign: "center", marginTop: 10 }}>{t("demoHint")}</p>
        )}
        <p style={{ textAlign: "center", marginTop: 14 }}>
          {mode === "login" ? (
            <a href="/register" onClick={(e) => { e.preventDefault(); navigate("/register?lang=" + lang); }}>
              {t("toRegister")}
            </a>
          ) : (
            <a href="/login" onClick={(e) => { e.preventDefault(); navigate("/login?lang=" + lang); }}>
              {t("toLogin")}
            </a>
          )}
        </p>
      </div>
    </div>
  );
}

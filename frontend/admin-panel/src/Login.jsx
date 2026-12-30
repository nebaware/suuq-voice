// Phone + password login (same identity store as the bot: the webauth service).
// Demo logins are seeded on first boot of the API - password demo1234 for all.
import React, { useState } from "react";
import { post, setToken } from "./api.js";
import { LANGS, useLang } from "./i18n.js";

export default function Login({ onLogin, title, hint }) {
  const { lang, setLang } = useLang();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const res = await post("/api/v1/auth/login", { phone, password }, false);
      setToken(res.token);
      onLogin(res.user);
    } catch (ex) {
      setErr(ex.offline ? "network-failed" : ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brandline">
          <span className="dot">SV</span>
          <div>
            <h1>{title}</h1>
            <div className="muted small">Speak it, sell it.</div>
          </div>
        </div>
        {err && <div className="banner err">{err}</div>}
        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="phone">Phone (+251...)</label>
          <input id="phone" inputMode="tel" placeholder="+251911000002" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" placeholder="demo1234" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button className="btn primary" style={{ width: "100%" }} disabled={busy}>{busy ? "..." : "Log in"}</button>
        {hint && <div className="muted small" style={{ marginTop: 12 }}>Demo logins (password demo1234):</div>}
        {hint && (
          <div className="chips">
            {hint.split("|").filter(Boolean).map((p) => (
              <button type="button" key={p} onClick={() => setPhone(p.trim())}>{p.trim()}</button>
            ))}
          </div>
        )}
        <div className="chips">
          {LANGS.map((l) => (
            <button type="button" key={l.code} className={l.code === lang ? "on" : ""} onClick={() => setLang(l.code)}>{l.native}</button>
          ))}
        </div>
      </form>
    </div>
  );
}

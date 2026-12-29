import { useState } from "react";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { LANGS } from "../i18n.js";
import styles from "./TopBar.module.css";

export function TopBar() {
  const { t, lang, setLang, user, logout, cartCount } = useApp();
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    navigate("/browse?lang=" + lang + (q ? "&q=" + encodeURIComponent(q) : ""));
  };

  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <a
          className={styles.brand}
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate("/");
          }}
        >
          <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true">
            <rect width="64" height="64" rx="14" fill="#7C3AEC" />
            <path d="M32 14a6 6 0 0 1 6 6v10a6 6 0 0 1-12 0V20a6 6 0 0 1 6-6z" fill="#fff" />
            <path d="M22 30a10 10 0 0 0 20 0" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M32 40v8" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M14 52h36" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
          </svg>
          <span>
            Suuq Voice <small className={styles.tag}>{t("tagline")}</small>
          </span>
        </a>

        <nav className={styles.links}>
          <a href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>{t("navHome")}</a>
          <a href="/browse" onClick={(e) => { e.preventDefault(); navigate("/browse"); }}>{t("navBrowse")}</a>
          {user && (
            <a href="/orders" onClick={(e) => { e.preventDefault(); navigate("/orders"); }}>{t("navOrders")}</a>
          )}
        </nav>

        <form className={styles.search} onSubmit={submit} role="search">
          <input
            className={styles.searchInput}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
          />
          <button className={styles.voiceBtn} type="button" title={t("voiceButton")} onClick={() => window.dispatchEvent(new CustomEvent("sv:voice-open"))}>
            🎙
          </button>
        </form>

        <div className={styles.actions}>
          <select
            className={styles.langSelect}
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label={t("languageLabel")}
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>

          <a
            className={styles.cartLink}
            href="/cart"
            onClick={(e) => { e.preventDefault(); navigate("/cart"); }}
            aria-label={t("navCart")}
          >
            🧺<span className={styles.cartBadge}>{cartCount}</span>
          </a>

          {user ? (
            <div className={styles.userWrap}>
              <button className={styles.userChip} onClick={() => setMenuOpen((o) => !o)}>
                <span className={styles.avatar}>{(user.name || "?").slice(0, 1).toUpperCase()}</span>
                <span className={styles.userName}>{user.name}</span>
              </button>
              {menuOpen && (
                <div className={styles.menu}>
                  <a href="/profile" onClick={(e) => { e.preventDefault(); setMenuOpen(false); navigate("/profile"); }}>{t("navProfile")}</a>
                  <a href="/orders" onClick={(e) => { e.preventDefault(); setMenuOpen(false); navigate("/orders"); }}>{t("navOrders")}</a>
                  <button className={styles.logoutBtn} onClick={() => { setMenuOpen(false); logout(); navigate("/"); }}>{t("navLogout")}</button>
                </div>
              )}
            </div>
          ) : (
            <a
              className={styles.loginBtn}
              href="/login"
              onClick={(e) => { e.preventDefault(); navigate("/login"); }}
            >
              {t("navLogin")}
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

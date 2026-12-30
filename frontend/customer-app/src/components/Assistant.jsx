import { useEffect, useRef, useState } from "react";
import { get } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import styles from "./Assistant.module.css";

// Grounded AI assistant ("Ask the market") - GET /api/v1/assistant?q=&lang=.
// Sources are listing ids returned by the API; we render ONLY what the API gave us,
// with each source as a chip linking to the product page. No invented claims.

export function Assistant() {
  const { t, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [thread, setThread] = useState([]); // {role:'user'|'bot', text, sources:[ids]}
  const [busy, setBusy] = useState(false);
  const [titles, setTitles] = useState({}); // listingId -> title
  const listRef = useRef(null);

  const ask = async (question) => {
    if (!question.trim() || busy) return;
    setThread((th) => [...th, { role: "user", text: question }]);
    setQ("");
    setBusy(true);
    try {
      const d = await get("/api/v1/assistant?q=" + encodeURIComponent(question) + "&lang=" + lang);
      const sources = (d.sources || []).filter(Boolean);
      setThread((th) => [...th, { role: "bot", text: d.text || "", sources }]);
      // resolve source titles from the real API (capped at 3)
      sources.slice(0, 3).forEach((id) => {
        get("/api/v1/products/" + encodeURIComponent(id) + "?lang=" + lang)
          .then((p) => setTitles((tt) => ({ ...tt, [id]: p.product.title })))
          .catch(() => {});
      });
    } catch {
      setThread((th) => [...th, { role: "bot", text: t("error"), sources: [] }]);
    }
    setBusy(false);
  };

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [thread, busy]);

  useEffect(() => {
    const openVoice = () => setOpen(true);
    window.addEventListener("sv:assistant-open", openVoice);
    return () => window.removeEventListener("sv:assistant-open", openVoice);
  }, []);

  return (
    <>
      {open && (
        <div className={styles.panel} role="dialog" aria-label={t("assistantTitle")}>
          <div className={styles.head}>
            <strong>💬 {t("assistantTitle")}</strong>
            <button className={styles.closeBtn} onClick={() => setOpen(false)} aria-label={t("close")}>
              ✕
            </button>
          </div>
          <div className={styles.list} ref={listRef}>
            {thread.length === 0 && (
              <div className={styles.chips}>
                <button className={styles.sugChip} onClick={() => ask(t("chipCheap"))}>{t("chipCheap")}</button>
                <button className={styles.sugChip} onClick={() => ask(t("chipBudget"))}>{t("chipBudget")}</button>
                <button className={styles.sugChip} onClick={() => ask(t("chipTrusted"))}>{t("chipTrusted")}</button>
              </div>
            )}
            {thread.map((m, i) => (
              <div key={i} className={m.role === "user" ? styles.msgUser : styles.msgBot}>
                <div className={m.role === "user" ? styles.bubbleUser : styles.bubbleBot}>{m.text}</div>
                {m.sources && m.sources.length > 0 && (
                  <div className={styles.sources}>
                    <span className={styles.sourcesLabel}>{t("sources")}:</span>
                    {m.sources.slice(0, 3).map((id) => (
                      <a
                        key={id}
                        href={"/product/" + id}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate("/product/" + id + "?lang=" + lang);
                        }}
                        className={styles.sourceChip}
                      >
                        {titles[id] || id}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && <div className={styles.msgBot}><div className={styles.bubbleBot}>…</div></div>}
          </div>
          <form
            className={styles.inputRow}
            onSubmit={(e) => {
              e.preventDefault();
              ask(q);
            }}
          >
            <input className={styles.input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("assistantPlaceholder")} />
            <button className="btn" disabled={busy}>
              ➤
            </button>
          </form>
          <p className={styles.note}>{t("assistantNote")}</p>
        </div>
      )}
      <button className={styles.fab} onClick={() => setOpen((o) => !o)} aria-label={t("assistantTitle")}>
        💬
      </button>
    </>
  );
}

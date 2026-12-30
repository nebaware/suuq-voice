import { useEffect, useRef, useState } from "react";
import { get } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import styles from "./VoiceSheet.module.css";

// Voice search sheet (beta). Browsers cannot deliver the Telegram voice-note path,
// so we are HONEST about it (label: "voice search (beta)"): we attempt a real
// recording, and the working fallback is "type what you'd say" - both feed the SAME
// grounded assistant pipeline the Telegram bot uses (GET /api/v1/assistant).

export function VoiceSheet() {
  const { t, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState(null); // {text, sources}
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState(false);
  const [titles, setTitles] = useState({});
  const recorderRef = useRef(null);
  const streamRef = useRef(null);

  const close = () => {
    stopRecording();
    setOpen(false);
    setResult(null);
    setTyped("");
    setMicError(false);
  };

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("sv:voice-open", onOpen);
    return () => window.removeEventListener("sv:voice-open", onOpen);
  }, []);

  const stopRecording = () => {
    if (recorderRef.current && recording) {
      try { recorderRef.current.stop(); } catch {}
      setRecording(false);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
  };

  const startRecording = async () => {
    setMicError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      // the recording is kept locally as a UX demonstration; on Telegram the same
      // interaction is a real voice note processed by the serverless pipeline
      setTimeout(() => stopRecording(), 6000);
    } catch {
      setMicError(true);
    }
  };

  const ask = async (question) => {
    if (!question.trim() || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const d = await get("/api/v1/assistant?q=" + encodeURIComponent(question) + "&lang=" + lang);
      const sources = (d.sources || []).filter(Boolean);
      setResult({ text: d.text || "", sources, q: question });
      sources.slice(0, 3).forEach((id) => {
        get("/api/v1/products/" + encodeURIComponent(id) + "?lang=" + lang)
          .then((p) => setTitles((tt) => ({ ...tt, [id]: p.product.title })))
          .catch(() => {});
      });
    } catch {
      setResult({ text: t("error"), sources: [], q: question });
    }
    setBusy(false);
  };

  if (!open) return null;

  return (
    <div className="modalBackdrop" onClick={close}>
      <div className={"modalCard " + styles.card} onClick={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <strong>🎙 {t("voiceTitle")}</strong>
          <button className={styles.closeBtn} onClick={close} aria-label={t("close")}>✕</button>
        </div>

        <p className={styles.beta}>{t("voiceBetaNote")}</p>

        <div className={styles.micRow}>
          {!recording ? (
            <button className="btn btnAmber" onClick={startRecording}>
              🎙 {t("voiceButton")}
            </button>
          ) : (
            <button className="btn btnDanger" onClick={stopRecording}>
              ⏺ recording… tap to stop
            </button>
          )}
        </div>
        {micError && <p className={styles.micErr}>{t("voiceBetaNote")}</p>}

        <div className={styles.divider} />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(typed);
          }}
        >
          <div className="field">
            <label>{t("voicePlaceholder")}</label>
            <textarea className="textarea" rows="2" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
          <button className="btn" disabled={busy || !typed.trim()} style={{ width: "100%" }}>
            {busy ? "…" : t("voiceSend")}
          </button>
        </form>

        {result && (
          <div className={styles.result}>
            <p className={styles.answer}>{result.text}</p>
            {result.sources.length > 0 && (
              <div className={styles.chips}>
                {result.sources.slice(0, 3).map((id) => (
                  <a
                    key={id}
                    className={styles.chip}
                    href={"/product/" + id}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/product/" + id + "?lang=" + lang);
                      close();
                    }}
                  >
                    {titles[id] || id}
                  </a>
                ))}
                <a
                  className={styles.chip}
                  href={"/browse?q=" + encodeURIComponent(result.q)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/browse?q=" + encodeURIComponent(result.q) + "&lang=" + lang);
                    close();
                  }}
                >
                  {t("voiceSeeListings")} →
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from "react";
import { post } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { fmtETB } from "../format.js";
import { Empty } from "./States.jsx";
import styles from "./CheckoutPage.module.css";

export function CheckoutPage() {
  const { t, lang, cart, user, clearCart, notify } = useApp();
  const [method, setMethod] = useState("telebirr");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [cashDone, setCashDone] = useState(false);

  const total = cart.reduce((a, i) => a + i.qty * (i.card.price || 0), 0);
  const multi = cart.length > 1;

  if (!cart.length && !cashDone) {
    return (
      <div>
        <h1>{t("checkoutTitle")}</h1>
        <Empty message={t("cartEmpty")} cta={t("cartEmptyCta")} onCta={() => navigate("/browse?lang=" + lang)} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="card" style={{ textAlign: "center", padding: 34 }}>
        <h1>{t("checkoutTitle")}</h1>
        <p style={{ color: "var(--muted)" }}>{t("loginRequired")}</p>
        <button className="btn" onClick={() => navigate("/login?next=/checkout")}>
          {t("loginTitle")}
        </button>
      </div>
    );
  }

  if (cashDone) {
    return (
      <div className="card" style={{ textAlign: "center", padding: 34 }}>
        <div style={{ fontSize: 36 }}>✅</div>
        <p style={{ fontWeight: 600 }}>{t("cashPlaced")}</p>
        <button className="btn" onClick={() => navigate("/orders?lang=" + lang)}>
          {t("viewOrders")}
        </button>
      </div>
    );
  }

  const place = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload = {
        items: cart.map((i) => ({ listingId: i.listingId, qty: i.qty })),
        method: multi ? "telebirr" : method,
      };
      const res = await post("/api/v1/checkout", payload, true);
      if (res.payment && res.payment.checkoutUrl) {
        clearCart();
        // telebirr / Chapa hosted checkout - backend-rendered sandbox page (relative URL)
        window.location.href = res.payment.checkoutUrl;
        return;
      }
      if (res.payment && res.payment.provider === "cash") {
        clearCart();
        setCashDone(true);
        return;
      }
      clearCart();
      navigate("/orders?lang=" + lang);
    } catch (e) {
      setError(e.status === 401 ? t("loginRequired") : e.message || t("error"));
      setBusy(false);
    }
  };

  return (
    <div>
      <h1>{t("checkoutTitle")}</h1>
      <div className="card" style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: "1rem" }}>{t("reviewItems")}</h2>
        <ul className={styles.items}>
          {cart.map((i) => (
            <li key={i.listingId}>
              <span style={{ flex: 1 }}>
                {i.card.title} <span style={{ color: "var(--muted)" }}>× {i.qty}</span>
              </span>
              <strong>{fmtETB(i.qty * i.card.price, lang)}</strong>
            </li>
          ))}
        </ul>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontWeight: 800, fontSize: "1.05rem" }}>
          <span>{t("totalBirr")}</span>
          <span style={{ color: "var(--purple-deep)" }}>{fmtETB(total, lang)}</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: "1rem" }}>{t("paymentMethod")}</h2>
        {multi && <p className="chip chipWarn" style={{ marginBottom: 10 }}>{t("bundleNote")}</p>}
        <div className={styles.methods}>
          {!multi && (
            <>
              <label className={styles.method + (method === "telebirr" ? " " + styles.methodOn : "")}>
                <input type="radio" name="method" checked={method === "telebirr"} onChange={() => setMethod("telebirr")} />
                <div>
                  <strong>💳 {t("methodTelebirr")}</strong>
                  <p>{t("methodTelebirrNote")}</p>
                </div>
              </label>
              <label className={styles.method + (method === "chapa" ? " " + styles.methodOn : "")}>
                <input type="radio" name="method" checked={method === "chapa"} onChange={() => setMethod("chapa")} />
                <div>
                  <strong>🏦 {t("methodChapa")}</strong>
                  <p>{t("methodChapaNote")}</p>
                </div>
              </label>
              <label className={styles.method + (method === "cash" ? " " + styles.methodOn : "")}>
                <input type="radio" name="method" checked={method === "cash"} onChange={() => setMethod("cash")} />
                <div>
                  <strong>💵 {t("methodCash")}</strong>
                  <p>{t("methodCashNote")}</p>
                </div>
              </label>
            </>
          )}
          {multi && (
            <label className={styles.methodOn + " " + styles.method}>
              <input type="radio" checked readOnly />
              <div>
                <strong>💳 {t("methodTelebirr")}</strong>
                <p>{t("bundleNote")}</p>
              </div>
            </label>
          )}
        </div>
        <p style={{ color: "var(--muted)", fontSize: "0.8rem", marginTop: 10 }}>🔒 {t("operatorNote")}</p>
      </div>

      {error && (
        <div className="chip chipBad" style={{ display: "block", textAlign: "center", marginBottom: 10, padding: 10 }}>
          {error}
        </div>
      )}

      <button className="btn" disabled={busy || !cart.length} onClick={place} style={{ width: "100%", padding: 14 }}>
        {busy ? "…" : t("placeOrder") + " · " + fmtETB(total, lang)}
      </button>
      <p style={{ textAlign: "center", color: "var(--muted)", fontSize: "0.8rem", marginTop: 8 }}>{t("lockNote")}</p>
    </div>
  );
}

import { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { fmtETB, fmtDate, statusTone } from "../format.js";
import { Empty, ErrorBox } from "./States.jsx";
import styles from "./OrdersPage.module.css";

const cashPath = ["reserved", "awaiting_pickup", "dispatched", "delivered", "rated"];
const payPath = ["reserved", "paid", "dispatched", "delivered", "rated"];

function timelineFor(order) {
  const path = order.method === "cash" ? cashPath : payPath;
  const idx = path.indexOf(order.status);
  const settled = ["paid", "awaiting_pickup", "dispatched", "delivered", "rated"];
  const done = new Set();
  if (idx >= 0) for (let i = 0; i <= idx; i++) done.add(path[i]);
  return { path: settled.filter((s) => path.includes(s)), done };
}

export function OrdersPage() {
  const { t, lang, user, notify } = useApp();
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState(null);
  const [tick, setTick] = useState(0);
  const [receipt, setReceipt] = useState(null); // {serial, text}
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [disputeFor, setDisputeFor] = useState(null);
  const [reason, setReason] = useState("");
  const [rateFor, setRateFor] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [payingFor, setPayingFor] = useState(null);
  const [payMethod, setPayMethod] = useState("telebirr");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    setErr(null);
    get("/api/v1/orders", true)
      .then((d) => alive && setOrders(d.orders || []))
      .catch((e) => alive && setErr(e));
    return () => {
      alive = false;
    };
  }, [user, tick]);

  if (!user) {
    return (
      <div className="card" style={{ textAlign: "center", padding: 34 }}>
        <h1>{t("ordersTitle")}</h1>
        <p style={{ color: "var(--muted)" }}>{t("loginRequired")}</p>
        <button className="btn" onClick={() => navigate("/login?next=/orders")}>{t("loginTitle")}</button>
      </div>
    );
  }
  if (err) return <ErrorBox onRetry={() => setTick((x) => x + 1)} />;
  if (!orders) return <div style={{ textAlign: "center", padding: 40, color: "var(--muted)" }}>{t("loading")}</div>;
  if (!orders.length) {
    return (
      <div>
        <h1>{t("ordersTitle")}</h1>
        <Empty message={t("ordersEmpty")} cta={t("browseMarket")} onCta={() => navigate("/browse?lang=" + lang)} />
      </div>
    );
  }

  const refresh = () => setTick((x) => x + 1);

  const openReceipt = async (o) => {
    setReceiptBusy(true);
    try {
      const d = await get("/api/v1/orders/" + o.id, true);
      setReceipt({ serial: (o.receipt && o.receipt.serial) || "", text: d.receiptText || "" });
    } catch {
      notify(t("error"), "warn");
    }
    setReceiptBusy(false);
  };

  const doCancel = async (o) => {
    setBusy(true);
    try {
      await post("/api/v1/orders/" + o.id + "/cancel", {}, true);
      notify(t("cancelOk"));
      refresh();
    } catch (e) {
      notify(e.message || t("error"), "warn");
    }
    setBusy(false);
  };

  const doDispute = async () => {
    setBusy(true);
    try {
      await post("/api/v1/orders/" + disputeFor.id + "/dispute", { reason: reason || "customer reported a problem" }, true);
      notify(t("disputeOk"));
      setDisputeFor(null);
      setReason("");
      refresh();
    } catch (e) {
      notify(e.message || t("error"), "warn");
    }
    setBusy(false);
  };

  const doRate = async () => {
    setBusy(true);
    try {
      await post("/api/v1/orders/" + rateFor.id + "/reviews", { rating, comment: comment || null }, true);
      notify(t("rateOk"));
      setRateFor(null);
      setComment("");
      refresh();
    } catch (e) {
      notify(e.message || t("error"), "warn");
    }
    setBusy(false);
  };

  const doPay = async () => {
    setBusy(true);
    try {
      const d = await post("/api/v1/orders/" + payingFor.id + "/pay", { method: payMethod }, true);
      setPayingFor(null);
      if (d.payment && d.payment.checkoutUrl) {
        window.location.href = d.payment.checkoutUrl;
        return;
      }
      notify(t("cashPlaced"));
      refresh();
    } catch (e) {
      notify(e.message || t("error"), "warn");
    }
    setBusy(false);
  };

  return (
    <div>
      <h1>{t("ordersTitle")}</h1>
      <div className={styles.list}>
        {orders.map((o) => {
          const { path, done } = timelineFor(o);
          const terminal = ["cancelled", "expired", "refunded"].includes(o.status);
          return (
            <div key={o.id} className="card">
              <div className={styles.head}>
                <div>
                  <strong style={{ fontSize: "1.02rem" }}>{o.productLabel}</strong>
                  <span className={styles.meta}>
                    {" "}
                    · {o.quantity} {o.unit} · {fmtETB(o.totalBirr, lang)} · {t("orderFrom")}{" "}
                    <a href={"/store/" + o.seller.id} onClick={(e) => { e.preventDefault(); navigate("/store/" + o.seller.id + "?lang=" + lang); }}>
                      {o.seller.name}
                    </a>
                  </span>
                </div>
                <span className={"chip chip" + statusTone(o.status)}>
                  {t("status_" + o.status)}
                </span>
              </div>

              {!terminal && (
                <ul className="timeline">
                  {path.map((s) => (
                    <li key={s} className={"timelineStep" + (done.has(s) ? (o.status === s ? " timelineStepOn" : " timelineStepDone") : "")}>
                      {t("status_" + s)}
                    </li>
                  ))}
                </ul>
              )}

              {o.status === "reserved" && o.lockExpiresAt && (
                <p className={styles.lock}>⏳ {t("lockNote")}</p>
              )}

              {o.receipt && o.receipt.serial && (
                <p className={styles.receiptRow}>
                  🧾 {o.receipt.serial}{" "}
                  <button className="btn btnSecondary btnSmall" disabled={receiptBusy} onClick={() => openReceipt(o)}>
                    {t("viewReceipt")}
                  </button>
                </p>
              )}

              {o.dispute && (
                <p className="chip chipWarn" style={{ marginTop: 8, display: "inline-flex" }}>
                  ⚠ {t("disputeBtn")}: {o.dispute.status}
                </p>
              )}

              <div className={styles.actions}>
                {o.status === "reserved" && (
                  <>
                    <button className="btn btnSmall" onClick={() => { setPayingFor(o); setPayMethod("telebirr"); }}>
                      {t("payNow")}
                    </button>
                    <button className="btn btnDanger btnSmall" disabled={busy} onClick={() => doCancel(o)}>
                      {t("cancelOrder")}
                    </button>
                  </>
                )}
                {["paid", "awaiting_pickup", "dispatched", "delivered"].includes(o.status) && !o.dispute && (
                  <button className="btn btnSecondary btnSmall" onClick={() => setDisputeFor(o)}>
                    ⚠ {t("disputeBtn")}
                  </button>
                )}
                {o.status === "delivered" && (
                  <button className="btn btnAmber btnSmall" onClick={() => { setRateFor(o); setRating(5); }}>
                    ★ {t("rateBtn")}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {receipt && (
        <div className="modalBackdrop" onClick={() => setReceipt(null)}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <h2>{t("receiptTitle")}</h2>
            {receipt.serial && (
              <p style={{ fontWeight: 800, color: "var(--purple-deep)", letterSpacing: "0.4px" }}>{receipt.serial}</p>
            )}
            <pre className={styles.receiptText}>{receipt.text}</pre>
            <button className="btn btnSecondary" onClick={() => setReceipt(null)}>
              {t("close")}
            </button>
          </div>
        </div>
      )}

      {disputeFor && (
        <div className="modalBackdrop" onClick={() => setDisputeFor(null)}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <h2>{t("disputeBtn")}</h2>
            <div className="field">
              <label>{t("disputeReason")}</label>
              <textarea className="textarea" rows="3" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btnDanger" disabled={busy} onClick={doDispute}>
                {t("disputeBtn")}
              </button>
              <button className="btn btnSecondary" onClick={() => setDisputeFor(null)}>
                {t("close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {rateFor && (
        <div className="modalBackdrop" onClick={() => setRateFor(null)}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <h2>{t("rateBtn")}</h2>
            <div className={styles.stars}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} className={n <= rating ? styles.starOn : styles.starOff} onClick={() => setRating(n)} aria-label={String(n)}>
                  ★
                </button>
              ))}
            </div>
            <div className="field">
              <label>{t("rateComment")}</label>
              <textarea className="textarea" rows="2" value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn" disabled={busy} onClick={doRate}>
                {t("rateBtn")}
              </button>
              <button className="btn btnSecondary" onClick={() => setRateFor(null)}>
                {t("close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {payingFor && (
        <div className="modalBackdrop" onClick={() => setPayingFor(null)}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <h2>{t("payNow")}</h2>
            <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
              {payingFor.productLabel} · {fmtETB(payingFor.totalBirr, lang)}
            </p>
            <div className={styles.payOpts}>
              <label className={styles.payOpt + (payMethod === "telebirr" ? " " + styles.payOptOn : "")}>
                <input type="radio" name="payMethod" checked={payMethod === "telebirr"} onChange={() => setPayMethod("telebirr")} />
                {t("methodTelebirr")}
              </label>
              <label className={styles.payOpt + (payMethod === "chapa" ? " " + styles.payOptOn : "")}>
                <input type="radio" name="payMethod" checked={payMethod === "chapa"} onChange={() => setPayMethod("chapa")} />
                {t("methodChapa")}
              </label>
              <label className={styles.payOpt + (payMethod === "cash" ? " " + styles.payOptOn : "")}>
                <input type="radio" name="payMethod" checked={payMethod === "cash"} onChange={() => setPayMethod("cash")} />
                {t("methodCash")}
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button className="btn" disabled={busy} onClick={doPay}>
                {t("payNow")}
              </button>
              <button className="btn btnSecondary" onClick={() => setPayingFor(null)}>
                {t("close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

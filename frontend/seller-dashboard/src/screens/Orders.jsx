import React, { useEffect, useState } from "react";
import { get, post, fmtBirr, fmtDate } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";
import { translateError, translateMarket, translateMethod, translateProduct, translateStatus, useLang } from "../i18n.js";

const TABS = [
  ["", "all"],
  ["reserved", "reserved"],
  ["awaiting_pickup", "awaitingPickup"],
  ["paid", "paid"],
  ["dispatched", "dispatched"],
  ["delivered", "delivered"],
  ["rated", "rated"],
  ["cancelled", "cancelled"],
  ["refunded", "refunded"],
];
const DISPUTABLE_STATUSES = ["paid", "dispatched", "delivered", "rated"];

function statusTone(status) {
  if (["paid", "delivered", "rated"].includes(status)) return "ok";
  if (["reserved", "awaiting_pickup", "dispatched"].includes(status)) return "warn";
  if (["cancelled", "refunded"].includes(status)) return "err";
  return "dim";
}

function firstName(name) {
  return name ? name.trim().split(/\s+/)[0] : "-";
}

function disputeStatusLabel(status, t) {
  const key = {
    open: "disputeStateOpen",
    resolved: "disputeResolved",
    closed: "disputeClosed",
    dismissed: "disputeDismissed",
    refunded: "disputeRefunded",
  }[status];
  return key ? t(key) : status;
}

export default function Orders({ toast }) {
  const { t, lang } = useLang();
  const [tab, setTab] = useState("");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [busyOrder, setBusyOrder] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailErr, setDetailErr] = useState("");
  const [detailRetry, setDetailRetry] = useState(0);
  const [disputeOrder, setDisputeOrder] = useState(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeErr, setDisputeErr] = useState("");

  const load = (status = tab) => {
    setErr("");
    setRows(null);
    get("/api/v1/seller/orders" + (status ? "?status=" + encodeURIComponent(status) : ""), true)
      .then((response) => setRows(response.orders))
      .catch((error) => setErr(error.offline ? "network-failed" : error.message));
  };
  useEffect(() => { load(); }, [tab]);

  useEffect(() => {
    if (!selectedOrderId) return undefined;
    let cancelled = false;
    setDetail(null);
    setDetailErr("");
    get("/api/v1/orders/" + encodeURIComponent(selectedOrderId) + "?lang=" + encodeURIComponent(lang), true)
      .then((response) => { if (!cancelled) setDetail(response); })
      .catch((error) => { if (!cancelled) setDetailErr(error.offline ? "network-failed" : error.message); });
    return () => { cancelled = true; };
  }, [selectedOrderId, detailRetry, lang]);

  const rejectOrder = async (order) => {
    if (!window.confirm(t("rejectConfirm", { id: order.id }))) return;
    setBusyOrder(order.id);
    try {
      await post("/api/v1/seller/orders/" + encodeURIComponent(order.id) + "/reject", {});
      toast(t("orderRejected"));
      load();
    } catch (error) {
      toast(t("rejectFailed", { error: translateError(error.message, lang) }));
    } finally {
      setBusyOrder("");
    }
  };

  const confirmCash = async (order) => {
    setBusyOrder(order.id);
    try {
      const response = await post("/api/v1/seller/orders/" + encodeURIComponent(order.id) + "/cash-confirm", {});
      toast(t("cashReceiptIssued", { serial: response.receipt.serial }));
      load();
    } catch (error) {
      toast(t("cashConfirmFailed", { error: translateError(error.message, lang) }));
    } finally {
      setBusyOrder("");
    }
  };

  const fileDispute = async (event) => {
    event.preventDefault();
    if (!disputeOrder) return;
    setDisputeErr("");
    setBusyOrder(disputeOrder.id);
    try {
      await post("/api/v1/orders/" + encodeURIComponent(disputeOrder.id) + "/dispute", { reason: disputeReason });
      toast(t("disputeOpened", { id: disputeOrder.id }));
      setDisputeOrder(null);
      setDisputeReason("");
      load();
      if (selectedOrderId === disputeOrder.id) setDetailRetry((retry) => retry + 1);
    } catch (error) {
      setDisputeErr(translateError(error.message, lang));
    } finally {
      setBusyOrder("");
    }
  };

  return (
    <>
      <Card title={t("incomingOrders")}>
        <div className="tabs">
          {TABS.map(([status, labelKey]) => (
            <button key={status || "all"} className={status === tab ? "on" : ""} onClick={() => setTab(status)}>{t(labelKey)}</button>
          ))}
        </div>
        {err && <ErrorBox text={err} onRetry={() => load()} />}
        {!err && !rows && <Loading />}
        {!err && rows && rows.length === 0 && <Empty text={t("noOrdersHere")} />}
        {!err && rows && rows.length > 0 && (
          <div className="wrap"><table>
            <thead><tr><th>{t("order")}</th><th>{t("product")}</th><th>{t("quantity")}</th><th>{t("total")}</th><th>{t("buyer")}</th><th>{t("market")}</th><th>{t("method")}</th><th>{t("status")}</th><th>{t("receipt")}</th><th>{t("actions")}</th></tr></thead>
            <tbody>
              {rows.map((order) => (
                <tr key={order.id}>
                  <td><button className="btn sm" onClick={() => setSelectedOrderId(order.id)}>#{order.id}</button></td>
                  <td>{translateProduct(order.product, lang)}</td>
                  <td>{order.quantity} {order.unit}</td>
                  <td>{fmtBirr(order.totalBirr, lang)}</td>
                  <td>{firstName(order.buyer?.name)}</td>
                  <td>{translateMarket(order.market, lang)}</td>
                  <td><Badge tone="dim">{translateMethod(order.method, lang)}</Badge></td>
                  <td><Badge tone={statusTone(order.status)}>{translateStatus(order.status, lang)}</Badge></td>
                  <td className="small">{order.receipt?.serial || "-"}</td>
                  <td>
                    <div className="order-actions">
                      {order.status === "reserved" && (
                        <button className="btn sm danger" disabled={busyOrder === order.id} onClick={() => rejectOrder(order)}>{t("reject")}</button>
                      )}
                      {order.status === "awaiting_pickup" && order.method === "cash" && (
                        <button className="btn sm primary" disabled={busyOrder === order.id} onClick={() => confirmCash(order)}>{t("confirmCash")}</button>
                      )}
                      {DISPUTABLE_STATUSES.includes(order.status) && !order.dispute && (
                        <button className="btn sm" onClick={() => { setDisputeOrder(order); setDisputeReason(""); setDisputeErr(""); }}>{t("dispute")}</button>
                      )}
                      {order.dispute && <Badge tone={order.dispute.status === "open" ? "warn" : "dim"}>{t("disputeStatus", { status: disputeStatusLabel(order.dispute.status, t) })}</Badge>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>

      {selectedOrderId && (
        <div className="order-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedOrderId(""); }}>
          <aside className="order-drawer" role="dialog" aria-modal="true" aria-labelledby="order-drawer-title">
            <div className="order-drawer-header">
              <h2 id="order-drawer-title">{t("orderDetails")}</h2>
              <button className="btn sm" aria-label={t("closeOrderDetails")} onClick={() => setSelectedOrderId("")}>{t("close")}</button>
            </div>
            {detailErr && <ErrorBox text={detailErr} onRetry={() => setDetailRetry((retry) => retry + 1)} />}
            {!detailErr && !detail && <Loading />}
            {detail?.order && (
              <>
                <table><tbody>
                  <tr><td>{t("order")}</td><td>#{detail.order.id}</td></tr>
                  <tr><td>{t("status")}</td><td><Badge tone={statusTone(detail.order.status)}>{translateStatus(detail.order.status, lang)}</Badge></td></tr>
                  <tr><td>{t("product")}</td><td>{translateProduct(detail.order.product, lang)} · {detail.order.quantity} {detail.order.unit}</td></tr>
                  <tr><td>{t("unitPriceLabel")}</td><td>{fmtBirr(detail.order.unitPriceBirr, lang)}</td></tr>
                  <tr><td>{t("total")}</td><td>{fmtBirr(detail.order.totalBirr, lang)}</td></tr>
                  <tr><td>{t("buyer")}</td><td>{detail.order.buyer?.name || "-"}</td></tr>
                  <tr><td>{t("market")}</td><td>{translateMarket(detail.order.market, lang)}</td></tr>
                  <tr><td>{t("paymentMethod")}</td><td>{translateMethod(detail.order.method, lang)}</td></tr>
                  <tr><td>{t("created")}</td><td>{fmtDate(detail.order.createdAt, lang)}</td></tr>
                  <tr><td>{t("receiptSerial")}</td><td>{detail.order.receipt?.serial || "-"}</td></tr>
                  {detail.order.dispute && <tr><td>{t("dispute")}</td><td>{disputeStatusLabel(detail.order.dispute.status, t)}: {detail.order.dispute.reason}</td></tr>}
                </tbody></table>
                {detail.receiptText
                  ? <section className="localized-receipt"><h3>{t("receipt")}</h3><pre>{detail.receiptText}</pre></section>
                  : <p className="muted small">{t("noReceipt")}</p>}
              </>
            )}
          </aside>
        </div>
      )}

      {disputeOrder && (
        <div className="order-drawer-backdrop">
          <section className="dispute-dialog" role="dialog" aria-modal="true" aria-labelledby="dispute-title">
            <h2 id="dispute-title">{t("openDisputeTitle")}</h2>
            <p className="muted small">{t("orderId", { id: disputeOrder.id })}</p>
            <form onSubmit={fileDispute}>
              <label className="field"><span>{t("reason")}</span>
                <textarea rows={4} minLength={3} maxLength={300} required value={disputeReason} onChange={(event) => setDisputeReason(event.target.value)} />
              </label>
              {disputeErr && <div className="banner err">{disputeErr}</div>}
              <div className="order-actions">
                <button className="btn primary" disabled={busyOrder === disputeOrder.id || disputeReason.trim().length < 3}>{busyOrder === disputeOrder.id ? t("submitting") : t("submitDispute")}</button>
                <button type="button" className="btn" onClick={() => setDisputeOrder(null)}>{t("cancel")}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

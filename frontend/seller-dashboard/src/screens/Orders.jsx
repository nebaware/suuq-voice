import React, { useEffect, useState } from "react";
import { get, post, fmtBirr, fmtDate } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";

const TABS = [
  ["", "All"],
  ["reserved", "Reserved"],
  ["awaiting_pickup", "Awaiting pickup"],
  ["paid", "Paid"],
  ["dispatched", "Dispatched"],
  ["delivered", "Delivered"],
  ["rated", "Rated"],
  ["cancelled", "Cancelled"],
  ["refunded", "Refunded"],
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

export default function Orders({ toast }) {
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
    get("/api/v1/orders/" + encodeURIComponent(selectedOrderId), true)
      .then((response) => { if (!cancelled) setDetail(response); })
      .catch((error) => { if (!cancelled) setDetailErr(error.offline ? "network-failed" : error.message); });
    return () => { cancelled = true; };
  }, [selectedOrderId, detailRetry]);

  const rejectOrder = async (order) => {
    if (!window.confirm(`Reject order ${order.id}? Its stock reservation will be released.`)) return;
    setBusyOrder(order.id);
    try {
      await post("/api/v1/seller/orders/" + encodeURIComponent(order.id) + "/reject", {});
      toast("Order rejected; reserved stock released.");
      load();
    } catch (error) {
      toast("Could not reject order: " + error.message);
    } finally {
      setBusyOrder("");
    }
  };

  const confirmCash = async (order) => {
    setBusyOrder(order.id);
    try {
      const response = await post("/api/v1/seller/orders/" + encodeURIComponent(order.id) + "/cash-confirm", {});
      toast("Cash confirmed. Receipt " + response.receipt.serial + " issued.");
      load();
    } catch (error) {
      toast("Could not confirm cash: " + error.message);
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
      toast("Dispute opened for order " + disputeOrder.id + ".");
      setDisputeOrder(null);
      setDisputeReason("");
      load();
      if (selectedOrderId === disputeOrder.id) setDetailRetry((retry) => retry + 1);
    } catch (error) {
      setDisputeErr(error.message);
    } finally {
      setBusyOrder("");
    }
  };

  return (
    <>
      <Card title="Incoming orders">
        <div className="tabs">
          {TABS.map(([status, label]) => (
            <button key={status || "all"} className={status === tab ? "on" : ""} onClick={() => setTab(status)}>{label}</button>
          ))}
        </div>
        {err && <ErrorBox text={err} onRetry={() => load()} />}
        {!err && !rows && <Loading />}
        {!err && rows && rows.length === 0 && <Empty text="No orders here" />}
        {!err && rows && rows.length > 0 && (
          <div className="wrap"><table>
            <thead><tr><th>Order</th><th>Product</th><th>Qty</th><th>Total</th><th>Buyer</th><th>Market</th><th>Method</th><th>Status</th><th>Receipt</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((order) => (
                <tr key={order.id}>
                  <td><button className="btn sm" onClick={() => setSelectedOrderId(order.id)}>#{order.id}</button></td>
                  <td>{order.productLabel || order.product}</td>
                  <td>{order.quantity} {order.unit}</td>
                  <td>{fmtBirr(order.totalBirr)}</td>
                  <td>{firstName(order.buyer?.name)}</td>
                  <td>{order.market || "-"}</td>
                  <td><Badge tone="dim">{(order.method || "-").replace(/_/g, " ")}</Badge></td>
                  <td><Badge tone={statusTone(order.status)}>{order.status.replace(/_/g, " ")}</Badge></td>
                  <td className="small">{order.receipt?.serial || "-"}</td>
                  <td>
                    <div className="order-actions">
                      {order.status === "reserved" && (
                        <button className="btn sm danger" disabled={busyOrder === order.id} onClick={() => rejectOrder(order)}>Reject</button>
                      )}
                      {order.status === "awaiting_pickup" && order.method === "cash" && (
                        <button className="btn sm primary" disabled={busyOrder === order.id} onClick={() => confirmCash(order)}>Cash confirmed</button>
                      )}
                      {DISPUTABLE_STATUSES.includes(order.status) && !order.dispute && (
                        <button className="btn sm" onClick={() => { setDisputeOrder(order); setDisputeReason(""); setDisputeErr(""); }}>Dispute</button>
                      )}
                      {order.dispute && <Badge tone={order.dispute.status === "open" ? "warn" : "dim"}>Dispute {order.dispute.status}</Badge>}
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
              <h2 id="order-drawer-title">Order details</h2>
              <button className="btn sm" aria-label="Close order details" onClick={() => setSelectedOrderId("")}>Close</button>
            </div>
            {detailErr && <ErrorBox text={detailErr} onRetry={() => setDetailRetry((retry) => retry + 1)} />}
            {!detailErr && !detail && <Loading />}
            {detail?.order && (
              <>
                <table><tbody>
                  <tr><td>Order</td><td>#{detail.order.id}</td></tr>
                  <tr><td>Status</td><td><Badge tone={statusTone(detail.order.status)}>{detail.order.status.replace(/_/g, " ")}</Badge></td></tr>
                  <tr><td>Product</td><td>{detail.order.productLabel} · {detail.order.quantity} {detail.order.unit}</td></tr>
                  <tr><td>Unit price</td><td>{fmtBirr(detail.order.unitPriceBirr)}</td></tr>
                  <tr><td>Total</td><td>{fmtBirr(detail.order.totalBirr)}</td></tr>
                  <tr><td>Buyer</td><td>{detail.order.buyer?.name || "-"}</td></tr>
                  <tr><td>Market</td><td>{detail.order.market || "-"}</td></tr>
                  <tr><td>Payment method</td><td>{(detail.order.method || "-").replace(/_/g, " ")}</td></tr>
                  <tr><td>Created</td><td>{fmtDate(detail.order.createdAt)}</td></tr>
                  <tr><td>Receipt serial</td><td>{detail.order.receipt?.serial || "-"}</td></tr>
                  {detail.order.dispute && <tr><td>Dispute</td><td>{detail.order.dispute.status}: {detail.order.dispute.reason}</td></tr>}
                </tbody></table>
                {detail.receiptText
                  ? <section className="localized-receipt"><h3>Receipt</h3><pre>{detail.receiptText}</pre></section>
                  : <p className="muted small">No receipt has been issued for this order yet.</p>}
              </>
            )}
          </aside>
        </div>
      )}

      {disputeOrder && (
        <div className="order-drawer-backdrop">
          <section className="dispute-dialog" role="dialog" aria-modal="true" aria-labelledby="dispute-title">
            <h2 id="dispute-title">Open a dispute</h2>
            <p className="muted small">Order #{disputeOrder.id}</p>
            <form onSubmit={fileDispute}>
              <label className="field"><span>Reason</span>
                <textarea rows={4} minLength={3} maxLength={300} required value={disputeReason} onChange={(event) => setDisputeReason(event.target.value)} />
              </label>
              {disputeErr && <div className="banner err">{disputeErr}</div>}
              <div className="order-actions">
                <button className="btn primary" disabled={busyOrder === disputeOrder.id || disputeReason.trim().length < 3}>{busyOrder === disputeOrder.id ? "Submitting…" : "Submit dispute"}</button>
                <button type="button" className="btn" onClick={() => setDisputeOrder(null)}>Cancel</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

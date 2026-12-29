// Orders: status tabs, reject reserved, cash-confirm on pickup, receipts.
import React, { useEffect, useState } from "react";
import { get, post, fmtBirr } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "../ui.jsx";

const TABS = ["", "reserved", "awaiting_pickup", "paid", "dispatched", "delivered", "cancelled"];

export default function Orders({ me, toast }) {
  const [tab, setTab] = useState("");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");

  const load = () => {
    setErr(""); setRows(null);
    get("/api/v1/seller/orders" + (tab ? "?status=" + tab : ""), true)
      .then((r) => setRows(r.orders))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, [tab]);

  const act = async (path, msg) => {
    try { await post("/api/v1/seller/orders/" + path, {}); toast(msg); load(); }
    catch (ex) { toast(ex.message); }
  };

  return (
    <Card title="Incoming orders">
      <div className="tabs">
        {TABS.map((x) => (
          <button key={x || "all"} className={x === tab ? "on" : ""} onClick={() => setTab(x)}>{x || "all"}</button>
        ))}
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!err && !rows && <Loading />}
      {!err && rows && rows.length === 0 && <Empty text="No orders here" />}
      {!err && rows && rows.length > 0 && (
        <div className="wrap"><table>
          <thead><tr><th>Order</th><th>Product</th><th>Qty</th><th>Total</th><th>Buyer</th><th>Method</th><th>Status</th><th>Receipt</th><th></th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>#{o.id}</td>
                <td>{o.productLabel || o.product}</td>
                <td>{o.quantity}</td>
                <td>{fmtBirr(o.totalBirr)}</td>
                <td>{o.buyer && o.buyer.name}</td>
                <td><Badge tone="dim">{o.method}</Badge></td>
                <td><Badge tone={o.status === "delivered" || o.status === "rated" ? "ok" : o.status === "cancelled" ? "err" : "warn"}>{o.status}</Badge></td>
                <td className="small">{o.receipt && o.receipt.serial}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {o.status === "reserved" && <button className="btn sm danger" onClick={() => act(o.id + "/reject", "Rejected - stock lock released")}>Reject</button>}
                  {o.status === "awaiting_pickup" && o.method === "cash" && (
                    <button className="btn sm primary" onClick={() => act(o.id + "/cash-confirm", "Cash confirmed - receipt issued")}>Cash confirmed</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {toast}
    </Card>
  );
}

// Orders: platform-wide order view (truth source for support calls).
import React, { useEffect, useState } from "react";
import { get } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";

const TABS = ["", "reserved", "awaiting_pickup", "paid", "dispatched", "delivered", "cancelled"];

export default function Orders({ toast }) {
  const [tab, setTab] = useState("");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");

  const load = () => {
    setErr(""); setRows(null);
    get("/api/v1/admin/orders" + (tab ? "?status=" + tab : ""), true)
      .then((r) => setRows(r.orders))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, [tab]);

  return (
    <Card title="All orders">
      <div className="tabs">
        {TABS.map((x) => <button key={x || "all"} className={x === tab ? "on" : ""} onClick={() => setTab(x)}>{x || "all"}</button>)}
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!err && !rows && <Loading />}
      {!err && rows && rows.length === 0 && <Empty text="No orders" />}
      {!err && rows && rows.length > 0 && (
        <div className="wrap"><table>
          <thead><tr><th>Order</th><th>Product</th><th>Qty</th><th>Total</th><th>Buyer</th><th>Seller</th><th>Method</th><th>Status</th><th>Receipt</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>#{o.id}</td>
                <td>{o.productLabel || o.product}</td>
                <td>{o.quantity} {o.unit}</td>
                <td>{o.totalBirr} ETB</td>
                <td>{o.buyer && o.buyer.name}</td>
                <td>{o.seller && o.seller.name}</td>
                <td><Badge tone="dim">{o.method}</Badge></td>
                <td><Badge tone={["delivered", "rated"].includes(o.status) ? "ok" : o.status === "cancelled" ? "err" : "warn"}>{o.status}</Badge></td>
                <td className="small">{o.receipt && o.receipt.serial}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Card>
  );
}

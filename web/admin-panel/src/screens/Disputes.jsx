// Disputes: list open/closed, resolve with refund or dismissal.
import React, { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "../ui.jsx";

export default function Disputes({ toast }) {
  const [status, setStatus] = useState("open");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");

  const load = () => {
    setErr(""); setRows(null);
    get("/api/v1/admin/disputes" + (status ? "?status=" + status : ""), true)
      .then((r) => setRows(r.disputes))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, [status]);

  const resolve = async (orderId, outcome) => {
    try {
      await post("/api/v1/admin/disputes/" + orderId + "/resolve", { outcome });
      toast("Dispute " + outcome + " - ledger entry appended");
      load();
    } catch (ex) { toast(ex.message); }
  };

  return (
    <Card title="Disputes">
      <div className="tabs">
        {["open", "resolved", ""].map((x) => <button key={x || "all"} className={x === status ? "on" : ""} onClick={() => setStatus(x)}>{x || "all"}</button>)}
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!err && !rows && <Loading />}
      {!err && rows && rows.length === 0 && <Empty text="No disputes - calm market" />}
      {!err && rows && rows.length > 0 && (
        <div className="wrap"><table>
          <thead><tr><th>Order</th><th>Product</th><th>Total</th><th>Buyer</th><th>Seller</th><th>Reason</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.orderId}>
                <td>#{d.orderId}</td>
                <td>{d.product}</td>
                <td>{d.totalBirr} ETB</td>
                <td>{d.buyer}</td>
                <td>{d.seller}</td>
                <td className="small">{d.reason || "-"}</td>
                <td><Badge tone={d.status === "open" ? "err" : "ok"}>{d.status}</Badge></td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {d.status === "open" && (
                    <>
                      <button className="btn sm primary" onClick={() => resolve(d.orderId, "refund")}>Refund buyer</button>{" "}
                      <button className="btn sm" onClick={() => resolve(d.orderId, "dismissed")}>Dismiss</button>
                    </>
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

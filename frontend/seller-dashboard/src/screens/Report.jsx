// Sales report: summary + rows + CSV export (the API emits the CSV directly).
import React, { useEffect, useState } from "react";
import { get, getToken, fmtBirr } from "../api.js";
import { Card, KPI, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";

export default function Report({ me }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setData(null);
    get("/api/v1/seller/reports/sales?days=30", true)
      .then((r) => setData(r.report))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!data) return <Loading />;

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label="Rows (30d)" value={data.rowCount} />
        <KPI label="Total" value={fmtBirr(data.totalBirr)} />
      </div>
      <Card
        title="Sales rows"
        right={<a className="btn sm" href={"/api/v1/seller/reports/sales?days=30&format=csv&access_token=" + encodeURIComponent(getToken())}>Export CSV</a>}
      >
        {data.rows.length === 0 ? <Empty text="No sales in the last 30 days" /> : (
          <div className="wrap"><table>
            <thead><tr><th>Date</th><th>Product</th><th>Qty</th><th>Unit price</th><th>Total</th><th>Method</th><th>Status</th><th>Receipt</th><th>Buyer</th></tr></thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.orderId}>
                  <td>{r.date}</td>
                  <td>{r.productLabel}</td>
                  <td>{r.quantity} {r.unit}</td>
                  <td>{fmtBirr(r.unitPriceBirr)}</td>
                  <td>{fmtBirr(r.totalBirr)}</td>
                  <td>{r.method}</td>
                  <td><Badge tone="dim">{r.status}</Badge></td>
                  <td className="small">{r.receipt || "-"}</td>
                  <td>{r.buyer}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}

// Sales report: summary + rows + CSV export (the API emits the CSV directly).
import React, { useEffect, useState } from "react";
import { get, getBlob, fmtBirr } from "../api.js";
import { Card, KPI, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";

export default function Report() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState("");
  const load = () => {
    setErr(""); setData(null);
    get("/api/v1/seller/reports/sales?days=30", true)
      .then((r) => setData(r.report))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  const exportCsv = async () => {
    setExporting(true);
    setExportErr("");
    try {
      const blob = await getBlob("/api/v1/seller/reports/sales?days=30&format=csv", true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "suuq-sales-report-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      setExportErr("CSV export failed: " + (error.offline ? "network-failed" : error.message));
    } finally {
      setExporting(false);
    }
  };

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!data) return <Loading />;

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label="Sales rows (30 days)" value={data.rowCount} />
        <KPI label="Total sales (30 days)" value={fmtBirr(data.totalBirr)} />
      </div>
      <Card
        title="Sales rows"
        right={<button type="button" className="btn sm" onClick={exportCsv} disabled={exporting}>{exporting ? "Preparing CSV…" : "Export CSV"}</button>}
      >
        {exportErr && <ErrorBox text={exportErr} />}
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

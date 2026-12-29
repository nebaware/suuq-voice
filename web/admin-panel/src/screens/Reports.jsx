// Daily report: per-day orders/GMV table.
import React, { useEffect, useState } from "react";
import { get, fmtBirr } from "../api.js";
import { Card, Loading, Empty, ErrorBox } from "../ui.jsx";

export default function Reports() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setRows(null);
    get("/api/v1/admin/reports/daily?days=14", true)
      .then((r) => setRows(r.days))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!rows) return <Loading />;

  return (
    <Card title="Daily report (last 14 days)">
      {rows.length === 0 ? <Empty text="No activity yet" /> : (
        <div className="wrap"><table>
          <thead><tr><th>Date</th><th>Orders</th><th>GMV</th><th>Reserved (unpaid)</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.date}><td>{r.date}</td><td>{r.orders}</td><td>{fmtBirr(r.gmvBirr)}</td><td>{r.reserved}</td></tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Card>
  );
}

// Audit log: last 100 operator/system actions (NFR-8 - accountability).
import React, { useEffect, useState } from "react";
import { get, fmtDate } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";

export default function Audit() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setRows(null);
    get("/api/v1/admin/audit", true)
      .then((r) => setRows(r.audit))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!rows) return <Loading />;

  return (
    <Card title="Audit log" right={"last 100 events"}>
      {rows.length === 0 ? <Empty text="Empty" /> : (
        <div className="wrap"><table>
          <thead><tr><th>When</th><th>Action</th><th>Actor</th><th>Detail</th></tr></thead>
          <tbody>
            {rows.map((a, i) => (
              <tr key={i}>
                <td className="small">{fmtDate(a.ts)}</td>
                <td><Badge tone="dim">{a.action}</Badge></td>
                <td className="small">{a.actorId}</td>
                <td className="muted small">{a.detail}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Card>
  );
}

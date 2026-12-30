// Edge kiosks: enrolled devices, sync health, event outcome summary.
import React, { useEffect, useState } from "react";
import { get, fmtDate } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";

export default function Devices({ toast }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setD(null);
    get("/api/v1/admin/edge/devices", true)
      .then((r) => setD(r.edge))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!d) return <Loading />;

  return (
    <div className="grid">
      <Card title="Event sync summary">
        {Object.entries(d.eventSummary || {}).map(([k, v]) => (
          <span key={k} style={{ marginRight: 14 }}><Badge tone={k === "applied" ? "ok" : k === "conflict" ? "err" : "dim"}>{k}: {v}</Badge></span>
        ))}
        <div className="muted small" style={{ marginTop: 10 }}>
          Conflicts are surfaced, never silently merged - the cloud stays authoritative and the kiosk re-enters the sale against the fresh catalog.
        </div>
      </Card>
      <Card title="Devices">
        {d.devices.length === 0 ? <Empty text="No kiosks enrolled yet" /> : (
          <div className="wrap"><table>
            <thead><tr><th>Device</th><th>Market</th><th>Seller</th><th>Last sync</th><th>Events</th></tr></thead>
            <tbody>
              {d.devices.map((x) => (
                <tr key={x.id}>
                  <td>{x.label} <span className="muted small">{x.id}</span></td>
                  <td>{x.market || "-"}</td>
                  <td>{x.sellerId || "-"}</td>
                  <td>{x.lastSyncAt ? fmtDate(x.lastSyncAt) : <Badge tone="warn">never</Badge>}</td>
                  <td>{x.events}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}

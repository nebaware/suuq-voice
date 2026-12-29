// Trip history: client-side earnings derivation from delivered trips only.
// No invented fee math beyond what trips carry (feeBirr) - labeled honestly.
import React, { useEffect, useState } from "react";
import { get, fmtDate } from "../api.js";
import { Card, KPI, Loading, Empty, ErrorBox } from "../ui.jsx";

export default function History({ me }) {
  const [trips, setTrips] = useState(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr(""); setTrips(null);
    get("/api/v1/driver/trips", true)
      .then((r) => setTrips(r.trips.filter((t2) => t2.status === "delivered")))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!trips) return <Loading />;

  const totalFee = trips.reduce((a, t2) => a + (t2.feeBirr || 0), 0);
  const stops = trips.reduce((a, t2) => a + t2.stops.length, 0);

  return (
    <div className="grid">
      <div className="grid kpi">
        <KPI label="Delivered trips" value={trips.length} />
        <KPI label="Stops delivered" value={stops} />
        <KPI label="Trip fees earned" value={totalFee + " ETB"} sub="fees as carried by trips - payout accounting is the operator side" />
      </div>
      <Card title="Trip history">
        {trips.length === 0 ? <Empty text="No delivered trips yet" /> : (
          <div className="wrap"><table>
            <thead><tr><th>Trip</th><th>Date</th><th>Stops</th><th>Fee</th></tr></thead>
            <tbody>
              {trips.map((t2) => (
                <tr key={t2.id}><td>{t2.id}</td><td>{fmtDate(t2.createdAt)}</td><td>{t2.stops.map((o) => "#" + o.id).join(", ")}</td><td>{t2.feeBirr} ETB</td></tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}

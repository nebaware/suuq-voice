// My trips: pooled trip cards with per-stop pickup/delivery confirmations.
import React, { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "../ui.jsx";
import { enqueue, flushQueue } from "../offline.js";

// Trip actions go through the operator console action API (the current trip API;
// a dedicated driver endpoint is being added - see docs/TEAMMATE_PROMPTS/04).
// Online: send immediately. Offline: enqueue for automatic retry.
async function confirmStop(me, tripId, tripAction, toast, reload, onChanged) {
  const body = { action: "driver_update", tripId, tripAction, driverId: me.id };
  try {
    await post("/api/console/action", body, false, { "x-console-token": "demo-console" });
    toast(tripAction === "delivered" ? "Delivered - buyer gets the rating prompt" : "Pickup confirmed");
    reload();
  } catch (ex) {
    if (ex.offline) {
      enqueue({ tripId, tripAction, driverId: me.id });
      toast("Offline - queued, will retry automatically");
    } else {
      toast("Server says: " + ex.message); // accept server truth (already delivered etc.)
    }
  }
  onChanged();
}

export default function Trips({ me, toast, onChanged }) {
  const [trips, setTrips] = useState(null);
  const [err, setErr] = useState("");

  const load = () => {
    setErr(""); setTrips(null);
    get("/api/v1/driver/trips", true)
      .then((r) => setTrips(r.trips))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, []);

  if (err) return <ErrorBox text={err} onRetry={load} />;
  if (!trips) return <Loading />;
  const active = trips.filter((t2) => t2.status !== "delivered");
  const done = trips.filter((t2) => t2.status === "delivered");

  return (
    <div className="grid">
      <Card title="Active trips" right="stops group naturally by market (map comes with Phase 2)">
        {active.length === 0 ? <Empty text="No open trips - new bundles appear here when the operator dispatches" /> : active.map((t2) => (
          <div key={t2.id} className="card" style={{ marginBottom: 12 }}>
            <h2>Trip {t2.id} <Badge tone={t2.status === "picked_up" ? "ok" : "warn"}>{t2.status}</Badge> <span className="muted small">{t2.feeBirr} ETB fee</span></h2>
            <div className="muted small">pickup {t2.pickupZone || "-"} → drop {t2.dropZone || "-"}</div>
            <table style={{ marginTop: 8 }}><tbody>
              {t2.stops.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id}</td>
                  <td>{o.productLabel || o.product} × {o.quantity} {o.unit}</td>
                  <td>{o.totalBirr} ETB</td>
                  <td>{o.buyer && o.buyer.name}</td>
                  <td className="small">{o.market || ""}</td>
                  <td>{o.method === "cash" && <Badge tone="warn">collect {o.totalBirr} ETB cash</Badge>}</td>
                  <td>
                    {t2.status === "dispatched" && (
                      <button className="btn primary" style={{ minHeight: 44 }} onClick={() => confirmStop(me, t2.id, "picked_up", toast, load, onChanged)}>Picked up</button>
                    )}
                    {t2.status === "picked_up" && (
                      <button className="btn primary" style={{ minHeight: 44 }} onClick={() => confirmStop(me, t2.id, "delivered", toast, load, onChanged)}>Delivered</button>
                    )}
                    {["delivered"].includes(o.status) && <Badge tone="ok">done{o.receipt && o.receipt.serial ? " · " + o.receipt.serial : ""}</Badge>}
                  </td>
                </tr>
              ))}
            </tbody></table>
          </div>
        ))}
      </Card>
      <Card title="Completed">
        {done.length === 0 ? <Empty text="Nothing yet" /> : (
          <table><tbody>
            {done.map((t2) => (
              <tr key={t2.id}><td>{t2.id}</td><td>{t2.stops.length} stop(s)</td><td>{t2.feeBirr} ETB</td><td><Badge tone="ok">delivered</Badge></td></tr>
            ))}
          </tbody></table>
        )}
      </Card>
    </div>
  );
}

// Users: search, filter by role, ban/unban, role change (audit-logged upstream).
import React, { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "../ui.jsx";

const ROLES = ["", "buyer", "seller", "driver", "agent", "admin"];

export default function Users({ toast }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");

  const load = () => {
    setErr(""); setRows(null);
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (role) p.set("role", role);
    get("/api/v1/admin/users?" + p.toString(), true)
      .then((r) => setRows(r.users))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, [role]);

  const act = async (path, body, msg) => {
    try { await post("/api/v1/admin/" + path, body); toast(msg); load(); }
    catch (ex) { toast(ex.message); }
  };

  return (
    <Card title="Users">
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <input placeholder="Search name / phone / store" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 280 }} />
        <select value={role} onChange={(e) => setRole(e.target.value)} style={{ maxWidth: 160 }}>
          {ROLES.map((r2) => <option key={r2} value={r2}>{r2 || "all roles"}</option>)}
        </select>
        <button className="btn primary" onClick={load}>Search</button>
      </div>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!err && !rows && <Loading />}
      {!err && rows && rows.length === 0 && <Empty text="No users match" />}
      {!err && rows && rows.length > 0 && (
        <div className="wrap"><table>
          <thead><tr><th>User</th><th>Phone</th><th>Role</th><th>Store</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.name} <span className="muted small">{u.id}</span></td>
                <td>{u.phone || "-"}</td>
                <td><Badge tone="dim">{u.role}</Badge></td>
                <td>{u.storeName || "-"}</td>
                <td>{u.banned ? <Badge tone="err">banned</Badge> : <Badge tone="ok">active</Badge>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn sm" disabled={u.role === "admin"} onClick={() => act("users/" + u.id + "/ban", { banned: !u.banned }, u.banned ? "Unbanned" : "Banned")}>
                    {u.banned ? "Unban" : "Ban"}
                  </button>{" "}
                  <select defaultValue="" style={{ maxWidth: 130, display: "inline-block", padding: "4px 8px" }} onChange={(e) => e.target.value && act("users/" + u.id + "/role", { role: e.target.value }, "Role changed to " + e.target.value)}>
                    <option value="">set role…</option>
                    {["buyer", "seller", "driver", "agent"].map((r2) => <option key={r2} value={r2}>{r2}</option>)}
                  </select>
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

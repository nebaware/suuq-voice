// Products: status tabs + voice-style new listing (AI draft -> confirm) + row actions.
import React, { useEffect, useState } from "react";
import { get, post, patch, fmtBirr } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox, useToast } from "../ui.jsx";

const TABS = ["active", "draft", "paused", "expired"];

export default function Products({ me, toast }) {
  const [tab, setTab] = useState("active");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [creating, setCreating] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [draftBusy, setDraftBusy] = useState(false);
  const [draft, setDraft] = useState(null);
  const [draftErr, setDraftErr] = useState("");

  const load = (t2 = tab) => {
    setErr(""); setRows(null);
    get("/api/v1/seller/listings" + (t2 ? "?status=" + t2 : ""), true)
      .then((r) => setRows(r.listings))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, [tab]);

  // Voice-style creation: use the browser SpeechRecognition when available,
  // otherwise the textarea is the fallback (the API pipeline is identical).
  const recog = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [listening, setListening] = useState(false);
  const dictate = () => {
    if (!recog) return;
    const r = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    r.lang = "am-ET"; r.interimResults = false;
    r.onresult = (e) => setDraftText(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true); r.start();
  };

  const submitDraft = async (e) => {
    e.preventDefault();
    setDraftBusy(true); setDraftErr("");
    try {
      const r = await post("/api/v1/seller/listings", { text: draftText, lang: "am" });
      setDraft(r); // AI proposes; human confirms (the platform rule)
    } catch (ex) {
      setDraftErr(ex.message);
    } finally {
      setDraftBusy(false);
    }
  };

  const confirmDraft = async (id) => {
    try {
      const r = await post("/api/v1/seller/listings/" + id + "/confirm", {});
      const pc = r.priceCheck || {};
      setDraft(null); setDraftText(""); setCreating(false);
      toast("Published. Price check: " + (pc.verdict || "unknown") + (pc.median != null ? " (median " + pc.median + " ETB, trend " + pc.trend + ")" : ""));
      setTab("active"); load("active");
    } catch (ex) { toast("Confirm failed: " + ex.message); }
  };

  const act = async (id, patchBody, msg) => {
    try {
      await patch("/api/v1/seller/listings/" + id, patchBody);
      toast(msg); load();
    } catch (ex) { toast(ex.message); }
  };

  return (
    <div className="grid">
      <Card
        title="New listing"
        right={<button className="btn sm primary" onClick={() => setCreating((v) => !v)}>{creating ? "close" : "+ new"}</button>}
      >
        {creating && (
          <form onSubmit={submitDraft}>
            <div className="banner warn" style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
              <span>Voice-style: say the listing the way you would call a customer.</span>
              {recog && <button type="button" className="btn sm" onClick={dictate}>{listening ? "listening..." : "\uD83D\uDD3A dictate"}</button>}
            </div>
            <textarea rows={2} placeholder="mango 20 kg Ashewa 65 birr" value={draftText} onChange={(e) => setDraftText(e.target.value)} />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn primary" disabled={draftBusy || !draftText.trim()}>{draftBusy ? "extracting..." : "Extract draft"}</button>
            </div>
            {draftErr && <div className="banner err" style={{ marginTop: 8 }}>{draftErr}</div>}
            {draft && (
              <div className="card" style={{ marginTop: 12, background: "var(--brand-soft)", border: 0 }}>
                <h2>AI draft <Badge>v{draft.listing.version || 1}</Badge></h2>
                <table><tbody>
                  <tr><td>Product</td><td>{draft.listing.product}</td></tr>
                  <tr><td>Qty / unit</td><td>{draft.listing.quantity} {draft.listing.unit}</td></tr>
                  <tr><td>Price</td><td>{fmtBirr(draft.listing.price)}</td></tr>
                  <tr><td>Market</td><td>{draft.listing.marketName || draft.listing.market}</td></tr>
                </tbody></table>
                {draft.duplicateOf && <div className="banner warn">Duplicate warning: overlaps listing {draft.duplicateOf}.</div>}
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button type="button" className="btn primary" onClick={() => confirmDraft(draft.listing.id)}>Confirm & publish</button>
                  <button type="button" className="btn" onClick={() => setDraft(null)}>Discard</button>
                </div>
                <div className="muted small" style={{ marginTop: 8 }}>
                  Localized titles are generated for all four languages (en / am / orm / som); the price-check verdict appears on confirm.
                </div>
              </div>
            )}
          </form>
        )}
      </Card>

      <Card title="Products">
        <div className="tabs">
          {TABS.map((x) => (
            <button key={x} className={x === tab ? "on" : ""} onClick={() => setTab(x)}>{x}</button>
          ))}
        </div>
        {err && <ErrorBox text={err} onRetry={() => load()} />}
        {!err && !rows && <Loading />}
        {!err && rows && rows.length === 0 && <Empty text="No listings in this status" />}
        {!err && rows && rows.length > 0 && (
          <div className="wrap"><table>
            <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Market</th><th>v</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>{l.title || l.product} <span className="muted small">#{l.id}</span></td>
                  <td>{fmtBirr(l.price)}</td>
                  <td>{(l.remaining !== undefined ? l.remaining : "-") + "/" + (l.quantity ?? "-")}</td>
                  <td>{l.marketName || l.market || "-"}</td>
                  <td><Badge tone="dim">v{l.version || 1}</Badge></td>
                  <td><Badge tone={tab === "active" ? "ok" : tab === "draft" ? "warn" : "dim"}>{tab}</Badge></td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {l.status === "draft" && <button className="btn sm primary" onClick={() => confirmDraft(l.id)}>Confirm</button>}
                    {l.status === "active" && (
                      <>
                        <button className="btn sm" onClick={() => {
                          const p = window.prompt("New price (ETB)", l.price);
                          if (p) act(l.id, { unitPriceBirr: parseFloat(p) }, "Price updated (version bumped)");
                        }}>Price</button>{" "}
                        <button className="btn sm" onClick={() => act(l.id, { status: "pause" }, "Paused")}>Pause</button>
                      </>
                    )}
                    {l.status === "paused" && <button className="btn sm" onClick={() => act(l.id, { status: "resume" }, "Resumed")}>Resume</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
      {toast}
    </div>
  );
}

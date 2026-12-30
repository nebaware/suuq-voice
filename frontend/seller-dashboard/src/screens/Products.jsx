// Products: status tabs + voice-style new listing (AI draft -> confirm) + row actions.
import React, { useEffect, useState } from "react";
import { get, post, patch, fmtBirr } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";

const TABS = ["active", "draft", "paused", "expired"];
const LANGUAGES = [
  ["en", "🇬🇧 English"],
  ["am", "🇪🇹 አማርኛ"],
  ["orm", "🇪🇹 Afaan Oromoo"],
  ["som", "🇸🇴 Soomaali"],
];
const TAB_LABELS = {
  active: "Active",
  draft: "Drafts — need your confirmation",
  paused: "Paused",
  expired: "Expired",
};

export default function Products({ me, toast }) {
  const [tab, setTab] = useState("active");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [creating, setCreating] = useState(false);
  const [createMode, setCreateMode] = useState("voice");
  const [draftText, setDraftText] = useState("");
  const [formProduct, setFormProduct] = useState("");
  const [formQuantity, setFormQuantity] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formMarket, setFormMarket] = useState("");
  const [categories, setCategories] = useState(null);
  const [markets, setMarkets] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [draft, setDraft] = useState(null);
  const [draftErr, setDraftErr] = useState("");
  const [priceCheck, setPriceCheck] = useState(null);
  const [editing, setEditing] = useState(null);
  const [expiry, setExpiry] = useState(null);
  const [expiryBusy, setExpiryBusy] = useState(false);

  const load = (t2 = tab) => {
    setErr(""); setRows(null);
    get("/api/v1/seller/listings" + (t2 ? "?status=" + t2 : ""), true)
      .then((r) => setRows(r.listings))
      .catch((e) => setErr(e.offline ? "network-failed" : e.message));
  };
  useEffect(load, [tab]);

  useEffect(() => {
    if (!creating || createMode !== "form" || categories) return;
    let cancelled = false;
    setFormLoading(true);
    setFormErr("");
    Promise.all([get("/api/v1/categories"), get("/api/v1/markets")])
      .then(([categoryResponse, marketResponse]) => {
        if (cancelled) return;
        setCategories(categoryResponse.categories);
        setMarkets(marketResponse.markets);
        setFormProduct((current) => current || categoryResponse.categories[0]?.products?.[0]?.code || "");
        setFormMarket((current) => current || marketResponse.markets[0]?.code || "");
      })
      .catch((error) => {
        if (!cancelled) setFormErr(error.offline ? "network-failed" : error.message);
      })
      .finally(() => {
        if (!cancelled) setFormLoading(false);
      });
    return () => { cancelled = true; };
  }, [creating, createMode, categories]);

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
    r.onerror = (e) => {
      setListening(false);
      setDraftErr("Speech input failed: " + e.error);
    };
    setListening(true); r.start();
  };

  const submitVoiceDraft = async (e) => {
    e.preventDefault();
    setCreateBusy(true); setDraftErr("");
    setDraft(null);
    try {
      const r = await post("/api/v1/seller/listings", { text: draftText, lang: "am" });
      setDraft(r); // AI proposes; human confirms (the platform rule)
    } catch (ex) {
      setDraftErr(ex.message);
    } finally {
      setCreateBusy(false);
    }
  };

  const submitFormDraft = async (e) => {
    e.preventDefault();
    setCreateBusy(true); setDraftErr("");
    setDraft(null);
    try {
      const r = await post("/api/v1/seller/listings", {
        product: formProduct,
        quantity: Number(formQuantity),
        unitPriceBirr: Number(formPrice),
        market: formMarket,
      });
      setDraft(r);
    } catch (ex) {
      setDraftErr(ex.message);
    } finally {
      setCreateBusy(false);
    }
  };

  const confirmDraft = async (id, fromComposer = false) => {
    try {
      const r = await post("/api/v1/seller/listings/" + id + "/confirm", {});
      setPriceCheck(r.priceCheck || null);
      if (fromComposer) {
        setDraft(null);
        setDraftText("");
        setFormQuantity("");
        setFormPrice("");
        setCreating(false);
      }
      toast("Published. " + (r.listing.version ? "Version v" + r.listing.version + ". " : "") + "Price check: " + (r.priceCheck?.verdict || "unknown"));
      setTab("active");
    } catch (ex) { toast("Confirm failed: " + ex.message); }
  };

  const act = async (id, patchBody, msg) => {
    try {
      const result = await patch("/api/v1/seller/listings/" + id, patchBody);
      toast(msg + " · version v" + result.listing.version);
      setEditing(null);
      load();
    } catch (ex) { toast(ex.message); }
  };

  const saveExpiry = async (e) => {
    e.preventDefault();
    if (!expiry?.date) return;
    setExpiryBusy(true);
    try {
      const expiresAt = new Date(expiry.date + "T23:59:59.999Z").toISOString();
      const result = await post("/api/v1/seller/listings/" + expiry.id + "/expiry", { expiresAt });
      toast("Best-before date saved · version v" + result.listing.version);
      setExpiry(null);
      load();
    } catch (ex) {
      toast("Could not save best-before date: " + ex.message);
    } finally {
      setExpiryBusy(false);
    }
  };

  return (
    <div className="grid">
      <Card
        title="New listing"
        right={<button className="btn sm primary" onClick={() => { setCreating((v) => !v); setDraft(null); setPriceCheck(null); }}>{creating ? "Close" : "+ new listing"}</button>}
      >
        {creating && (
          <div className="grid">
            <div className="tabs" role="tablist" aria-label="Listing creation mode">
              <button type="button" className={createMode === "voice" ? "on" : ""} onClick={() => { setCreateMode("voice"); setDraft(null); setDraftErr(""); }}>🎙 Voice-style</button>
              <button type="button" className={createMode === "form" ? "on" : ""} onClick={() => { setCreateMode("form"); setDraft(null); setDraftErr(""); }}>Form mode</button>
            </div>

            {createMode === "voice" ? (
              <form className="voice-listing" onSubmit={submitVoiceDraft}>
                <div className="voice-heading">
                  <span className="voice-icon" aria-hidden="true">🎙</span>
                  <div><strong>Say it like you would at the market</strong><div className="muted small">Type or dictate one sentence. We’ll prepare a draft for your review.</div></div>
                  {recog && <button type="button" className="btn sm" onClick={dictate} disabled={listening}>{listening ? "Listening…" : "Dictate"}</button>}
                </div>
                <textarea rows={3} placeholder="mango 20 kg Ashewa 65 birr" value={draftText} onChange={(e) => setDraftText(e.target.value)} />
                {!recog && <div className="muted small">Speech recognition is unavailable in this browser; type your listing here.</div>}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button className="btn primary" disabled={createBusy || !draftText.trim()}>{createBusy ? "Preparing draft…" : "Create AI draft"}</button>
                </div>
              </form>
            ) : (
              <form className="listing-form" onSubmit={submitFormDraft}>
                {formLoading && <Loading text="Loading products and markets" />}
                {formErr && <ErrorBox text={formErr} onRetry={() => { setCategories(null); setMarkets(null); }} />}
                {!formLoading && !formErr && categories && (
                  <>
                    <label className="field"><span>Product</span>
                      <select value={formProduct} onChange={(e) => setFormProduct(e.target.value)} required>
                        {categories.map((category) => (
                          <optgroup key={category.code} label={category.name.en}>
                            {(category.products || []).map((product) => <option key={product.code} value={product.code}>{product.name.en} ({product.code})</option>)}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                    <div className="grid two">
                      <label className="field"><span>Quantity</span><input type="number" min="1" step="1" required value={formQuantity} onChange={(e) => setFormQuantity(e.target.value)} /></label>
                      <label className="field"><span>Unit price (ETB)</span><input type="number" min="0.01" step="0.01" required value={formPrice} onChange={(e) => setFormPrice(e.target.value)} /></label>
                    </div>
                    <label className="field"><span>Market</span>
                      <select value={formMarket} onChange={(e) => setFormMarket(e.target.value)} required>
                        {(markets || []).map((market) => <option key={market.code} value={market.code}>{market.name.en}</option>)}
                      </select>
                    </label>
                    <button className="btn primary" disabled={createBusy || !formProduct || !formMarket}>{createBusy ? "Preparing draft…" : "Create form draft"}</button>
                  </>
                )}
              </form>
            )}

            {draftErr && <div className="banner err" style={{ marginTop: 8 }}>{draftErr}</div>}
            {draft && (
              <div className="card" style={{ marginTop: 12, background: "var(--brand-soft)", border: 0 }}>
                <h2>{draft.mode === "ai-draft" ? "AI listing draft" : "Listing draft"} <Badge>v{draft.listing.version || 1}</Badge></h2>
                <table><tbody>
                  <tr><td>Product</td><td>{draft.listing.product}</td></tr>
                  <tr><td>Qty / unit</td><td>{draft.listing.quantity} {draft.listing.unit}</td></tr>
                  <tr><td>Price</td><td>{fmtBirr(draft.listing.price)}</td></tr>
                  <tr><td>Market</td><td>{draft.listing.marketName || draft.listing.market}</td></tr>
                </tbody></table>
                {draft.duplicateOf && <div className="banner warn">Possible duplicate: overlaps your listing {draft.duplicateOf}. Review before publishing.</div>}
                <h3>Generated titles</h3>
                <div className="localized-titles">
                  {LANGUAGES.map(([lang, label]) => <div key={lang}><span className="muted small">{label}</span><div>{draft.listing.titles?.[lang] || "—"}</div></div>)}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button type="button" className="btn primary" disabled={createBusy} onClick={() => confirmDraft(draft.listing.id, true)}>Confirm & publish</button>
                  <button type="button" className="btn" onClick={() => setDraft(null)}>Discard</button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {priceCheck && (
        <Card title="Price check after publishing">
          <div className="price-check">
            <Badge tone={priceCheck.verdict?.includes("above") || priceCheck.verdict?.includes("below") ? "warn" : "ok"}>
              {String(priceCheck.verdict || "unknown").replace(/_/g, " ")}
            </Badge>
            {priceCheck.median != null && <span>Market median: {fmtBirr(priceCheck.median)}</span>}
            {priceCheck.trend && <span className="muted small">Trend: {priceCheck.trend}</span>}
            {priceCheck.suggestedBand && <span className="muted small">Typical range: {fmtBirr(priceCheck.suggestedBand[0])}–{fmtBirr(priceCheck.suggestedBand[1])}</span>}
            {priceCheck.reason && <span className="muted small">{priceCheck.reason}</span>}
          </div>
        </Card>
      )}

      <Card title="Products">
        <div className="tabs">
          {TABS.map((x) => (
            <button key={x} className={x === tab ? "on" : ""} onClick={() => { setTab(x); setEditing(null); setExpiry(null); }}>{TAB_LABELS[x]}</button>
          ))}
        </div>
        {err && <ErrorBox text={err} onRetry={() => load()} />}
        {!err && !rows && <Loading />}
        {!err && rows && rows.length === 0 && <Empty text="No listings in this status" />}
        {!err && rows && rows.length > 0 && (
          <div className="wrap"><table>
            <thead><tr><th>Product</th><th>Price</th><th>Stock (sold / total)</th><th>Market</th><th>Version</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>{l.title || l.product} <span className="muted small">#{l.id}</span></td>
                  <td>{fmtBirr(l.price)}</td>
                  <td>{l.soldQty || 0} / {l.quantity} sold · {l.remaining} left</td>
                  <td>{l.marketName || l.market || "-"}</td>
                  <td><Badge tone="dim">v{l.version || 1}</Badge></td>
                  <td><Badge tone={tab === "active" ? "ok" : tab === "draft" ? "warn" : "dim"}>{tab}</Badge></td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {tab === "draft" && <button className="btn sm primary" onClick={() => confirmDraft(l.id)}>Confirm & publish</button>}
                    {(tab === "active" || tab === "paused") && (
                      <div className="product-actions">
                        {editing?.id === l.id ? (
                          <form onSubmit={(e) => { e.preventDefault(); act(l.id, { unitPriceBirr: Number(editing.price), quantity: Number(editing.quantity) }, "Price and stock updated"); }}>
                            <label className="small">Price <input type="number" min="0.01" step="0.01" required value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} /></label>
                            <label className="small">Total stock <input type="number" min={l.soldQty || 0} step="1" required value={editing.quantity} onChange={(e) => setEditing({ ...editing, quantity: e.target.value })} /></label>
                            <button className="btn sm primary">Save</button>{" "}
                            <button type="button" className="btn sm" onClick={() => setEditing(null)}>Cancel</button>
                          </form>
                        ) : (
                          <button className="btn sm" onClick={() => setEditing({ id: l.id, price: String(l.price), quantity: String(l.quantity) })}>Edit price / stock</button>
                        )}
                        {tab === "active" && <button className="btn sm" onClick={() => act(l.id, { status: "pause" }, "Paused")}>Pause</button>}
                        {tab === "paused" && <button className="btn sm" onClick={() => act(l.id, { status: "resume" }, "Resumed")}>Resume</button>}
                        {tab === "active" && l.category === "produce" && (
                          expiry?.id === l.id ? (
                            <form onSubmit={saveExpiry} className="expiry-form">
                              <label className="small">Best-before <input type="date" required min={new Date().toISOString().slice(0, 10)} value={expiry.date} onChange={(e) => setExpiry({ ...expiry, date: e.target.value })} /></label>
                              <button className="btn sm" disabled={expiryBusy}>{expiryBusy ? "Saving…" : "Save date"}</button>
                              <button type="button" className="btn sm" onClick={() => setExpiry(null)}>Cancel</button>
                            </form>
                          ) : <button className="btn sm" onClick={() => setExpiry({ id: l.id, date: l.expiresAt?.slice(0, 10) || "" })}>Best-before</button>
                        )}
                      </div>
                    )}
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

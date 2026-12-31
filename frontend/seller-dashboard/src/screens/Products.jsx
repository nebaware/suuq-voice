// Products: status tabs + voice-style new listing (AI draft -> confirm) + row actions.
import React, { useEffect, useState } from "react";
import { get, post, patch, fmtBirr } from "../api.js";
import { Card, Badge, Loading, Empty, ErrorBox } from "../ui.jsx";
import { translateError, translateMarket, translateProduct, translateTrend, translateVerdict, useLang } from "../i18n.js";

const TABS = ["active", "draft", "paused", "expired"];
const LANGUAGES = [
  ["en", "🇬🇧 English"],
  ["am", "🇪🇹 አማርኛ"],
  ["orm", "🇪🇹 Afaan Oromoo"],
  ["som", "🇸🇴 Soomaali"],
];
const TAB_KEYS = {
  active: "tabActive",
  draft: "tabDraft",
  paused: "tabPaused",
  expired: "tabExpired",
};

export default function Products({ me, toast }) {
  const { t, lang } = useLang();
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
    r.lang = ({ en: "en-ET", am: "am-ET", orm: "om-ET", som: "so-SO" })[lang] || "en-ET";
    r.interimResults = false;
    r.onresult = (e) => setDraftText(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      setDraftErr(t("speechInputFailed", { error: e.error }));
    };
    setListening(true); r.start();
  };

  const submitVoiceDraft = async (e) => {
    e.preventDefault();
    setCreateBusy(true); setDraftErr("");
    setDraft(null);
    try {
      const r = await post("/api/v1/seller/listings", { text: draftText, lang });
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
      toast(t("published", {
        version: r.listing.version || 1,
        verdict: translateVerdict(r.priceCheck?.verdict, lang),
      }));
      setTab("active");
    } catch (ex) { toast(t("confirmFailed", { error: translateError(ex.message, lang) })); }
  };

  const act = async (id, patchBody, msg) => {
    try {
      const result = await patch("/api/v1/seller/listings/" + id, patchBody);
      toast(t("updatedVersion", { action: msg, version: result.listing.version }));
      setEditing(null);
      load();
    } catch (ex) { toast(translateError(ex.message, lang)); }
  };

  const saveExpiry = async (e) => {
    e.preventDefault();
    if (!expiry?.date) return;
    setExpiryBusy(true);
    try {
      const expiresAt = new Date(expiry.date + "T23:59:59.999Z").toISOString();
      const result = await post("/api/v1/seller/listings/" + expiry.id + "/expiry", { expiresAt });
      toast(t("bestBeforeSaved", { version: result.listing.version }));
      setExpiry(null);
      load();
    } catch (ex) {
      toast(t("saveBestBeforeFailed", { error: translateError(ex.message, lang) }));
    } finally {
      setExpiryBusy(false);
    }
  };

  return (
    <div className="grid">
      <Card
        title={t("newListing")}
        right={<button className="btn sm primary" onClick={() => { setCreating((v) => !v); setDraft(null); setPriceCheck(null); }}>{creating ? t("close") : "+ " + t("newListing")}</button>}
      >
        {creating && (
          <div className="grid">
            <div className="tabs" role="tablist" aria-label={t("listingCreationMode")}>
              <button type="button" className={createMode === "voice" ? "on" : ""} onClick={() => { setCreateMode("voice"); setDraft(null); setDraftErr(""); }}>🎙 {t("voiceMode")}</button>
              <button type="button" className={createMode === "form" ? "on" : ""} onClick={() => { setCreateMode("form"); setDraft(null); setDraftErr(""); }}>{t("formMode")}</button>
            </div>

            {createMode === "voice" ? (
              <form className="voice-listing" onSubmit={submitVoiceDraft}>
                <div className="voice-heading">
                  <span className="voice-icon" aria-hidden="true">🎙</span>
                  <div><strong>{t("sayAtMarket")}</strong><div className="muted small">{t("typeOrDictate")}</div></div>
                  {recog && <button type="button" className="btn sm" onClick={dictate} disabled={listening}>{listening ? t("listening") : t("dictate")}</button>}
                </div>
                <textarea rows={3} placeholder={t("exampleListing")} value={draftText} onChange={(e) => setDraftText(e.target.value)} />
                {!recog && <div className="muted small">{t("speechUnavailable")}</div>}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button className="btn primary" disabled={createBusy || !draftText.trim()}>{createBusy ? t("preparingDraft") : t("createAiDraft")}</button>
                </div>
              </form>
            ) : (
              <form className="listing-form" onSubmit={submitFormDraft}>
                {formLoading && <Loading text={t("loadingProductsMarkets")} />}
                {formErr && <ErrorBox text={formErr} onRetry={() => { setCategories(null); setMarkets(null); }} />}
                {!formLoading && !formErr && categories && (
                  <>
                    <label className="field"><span>{t("product")}</span>
                      <select value={formProduct} onChange={(e) => setFormProduct(e.target.value)} required>
                        {categories.map((category) => (
                          <optgroup key={category.code} label={category.name[lang] || category.name.en}>
                            {(category.products || []).map((product) => <option key={product.code} value={product.code}>{product.name[lang] || product.name.en} ({product.code})</option>)}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                    <div className="grid two">
                      <label className="field"><span>{t("quantity")}</span><input type="number" min="1" step="1" required value={formQuantity} onChange={(e) => setFormQuantity(e.target.value)} /></label>
                      <label className="field"><span>{t("unitPrice")}</span><input type="number" min="0.01" step="0.01" required value={formPrice} onChange={(e) => setFormPrice(e.target.value)} /></label>
                    </div>
                    <label className="field"><span>{t("market")}</span>
                      <select value={formMarket} onChange={(e) => setFormMarket(e.target.value)} required>
                        {(markets || []).map((market) => <option key={market.code} value={market.code}>{market.name[lang] || market.name.en}</option>)}
                      </select>
                    </label>
                    <button className="btn primary" disabled={createBusy || !formProduct || !formMarket}>{createBusy ? t("preparingDraft") : t("createFormDraft")}</button>
                  </>
                )}
              </form>
            )}

            {draftErr && <div className="banner err" style={{ marginTop: 8 }}>{translateError(draftErr, lang)}</div>}
            {draft && (
              <div className="card" style={{ marginTop: 12, background: "var(--brand-soft)", border: 0 }}>
                <h2>{draft.mode === "ai-draft" ? t("aiListingDraft") : t("listingDraft")} <Badge>v{draft.listing.version || 1}</Badge></h2>
                <table><tbody>
                  <tr><td>{t("product")}</td><td>{translateProduct(draft.listing.product, lang)}</td></tr>
                  <tr><td>{t("qtyUnit")}</td><td>{draft.listing.quantity} {draft.listing.unit}</td></tr>
                  <tr><td>{t("price")}</td><td>{fmtBirr(draft.listing.price, lang)}</td></tr>
                  <tr><td>{t("market")}</td><td>{translateMarket(draft.listing.market, lang)}</td></tr>
                </tbody></table>
                {draft.duplicateOf && <div className="banner warn">{t("possibleDuplicate", { id: draft.duplicateOf })}</div>}
                <h3>{t("generatedTitles")}</h3>
                <div className="localized-titles">
                  {LANGUAGES.map(([lang, label]) => <div key={lang}><span className="muted small">{label}</span><div>{draft.listing.titles?.[lang] || "—"}</div></div>)}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button type="button" className="btn primary" disabled={createBusy} onClick={() => confirmDraft(draft.listing.id, true)}>{t("confirmPublish")}</button>
                  <button type="button" className="btn" onClick={() => setDraft(null)}>{t("discard")}</button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {priceCheck && (
        <Card title={t("priceCheckAfterPublish")}>
          <div className="price-check">
            <Badge tone={priceCheck.verdict?.includes("above") || priceCheck.verdict?.includes("below") ? "warn" : "ok"}>
              {translateVerdict(priceCheck.verdict, lang)}
            </Badge>
            {priceCheck.median != null && <span>{t("marketMedian", { amount: fmtBirr(priceCheck.median, lang) })}</span>}
            {priceCheck.trend && <span className="muted small">{t("priceTrend", { trend: translateTrend(priceCheck.trend, lang) })}</span>}
            {priceCheck.suggestedBand && <span className="muted small">{t("discardRange", { low: fmtBirr(priceCheck.suggestedBand[0], lang), high: fmtBirr(priceCheck.suggestedBand[1], lang) })}</span>}
          </div>
        </Card>
      )}

      <Card title={t("products")}>
        <div className="tabs">
          {TABS.map((x) => (
            <button key={x} className={x === tab ? "on" : ""} onClick={() => { setTab(x); setEditing(null); setExpiry(null); }}>{t(TAB_KEYS[x])}</button>
          ))}
        </div>
        {err && <ErrorBox text={err} onRetry={() => load()} />}
        {!err && !rows && <Loading />}
        {!err && rows && rows.length === 0 && <Empty text={t("noListings")} />}
        {!err && rows && rows.length > 0 && (
          <div className="wrap"><table>
            <thead><tr><th>{t("product")}</th><th>{t("price")}</th><th>{t("stockSoldTotal")}</th><th>{t("market")}</th><th>{t("version")}</th><th>{t("status")}</th><th>{t("actions")}</th></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>{l.titles?.[lang] || translateProduct(l.product, lang) || l.title} <span className="muted small">#{l.id}</span></td>
                  <td>{fmtBirr(l.price, lang)}</td>
                  <td>{t("stockNumbers", { sold: l.soldQty || 0, total: l.quantity, remaining: l.remaining })}</td>
                  <td>{translateMarket(l.market, lang)}</td>
                  <td><Badge tone="dim">v{l.version || 1}</Badge></td>
                  <td><Badge tone={tab === "active" ? "ok" : tab === "draft" ? "warn" : "dim"}>{t(TAB_KEYS[tab])}</Badge></td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {tab === "draft" && <button className="btn sm primary" onClick={() => confirmDraft(l.id)}>{t("confirmPublish")}</button>}
                    {(tab === "active" || tab === "paused") && (
                      <div className="product-actions">
                        {editing?.id === l.id ? (
                          <form onSubmit={(e) => { e.preventDefault(); act(l.id, { unitPriceBirr: Number(editing.price), quantity: Number(editing.quantity) }, t("priceStockUpdated")); }}>
                            <label className="small">{t("price")} <input type="number" min="0.01" step="0.01" required value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} /></label>
                            <label className="small">{t("totalStock")} <input type="number" min={l.soldQty || 0} step="1" required value={editing.quantity} onChange={(e) => setEditing({ ...editing, quantity: e.target.value })} /></label>
                            <button className="btn sm primary">{t("save")}</button>{" "}
                            <button type="button" className="btn sm" onClick={() => setEditing(null)}>{t("cancel")}</button>
                          </form>
                        ) : (
                          <button className="btn sm" onClick={() => setEditing({ id: l.id, price: String(l.price), quantity: String(l.quantity) })}>{t("editPriceStock")}</button>
                        )}
                        {tab === "active" && <button className="btn sm" onClick={() => act(l.id, { status: "pause" }, t("pausedSuccess"))}>{t("pause")}</button>}
                        {tab === "paused" && <button className="btn sm" onClick={() => act(l.id, { status: "resume" }, t("resumedSuccess"))}>{t("resume")}</button>}
                        {tab === "active" && l.category === "produce" && (
                          expiry?.id === l.id ? (
                            <form onSubmit={saveExpiry} className="expiry-form">
                              <label className="small">{t("bestBefore")} <input type="date" required min={new Date().toISOString().slice(0, 10)} value={expiry.date} onChange={(e) => setExpiry({ ...expiry, date: e.target.value })} /></label>
                              <button className="btn sm" disabled={expiryBusy}>{expiryBusy ? t("saving") : t("saveDate")}</button>
                              <button type="button" className="btn sm" onClick={() => setExpiry(null)}>{t("cancel")}</button>
                            </form>
                          ) : <button className="btn sm" onClick={() => setExpiry({ id: l.id, date: l.expiresAt?.slice(0, 10) || "" })}>{t("bestBefore")}</button>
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

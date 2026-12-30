import React, { useEffect, useState } from "react";
import { get, patch } from "../api.js";
import { Card, Badge, Loading, ErrorBox } from "../ui.jsx";

const TRUST_FACTORS = [
  ["rating", "Reviews and ratings", "Up to 40 points"],
  ["trades", "Completed trades", "Up to 30 points"],
  ["verification", "Seller verification", "Up to 15 points"],
  ["disputes", "Dispute-free record", "Up to 15 points"],
];

const LANGUAGES = [
  ["en", "English"],
  ["am", "አማርኛ"],
  ["orm", "Afaan Oromoo"],
  ["som", "Soomaali"],
];

export default function Profile({ me, onUserUpdated, setLang }) {
  const [profile, setProfile] = useState(null);
  const [seller, setSeller] = useState(null);
  const [markets, setMarkets] = useState([]);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = () => {
    setErr("");
    setProfile(null);
    Promise.all([
      get("/api/v1/auth/me", true),
      get("/api/v1/sellers/" + encodeURIComponent(me.id) + "?lang=" + encodeURIComponent(me.lang || "en")),
      get("/api/v1/markets"),
    ])
      .then(([meResponse, sellerResponse, marketResponse]) => {
        setProfile(meResponse.user);
        setSeller(sellerResponse.seller);
        setMarkets(marketResponse.markets);
      })
      .catch((error) => setErr(error.offline ? "network-failed" : error.message));
  };
  useEffect(load, [me.id]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setErr("");
    try {
      const response = await patch("/api/v1/auth/me", {
        name: profile.name,
        storeName: profile.storeName,
        lang: profile.lang,
        market: profile.market,
      });
      setProfile(response.user);
      onUserUpdated(response.user);
      setLang(response.user.lang || "en");
      setSaved(true);
      try {
        const refreshed = await get(
          "/api/v1/sellers/" + encodeURIComponent(response.user.id) + "?lang=" + encodeURIComponent(response.user.lang || "en")
        );
        setSeller(refreshed.seller);
      } catch (error) {
        setErr("Profile saved, but seller details could not be refreshed: " + (error.offline ? "network-failed" : error.message));
      }
    } catch (error) {
      setErr(error.offline ? "network-failed" : error.message);
    } finally {
      setSaving(false);
    }
  };

  if (err && !profile) return <ErrorBox text={err} onRetry={load} />;
  if (!profile || !seller) return <Loading />;

  const badges = seller.badges || [];
  const breakdown = seller.trustBreakdown || {};
  const plan = seller.plan || "free";

  return (
    <div className="grid two">
      <Card title="My store">
        <form onSubmit={saveProfile}>
          {profile.role === "seller" && (
            <label className="field"><span>Store name</span>
              <input required minLength={2} value={profile.storeName || ""} onChange={(event) => setProfile({ ...profile, storeName: event.target.value })} />
            </label>
          )}
          <label className="field"><span>Owner name</span>
            <input required minLength={2} value={profile.name || ""} onChange={(event) => setProfile({ ...profile, name: event.target.value })} />
          </label>
          <div className="field">
            <span className="small muted">Phone</span>
            <div>{profile.phone || "-"}</div>
          </div>
          <label className="field"><span>Preferred language</span>
            <select value={profile.lang || "en"} onChange={(event) => setProfile({ ...profile, lang: event.target.value })}>
              {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select>
          </label>
          <label className="field"><span>Market</span>
            <select value={profile.market || ""} onChange={(event) => setProfile({ ...profile, market: event.target.value })} required>
              <option value="" disabled>Select a market</option>
              {markets.map((market) => <option key={market.code} value={market.code}>{market.name[profile.lang] || market.name.en}</option>)}
            </select>
          </label>
          {err && <ErrorBox text={err} />}
          {saved && <div className="banner ok">Profile saved.</div>}
          <button className="btn primary" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
        </form>
      </Card>

      <div className="grid">
        <Card title="Trust score" right={<span>{seller.trustScore ?? "-"} / 100</span>}>
          {badges.length > 0 ? (
            <div className="badge-row">
              {badges.map((badge) => <span key={badge.code} title={badge.hint}><Badge tone="ok">{badge.code === "verified" ? "✓ " : ""}{badge.label}</Badge></span>)}
            </div>
          ) : <p className="muted small">Earn badges through verified details, positive reviews, and successful trades.</p>}
          <div className="trust-factors">
            {TRUST_FACTORS.map(([code, label, points]) => {
              const progress = Math.round(Math.max(0, Math.min(1, breakdown[code] || 0)) * 100);
              return (
                <div key={code}>
                  <div className="trust-factor-label"><span>{label}</span><span className="muted small">{points} · {progress}%</span></div>
                  <div className="track"><span className="fill" style={{ width: progress + "%" }} /></div>
                </div>
              );
            })}
          </div>
          <p className="muted small">More positive reviews and completed trades, operator verification, and resolving disputes help build trust.</p>
        </Card>

        <Card title="Seller plan">
          <div className="plan-card">
            <Badge tone={plan === "boost" ? "ok" : "dim"}>{plan === "boost" ? "Boost plan" : "Free plan"}</Badge>
            <p>{plan === "boost" ? "Your store currently has boosted visibility." : "Your store is on the free plan."}</p>
            <p className="muted small">To change plans, contact the operator. Plan billing and checkout are not available here.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

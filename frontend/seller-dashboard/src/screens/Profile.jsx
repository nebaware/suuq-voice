import React, { useEffect, useState } from "react";
import { get, patch } from "../api.js";
import { Card, Badge, Loading, ErrorBox } from "../ui.jsx";
import { LANGS, translateBadge, translateMarket, useLang } from "../i18n.js";

export default function Profile({ me, onUserUpdated, setLang }) {
  const { t, lang } = useLang();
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
        setErr(t("profileRefreshFailed", { error: error.offline ? t("errorNetwork") : error.message }));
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
      <Card title={t("myStore")}>
        <form onSubmit={saveProfile}>
          {profile.role === "seller" && (
            <label className="field"><span>{t("storeName")}</span>
              <input required minLength={2} value={profile.storeName || ""} onChange={(event) => setProfile({ ...profile, storeName: event.target.value })} />
            </label>
          )}
          <label className="field"><span>{t("ownerName")}</span>
            <input required minLength={2} value={profile.name || ""} onChange={(event) => setProfile({ ...profile, name: event.target.value })} />
          </label>
          <div className="field">
            <span className="small muted">{t("phone")}</span>
            <div>{profile.phone || "-"}</div>
          </div>
          <label className="field"><span>{t("preferredLanguage")}</span>
            <select value={profile.lang || "en"} onChange={(event) => setProfile({ ...profile, lang: event.target.value })}>
              {LANGS.map(({ code, native }) => <option key={code} value={code}>{native}</option>)}
            </select>
          </label>
          <label className="field"><span>{t("market")}</span>
            <select value={profile.market || ""} onChange={(event) => setProfile({ ...profile, market: event.target.value })} required>
              <option value="" disabled>{t("selectMarket")}</option>
              {markets.map((market) => <option key={market.code} value={market.code}>{market.name[profile.lang] || translateMarket(market.code, profile.lang)}</option>)}
            </select>
          </label>
          {err && <ErrorBox text={err} />}
          {saved && <div className="banner ok">{t("profileSaved")}</div>}
          <button className="btn primary" disabled={saving}>{saving ? t("saving") : t("saveProfile")}</button>
        </form>
      </Card>

      <div className="grid">
        <Card title={t("trustBreakdown")} right={<span>{seller.trustScore ?? "-"} / 100</span>}>
          {badges.length > 0 ? (
            <div className="badge-row">
              {badges.map((badge) => <span key={badge.code} title={translateBadge(badge.code, lang)}><Badge tone="ok">{badge.code === "verified" ? "✓ " : ""}{translateBadge(badge.code, lang)}</Badge></span>)}
            </div>
          ) : <p className="muted small">{t("earnBadgesProfile")}</p>}
          <div className="trust-factors">
            {[
              ["rating", "reviewsRatings", 40],
              ["trades", "completedTrades", 30],
              ["verification", "sellerVerification", 15],
              ["disputes", "disputeFree", 15],
            ].map(([code, labelKey, points]) => {
              const progress = Math.round(Math.max(0, Math.min(1, breakdown[code] || 0)) * 100);
              return (
                <div key={code}>
                  <div className="trust-factor-label"><span>{t(labelKey)}</span><span className="muted small">{t("upToPoints", { count: points })} · {progress}%</span></div>
                  <div className="track"><span className="fill" style={{ width: progress + "%" }} /></div>
                </div>
              );
            })}
          </div>
          <p className="muted small">{t("trustRaises")}</p>
        </Card>

        <Card title={t("plan")}>
          <div className="plan-card">
            <Badge tone={plan === "boost" ? "ok" : "dim"}>{plan === "boost" ? t("boostPlan") : t("freePlan")}</Badge>
            <p>{plan === "boost" ? t("boostPlanDescription") : t("freePlanDescription")}</p>
            <p className="muted small">{t("contactUpgrade")}</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

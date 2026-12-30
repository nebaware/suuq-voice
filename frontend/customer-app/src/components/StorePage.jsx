import { useEffect, useState } from "react";
import { get } from "../api.js";
import { useApp } from "../store.jsx";
import { fmtDate, stars } from "../format.js";
import { ErrorBox, Loading } from "./States.jsx";
import { ProductCard } from "./ProductCard.jsx";
import { BadgeList } from "./BadgeList.jsx";
import styles from "./ProductDetail.module.css";

// Seller profile /store/:id - the public trust page for a stall.
export function StorePage({ id }) {
  const { t, lang } = useApp();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setErr(null);
    setData(null);
    get("/api/v1/sellers/" + encodeURIComponent(id) + "?lang=" + lang)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setErr(e));
    return () => {
      alive = false;
    };
  }, [id, lang, tick]);

  if (err) return <ErrorBox onRetry={() => setTick((x) => x + 1)} />;
  if (!data) return <Loading />;
  const s = data.seller;

  return (
    <div>
      <div className="card">
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
          <h1 style={{ margin: 0 }}>{s.name}</h1>
          {s.verified && <span className="chip chipGood">✓ {t("verified")}</span>}
          {s.marketName && <span className="chip chipGhost">{s.marketName}</span>}
          {s.plan === "boost" && <span className="chip chipWarn">{t("badge_boosted")}</span>}
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", margin: "10px 0 4px", color: "var(--muted)", fontSize: "0.9rem" }}>
          {s.rating !== null && <span style={{ color: "#b45309", fontWeight: 700 }}>{stars(s.rating)} ({s.ratingCount})</span>}
          <span>
            <strong style={{ color: "var(--text)" }}>{s.tradesCompleted}</strong> {t("trades")}
          </span>
          <span>
            {t("trustScore")} <strong style={{ color: "var(--purple-deep)" }}>{s.trustScore}/100</strong>
          </span>
          <span>
            {t("listedOn")} {fmtDate(s.memberSince, lang)}
          </span>
        </div>
        <div className={styles.trustBar} style={{ maxWidth: 340 }}>
          <div style={{ width: (s.trustScore || 0) + "%" }} />
        </div>
        <BadgeList badges={s.badges || []} />
      </div>

      <div className="sectionHead">
        <h2>{t("navBrowse")}</h2>
      </div>
      {s.listings && s.listings.length ? (
        <div className="productGrid">
          {s.listings.map((c) => (
            <ProductCard key={c.id} card={c} />
          ))}
        </div>
      ) : (
        <p style={{ color: "var(--muted)" }}>{t("noResults")}</p>
      )}

      {data.reviews && data.reviews.length > 0 && (
        <>
          <div className="sectionHead">
            <h2>{t("reviewsTitle")}</h2>
          </div>
          <div className="card">
            <ul className={styles.reviewList}>
              {data.reviews.map((r, i) => (
                <li key={i}>
                  <div>
                    <strong>{r.authorName}</strong> <span style={{ color: "#b45309" }}>{stars(r.rating)}</span>
                  </div>
                  {r.comment && <p style={{ margin: "2px 0 0", color: "var(--muted)", fontSize: "0.85rem" }}>{r.comment}</p>}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

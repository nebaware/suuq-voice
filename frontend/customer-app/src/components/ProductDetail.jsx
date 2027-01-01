import { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { fmtETB, fmtDate, stars, categoryIcon } from "../format.js";
import { ErrorBox, Loading, SkeletonGrid } from "./States.jsx";
import { ProductCard } from "./ProductCard.jsx";
import { Sparkline } from "./Sparkline.jsx";
import { BadgeList } from "./BadgeList.jsx";
import { ShareModal } from "./ShareModal.jsx";
import { WishlistButton } from "./WishlistButton.jsx";
import styles from "./ProductDetail.module.css";

export function ProductDetail({ id }) {
  const { t, lang, user, addToCart, notify } = useApp();
  const [data, setData] = useState(null);
  const [sellerFull, setSellerFull] = useState(null);
  const [priceStats, setPriceStats] = useState(null);
  const [err, setErr] = useState(null);
  const [qty, setQty] = useState(1);
  const [tick, setTick] = useState(0);
  const [showShareModal, setShowShareModal] = useState(false);

  useEffect(() => {
    let alive = true;
    setErr(null);
    setData(null);
    setSellerFull(null);
    setPriceStats(null);
    setQty(1);
    get("/api/v1/products/" + encodeURIComponent(id) + "?lang=" + lang)
      .then((d) => {
        if (!alive) return;
        setData(d);
        get("/api/v1/sellers/" + d.product.seller.id + "?lang=" + lang)
          .then((s) => alive && setSellerFull(s))
          .catch(() => {});
        if (d.product.market && d.product.product) {
          get("/api/price-history?market=" + d.product.market + "&product=" + d.product.product)
            .then((p) => alive && setPriceStats(p.stats))
            .catch(() => {});
        }
      })
      .catch((e) => alive && setErr(e));
    return () => {
      alive = false;
    };
  }, [id, lang, tick]);

  if (err) return <ErrorBox onRetry={() => setTick((x) => x + 1)} />;
  if (!data) return <Loading />;

  const p = data.product;
  const out = p.remaining === 0;

  const reserve = () => {
    addToCart(p, qty);
    notify(t("addedToCart") + " · " + t("viewCart"));
  };

  const alertMe = async () => {
    try {
      await post("/api/v1/alerts", { product: p.product, market: p.market }, true);
      notify(t("alertOk"));
    } catch (e) {
      if (e.status === 401) navigate("/login?next=/product/" + id);
      else notify(e.message, "warn");
    }
  };

  return (
    <div className={styles.layout}>
      <div className="card" style={{ flex: "1 1 420px" }}>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-start" }}>
          <div className={styles.thumb}>{categoryIcon(p.category)}</div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ marginBottom: 6 }}>{p.title}</h1>
            <div className={styles.priceRow}>
              <strong className={styles.price}>{fmtETB(p.price, lang)}</strong>
              <span style={{ color: "var(--muted)" }}>
                {t("per")} {p.unit}
              </span>
              <span className="chip chipGhost">{p.marketName || p.market}</span>
              {p.aiProvenance && <span className="chip chipGhost">🎙 {t("aiGenerated")}</span>}
              <button 
                className="chip chipGhost" 
                onClick={() => setShowShareModal(true)}
                style={{ cursor: 'pointer' }}
              >
                📤 {t("share")}
              </button>
            </div>
            <p style={{ color: "var(--muted)", fontSize: "0.88rem", margin: "8px 0" }}>
              {t("listedOn")} {fmtDate(p.createdAt, lang)}
              {p.remaining !== null && p.remaining !== undefined && ` · ${p.remaining} ${p.unit} ${t("kgLeft")}`}
            </p>

            {out ? (
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span className="chip chipBad">{t("outOfStock")}</span>
                <button className="btn btnAmber" onClick={alertMe}>
                  🔔 {t("alertMe")}
                </button>
              </div>
            ) : (
              <div className={styles.reserveRow}>
                <div className={styles.stepper}>
                  <button onClick={() => setQty((n) => Math.max(1, n - 1))}>−</button>
                  <span>{qty}</span>
                  <button onClick={() => setQty((n) => Math.min(Math.max(1, p.remaining || 1), n + 1))}>+</button>
                </div>
                <button className="btn" onClick={reserve}>
                  {t("reserve")} · {fmtETB(p.price * qty, lang)}
                </button>
                <WishlistButton productId={p.id} />
              </div>
            )}
            {!user && (
              <p style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: 8 }}>{t("loginRequired")}</p>
            )}
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <h2 style={{ fontSize: "1rem" }}>{t("priceHistory")}</h2>
          {!priceStats || priceStats.n === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{t("noPriceData")}</p>
          ) : (
            <Sparkline stats={priceStats} lang={lang} />
          )}
        </div>
      </div>

      <div className={styles.sideCol}>
        <div className="card">
          <h2 style={{ fontSize: "1rem" }}>{t("sellerCardTitle")}</h2>
          <a
            href={"/store/" + p.seller.id}
            onClick={(e) => {
              e.preventDefault();
              navigate("/store/" + p.seller.id + "?lang=" + lang);
            }}
            style={{ fontWeight: 700, fontSize: "1.05rem" }}
          >
            {p.seller.name}
          </a>
          <div className={styles.ratingRow}>
            {p.seller.rating !== null && p.seller.rating !== undefined ? (
              <span style={{ color: "#b45309", fontWeight: 700 }}>{stars(p.seller.rating)}</span>
            ) : null}
            {p.seller.verified && <span className="chip chipGood">✓ {t("verified")}</span>}
          </div>
          {sellerFull && sellerFull.seller && (
            <>
              <div className={styles.trustRow}>
                <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{t("trustScore")}</span>
                <strong>{sellerFull.seller.trustScore}/100</strong>
              </div>
              <div className={styles.trustBar}>
                <div style={{ width: (sellerFull.seller.trustScore || 0) + "%" }} />
              </div>
              <p style={{ color: "var(--muted)", fontSize: "0.8rem", margin: "6px 0 0" }}>
                {sellerFull.seller.tradesCompleted} {t("trades")}
              </p>
              <BadgeList badges={sellerFull.seller.badges || []} />
            </>
          )}
        </div>

        {sellerFull && sellerFull.reviews && sellerFull.reviews.length > 0 && (
          <div className="card">
            <h2 style={{ fontSize: "1rem" }}>{t("reviewsTitle")}</h2>
            <ul className={styles.reviewList}>
              {sellerFull.reviews.slice(0, 4).map((r, i) => (
                <li key={i}>
                  <div>
                    <strong>{r.authorName}</strong>{" "}
                    <span style={{ color: "#b45309" }}>{stars(r.rating)}</span>
                  </div>
                  {r.comment && <p style={{ margin: "2px 0 0", color: "var(--muted)", fontSize: "0.85rem" }}>{r.comment}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {data.similar && data.similar.length > 0 && (
        <div style={{ width: "100%" }}>
          <div className="sectionHead">
            <h2>{t("similar")}</h2>
          </div>
          <div className="productGrid">
            {data.similar.map((c) => (
              <ProductCard key={c.id} card={c} />
            ))}
          </div>
        </div>
      )}

      {showShareModal && data && (
        <ShareModal
          product={p}
          onClose={() => setShowShareModal(false)}
          t={t}
          lang={lang}
        />
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { get } from "../api.js";
import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { ErrorBox, Loading, SkeletonGrid } from "./States.jsx";
import { ProductCard } from "./ProductCard.jsx";
import { categoryIcon } from "../format.js";
import styles from "./Home.module.css";

export function Home() {
  const { t, lang } = useApp();
  const [categories, setCategories] = useState(null);
  const [deals, setDeals] = useState(null);
  const [trending, setTrending] = useState(null);
  const [err, setErr] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setErr(null);
    Promise.all([
      get("/api/v1/categories"),
      get("/api/deals?limit=8&lang=" + lang),
      get("/api/trending"),
    ])
      .then(([c, d, tr]) => {
        if (!alive) return;
        setCategories(c.categories || []);
        setDeals(d.deals || []);
        setTrending(tr.trending || []);
      })
      .catch((e) => alive && setErr(e));
    return () => {
      alive = false;
    };
  }, [lang, tick]);

  const retry = () => setTick((x) => x + 1);

  if (err) return <ErrorBox onRetry={retry} />;

  return (
    <div>
      <section className={styles.hero}>
        <h1 className={styles.heroTitle}>{t("heroTitle")}</h1>
        <p className={styles.heroSub}>{t("heroSub")}</p>
        <div className={styles.heroCtas}>
          <button className="btn" onClick={() => navigate("/browse?lang=" + lang)}>
            {t("browseMarket")}
          </button>
          <button className="btn btnSecondary" onClick={() => window.dispatchEvent(new CustomEvent("sv:voice-open"))}>
            🎙 {t("voiceButton")}
          </button>
        </div>
      </section>

      <section className={styles.trustStrip} aria-label="trust">
        <span>✓ {t("trustVerified")}</span>
        <span>🧾 {t("trustReceipts")}</span>
        <span>💳 {t("trustPay")}</span>
        <span>💵 {t("trustCash")}</span>
      </section>

      {categories === null ? (
        <SkeletonGrid count={7} h={90} />
      ) : (
        <>
          <div className="sectionHead">
            <h2>{t("categoriesTitle")}</h2>
          </div>
          <div className={styles.catRow}>
            {categories.map((c) => (
              <button
                key={c.code}
                className={styles.catTile}
                onClick={() => navigate("/browse?category=" + c.code + "&lang=" + lang)}
              >
                <span style={{ fontSize: 26 }}>{categoryIcon(c.code)}</span>
                <strong>{c.name[lang] || c.name.en}</strong>
                <span className={styles.catCount}>{c.listings}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="sectionHead">
        <h2>🔥 {t("dealsTitle")}</h2>
      </div>
      {deals === null ? (
        <SkeletonGrid count={4} h={200} />
      ) : deals.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>{t("noResults")}</p>
      ) : (
        <div className="productGrid">
          {deals.map((d) => (
            <ProductCard key={d.id} card={d} showReasons />
          ))}
        </div>
      )}

      <div className="sectionHead">
        <h2>📈 {t("trendingTitle")}</h2>
      </div>
      {trending === null ? (
        <Loading />
      ) : (
        <div className={styles.trendRow}>
          {trending.map((row) => (
            <button key={row.product + row.market} className={styles.trendChip} onClick={() => navigate("/browse?q=" + encodeURIComponent(row.product) + "&lang=" + lang)}>
              {categoryIcon("other")} {row.product} · {row.market} · 👁 {row.views} {t("views")} · 🛒 {row.orders} {t("ordersWord")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

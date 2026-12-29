import { useEffect, useMemo, useState } from "react";
import { get } from "../api.js";
import { useApp } from "../store.jsx";
import { useRoute, navigate } from "../router.js";
import { ProductCard } from "./ProductCard.jsx";
import { ErrorBox, Empty, SkeletonGrid } from "./States.jsx";
import styles from "./Browse.module.css";

export function Browse() {
  const { t, lang } = useApp();
  const route = useRoute();
  const [data, setData] = useState(null);
  const [markets, setMarkets] = useState([]);
  const [err, setErr] = useState(null);
  const [tick, setTick] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = useMemo(() => new URLSearchParams(window.location.search), [route]);

  const q = query.get("q") || "";
  const market = query.get("market") || "";
  const category = query.get("category") || "";
  const maxprice = query.get("maxprice") || "";
  const sort = query.get("sort") || "recommended";
  const page = parseInt(query.get("page") || "1", 10);

  const updateQuery = (patchObj) => {
    const next = new URLSearchParams(query.toString());
    for (const [k, v] of Object.entries(patchObj)) {
      if (v === "" || v === null) next.delete(k);
      else next.set(k, String(v));
    }
    if (!("page" in patchObj)) next.delete("page");
    navigate("/browse?" + next.toString());
  };

  useEffect(() => {
    get("/api/v1/markets")
      .then((d) => setMarkets(d.markets || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setErr(null);
    setData(null);
    const p = new URLSearchParams({ lang });
    if (q) p.set("q", q);
    if (market) p.set("market", market);
    if (category) p.set("category", category);
    if (maxprice) p.set("maxprice", maxprice);
    if (sort) p.set("sort", sort);
    p.set("page", String(page));
    get("/api/v1/products?" + p.toString())
      .then((d) => alive && setData(d))
      .catch((e) => alive && setErr(e));
    return () => {
      alive = false;
    };
  }, [q, market, category, maxprice, sort, page, lang, tick]);

  if (err) return <ErrorBox onRetry={() => setTick((x) => x + 1)} />;

  const facets = data ? data.facets : null;
  const items = data ? data.items : [];
  const total = data ? data.total : 0;
  const pages = data && data.limit ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const filterBody = (
    <aside className={styles.filters}>
      <div className={styles.filterHead}>
        <strong>{t("filters")}</strong>
        <button className="btn btnSecondary btnSmall" onClick={() => updateQuery({ market: "", category: "", maxprice: "", sort: "recommended", q: "" })}>
          {t("clearFilters")}
        </button>
      </div>

      <div className="field">
        <label>{t("market")}</label>
        <select className="select" value={market} onChange={(e) => updateQuery({ market: e.target.value })}>
          <option value="">{t("allMarkets")}</option>
          {markets.map((m) => (
            <option key={m.code} value={m.code}>
              {m.name[lang] || m.name.en}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>{t("category")}</label>
        <select className="select" value={category} onChange={(e) => updateQuery({ category: e.target.value })}>
          <option value="">{t("allCategories")}</option>
          {(facets ? facets.categories : []).map((c) => (
            <option key={c.code} value={c.code}>
              {c.name[lang] || c.name.en} ({c.count})
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>
          {t("maxPrice")} {maxprice && <span className="chip">{maxprice}</span>}
        </label>
        <input
          type="range"
          min="10"
          max="1000"
          step="10"
          value={maxprice || 1000}
          onChange={(e) => updateQuery({ maxprice: e.target.value === "1000" ? "" : e.target.value })}
        />
      </div>

      <div className="field">
        <label>{t("sort")}</label>
        <select className="select" value={sort} onChange={(e) => updateQuery({ sort: e.target.value })}>
          <option value="recommended">{t("sortRecommended")}</option>
          <option value="price">{t("sortPriceAsc")}</option>
          <option value="newest">{t("sortNewest")}</option>
        </select>
      </div>
    </aside>
  );

  return (
    <div>
      <div className={styles.headRow}>
        <h1>
          {q ? `“${q}”` : t("navBrowse")}
          {data && <span className={styles.count}> {t("resultsCount", { n: total })}</span>}
        </h1>
        <button className="btn btnSecondary btnSmall" onClick={() => setFiltersOpen((o) => !o)}>
          ⚙ {t("filters")}
        </button>
      </div>

      <div className={styles.layout}>
        <div className={styles.filtersCol + (filtersOpen ? " " + styles.filtersOpen : "")}>{filterBody}</div>

        <div style={{ flex: 1 }}>
          {data === null ? (
            <SkeletonGrid count={8} />
          ) : items.length === 0 ? (
            <Empty message={t("noResults")} cta={t("browseMarket")} onCta={() => navigate("/browse?lang=" + lang)} />
          ) : (
            <>
              <div className="productGrid">
                {items.map((card) => (
                  <ProductCard key={card.id} card={card} />
                ))}
              </div>
              {pages > 1 && (
                <div className={styles.pager}>
                  <button className="btn btnSecondary btnSmall" disabled={page <= 1} onClick={() => updateQuery({ page: page - 1 })}>
                    ← {t("prev")}
                  </button>
                  <span style={{ color: "var(--muted)", fontWeight: 600 }}>
                    {page} / {pages}
                  </span>
                  <button className="btn btnSecondary btnSmall" disabled={page >= pages} onClick={() => updateQuery({ page: page + 1 })}>
                    {t("next")} →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

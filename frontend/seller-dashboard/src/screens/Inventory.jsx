import React, { useEffect, useState } from "react";
import { get, fmtBirr } from "../api.js";
import { Badge, Card, Empty, ErrorBox, Loading } from "../ui.jsx";
import { translateMarket, translateProduct, translateTrend, useLang } from "../i18n.js";

export default function Inventory() {
  const { t, lang } = useLang();
  const [listings, setListings] = useState(null);
  const [priceHints, setPriceHints] = useState([]);
  const [err, setErr] = useState("");
  const [hintErr, setHintErr] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setErr("");
      setHintErr(false);
      setListings(null);

      try {
        const [listingResponse, summaryResponse] = await Promise.all([
          get("/api/v1/seller/listings?status=active", true),
          get("/api/v1/seller/summary?days=14", true),
        ]);
        if (cancelled) return;

        const activeListings = listingResponse.listings || [];
        setListings(activeListings);
        const topCodes = (summaryResponse.summary.topProducts || []).map(([code]) => code);
        const hintListings = topCodes
          .map((code) => activeListings.find((listing) => listing.product === code))
          .filter(Boolean)
          .filter((listing, index, all) => all.findIndex((item) => item.product === listing.product) === index)
          .slice(0, 5);

        const results = await Promise.all(hintListings.map(async (listing) => {
          const query = new URLSearchParams({ product: listing.product, market: listing.market });
          try {
            const response = await get("/api/v1/price-suggestion?" + query.toString());
            return { listing, suggestion: response.suggestion };
          } catch {
            return null;
          }
        }));
        if (cancelled) return;
        setPriceHints(results.filter(Boolean));
        setHintErr(results.some((result) => result === null));
      } catch (error) {
        if (!cancelled) setErr(error.offline ? "network-failed" : error.message);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  if (err) return <ErrorBox text={err} />;
  if (!listings) return <Loading />;

  const lowStockCount = listings.filter((listing) => listing.remaining <= listing.quantity * 0.2).length;

  return (
    <div className="grid">
      <Card title={t("currentStock")} right={t("activeListingsLow", { listings: listings.length, count: lowStockCount })}>
        <p className="muted small">
          {t("stockThreshold")}
        </p>
        {listings.length === 0 ? <Empty text={t("noActiveListings")} /> : (
          <div className="wrap"><table>
            <thead>
              <tr>
                <th>{t("product")}</th><th>{t("market")}</th><th>{t("remaining")}</th><th>{t("sold")}</th><th>{t("kioskSync")}</th><th>{t("stockStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((listing) => {
                const low = listing.remaining <= listing.quantity * 0.2;
                return (
                  <tr key={listing.id} className={low ? "inventory-low" : ""}>
                    <td>{listing.titles?.[lang] || translateProduct(listing.product, lang) || listing.title} <span className="muted small">#{listing.id}</span></td>
                    <td>{translateMarket(listing.market, lang)}</td>
                    <td>{listing.remaining} / {listing.quantity} {listing.unit}</td>
                    <td>{listing.soldQty || 0} {listing.unit}</td>
                    <td>
                      <span title={t("kioskTooltip")}>
                        <Badge tone="dim">v{listing.version || 1}</Badge>
                      </span>
                    </td>
                    <td>{low ? <Badge tone="warn">{t("restockSoon")}</Badge> : <Badge tone="ok">{t("inStock")}</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </Card>

      <Card title={t("restockHints")}>
        {hintErr && <ErrorBox text={t("priceHintsFailed")} />}
        {priceHints.length === 0 && !hintErr
          ? <Empty text={t("priceHintEmpty")} />
          : <div className="grid two">
            {priceHints.map(({ listing, suggestion }) => (
              <div className="inventory-price-hint" key={listing.product + ":" + listing.market}>
                <strong>{listing.titles?.[lang] || translateProduct(listing.product, lang) || listing.title}</strong>
                <span className="muted small">{translateMarket(listing.market, lang)}</span>
                {suggestion.median != null
                  ? <span>{t("median")}: {fmtBirr(suggestion.median, lang)} <span className="muted small">({t("trend", { trend: translateTrend(suggestion.trend, lang) })})</span></span>
                  : <span className="muted small">
                    {t("noMarketMedian")}{suggestion.suggestedBand
                      ? " · " + t("typicalRange", { low: fmtBirr(suggestion.suggestedBand[0], lang), high: fmtBirr(suggestion.suggestedBand[1], lang) })
                      : ""}
                  </span>}
              </div>
            ))}
          </div>}
      </Card>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { get, fmtBirr } from "../api.js";
import { Badge, Card, Empty, ErrorBox, Loading } from "../ui.jsx";

function trendLabel(trend) {
  return ({ up: "rising", down: "falling", flat: "flat" })[trend] || trend || "unknown";
}

export default function Inventory() {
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
      <Card title="Current stock" right={`${listings.length} active listings · ${lowStockCount} low stock`}>
        <p className="muted small">
          Stock reflects active listings. Low stock means 20% or less of the original quantity remains.
        </p>
        {listings.length === 0 ? <Empty text="No active listings to track" /> : (
          <div className="wrap"><table>
            <thead>
              <tr>
                <th>Product</th><th>Market</th><th>Remaining</th><th>Sold</th><th>Kiosk sync</th><th>Stock status</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((listing) => {
                const low = listing.remaining <= listing.quantity * 0.2;
                return (
                  <tr key={listing.id} className={low ? "inventory-low" : ""}>
                    <td>{listing.title || listing.product} <span className="muted small">#{listing.id}</span></td>
                    <td>{listing.marketName || listing.market || "-"}</td>
                    <td>{listing.remaining} / {listing.quantity} {listing.unit}</td>
                    <td>{listing.soldQty || 0} {listing.unit}</td>
                    <td>
                      <span title="Offline kiosks use this listing version as the base for sales; devices are managed in the admin panel.">
                        <Badge tone="dim">v{listing.version || 1}</Badge>
                      </span>
                    </td>
                    <td>{low ? <Badge tone="warn">Restock soon</Badge> : <Badge tone="ok">In stock</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </Card>

      <Card title="Restock price hints">
        {hintErr && <ErrorBox text="Some market price hints could not be loaded. Try again later." />}
        {priceHints.length === 0 && !hintErr
          ? <Empty text="Price hints appear for your top products with active listings" />
          : <div className="grid two">
            {priceHints.map(({ listing, suggestion }) => (
              <div className="inventory-price-hint" key={listing.product + ":" + listing.market}>
                <strong>{listing.title || listing.product}</strong>
                <span className="muted small">{listing.marketName || listing.market}</span>
                {suggestion.median != null
                  ? <span>Median: {fmtBirr(suggestion.median)} <span className="muted small">(trend {trendLabel(suggestion.trend)})</span></span>
                  : <span className="muted small">
                    No market median yet{suggestion.suggestedBand
                      ? ` · typical range ${fmtBirr(suggestion.suggestedBand[0])}–${fmtBirr(suggestion.suggestedBand[1])}`
                      : ""}
                  </span>}
              </div>
            ))}
          </div>}
      </Card>
    </div>
  );
}

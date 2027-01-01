import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { fmtETB, fmtQtyRemaining, stars, categoryIcon } from "../format.js";
import { WishlistButton } from "./WishlistButton.jsx";

// Shared product card. `card` is the /api/v1 productCard DTO (or a /api/deals
// entry mapped to the same shape by the caller). No hardcoded data - everything
// comes from the API.

export function ProductCard({ card, showReasons = false }) {
  const { t, lang, addToCart, notify } = useApp();
  const out = card.remaining === 0;
  const low = !out && card.remaining !== null && card.remaining !== undefined && card.remaining <= 3;

  return (
    <div className="card" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, position: 'relative' }}>
      <div style={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}>
        <WishlistButton productId={card.id} size="small" />
      </div>
      
      <div
        style={{
          height: 76,
          borderRadius: 10,
          background: "linear-gradient(135deg, #ede9fe 0%, #f8f5ff 60%, #fef3e2 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 34,
          cursor: "pointer",
        }}
        onClick={() => navigate("/product/" + card.id + "?lang=" + lang)}
        aria-hidden="true"
      >
        {categoryIcon(card.category)}
      </div>

      <a
        href={"/product/" + card.id}
        onClick={(e) => {
          e.preventDefault();
          navigate("/product/" + card.id + "?lang=" + lang);
        }}
        style={{ fontWeight: 700, color: "var(--text)", lineHeight: 1.3 }}
      >
        {card.title}
      </a>

      {card.aiProvenance && <span className="chip chipGhost" style={{ alignSelf: "flex-start" }}>🎙 {t("aiGenerated")}</span>}

      <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
        <strong style={{ fontSize: "1.05rem", color: "var(--purple-deep)" }}>{fmtETB(card.price, lang)}</strong>
        <span style={{ color: "var(--muted)", fontSize: "0.82rem" }}>
          {t("per")} {card.unit}
        </span>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <span className="chip chipGhost">{card.marketName || card.market}</span>
        <button 
          className="chip chipGhost" 
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            const shareUrl = window.location.origin + "/product/" + card.id + "?lang=" + lang;
            navigator.clipboard.writeText(shareUrl).then(() => {
              notify(t("productLink") + " " + t("copied"));
            });
          }}
          style={{ cursor: 'pointer', padding: '4px 8px' }}
          title={t("share")}
        >
          📤
        </button>
        {out ? (
          <span className="chip chipBad">{t("outOfStock")}</span>
        ) : low ? (
          <span className="chip chipWarn">{fmtQtyRemaining(card, lang)}</span>
        ) : (
          card.remaining !== null && card.remaining !== undefined && <span className="chip chipGhost">{fmtQtyRemaining(card, lang)}</span>
        )}
        {card.priceFlag === "high" && <span className="chip chipWarn" title={t("priceFlagHigh")}>▲</span>}
        {card.priceFlag === "low" && <span className="chip chipGood" title={t("priceFlagLow")}>▼</span>}
      </div>

      <div style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: "auto" }}>
        <a
          href={"/store/" + (card.seller && card.seller.id)}
          onClick={(e) => {
            e.preventDefault();
            navigate("/store/" + card.seller.id + "?lang=" + lang);
          }}
        >
          {card.seller ? card.seller.name : ""}
        </a>
        {" · "}
        {card.seller && card.seller.rating !== null && card.seller.rating !== undefined && (
          <span style={{ color: "#b45309" }}>{stars(card.seller.rating)}</span>
        )}
        {card.seller && card.seller.verified && <span title={t("verified")}> · ✓</span>}
      </div>

      <button
        className="btn"
        disabled={out}
        onClick={() => {
          addToCart(card, 1);
          notify(t("addedToCart") + " · " + t("viewCart"));
        }}
      >
        {t("reserve")}
      </button>

      {showReasons && card.reasons && card.reasons.length > 0 && (
        <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{card.reasons.join(" · ")}</div>
      )}
    </div>
  );
}

import { useApp } from "../store.jsx";
import { navigate } from "../router.js";
import { fmtETB } from "../format.js";
import { Empty } from "./States.jsx";
import styles from "./CartPage.module.css";

export function CartPage() {
  const { t, lang, cart, setQty, removeFromCart } = useApp();
  const total = cart.reduce((a, i) => a + i.qty * (i.card.price || 0), 0);

  if (!cart.length) {
    return (
      <div>
        <h1>{t("cartTitle")}</h1>
        <Empty message={t("cartEmpty")} cta={t("cartEmptyCta")} onCta={() => navigate("/browse?lang=" + lang)} />
      </div>
    );
  }

  return (
    <div>
      <h1>{t("cartTitle")}</h1>
      <div className={styles.list}>
        {cart.map((item) => (
          <div key={item.listingId} className={styles.row}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <a
                href={"/product/" + item.listingId}
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/product/" + item.listingId + "?lang=" + lang);
                }}
                style={{ fontWeight: 700 }}
              >
                {item.card.title}
              </a>
              <div style={{ color: "var(--muted)", fontSize: "0.82rem" }}>
                {fmtETB(item.card.price, lang)} / {item.card.unit} · {item.card.marketName} · {item.card.sellerName}
              </div>
            </div>
            <div className={styles.qtyStepper}>
              <button onClick={() => setQty(item.listingId, item.qty - 1)} aria-label="−">−</button>
              <span>{item.qty}</span>
              <button onClick={() => setQty(item.listingId, item.qty + 1)} aria-label="+">+</button>
            </div>
            <div className={styles.lineTotal}>
              {fmtETB(item.qty * item.card.price, lang)}
            </div>
            <button className="btn btnSecondary btnSmall" onClick={() => removeFromCart(item.listingId)}>
              {t("remove")}
            </button>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <strong style={{ fontSize: "1.1rem" }}>
          {t("totalBirr")}: <span style={{ color: "var(--purple-deep)" }}>{fmtETB(total, lang)}</span>
        </strong>
        <button className="btn" onClick={() => navigate("/checkout?lang=" + lang)}>
          {t("checkoutTitle")} →
        </button>
      </div>
    </div>
  );
}

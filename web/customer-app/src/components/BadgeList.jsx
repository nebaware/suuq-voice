// Trust badges come from GET /api/v1/sellers/:id -> badges[] with {code,label,hint}.
// We localize the LABEL via the i18n dictionary and keep the API hint as tooltip.

import { useApp } from "../store.jsx";
import styles from "./ProductDetail.module.css";

export function BadgeList({ badges }) {
  const { t } = useApp();
  if (!badges || !badges.length) return null;
  return (
    <div className={styles.badgeRow}>
      {badges.map((b) => (
        <span key={b.code} className="chip" title={b.hint || ""}>
          {t("badge_" + b.code) || b.label}
        </span>
      ))}
    </div>
  );
}

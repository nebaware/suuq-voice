import { useApp } from "../store.jsx";

// Loading / empty / error primitives - first-class states (connectivity is not
// guaranteed in Dire Dawa). Every screen composes these instead of inventing its own.

export function SkeletonCard({ h = 180 }) {
  return <div className="skeleton" style={{ height: h }} />;
}

export function SkeletonGrid({ count = 8, h = 200 }) {
  return (
    <div className="productGrid" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} h={h} />
      ))}
    </div>
  );
}

export function Loading({ label }) {
  const { t } = useApp();
  return (
    <div style={{ textAlign: "center", color: "var(--muted)", padding: 40 }}>
      <div style={{ fontSize: 26, marginBottom: 8 }}>⏳</div>
      {label || t("loading")}
    </div>
  );
}

export function Empty({ message, cta, onCta }) {
  return (
    <div className="card" style={{ textAlign: "center", padding: 36 }}>
      <div style={{ fontSize: 30, marginBottom: 8 }}>🛒</div>
      <p style={{ color: "var(--muted)", margin: "4px 0 14px" }}>{message}</p>
      {cta && (
        <button className="btn" onClick={onCta}>
          {cta}
        </button>
      )}
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  const { t } = useApp();
  return (
    <div className="card" style={{ borderColor: "#f3cfcf", textAlign: "center", padding: 30 }}>
      <div style={{ fontSize: 28, marginBottom: 6 }}>⚠️</div>
      <p style={{ margin: "4px 0 4px", fontWeight: 600 }}>{message || t("error")}</p>
      <p style={{ margin: "0 0 14px", color: "var(--muted)", fontSize: "0.85rem" }}>{t("offlineHint")}</p>
      {onRetry && (
        <button className="btn btnSecondary" onClick={onRetry}>
          {t("retry")}
        </button>
      )}
    </div>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="toastWrap" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={"toast" + (toast.kind === "warn" ? " toastWarn" : "")}>
          {toast.message}
        </div>
      ))}
    </div>
  );
}

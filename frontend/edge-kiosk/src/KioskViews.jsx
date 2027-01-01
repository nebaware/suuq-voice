import React, { useState } from "react";
import { Badge, Empty } from "./ui.jsx";
import { localRemaining, saleStatus } from "./queue.js";

export function listingName(listing, lang) {
  return listing?.titles?.[lang] || listing?.titles?.en || listing?.product || listing?.id || "—";
}

function dateText(value, lang) {
  const locale = { en: "en-ET", am: "am-ET", orm: "om-ET", som: "so-SO" }[lang];
  return new Date(value).toLocaleString(locale);
}

export function SellView({ catalog, queue, lang, t, onSale, disabled, reentry, onCancel }) {
  const [quantities, setQuantities] = useState({});
  const [stale, setStale] = useState(false);
  const [demo, setDemo] = useState(false);
  const selected = reentry && catalog.find((listing) => listing.id === reentry.listingId);
  if (reentry) {
    if (!selected) return <Empty text={t("missingListing")} />;
    return (
      <section className="card kiosk-panel">
        <h2>{t("reenterTitle")}</h2>
        <p>{listingName(selected, lang)} · v{selected.version} · {selected.remaining} {selected.unit} {t("remaining")}</p>
        <p>{t("reenterHelp")}</p>
        <QuantitySale listing={selected} t={t} available={localRemaining(selected, queue)}
          disabled={disabled} initial={reentry.delta}
          onSale={(quantity) => onSale(selected, quantity, { originalId: reentry.eventId })} />
        <button className="btn" onClick={onCancel}>{t("cancel")}</button>
      </section>
    );
  }
  return (
    <section className="kiosk-panel">
      <div className="section-heading"><h2>{t("sellTitle")}</h2>
        <button className="btn" onClick={() => setDemo(!demo)} aria-expanded={demo}>{t("demoControls")}</button>
      </div>
      {demo && <label className="demo-control">
        <input type="checkbox" checked={stale} onChange={(e) => setStale(e.target.checked)} />
        {t("staleDemo")}
      </label>}
      {catalog.length === 0 ? <Empty text={t("connectCatalog")} /> :
        <div className="sell-grid">{catalog.map((listing) => (
          <article key={listing.id} className="card sale-card">
            <h3>{listingName(listing, lang)}</h3>
            <p className="muted">{listing.price} ETB / {listing.unit}</p>
            <p><strong>{localRemaining(listing, queue)}</strong> {listing.unit} {t("available")}</p>
            <QuantitySale listing={listing} t={t} available={localRemaining(listing, queue)} disabled={disabled}
              quantity={quantities[listing.id] || 1}
              onQuantity={(quantity) => setQuantities((q) => ({ ...q, [listing.id]: quantity }))}
              onSale={(quantity) => { if (onSale(listing, quantity, { stale })) setStale(false); }} />
          </article>
        ))}</div>}
    </section>
  );
}

function QuantitySale({ listing, t, available, disabled, initial = 1, quantity, onQuantity, onSale }) {
  const [local, setLocal] = useState(initial);
  const value = quantity ?? local;
  const set = onQuantity || setLocal;
  return (
    <div className="quantity-sale">
      <div className="stepper" aria-label={t("quantity")}>
        <button className="btn" aria-label={t("decrease")} disabled={value <= 1 || disabled}
          onClick={() => set(Math.max(1, value - 1))}>−</button>
        <output>{value} {listing.unit}</output>
        <button className="btn" aria-label={t("increase")} disabled={value >= available || disabled}
          onClick={() => set(value + 1)}>+</button>
      </div>
      <button className="btn primary sale-button" disabled={value < 1 || value > available || disabled}
        onClick={() => onSale(value)}>{t("recordSale")}</button>
    </div>
  );
}

export function QueueView({ queue, catalog, lang, t, onReenter, canRefresh }) {
  return (
    <section className="kiosk-panel">
      <h2>{t("queueTitle")}</h2>
      {queue.length === 0 && <Empty text={t("emptyQueue")} />}
      {[...queue].reverse().map((event) => {
        const listing = catalog.find((item) => item.id === event.listingId);
        const status = saleStatus(event);
        return (
          <article className="card queue-card" key={event.eventId}>
            <div className="section-heading">
              <h3>{listing ? listingName(listing, lang) : event.listingId} · {event.delta} {listing?.unit || ""}</h3>
              <Badge tone={status === "conflict" || status === "error" ? "warn" : status === "applied" ? "ok" : "dim"}>{t(status)}</Badge>
            </div>
            <p className="muted">{t("recorded", { version: event.baseVersion })} · {dateText(event.ts, lang)}</p>
            {status === "conflict" && <>
              <p className="conflict-detail">{t("conflictHelp")}{" "}
                {event.serverVersion != null && t("cloudVersion", { version: event.serverVersion, remaining: event.serverRemaining })}</p>
              <button className="btn primary" disabled={!canRefresh} onClick={() => onReenter(event)}>{t("review")}</button>
            </>}
            {status === "error" && <p className="conflict-detail">{event.reason}</p>}
          </article>
        );
      })}
    </section>
  );
}

export function CatalogView({ catalog, lang, t, lastSync, online, onRefresh, refreshing }) {
  const stale = !lastSync || Date.now() - new Date(lastSync).getTime() > 6 * 60 * 60 * 1000;
  return (
    <section className="kiosk-panel">
      <div className="section-heading"><h2>{t("cloudCatalog")}</h2>
        <button className="btn" disabled={!online || refreshing} onClick={onRefresh}>{t(refreshing ? "refreshing" : "refresh")}</button>
      </div>
      <p className={stale ? "banner warn" : "muted"}>
        {lastSync ? t("lastRefresh") + ": " + dateText(lastSync, lang) : t("noRefresh")}
        {stale && " · " + t("stale")}
      </p>
      {catalog.length === 0 ? <Empty text={t("emptyCatalog")} /> : <div className="sell-grid">
        {catalog.map((listing) => <article className="card" key={listing.id}>
          <h3>{listingName(listing, lang)}</h3>
          <p>{listing.price} ETB / {listing.unit}</p>
          <p>{listing.remaining} {listing.unit} {t("remaining")} <Badge tone="dim">v{listing.version}</Badge></p>
        </article>)}
      </div>}
    </section>
  );
}

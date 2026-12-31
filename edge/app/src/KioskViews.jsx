import React, { useState } from "react";
import { Badge, Empty } from "./ui.jsx";
import { localRemaining, saleStatus } from "./queue.js";

export function listingName(listing, lang) {
  return listing?.titles?.[lang] || listing?.titles?.en || listing?.product || listing?.id || "Unknown listing";
}

export function SellView({ catalog, queue, lang, onSale, disabled, reentry, onCancel }) {
  const [quantities, setQuantities] = useState({});
  const [stale, setStale] = useState(false);
  const [demo, setDemo] = useState(false);
  const selected = reentry && catalog.find((listing) => listing.id === reentry.listingId);
  if (reentry) {
    if (!selected) return <Empty text="This listing is no longer available in the catalog." />;
    return (
      <section className="card kiosk-panel">
        <h2>Re-enter sale</h2>
        <p>{listingName(selected, lang)} · Cloud v{selected.version} · {selected.remaining} {selected.unit} remaining</p>
        <p>Review the fresh stock before recording a replacement. The original stays in the queue history.</p>
        <QuantitySale listing={selected} available={localRemaining(selected, queue)}
          disabled={disabled} initial={reentry.delta}
          onSale={(quantity) => onSale(selected, quantity, { originalId: reentry.eventId })} />
        <button className="btn" onClick={onCancel}>Cancel</button>
      </section>
    );
  }
  return (
    <section className="kiosk-panel">
      <div className="section-heading"><h2>Sell from this stall</h2>
        <button className="btn" onClick={() => setDemo(!demo)} aria-expanded={demo}>Demo controls</button>
      </div>
      {demo && <label className="demo-control">
        <input type="checkbox" checked={stale} onChange={(e) => setStale(e.target.checked)} />
        Use a stale version for the next sale to demonstrate a conflict
      </label>}
      {catalog.length === 0 ? <Empty text="Connect and refresh to load the market catalog." /> :
        <div className="sell-grid">{catalog.map((listing) => (
          <article key={listing.id} className="card sale-card">
            <h3>{listingName(listing, lang)}</h3>
            <p className="muted">{listing.price} ETB / {listing.unit}</p>
            <p><strong>{localRemaining(listing, queue)}</strong> {listing.unit} available locally</p>
            <QuantitySale listing={listing} available={localRemaining(listing, queue)} disabled={disabled}
              quantity={quantities[listing.id] || 1}
              onQuantity={(quantity) => setQuantities((q) => ({ ...q, [listing.id]: quantity }))}
              onSale={(quantity) => { if (onSale(listing, quantity, { stale })) setStale(false); }} />
          </article>
        ))}</div>}
    </section>
  );
}

function QuantitySale({ listing, available, disabled, initial = 1, quantity, onQuantity, onSale }) {
  const [local, setLocal] = useState(initial);
  const value = quantity ?? local;
  const set = onQuantity || setLocal;
  const valid = value >= 1 && value <= available;
  return (
    <div className="quantity-sale">
      <div className="stepper" aria-label="Sale quantity">
        <button className="btn" aria-label="Decrease quantity" disabled={value <= 1 || disabled}
          onClick={() => set(Math.max(1, value - 1))}>−</button>
        <output>{value} {listing.unit}</output>
        <button className="btn" aria-label="Increase quantity" disabled={value >= available || disabled}
          onClick={() => set(value + 1)}>+</button>
      </div>
      <button className="btn primary sale-button" disabled={!valid || disabled}
        onClick={() => onSale(value)}>Record sale</button>
    </div>
  );
}

export function QueueView({ queue, catalog, lang, onReenter, canRefresh }) {
  return (
    <section className="kiosk-panel">
      <h2>Sale queue</h2>
      {queue.length === 0 && <Empty text="No sales recorded on this device yet." />}
      {[...queue].reverse().map((event) => {
        const listing = catalog.find((item) => item.id === event.listingId);
        const status = saleStatus(event);
        return (
          <article className="card queue-card" key={event.eventId}>
            <div className="section-heading">
              <h3>{listingName(listing, lang)} · {event.delta} {listing?.unit || ""}</h3>
              <Badge tone={status === "conflict" || status === "error" ? "warn" : status === "applied" ? "ok" : "dim"}>{status}</Badge>
            </div>
            <p className="muted">Recorded against v{event.baseVersion} · {new Date(event.ts).toLocaleString()}</p>
            {status === "conflict" && <>
              <p className="conflict-detail">Cloud inventory changed.
                {event.serverVersion != null && ` Cloud reported v${event.serverVersion} with ${event.serverRemaining} remaining.`}
                {" "}Review the latest catalog before re-entering.</p>
              <button className="btn primary" disabled={!canRefresh} onClick={() => onReenter(event)}>Review and re-enter</button>
            </>}
            {status === "error" && <p className="conflict-detail">{event.reason}</p>}
          </article>
        );
      })}
    </section>
  );
}

export function CatalogView({ catalog, lang, lastSync, online, onRefresh, refreshing }) {
  const stale = !lastSync || Date.now() - new Date(lastSync).getTime() > 6 * 60 * 60 * 1000;
  return (
    <section className="kiosk-panel">
      <div className="section-heading"><h2>Cloud catalog</h2>
        <button className="btn" disabled={!online || refreshing} onClick={onRefresh}>{refreshing ? "Refreshing…" : "Refresh catalog"}</button>
      </div>
      <p className={stale ? "banner warn" : "muted"}>
        {lastSync ? `Last refresh: ${new Date(lastSync).toLocaleString()}` : "No recorded refresh time"}
        {stale && " · Catalog may be stale"}
      </p>
      {catalog.length === 0 ? <Empty text="No cached catalog." /> : <div className="sell-grid">
        {catalog.map((listing) => <article className="card" key={listing.id}>
          <h3>{listingName(listing, lang)}</h3>
          <p>{listing.price} ETB / {listing.unit}</p>
          <p>{listing.remaining} {listing.unit} remaining <Badge tone="dim">v{listing.version}</Badge></p>
        </article>)}
      </div>}
    </section>
  );
}

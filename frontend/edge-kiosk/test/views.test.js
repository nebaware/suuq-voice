import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import { translate } from "../src/messages.js";

test("tablet views render localized sale, queue and catalog states", async () => {
  // Pin the vite root to this kiosk folder so the suite also runs from the repo root (npm test).
  const vite = await createServer({ root: fileURLToPath(new URL("..", import.meta.url)), configFile: false, server: { middlewareMode: true, hmr: false }, appType: "custom" });
  try {
    const { SellView, QueueView, CatalogView } = await vite.ssrLoadModule("/src/KioskViews.jsx");
    const catalog = [{ id: "L1", titles: { en: "Teff", am: "ጤፍ" }, unit: "kg", price: 190, remaining: 8, version: 3 }];
    const t = (key, values) => translate(key, "am", values);
    const render = (component, props) => renderToStaticMarkup(React.createElement(component, { catalog, lang: "am", t, ...props }));
    const sell = render(SellView, { queue: [], disabled: false });
    assert.match(sell, /ጤፍ/);
    assert.ok(sell.includes(t("recordSale")));
    const queue = render(QueueView, { queue: [{ eventId: "a", listingId: "L1", delta: 2, baseVersion: 2,
      status: "conflict", serverVersion: 3, serverRemaining: 8, ts: Date.now() }], canRefresh: false });
    assert.ok(queue.includes(t("cloudVersion", { version: 3, remaining: 8 })));
    assert.match(queue, /disabled/);
    const catalogHtml = render(CatalogView, { online: false, lastSync: null });
    assert.ok(catalogHtml.includes(t("stale")));
  } finally {
    await vite.close();
  }
});

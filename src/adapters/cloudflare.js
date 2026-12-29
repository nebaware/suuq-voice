// Cloudflare Workers adapter - the edge deployment target.
// The Worker is the FaaS unit: one isolate per PoP, no server management, autoscaling,
// pay-per-use. Durable state lives in the bound KV namespace (statelessness pattern).
// Cron trigger (wrangler.toml) regenerates the weekly price bulletins.

import { createApp } from "../web/app.js";
import { initStore, saveStore, getState } from "../core/store.js";
import { buildBulletin } from "../services/bulletin.js";

const router = createApp();

function envFromBindings(bindings) {
  return {
    // Cloudflare bindings
    SV_SNAPSHOT: bindings.SV_SNAPSHOT,
    // vars & secrets (set via wrangler.toml [vars] and `wrangler secret put`)
    DEMO_MODE: bindings.DEMO_MODE || "0",
    AI_PROVIDER: bindings.AI_PROVIDER || "rules",
    TELEGRAM_BOT_TOKEN: bindings.TELEGRAM_BOT_TOKEN,
    TELEGRAM_WEBHOOK_SECRET: bindings.TELEGRAM_WEBHOOK_SECRET,
    GEMINI_API_KEY: bindings.GEMINI_API_KEY,
    PAYMENT_WEBHOOK_SECRET: bindings.PAYMENT_WEBHOOK_SECRET,
    CONSOLE_TOKEN: bindings.CONSOLE_TOKEN,
    BASE_URL: bindings.BASE_URL || "https://suuq-voice.<your-subdomain>.workers.dev",
  };
}

export default {
  async fetch(request, bindings, ctx) {
    const env = envFromBindings(bindings);
    return router.handle(request, env, ctx);
  },

  // Weekly price bulletin cron (Mondays 04:00 UTC).
  async scheduled(event, bindings, ctx) {
    const env = envFromBindings(bindings);
    await initStore(env);
    const state = getState();
    for (const market of ["ashewa", "taiwan", "kefira"]) {
      for (const lang of ["am", "orm", "som"]) {
        buildBulletin(state, market, lang);
      }
    }
    await saveStore(env);
  },
};

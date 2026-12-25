// Seed data for the Dire Dawa pilot demo: users, markets, voice-note fixtures and
// starter listings. Values are DEMO values (marked per the SDLC blueprint Annex C).
// scripts/seed.js runs this against a fresh store; the server also auto-seeds on first boot.

import { seqNext } from "./store.js";

export function seedState(state) {
  const now = new Date().toISOString();
  const users = [
    { id: "u-chaltu", handle: "@chaltu", name: "Chaltu (fruit vendor)", role: "seller", lang: "orm" },
    { id: "u-yusuf",  handle: "@yusuf",  name: "Yusuf (wholesale buyer)", role: "buyer", lang: "som" },
    { id: "u-abebe",  handle: "@abebe",  name: "Abebe (bajaj driver)", role: "driver", lang: "am" },
    { id: "u-muna",   handle: "@muna",   name: "Muna (market agent)", role: "agent", lang: "am" },
    { id: "u-admin",  handle: "@operator", name: "Operator / admin", role: "admin", lang: "en" },
  ];
  for (const u of users) {
    state.users[u.id] = {
      ...u,
      consentVoice: "2026-01-01T00:00:00.000Z", // demo users consented at seed time; real users must press I agree
      banned: false,
      createdAt: now,
    };
  }

  // Voice-note fixtures. In live deployments the audio arrives via the Telegram Bot API
  // and is transcribed by the Gemini provider (src/ai/transcribe.js); fixtures keep the
  // demo and tests deterministic and fully offline (the degradation ladder, step 3).
  state.fixtures = {
    orm_mango: {
      lang: "orm", durationSec: 14,
      transcript: "Mangoo kiloo 20 ni jira, Ashewaa keessaa, 65 birr.",
      en_hint: "I have 20 kg of mango, from Ashewa, 65 birr.",
    },
    am_papaya: {
      lang: "am", durationSec: 12,
      transcript: "ፓፓያ ኪሎ 15 አለኝ፣ አሸዋ ገበያ፣ 70 ብር።",
      en_hint: "I have 15 kg of papaya, Ashewa market, 70 birr.",
    },
    som_banana: {
      lang: "som", durationSec: 13,
      transcript: "Moos kiilo 30 ayaa haysta, suuqa Taiwan, 55 birr.",
      en_hint: "I have 30 kg of banana, Taiwan market, 55 birr.",
    },
    orm_tomato: {
      lang: "orm", durationSec: 11,
      transcript: "Timatimii kiloo 40, kefiraa, 45 birr.",
      en_hint: "40 kg of tomato, Kefira, 45 birr.",
    },
    am_onion: {
      lang: "am", durationSec: 10,
      transcript: "ሽንኩርት ኪሎ 50 ታይዋን፣ 60 ብር።",
      en_hint: "50 kg of onion, Taiwan, 60 birr.",
    },
    som_avocado: {
      lang: "som", durationSec: 12,
      transcript: "Avokaado kiilo 12, suuqa Ashewa, 150 birr.",
      en_hint: "12 kg of avocado, Ashewa market, 150 birr.",
    },
  };

  return state;
}

export function seedListings(state, { listingsService }) {
  const seeds = [
    { fixture: "orm_mango",   seller: "u-chaltu", qty: 20, unit: "kg", price: 65,  market: "ashewa", product: "mango",   lang: "orm" },
    { fixture: "am_papaya",   seller: "u-chaltu", qty: 15, unit: "kg", price: 70,  market: "ashewa", product: "papaya",  lang: "am" },
    { fixture: "som_banana",  seller: "u-chaltu", qty: 30, unit: "kg", price: 55,  market: "taiwan", product: "banana",  lang: "som" },
    { fixture: "orm_tomato",  seller: "u-chaltu", qty: 40, unit: "kg", price: 45,  market: "kefira", product: "tomato",  lang: "orm" },
    { fixture: "am_onion",    seller: "u-chaltu", qty: 50, unit: "kg", price: 60,  market: "taiwan", product: "onion",   lang: "am" },
    { fixture: "som_avocado", seller: "u-chaltu", qty: 12, unit: "kg", price: 150, market: "ashewa", product: "avocado", lang: "som" },
  ];
  const created = [];
  for (const s of seeds) {
    const listing = listingsService.createDirect({
      sellerId: s.seller,
      productCode: s.product,
      quantity: s.qty,
      unit: s.unit,
      unitPriceBirr: s.price,
      location: s.market,
      langSource: s.lang,
      provenance: { sourceVoice: s.fixture, extractor: "seed", promptVersion: "seed-1", confirmedBy: s.seller },
    });
    created.push(listing);
  }
  return created;
}

export { seqNext };

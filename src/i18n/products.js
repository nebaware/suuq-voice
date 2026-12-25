// Product dictionary and market catalog.
// Price bounds are DEMO values for the Dire Dawa pilot (birr per unit) - validate with real
// market data during the pilot before trusting them for guardrail decisions (see Annex C
// of the SDLC blueprint). They power the price-sanity guardrail of the AI pipeline.

export const PRODUCTS = [
  { code: "mango",   unit: "kg",  priceMin: 40,  priceMax: 150,
    name: { en: "Mango",   am: "ማንጎ",   orm: "Mangoo",    som: "Maango" },
    aliases: { en: ["mango", "mangos"], am: ["ማንጎ", "mango"], orm: ["mangoo", "mango"], som: ["maango", "mango"] } },
  { code: "banana",  unit: "kg",  priceMin: 30,  priceMax: 90,
    name: { en: "Banana",  am: "ሙዝ",    orm: "Muuzii",    som: "Moos" },
    aliases: { en: ["banana", "bananas"], am: ["ሙዝ"], orm: ["muuzii", "muuzi"], som: ["moos", "mooska"] } },
  { code: "papaya",  unit: "kg",  priceMin: 35,  priceMax: 100,
    name: { en: "Papaya",  am: "ፓፓያ",   orm: "Paapaayaa", som: "Babaay" },
    aliases: { en: ["papaya"], am: ["ፓፓያ"], orm: ["paapaayaa", "paapaaya"], som: ["babaay", "babaayga"] } },
  { code: "tomato",  unit: "kg",  priceMin: 20,  priceMax: 80,
    name: { en: "Tomato",  am: "ቲማቲም",  orm: "Timatimii", som: "Yaanyo" },
    aliases: { en: ["tomato", "tomatoes"], am: ["ቲማቲም"], orm: ["timatimii", "timatimi"], som: ["yaanyo", "yaanyada"] } },
  { code: "onion",   unit: "kg",  priceMin: 25,  priceMax: 90,
    name: { en: "Onion",   am: "ሽንኩርት", orm: "Qullubbii", som: "Basaal" },
    aliases: { en: ["onion", "onions"], am: ["ሽንኩርት"], orm: ["qullubbii", "qullubii"], som: ["basaal", "basaasha"] } },
  { code: "potato",  unit: "kg",  priceMin: 30,  priceMax: 100,
    name: { en: "Potato",  am: "ድንቅ",   orm: "Dinichee",  som: "Barato" },
    aliases: { en: ["potato", "potatoes"], am: ["ድንቅ"], orm: ["dinichee", "dinichi"], som: ["barato", "baratada"] } },
  { code: "avocado", unit: "kg",  priceMin: 60,  priceMax: 180,
    name: { en: "Avocado", am: "አቮካዶ",  orm: "Avokaadoo", som: "Avokaado" },
    aliases: { en: ["avocado", "avocados"], am: ["አቮካዶ"], orm: ["avokaadoo", "avokaado"], som: ["avokaado", "avokaadoda"] } },
  { code: "coffee",  unit: "kg",  priceMin: 250, priceMax: 700,
    name: { en: "Coffee",  am: "ቡና",    orm: "Buna",      som: "Qaxwo" },
    aliases: { en: ["coffee"], am: ["ቡና"], orm: ["buna", "bunaati"], som: ["qaxwo", "qaxwoda"] } },
];

// Units recognised by the extractor (aliases per language).
export const UNITS = {
  kg:  { aliases: { en: ["kg", "kilo", "kilos", "kilogram"], am: ["ኪሎ", "ኪሎግራም"], orm: ["kiloo", "kiloooroo"], som: ["kiilo", "kiilada", "kilo"] } },
  box: { aliases: { en: ["box", "boxes", "crate"], am: ["ሳጥን", "ሳጥኖች"], orm: ["boxii", "sanduuqa"], som: ["sanduuq", "sanduuqa"] } },
};

// Markets (the MVP pilot zones).
export const MARKETS = {
  ashewa: { name: { en: "Ashewa market",  am: "አሸዋ ገበያ",  orm: "Geejba Ashewaa", som: "Suuqa Ashewa" },
            aliases: { en: ["ashewa"], am: ["አሸዋ"], orm: ["ashewaa", "ashewa"], som: ["ashewa"] } },
  taiwan: { name: { en: "Taiwan market",  am: "ታይዋን ገበያ", orm: "Geejba Taaywaan", som: "Suuqa Taiwan" },
            aliases: { en: ["taiwan"], am: ["ታይዋን", "ታዋን"], orm: ["taaywaan", "taiwan"], som: ["taiwan"] } },
  kefira: { name: { en: "Kefira market",  am: "ከፍራ ገበያ",  orm: "Geejba Kefiraa", som: "Suuqa Kefira" },
            aliases: { en: ["kefira"], am: ["ከፍራ", "ኬፍራ"], orm: ["kefiraa", "kefira"], som: ["kefira"] } },
};

export function productByAlias(text) {
  const lower = text.toLowerCase();
  for (const p of PRODUCTS) {
    for (const lang of ["en", "am", "orm", "som"]) {
      for (const a of p.aliases[lang]) {
        if (lower.includes(a.toLowerCase())) return p;
      }
    }
  }
  return null;
}

export function unitByAlias(text) {
  const lower = text.toLowerCase();
  for (const [code, u] of Object.entries(UNITS)) {
    for (const lang of ["en", "am", "orm", "som"]) {
      for (const a of u.aliases[lang]) {
        if (lower.includes(a.toLowerCase())) return code;
      }
    }
  }
  return null;
}

export function marketByAlias(text) {
  const lower = text.toLowerCase();
  for (const [id, m] of Object.entries(MARKETS)) {
    for (const lang of ["en", "am", "orm", "som"]) {
      for (const a of m.aliases[lang]) {
        if (lower.includes(a.toLowerCase())) return id;
      }
    }
  }
  return null;
}

export function productByCode(code) {
  return PRODUCTS.find((p) => p.code === code) || null;
}

export function priceInRange(code, price) {
  const p = productByCode(code);
  if (!p) return true;
  return price >= p.priceMin && price <= p.priceMax;
}

// Product dictionary and market catalog.
// Price bounds are DEMO values for the Dire Dawa pilot (birr per unit) - validate with real
// market data during the pilot before trusting them for guardrail decisions (see Annex C
// of the SDLC blueprint). They power the price-sanity guardrail of the AI pipeline.
// v2.0: each product carries a category (drives the storefront category facets);
//       category display names for orm/som are pilot translations pending native-speaker
//       review (product aliases are what actually drive matching, and those are tested).

export const CATEGORIES = [
  { code: "produce",    name: { en: "Fresh produce",    am: "ፍራፍሬና አትክልት",   orm: "Mudura fi Kuduraa",      som: "Midho iyo Khudaar" } },
  { code: "grains",     name: { en: "Grains",           am: "እህል",              orm: "Boqqollo fi Sindi",      som: "Badyo" } },
  { code: "pulses",     name: { en: "Pulses",           am: "አተር",              orm: "Shumburaa fi Balbalaa",  som: "Digir" } },
  { code: "spices",     name: { en: "Spices",           am: "ቅመሞች",             orm: "Peppersaa",              som: "Xawaash" } },
  { code: "household",  name: { en: "Household goods",  am: "የቤት ዕቃ",          orm: "Wa'ee mana",             som: "Alaabta guriga" } },
  { code: "electronics", name: { en: "Electronics",     am: "ኤሌክትሮኒክስ",        orm: "Elektirooniksii",        som: "Elektaroonig" } },
  { code: "textiles",   name: { en: "Clothes & textiles", am: "ልብስና ጨርቅ",     orm: "Wa'ee (kuraatuu)",       som: "Dhar" } },
];

export const PRODUCTS = [
  { code: "mango",   unit: "kg",  priceMin: 40,  priceMax: 150, category: "produce",
    name: { en: "Mango",   am: "ማንጎ",   orm: "Mangoo",    som: "Maango" },
    aliases: { en: ["mango", "mangos"], am: ["ማንጎ", "mango"], orm: ["mangoo", "mango"], som: ["maango", "mango"] } },
  { code: "banana",  unit: "kg",  priceMin: 30,  priceMax: 90, category: "produce",
    name: { en: "Banana",  am: "ሙዝ",    orm: "Muuzii",    som: "Moos" },
    aliases: { en: ["banana", "bananas"], am: ["ሙዝ"], orm: ["muuzii", "muuzi"], som: ["moos", "mooska"] } },
  { code: "papaya",  unit: "kg",  priceMin: 35,  priceMax: 100, category: "produce",
    name: { en: "Papaya",  am: "ፓፓያ",   orm: "Paapaayaa", som: "Babaay" },
    aliases: { en: ["papaya"], am: ["ፓፓያ"], orm: ["paapaayaa", "paapaaya"], som: ["babaay", "babaayga"] } },
  { code: "tomato",  unit: "kg",  priceMin: 20,  priceMax: 80, category: "produce",
    name: { en: "Tomato",  am: "ቲማቲም",  orm: "Timatimii", som: "Yaanyo" },
    aliases: { en: ["tomato", "tomatoes"], am: ["ቲማቲም"], orm: ["timatimii", "timatimi"], som: ["yaanyo", "yaanyada"] } },
  { code: "onion",   unit: "kg",  priceMin: 25,  priceMax: 90, category: "produce",
    name: { en: "Onion",   am: "ሽንኩርት", orm: "Qullubbii", som: "Basaal" },
    aliases: { en: ["onion", "onions"], am: ["ሽንኩርት"], orm: ["qullubbii", "qullubii"], som: ["basaal", "basaasha"] } },
  { code: "potato",  unit: "kg",  priceMin: 30,  priceMax: 100, category: "produce",
    name: { en: "Potato",  am: "ድንቅ",   orm: "Dinichee",  som: "Barato" },
    aliases: { en: ["potato", "potatoes"], am: ["ድንቅ"], orm: ["dinichee", "dinichi"], som: ["barato", "baratada"] } },
  { code: "avocado", unit: "kg",  priceMin: 60,  priceMax: 180, category: "produce",
    name: { en: "Avocado", am: "አቮካዶ",  orm: "Avokaadoo", som: "Avokaado" },
    aliases: { en: ["avocado", "avocados"], am: ["አቮካዶ"], orm: ["avokaadoo", "avokaado"], som: ["avokaado", "avokaadoda"] } },
  { code: "coffee",  unit: "kg",  priceMin: 250, priceMax: 700, category: "produce",
    name: { en: "Coffee",  am: "ቡና",    orm: "Buna",      som: "Qaxwo" },
    aliases: { en: ["coffee"], am: ["ቡና"], orm: ["buna", "bunaati"], som: ["qaxwo", "qaxwoda"] } },
  // ── v2.0 catalog expansion: real Dire Dawa market stalls beyond produce ──
  { code: "teff",        unit: "kg",  priceMin: 120, priceMax: 260, category: "grains",
    name: { en: "Teff",        am: "ጤፍ",  orm: "Teff",     som: "Tef" },
    aliases: { en: ["teff"], am: ["ጤፍ"], orm: ["teff", "teffi"], som: ["tef", "teff"] } },
  { code: "maize",       unit: "kg",  priceMin: 40,  priceMax: 90, category: "grains",
    name: { en: "Maize",       am: "በቆሎ",  orm: "Boqqollo", som: "Badiyo" },
    aliases: { en: ["maize", "corn"], am: ["በቆሎ"], orm: ["boqqollo", "boqollo"], som: ["badiyo", "galay"] } },
  { code: "wheat",       unit: "kg",  priceMin: 60,  priceMax: 120, category: "grains",
    name: { en: "Wheat",       am: "ስንድ",  orm: "Sindi",    som: "Qamadi" },
    aliases: { en: ["wheat"], am: ["ስንድ"], orm: ["sindi", "sindii"], som: ["qamadi", "qamadida"] } },
  { code: "rice",        unit: "kg",  priceMin: 90,  priceMax: 160, category: "grains",
    name: { en: "Rice",        am: "ሩዝ",   orm: "Ruzii",    som: "Bariis" },
    aliases: { en: ["rice"], am: ["ሩዝ"], orm: ["ruzii", "ruzi"], som: ["bariis", "bariista"] } },
  { code: "lentils",     unit: "kg",  priceMin: 150, priceMax: 260, category: "pulses",
    name: { en: "Lentils",     am: "ምስር",  orm: "Misir",    som: "Adas" },
    aliases: { en: ["lentils", "lentil", "misir"], am: ["ምስር"], orm: ["misir", "misira"], som: ["adas", "adasha"] } },
  { code: "berbere",     unit: "kg",  priceMin: 300, priceMax: 550, category: "spices",
    name: { en: "Berbere spice", am: "በርበሬ", orm: "Barbaree", som: "Barbara" },
    aliases: { en: ["berbere", "chili spice"], am: ["በርበሬ"], orm: ["barbaree", "barbare"], som: ["barbara", "barbaraha"] } },
  { code: "salt",        unit: "kg",  priceMin: 25,  priceMax: 60, category: "spices",
    name: { en: "Salt",        am: "ጨው",   orm: "Milxa",    som: "Milix" },
    aliases: { en: ["salt"], am: ["ጨው"], orm: ["milxa", "milxaa"], som: ["milix", "milixda"] } },
  { code: "cooking_oil", unit: "liter", priceMin: 160, priceMax: 280, category: "household",
    name: { en: "Cooking oil",  am: "ዘይት",  orm: "Zeytii",   som: "Saliid" },
    aliases: { en: ["oil", "cooking oil"], am: ["ዘይት"], orm: ["zeytii", "zeyta"], som: ["saliid", "saliida"] } },
  { code: "charcoal",    unit: "sack", priceMin: 350, priceMax: 650, category: "household",
    name: { en: "Charcoal",     am: "እንጨር",  orm: "Haaraa",   som: "Duxul" },
    aliases: { en: ["charcoal"], am: ["እንጨር"], orm: ["haaraa", "charcoal"], som: ["duxul", "dubax"] } },
  { code: "solar_lamp",  unit: "piece", priceMin: 400, priceMax: 900, category: "electronics",
    name: { en: "Solar lamp",   am: "የፀሐይ መብራት", orm: "Ifa aduu", som: "Mishari qorraxda" },
    aliases: { en: ["solar lamp", "solar light"], am: ["የፀሐይ መብራት", "ሶላር"], orm: ["ifa aduu", "solar"], som: ["mishari", "solar"] } },
  { code: "flashlight",  unit: "piece", priceMin: 80,  priceMax: 250, category: "electronics",
    name: { en: "Flashlight",   am: "ትሪ",   orm: "Toorchii", som: "Toosh" },
    aliases: { en: ["flashlight", "torch"], am: ["ትሪ", "ቶርች"], orm: ["toorchii", "torch"], som: ["toosh", "torch"] } },
  { code: "phone_charger", unit: "piece", priceMin: 150, priceMax: 400, category: "electronics",
    name: { en: "Phone charger", am: "ቻርጅር",  orm: "Chaajiraa", som: "Sharjare" },
    aliases: { en: ["charger", "phone charger"], am: ["ቻርጅር"], orm: ["chaajiraa", "charger"], som: ["sharjare", "charger"] } },
  { code: "radio",       unit: "piece", priceMin: 250, priceMax: 700, category: "electronics",
    name: { en: "Radio",        am: "ራዲዮ",  orm: "Raadiyoo", som: "Raadyo" },
    aliases: { en: ["radio"], am: ["ራዲዮ"], orm: ["raadiyoo", "radio"], som: ["raadyo", "radio"] } },
  { code: "clothes",     unit: "piece", priceMin: 50,  priceMax: 400, category: "textiles",
    name: { en: "Second-hand clothes", am: "ልብስ (ኩራቱ)", orm: "Wa'ee kuraatuu", som: "Dhar kuratu" },
    aliases: { en: ["clothes", "kuratu", "second-hand"], am: ["ልብስ", "ኩራቱ"], orm: ["kuraatuu", "wa'ee"], som: ["dhar", "kuratu"] } },
];

// Units recognised by the extractor (aliases per language).
export const UNITS = {
  kg:  { aliases: { en: ["kg", "kilo", "kilos", "kilogram"], am: ["ኪሎ", "ኪሎግራም"], orm: ["kiloo", "kiloooroo"], som: ["kiilo", "kiilada", "kilo"] } },
  box: { aliases: { en: ["box", "boxes", "crate"], am: ["ሳጥን", "ሳጥኖች"], orm: ["boxii", "sanduuqa"], som: ["sanduuq", "sanduuqa"] } },
  liter: { aliases: { en: ["liter", "litre", "l", "liters"], am: ["ሊትር", "ሊትሮች"], orm: ["liitara", "litr"], som: ["liiter", "l"] } },
  piece: { aliases: { en: ["piece", "pieces", "pc", "each"], am: ["እቃ", "ግራም"], orm: ["meetta", "tokko"], som: ["qayb", "xin"] } },
  sack: { aliases: { en: ["sack", "sacks", "bag"], am: ["ወረቀት ከረጢት", "ከረጢት"], orm: ["boksa", "kushaa"], som: ["jawi", "kini"] } },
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

export function categoryByCode(code) {
  return CATEGORIES.find((c) => c.code === code) || null;
}

export function priceInRange(code, price) {
  const p = productByCode(code);
  if (!p) return true;
  return price >= p.priceMin && price <= p.priceMax;
}

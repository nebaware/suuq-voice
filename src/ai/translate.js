// Listing translation via the curated product dictionary.
// The listing's canonical fields are language-neutral; each language gets a rendered title
// from the same template, so a 4th language is data, not code (NFR-11 of the blueprint).

import { productByCode, MARKETS } from "../i18n/products.js";

const TEMPLATES = {
  en: "{Product} - {qty}{unit} available, {price} birr/{unit}, {Market}",
  am: "{Product} - {qty}{unit} አለ፣ ዋጋ {price} ብር/{unit}፣ {Market}",
  orm: "{Product} - {qty}{unit} ni jira, gatii {price} birr/{unit}, {Market}",
  som: "{Product} - {qty}{unit} ayaa jira, qiimaha {price} birr/{unit}, {Market}",
};

export function renderTitle(draft, lang) {
  const product = productByCode(draft.product);
  const market = MARKETS[draft.location];
  const tpl = TEMPLATES[lang] || TEMPLATES.am;
  return tpl
    .replaceAll("{Product}", product ? product.name[lang] || product.name.en : "?")
    .replaceAll("{qty}", draft.quantity != null ? String(draft.quantity) : "~")
    .replaceAll("{unit}", draft.unit || "kg")
    .replaceAll("{price}", draft.unitPriceBirr != null ? String(draft.unitPriceBirr) : "?")
    .replaceAll("{Market}", market ? market.name[lang] || market.name.en : "Dire Dawa");
}

export function listingTranslations(draft) {
  return { en: renderTitle(draft, "en"), am: renderTitle(draft, "am"), orm: renderTitle(draft, "orm"), som: renderTitle(draft, "som") };
}

export function productLabel(code, lang) {
  const p = productByCode(code);
  return p ? p.name[lang] || p.name.en : code;
}

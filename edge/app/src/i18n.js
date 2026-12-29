// UI chrome strings. English is complete; Amharic/Afaan Oromo/Somali strings follow
// the pilot dictionary from web/customer-app/src/i18n.js (native review pending).
// t() falls back to English for anything not localized yet - the teammate prompts
// require full 4-language coverage in the final builds.
import { useState, useEffect } from "react";

export const LANGS = [
  { code: "en", native: "English" },
  { code: "am", native: "\u12A0\u121B\u122D\u129B" },
  { code: "orm", native: "Afaan Oromoo" },
  { code: "som", native: "Soomaali" },
];

const dict = {
  kioskTitle: { en: "Stall kiosk", am: "የገበያ ቆንጆ", orm: "Kiyoskii dukaanaa", som: "Kiyooska dukaanka" },
  register: { en: "Enroll this device", am: "መሣሪያውን በመዝገብ ያስገቡ", orm: "Meeshaa galchi", som: "Diiwaangali qalabka" },
  recordSale: { en: "Record sale", am: "ሽያጭ ተመዝግብ", orm: "Gulii galmeessi", som: "Diiwaan geli iibka" },
  sync: { en: "Sync now", am: "አመሳስል", orm: "Wal qunnam", som: "Isku-dar hadda" },
  queued: { en: "queued sales", am: "የተመዘገቡ ሽያጮች", orm: "Guliiolsa ture", som: "Iibka la diiwaan geliyay" },
};

const KEY = "sv_lang";

export function useLang() {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem(KEY) || "en"; } catch { return "en"; }
  });
  useEffect(() => { try { localStorage.setItem(KEY, lang); } catch { /* private mode */ } }, [lang]);
  const t = (k) => (dict[k] && (dict[k][lang] || dict[k].en)) || k;
  return { lang, setLang, t };
}

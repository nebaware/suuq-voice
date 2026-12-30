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
  navTrips: { en: "My trips", am: "ጉዞዎቼ", orm: "Imxattoota koo", som: "Safarradayda" },
  navEarnings: { en: "Trip history", am: "የጉዞ ታሪክ", orm: "Kenyaa imxa", som: "Taariikhda safarka" },
  pickedUp: { en: "Picked up", am: "ተወስዷል", orm: "Fudheenye", som: "Waa la qaaday" },
  delivered: { en: "Delivered", am: "ደርሶበል", orm: "Geenyee", som: "Waa la gaadhsiiyay" },
  collectCash: { en: "collect cash on delivery", am: "ጥሬ ገንዘብ በማስረከብ ላይ", orm: "Maallaqa fuudhinsaa irraa qabi", som: "Lacag soo-gelista" },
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

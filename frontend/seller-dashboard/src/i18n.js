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
  navDashboard: { en: "Dashboard", am: "ዳሽቦርድ", orm: "Daashiboodii", som: "Shaxda guud" },
  navInventory: { en: "Inventory", am: "ክምችት", orm: "Kuusaa", som: "Kaydka" },
  navProducts: { en: "Products", am: "እቃዎች", orm: "Faayamoota", som: "Badeecadaha" },
  navOrders: { en: "Orders", am: "ትዕዛዞች", orm: "Ajajajoota", som: "Dalabyooyinka" },
  navReport: { en: "Sales report", am: "የሽያጭ ሪፖርት", orm: "Gabaasa gurguddaa", som: "Warbixin iibka" },
  navProfile: { en: "My store", am: "አውደገበት", orm: "Dukaana koo", som: "Dukaankayga" },
  newListing: { en: "New listing", am: "አዲስ ዝርዝር", orm: "Beekamaa haaraa", som: "Liiska cusub" },
  voiceHint: { en: "Say it like a customer call: mango 20 kg Ashewa 65 birr", am: "እንደ ደንበኛ ይናገሩ: mango 20 kg Ashewa 65 birr", orm: "Akka maamilaan dubbachu dubbadi: mango 20 kg Ashewa 65 birr", som: "Ku hadal sida macmiilka ugu yeero: mango 20 kg Ashewa 65 birr" },
  confirmPublish: { en: "Confirm & publish", am: "አረጋግጥ እና ለጥፍ", orm: "Dhugoomsii maxxansi", som: "Xaqiiji daabac" },
  lowStock: { en: "Low stock", am: "ክምችት ዝቅተኛ", orm: "Dheebuu xiqqaa", som: "Bakhti yar" },
  reject: { en: "Reject", am: "አትቀበል", orm: "Mowdii", som: "Diid" },
  cashConfirmed: { en: "Cash confirmed", am: "ጥሬ ገንዘብ ተረጋገጠ", orm: "Maallaqa dhugoomsame", som: "Lacag la xaqiijiyay" },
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

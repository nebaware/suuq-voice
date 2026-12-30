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
  navOverview: { en: "Overview", am: "አጠቃላይ እይታ", orm: "Waliin guutuu", som: "Guudmarka" },
  navUsers: { en: "Users", am: "ተጠቃሚዎች", orm: "Fayyadamtoota", som: "Isticmaalayaasha" },
  navSellers: { en: "Sellers", am: "ነጋዴዎች", orm: "Gurgessitoota", som: "Iibiyayaasha" },
  navListings: { en: "Listings", am: "ዝርዝሮች", orm: "Beekamoota", som: "Liisasidyada" },
  navOrders: { en: "Orders", am: "ትዕዛዞች", orm: "Ajajajoota", som: "Dalabyooyinka" },
  navDisputes: { en: "Disputes", am: "ችግሮች", orm: "Wal dhabbii", som: "Khidmooyinka" },
  navReports: { en: "Daily report", am: "የዕለታዊ ሪፖርት", orm: "Gabaasa guyyaa", som: "Warbixin maalinle" },
  navDevices: { en: "Edge kiosks", am: "የጠርምናል ስልኮች", orm: "Kiyoskota daandii", som: "Kiyoosadka seexda" },
  navAudit: { en: "Audit log", am: "የኦዲት መዝገብ", orm: "Sakatta'aansa", som: "Diiwaanka saxda" },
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

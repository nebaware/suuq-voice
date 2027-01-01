import { useEffect, useState } from "react";
import { languageCodes, translate } from "./messages.js";

const KEY = "sv_lang";
const valid = (code) => languageCodes.includes(code);

export function useLang() {
  const [lang, setLang] = useState(() => {
    const query = new URLSearchParams(window.location.search).get("lang");
    if (valid(query)) return query;
    try {
      const saved = localStorage.getItem(KEY);
      return valid(saved) ? saved : "en";
    } catch { return "en"; }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, lang); } catch { /* storage may be disabled */ }
    const url = new URL(window.location.href);
    url.searchParams.set("lang", lang);
    window.history.replaceState(null, "", url);
    document.documentElement.lang = lang === "orm" ? "om" : lang === "som" ? "so" : lang;
  }, [lang]);
  const t = (key, values) => translate(key, lang, values);
  return { lang, setLang, t };
}

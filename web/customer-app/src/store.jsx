import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { get, patch, post, getToken, setToken, onUnauthorized } from "./api.js";
import { makeT, detectLang, DEFAULT_LANG } from "./i18n.js";

// One app store: language, session, cart (client-side by contract), toasts.
// Persisted in localStorage: sv_lang, sv_token, sv_user, sv_cart.

const Ctx = createContext(null);

function readLS(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, v) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private mode */
  }
}

export function AppProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q && ["en", "am", "orm", "som"].includes(q)) return q;
    try {
      const saved = localStorage.getItem("sv_lang");
      if (saved && ["en", "am", "orm", "som"].includes(saved)) return saved;
    } catch {}
    return DEFAULT_LANG;
  });
  const [token, setTok] = useState(() => getToken());
  const [user, setUser] = useState(() => readLS("sv_user", null));
  const [cart, setCart] = useState(() => readLS("sv_cart", []));
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(1);

  const notify = useCallback((message, kind = "ok") => {
    const id = toastId.current++;
    setToasts((ts) => [...ts, { id, message, kind }]);
    setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 4200);
  }, []);

  const setLang = useCallback(
    (code, { fromProfile = false } = {}) => {
      if (!["en", "am", "orm", "som"].includes(code)) return;
      setLangState(code);
      try {
        localStorage.setItem("sv_lang", code);
      } catch {}
      document.documentElement.lang = code;
      // carry ?lang= in the URL so shared links stay in the chosen language
      const u = new URL(window.location.href);
      u.searchParams.set("lang", code);
      window.history.replaceState({}, "", u.toString());
      if (!fromProfile && getToken()) patch("/api/v1/auth/me", { lang: code }, true).catch(() => {});
    },
    []
  );

  const login = useCallback((tok, u) => {
    setToken(tok);
    setTok(tok);
    setUser(u);
    writeLS("sv_user", u);
    if (u && u.lang) setLang(u.lang, { fromProfile: true });
  }, [setLang]);

  const logout = useCallback(() => {
    setToken(null);
    setTok("");
    setUser(null);
    writeLS("sv_user", null);
  }, []);

  const addToCart = useCallback((card, qty = 1) => {
    setCart((items) => {
      const existing = items.find((i) => i.listingId === card.id);
      if (existing) {
        const merged = items.map((i) => (i.listingId === card.id ? { ...i, qty: Math.min(i.qty + qty, Math.max(1, card.remaining || 1)) } : i));
        writeLS("sv_cart", merged);
        return merged;
      }
      const next = [
        ...items,
        {
          listingId: card.id,
          qty: Math.max(1, qty),
          card: {
            id: card.id,
            title: card.title,
            price: card.price,
            unit: card.unit,
            market: card.market,
            marketName: card.marketName,
            sellerName: card.seller ? card.seller.name : "",
          },
        },
      ];
      writeLS("sv_cart", next);
      return next;
    });
  }, []);

  const setQty = useCallback((listingId, qty) => {
    setCart((items) => {
      const next = qty <= 0 ? items.filter((i) => i.listingId !== listingId) : items.map((i) => (i.listingId === listingId ? { ...i, qty } : i));
      writeLS("sv_cart", next);
      return next;
    });
  }, []);

  const removeFromCart = useCallback((listingId) => {
    setCart((items) => {
      const next = items.filter((i) => i.listingId !== listingId);
      writeLS("sv_cart", next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    writeLS("sv_cart", []);
  }, []);

  // refresh the session user once at boot (token may have expired)
  useEffect(() => {
    if (!token) return;
    get("/api/v1/auth/me", true)
      .then((d) => {
        setUser(d.user);
        writeLS("sv_user", d.user);
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const off = onUnauthorized(() => {
      logout();
      notify(makeT(lang).t("loginRequired"), "warn");
    });
    return off;
  }, [lang, logout, notify]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const { t } = useMemo(() => makeT(lang), [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      user,
      token,
      login,
      logout,
      cart,
      cartCount: cart.reduce((a, i) => a + i.qty, 0),
      addToCart,
      setQty,
      removeFromCart,
      clearCart,
      notify,
      toasts,
    }),
    [lang, setLang, t, user, token, login, logout, cart, addToCart, setQty, removeFromCart, clearCart, notify, toasts]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  return useContext(Ctx);
}

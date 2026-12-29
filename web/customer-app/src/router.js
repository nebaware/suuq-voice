// Tiny dependency-free router for the storefront routes (shareable URLs):
//   /                home
//   /browse          catalog (filters via ?q&market&category&maxprice&sort&page)
//   /product/:id     listing detail
//   /store/:id       seller profile
//   /cart            cart
//   /checkout        checkout
//   /orders          buyer orders
//   /login /register /profile
// Backend routes (/api/*, /pay/*, /console, /catalog, /app, ...) are untouched.

import { useEffect, useState } from "react";

function parsePath(pathname) {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/") return { name: "home", params: {} };
  if (p === "/browse") return { name: "browse", params: {} };
  if (p === "/cart") return { name: "cart", params: {} };
  if (p === "/checkout") return { name: "checkout", params: {} };
  if (p === "/orders") return { name: "orders", params: {} };
  if (p === "/login") return { name: "login", params: {} };
  if (p === "/register") return { name: "register", params: {} };
  if (p === "/profile") return { name: "profile", params: {} };
  let m = p.match(/^\/product\/([^/]+)$/);
  if (m) return { name: "product", params: { id: decodeURIComponent(m[1]) } };
  m = p.match(/^\/store\/([^/]+)$/);
  if (m) return { name: "store", params: { id: decodeURIComponent(m[1]) } };
  return { name: "home", params: {} };
}

export function useRoute() {
  const [route, setRoute] = useState(() => parsePath(window.location.pathname));
  useEffect(() => {
    const onPop = () => setRoute(parsePath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    window.addEventListener("sv:navigate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("sv:navigate", onPop);
    };
  }, []);
  return route;
}

export function navigate(path) {
  if (window.location.pathname === path) return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new Event("sv:navigate"));
  window.scrollTo(0, 0);
}

export function href(path) {
  return path;
}

export function navigateExternal(url) {
  window.location.href = url;
}

export function openLink(url, newTab = false) {
  if (newTab) window.open(url, "_blank");
  else window.location.href = url;
}

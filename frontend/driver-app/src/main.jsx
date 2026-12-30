import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/global.css";

createRoot(document.getElementById("root")).render(<App />);

// PWA: installable with an offline shell. Registered in production builds only,
// so the vite dev server is never shadowed by a stale cache.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/driver/sw.js").catch(() => { /* offline shell is a bonus */ });
  });
}

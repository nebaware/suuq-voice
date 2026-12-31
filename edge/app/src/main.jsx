import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/global.css";
import "./styles/kiosk.css";

createRoot(document.getElementById("root")).render(<App />);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // The worker's scope is /kiosk/, including when the user enters /kiosk.
  if (window.location.pathname === "/kiosk") {
    window.history.replaceState(null, "", "/kiosk/" + window.location.search + window.location.hash);
  }
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/kiosk/sw.js", { scope: "/kiosk/" })
      .catch(() => { /* Online use remains available if workers are unsupported. */ });
  });
}

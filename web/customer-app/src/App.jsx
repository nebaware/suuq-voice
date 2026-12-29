import { useCallback, useEffect, useMemo } from "react";
import { useApp } from "./store.jsx";
import { useRoute, navigate } from "./router.js";
import { TopBar } from "./components/TopBar.jsx";
import { Home } from "./components/Home.jsx";
import { Browse } from "./components/Browse.jsx";
import { ProductDetail } from "./components/ProductDetail.jsx";
import { StorePage } from "./components/StorePage.jsx";
import { CartPage } from "./components/CartPage.jsx";
import { CheckoutPage } from "./components/CheckoutPage.jsx";
import { OrdersPage } from "./components/OrdersPage.jsx";
import { AuthPage } from "./components/AuthPage.jsx";
import { ProfilePage } from "./components/ProfilePage.jsx";
import { Assistant } from "./components/Assistant.jsx";
import { VoiceSheet } from "./components/VoiceSheet.jsx";
import { Toasts } from "./components/States.jsx";

export function App() {
  const route = useRoute();
  const { t, lang, user } = useApp();

  // scroll reset on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.name, route.params && route.params.id]);

  let page = null;
  switch (route.name) {
    case "browse":
      page = <Browse />;
      break;
    case "product":
      page = <ProductDetail id={route.params.id} />;
      break;
    case "store":
      page = <StorePage id={route.params.id} />;
      break;
    case "cart":
      page = <CartPage />;
      break;
    case "checkout":
      page = <CheckoutPage />;
      break;
    case "orders":
      page = <OrdersPage />;
      break;
    case "login":
    case "register":
      page = <AuthPage mode={route.name} />;
      break;
    case "profile":
      page = <ProfilePage />;
      break;
    default:
      page = <Home />;
  }

  return (
    <>
      <TopBar />
      <main>{page}</main>
      <footer className="footer">
        <div style={{ fontWeight: 700, color: "var(--purple-deep)" }}>Suuq Voice — {t("tagline")}</div>
        <div style={{ marginTop: 4 }}>
          {t("footerNote")} · <a href="/about">{t("about")}</a>
        </div>
      </footer>
      <Assistant />
      <VoiceSheet />
      <Toasts />
    </>
  );
}

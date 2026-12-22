import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation, useNavigationType } from "react-router-dom";
import "../styles/system.css";
import PublicContent from "../publicSite/PublicContent";
import { CookieConsentBanner } from "../components/common/CookieConsentBanner";
import PageTitleSync from "./PageTitleSync";

function PublicSite() {
  const { pathname, hash } = useLocation();
  const navigation = useNavigationType();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (navigation === "PUSH") document.getElementById("ps-content")?.focus({ preventScroll: true });
  }, [pathname, hash, navigation]);

  return <><PageTitleSync /><PublicContent /><CookieConsentBanner /></>;
}

createRoot(document.getElementById("root")).render(<BrowserRouter><PublicSite /></BrowserRouter>);

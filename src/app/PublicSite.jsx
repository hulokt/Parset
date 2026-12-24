import React, { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import "../styles/system.css";
import PublicContent from "../publicSite/PublicContent";
import { CookieConsentBanner } from "../components/common/CookieConsentBanner";
import PageTitleSync from "./PageTitleSync";
import { routes } from "./routes";

/** Every information page. The router around it is the only part that differs between the build and the browser. */
export default function PublicSite() {
  const { pathname, hash } = useLocation();
  const navigation = useNavigationType();
  const page = pathname.startsWith(`${routes.tutorials}/`) ? routes.tutorials : pathname; // the tutorials are one page

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (navigation === "PUSH") document.getElementById("ps-content")?.focus({ preventScroll: true });
  }, [page, hash]); // eslint-disable-line react-hooks/exhaustive-deps

  return <><PageTitleSync /><PublicContent /><CookieConsentBanner /></>;
}

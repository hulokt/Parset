import React from "react";
import { createRoot } from "react-dom/client";
import { CookieConsentBanner } from "../components/common/CookieConsentBanner";
import Homepage from "../pages/Homepage";
import { routes } from "./routes";
import "./homepageEntry.css";

function goTo(path) {
  window.location.assign(path);
}

function LandingPage() {
  return (
    <>
      <CookieConsentBanner />
      <Homepage onGetStarted={() => goTo(routes.signup)} onLogin={() => goTo(routes.login)} />
    </>
  );
}

createRoot(document.getElementById("root")).render(<LandingPage />);

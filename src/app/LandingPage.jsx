import React from "react";
import { CookieConsentBanner } from "../components/common/CookieConsentBanner";
import Homepage from "../pages/Homepage";
import "./homepageEntry.css";

export default function LandingPage() {
  return (
    <>
      <CookieConsentBanner />
      <Homepage />
    </>
  );
}

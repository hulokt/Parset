import React, { lazy, Suspense } from "react";
import { HomeFooter, HomeNavigation } from "../components/homepage/HomeChrome";
import HomeHeroV3 from "../components/homepage/HomeHeroV3";
import "./HomepageStyles.css";

const HomeSections = lazy(() => import("../components/homepage/HomeSections"));

export default function Homepage({ onGetStarted, onLogin }) {
  return (
    <div className="think-instrument">
      <HomeNavigation onGetStarted={onGetStarted} onLogin={onLogin} />
      <main id="ti-main" tabIndex={-1}>
        <HomeHeroV3 onGetStarted={onGetStarted} />
        <Suspense fallback={<div className="ti-sections-placeholder" aria-hidden="true" />}><HomeSections /></Suspense>
      </main>
      <HomeFooter onGetStarted={onGetStarted} />
    </div>
  );
}

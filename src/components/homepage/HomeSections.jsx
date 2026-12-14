import React, { useEffect } from "react";
import { HomeFAQ } from "./HomeChrome";
import { FeatureExplorer, PerformanceExhibit } from "./HomeExhibits";
import PracticeExample from "./PracticeExample";
import ProductGallery from "./ProductGallery";
import { GettingStarted, Reviews } from "./HomeEditorial";
import AcademicAspiration from "./AcademicAspiration";

export default function HomeSections() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <>
      <FeatureExplorer />
      <PracticeExample />
      <PerformanceExhibit />
      <ProductGallery />
      <GettingStarted />
      <AcademicAspiration />
      <Reviews />
      <HomeFAQ />
    </>
  );
}

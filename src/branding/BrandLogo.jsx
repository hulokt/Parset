import React from "react";
import { brand } from "./brand";
import "./brandLogo.css";

export default function BrandLogo({ variant = "black", alternate, showAlternate = false, mark = false, decorative = false, width = 100, className = "" }) {
  const size = mark ? { width: 504, height: 511 } : { width: brand.logoWidth, height: brand.logoHeight };
  const label = decorative ? "" : brand.name;

  return (
    <span className={`pesco-logo ${className}`} style={{ width }} data-show-alternate={alternate && showAlternate ? "" : undefined}>
      <img src={mark ? brand.favicon : brand.logos[variant]} alt={label} {...size} />
      {alternate && <img src={brand.logos[alternate]} alt="" aria-hidden="true" data-alternate="" {...size} />}
    </span>
  );
}

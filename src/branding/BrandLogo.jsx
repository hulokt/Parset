import React from "react";
import { brand } from "./brand";
import useTheme from "../hooks/useTheme";
import "./brandLogo.css";

export default function BrandLogo({ variant = "theme", mark = false, decorative = false, width = 100, className = "" }) {
  const theme = useTheme();
  const color = variant === "theme" ? (theme === "dark" ? "white" : "black") : variant;
  const images = mark ? brand.marks : brand.smallLogos;
  return (
    <img className={`parset-logo ${className}`} style={{ width }}
      src={images[color] ?? images.black} alt={decorative ? "" : brand.name}
      width={mark ? 80 : 360} height={mark ? 80 : 120} />
  );
}

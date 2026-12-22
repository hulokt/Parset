import { webOrigin } from "../../supabase/functions/_shared/webOrigin.js";

export const brand = {
  name: "Parset",
  slug: "parset",
  origin: webOrigin,
  homeLabel: "Parset home",
  logos: {
    black: "/branding/Parset_logo_Black.png",
    white: "/branding/Parset_logo_White.png",
    blue: "/branding/Parset_logo_Blue.png",
  },
  smallLogos: {
    black: "/branding/parset-logo-black-360.png",
    white: "/branding/parset-logo-white-360.png",
    blue: "/branding/parset-logo-blue-360.png",
  },
  marks: {
    black: "/branding/parset-mark-black.png",
    white: "/branding/parset-mark-white.png",
  },
  favicon: "/branding/parset-favicon.svg",
  touchIcon: "/branding/parset-icon-180.png",
  colors: {
    paper: "#fcfcfb",
    navy: "#202d48",
    accent: "#394fa6",
    installTheme: "#3B82F6",
  },
  metadata: {
    title: "Parset | SAT Practice, Review, and Progress Tracking",
    description: "Practice for the SAT with custom quizzes, review missed questions, and track your progress in Math and Reading & Writing.",
    image: "/branding/parset-social.png",
    imageAlt: "Blue Parset logo on a white background",
  },
};

// Display earlier generated summaries under the current name without changing saved data.
export function currentBrandText(text) {
  return text.replace(/\b(?:pesco|thinklytics|thinkyltics)\b/gi, brand.name);
}

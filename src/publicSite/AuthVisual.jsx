import React from "react";
import { routes } from "../app/routes";
import { brand } from "../branding/brand";
import BrandLogo from "../branding/BrandLogo";
import { testimonials } from "./testimonials";

const studentReview = testimonials.find(({ title }) => /\bstudent\b/i.test(title));

export default function AuthVisual({ heading }) {
  return <aside className="ps-auth-visual" aria-labelledby="ps-auth-visual-title">
    <a className="ps-wordmark" href={routes.home} aria-label={brand.homeLabel}><BrandLogo variant="white" width={112} decorative /></a>
    <div className="ps-auth-visual-intro">
      <h2 id="ps-auth-visual-title">{heading}</h2>
      <p>Review missed questions and turn them into your next practice quiz.</p>
    </div>
    <figure className="ps-auth-quote">
      {studentReview ? <blockquote>“{studentReview.quote}”</blockquote>
        : <p>“What tripped me up, and what should I practice next?”</p>}
      <figcaption>{studentReview?.approval === "approved" ? `${studentReview.name} · ${studentReview.title}`
        : studentReview ? "Sample student quote · for layout review" : "A prompt for your next review"}</figcaption>
    </figure>
  </aside>;
}

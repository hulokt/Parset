import React, { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Star } from "lucide-react";
import { Effect, Grainient, HomeReveal, useVisualStage } from "./HomeEffects";
import { homepageAssets } from "./homepageAssets";
import { gettingStarted } from "./originalContent";
import { testimonials } from "../../publicSite/testimonials";

const onboardingImages = Object.values(homepageAssets.gettingStarted);

export function GettingStarted() {
  const [selected, setSelected] = useState(0);
  const photo = onboardingImages[selected];
  const tabs = useRef(null);
  const [stage, animate] = useVisualStage({ desktop: true });

  function navigate(event) {
    let next;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (selected + 1) % gettingStarted.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (selected + gettingStarted.length - 1) % gettingStarted.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = gettingStarted.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
    tabs.current.children[next].focus();
  }

  return (
    <section id="getting-started" className="v3-start v6-start v7-start v4-light" aria-labelledby="start-title" tabIndex={-1}>
      <svg className="v6-curve-def" width="0" height="0" aria-hidden="true">
        <defs><clipPath id="v6-start-curve" clipPathUnits="objectBoundingBox">
          <path d="M0 .068 C .34 .111 .60 -.019 1 .046 V1 H0Z" />
        </clipPath></defs>
      </svg>
      <div className="v6-start-surface">
        <div className="v3-start-bg" ref={stage} aria-hidden="true">
          {animate && <Effect>
            <Grainient colors={["#fbfcfe", "#e0e7f4", "#f5f7fc", "#e7ebf3"]} type="linear" angle={134}
              scale={1.13} speed={0.26} grainAmount={0.038} bands={2} softness={0.95}
              interactive stir={0.44} grainAnimated={false} dpr={1.25} />
          </Effect>}
        </div>
        <div className="v3-start-inner ti-wrap">
          <HomeReveal className="v3-start-heading">
            <h2 id="start-title">Getting started with Pesco</h2>
          </HomeReveal>
          <HomeReveal className="v3-start-grid">
            <div className="v3-step-tabs" role="tablist" aria-label="Getting started steps" aria-orientation="vertical"
              ref={tabs} onKeyDown={navigate} style={{ "--step-index": selected }}>
              {gettingStarted.map((item, index) => (
                <button type="button" id={`v3-step-${index}`} key={item.title} role="tab" aria-selected={selected === index}
                  aria-controls="v3-step-panel" tabIndex={selected === index ? 0 : -1} onClick={() => setSelected(index)}>
                  <small>{String(index + 1).padStart(2, "0")}</small><span>{item.title}</span>
                </button>
              ))}
            </div>
            <div className="v3-step-panel" id="v3-step-panel" role="tabpanel" aria-labelledby={`v3-step-${selected}`} tabIndex={0}>
              <div className="v4-step-media" style={{ aspectRatio: homepageAssets.previewFrames.gettingStarted }}>
                <img key={photo.src} data-active="true" src={photo.src}
                  alt={photo.alt} width={photo.width} height={photo.height}
                  style={{ objectPosition: photo.position }} loading="lazy" decoding="async" />
              </div>
              <div className="v4-step-copy">
                {gettingStarted.map((step, index) => (
                  <div key={step.title} data-active={selected === index} aria-hidden={selected !== index}>
                    <p>{step.copy}</p>
                  </div>
                ))}
              </div>
            </div>
          </HomeReveal>
        </div>
      </div>
    </section>
  );
}

function Rating({ stars }) {
  return <div className="v3-stars" role="img" aria-label={`${stars} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, star) => <Star key={star} size={16} fill={star < stars ? "currentColor" : "none"} aria-hidden="true" />)}
  </div>;
}

function reviewExcerpt(quote) {
  if (quote.length <= 88) return quote;
  return `${quote.slice(0, quote.lastIndexOf(" ", 88))}…`;
}

export function Reviews() {
  const [selected, setSelected] = useState(0);
  if (!testimonials.length) return null;
  const next = testimonials[(selected + 1) % testimonials.length];
  function move(dir) {
    setSelected((value) => (value + dir + testimonials.length) % testimonials.length);
  }

  return (
    <section className="v3-reviews v4-light" id="testimonials" aria-labelledby="reviews-title">
      <div className="v3-reviews-inner ti-wrap">
        <header>
          <HomeReveal><h2 id="reviews-title">{testimonials.some(({ approval }) => approval !== "approved")
            ? "Sample testimonials · for layout review" : "From students and educators"}</h2></HomeReveal>
          <div className="v3-pagination">
            <button type="button" onClick={() => move(-1)} aria-label="Previous testimonial"><ArrowLeft size={19} /></button>
            <span aria-live="polite">{selected + 1} / {testimonials.length}</span>
            <button type="button" onClick={() => move(1)} aria-label="Next testimonial"><ArrowRight size={19} /></button>
          </div>
        </header>
        <HomeReveal className="v3-review-article">
          <div aria-live="polite" className="v3-review-live">
            {testimonials.map((review, index) => (
              <figure key={review.name} data-active={selected === index} aria-hidden={selected !== index}>
                <Rating stars={review.stars} />
                <blockquote>“{review.quote}”</blockquote>
                <figcaption><strong>{review.name}</strong><span>{review.title}</span></figcaption>
              </figure>
            ))}
          </div>
          <button type="button" className="v4-next-review" onClick={() => move(1)} aria-label={`Next review by ${next.name}`}>
            <span className="v5-review-next-label">Next review <ArrowUpRight size={20} aria-hidden="true" /></span>
            <Rating stars={next.stars} />
            <q>{reviewExcerpt(next.quote)}</q>
            <strong>{next.name}</strong>
          </button>
        </HomeReveal>
      </div>
    </section>
  );
}


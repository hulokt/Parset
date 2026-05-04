import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUp } from "lucide-react";

import { InfiniteMovingCards } from "../components/ui/InfiniteMovingCards";
import { TracingBeam } from "../components/ui/tracing-beam";
import MagicBento from "../components/ui/MagicBento";
import Footer from "../components/layout/Footer";
import QASection from "../components/common/QASection";
import CallToAction from "../components/common/CallToAction";
import Navbar from "../components/layout/Navbar";


/* =============================================================================
   HOMEPAGE — editorial redesign
   -----------------------------------------------------------------------------
   Design principles (premium, academic, warm):
     • Cream-first canvas with a barely-there paper-grain behind everything.
     • Ink is used as a bounded editorial artifact (hero showcase card, CTA
       band) rather than a hard vertical split.
     • Unified vertical rhythm via `.hp-section` + `.hp-container`.
     • Motion is restrained: IntersectionObserver-driven reveals + a small set
       of intentional transitions (stepper cross-fade, mockup entrance, FAQ).
   ============================================================================= */

/* -----------------------------------------------------------------------------
   Utility hook: scroll-linked visibility for the back-to-top pill.
   Rather than listening to every scroll event, we just track whether the user
   is past the hero (rough threshold: 72vh).
   ----------------------------------------------------------------------------- */
const useScrolledPast = (thresholdVh = 72) => {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const check = () => {
      const threshold = (window.innerHeight * thresholdVh) / 100;
      setPast(window.scrollY > threshold);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [thresholdVh]);
  return past;
};

/* -----------------------------------------------------------------------------
   Scroll-reveal primitive — gentle IntersectionObserver fade/slide.
   Fades once on first intersection; lightweight and respects reduced motion
   via CSS (tokens.css zeroes out transitions under prefers-reduced-motion).
   ----------------------------------------------------------------------------- */
const useReveal = ({ threshold = 0.15 } = {}) => {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, shown];
};

const Reveal = ({ children, delay = 0, as: Tag = "div", className = "", style, ...rest }) => {
  const [ref, shown] = useReveal({ threshold: 0.12 });
  return (
    <Tag
      ref={ref}
      className={className}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? "translateY(0)" : "translateY(14px)",
        transition:
          "opacity 780ms cubic-bezier(0.2, 0.8, 0.2, 1), transform 780ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        transitionDelay: `${delay}ms`,
        ...style
      }}
      {...rest}
    >
      {children}
    </Tag>
  );
};

/* -----------------------------------------------------------------------------
   Slim, editorial back-to-top button.
   Paper surface on cream, square with a 1px line, accent fill on hover. Only
   renders once the user has scrolled past the hero.
   ----------------------------------------------------------------------------- */
const ScrollToTop = () => {
  const visible = useScrolledPast(80);
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Scroll to top"
      className="hp-focusable"
      style={{
        position: "fixed",
        right: "clamp(16px, 2.2vw, 28px)",
        bottom: "clamp(20px, 3vw, 32px)",
        width: 40,
        height: 40,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--paper)",
        color: "var(--ink)",
        border: "1px solid var(--line)",
        cursor: "pointer",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(10px)",
        pointerEvents: visible ? "auto" : "none",
        transition:
          "opacity 300ms ease, transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1), background 200ms ease, color 200ms ease, border-color 200ms ease",
        zIndex: 60
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = "var(--ink)";
        e.currentTarget.style.color = "var(--paper)";
        e.currentTarget.style.borderColor = "var(--ink)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "var(--paper)";
        e.currentTarget.style.color = "var(--ink)";
        e.currentTarget.style.borderColor = "var(--line)";
      }}
    >
      <ArrowUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
    </button>
  );
};

/* -----------------------------------------------------------------------------
   Hero — editorial, cream-first.
     • Left column: eyebrow, Fraunces headline, copy, CTAs, inline stat ledger.
     • Right column: a bounded ink "showcase" card containing the dashboard
       mockup and two floating accent chips.
   Nav sits on cream. No hard vertical seam — the ink is an artifact, not a
   background split.
   ----------------------------------------------------------------------------- */
const Hero = ({ onGetStarted, onLogin }) => {
  return (
    <section
      id="home"
      className="relative hero-viewport"
      style={{
        background: "var(--cream)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column"
      }}
    >
      {/* Low-contrast radial depth */}
      <div aria-hidden="true" className="hp-glow" />

      {/* Spacer equal to the navbar height so the content never sits under it */}
      <div aria-hidden="true" className="hp-nav-spacer" />

      <div
        className="hp-container hero-viewport__main"
        style={{ position: "relative", zIndex: 1, flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}
      >
        <div
          className="grid items-center"
          style={{
            gap: "clamp(40px, 6vw, 80px)",
            paddingTop: "clamp(12px, 2vh, 28px)",
            paddingBottom: "clamp(32px, 5vh, 64px)",
            gridTemplateColumns: "minmax(0, 1fr)"
          }}
        >
          <div className="hero-grid">
            {/* ── Left ── */}
            <div className="hero-copy">
              <Reveal>
                <span className="hp-eyebrow">Built for the digital SAT</span>
              </Reveal>

              <Reveal delay={60}>
                <h1
                  className="mt-6"
                  style={{
                    fontFamily: "var(--font-display, 'Fraunces', serif)",
                    fontWeight: 300,
                    fontSize: "clamp(2.85rem, 6.2vw, 5.15rem)",
                    lineHeight: 1.02,
                    letterSpacing: "-0.028em",
                    color: "var(--ink)",
                    margin: 0,
                    maxWidth: "15ch"
                  }}
                >
                  Raise your SAT score with{" "}
                  <em
                    style={{
                      fontStyle: "italic",
                      color: "var(--accent)",
                      fontWeight: 400
                    }}
                  >
                    smarter
                  </em>{" "}
                  practice.
                </h1>
              </Reveal>

              <Reveal delay={120}>
                <div
                  aria-hidden="true"
                  className="mt-6"
                  style={{ height: 2, width: 72, background: "var(--accent)" }}
                />
              </Reveal>

              <Reveal delay={160}>
                <p
                  className="hp-lede mt-6"
                  style={{ maxWidth: "48ch", fontSize: "clamp(1.05rem, 1.05rem + 0.35vw, 1.2rem)", lineHeight: 1.65 }}
                >
                  Thinklytics pinpoints exactly where you lose points, what to
                  fix next, and how to improve faster — with calm, data-driven
                  analytics built around your own mistakes.
                </p>
              </Reveal>

              <Reveal delay={220}>
                <div
                  className="mt-8 flex flex-wrap items-center"
                  style={{ gap: 12 }}
                >
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="btn btn-lg group hp-focusable"
                  >
                    Get started free
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById("how-it-works-stepper")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                    className="btn-ghost btn-lg hp-focusable"
                  >
                    See how it works
                  </button>
                  {onLogin && (
                    <button
                      type="button"
                      onClick={onLogin}
                      className="hp-focusable"
                      style={{
                        background: "transparent",
                        border: 0,
                        color: "var(--muted)",
                        padding: "0 6px",
                        height: 48,
                        cursor: "pointer",
                        fontSize: 14,
                        letterSpacing: "0.01em"
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = "var(--ink)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = "var(--muted)";
                      }}
                    >
                      I already have an account
                    </button>
                  )}
                </div>
              </Reveal>

              <Reveal delay={320}>
                <div
                  className="mt-12 border-t pt-6"
                  style={{ borderColor: "var(--line)" }}
                >
                  <div
                    className="flex flex-wrap items-baseline"
                    style={{ gap: "clamp(20px, 4vw, 48px)" }}
                  >
                    {[
                      { v: "1,000+", k: "Active students" },
                      { v: "15K+",   k: "Questions logged" },
                      { v: "+150", u: "pts", k: "Avg. score lift" }
                    ].map((s) => (
                      <div key={s.k}>
                        <div
                          className="tabular-nums"
                          style={{
                            fontFamily: "var(--font-display, 'Fraunces', serif)",
                            fontWeight: 400,
                            fontSize: "clamp(1.5rem, 2.15vw, 2rem)",
                            color: "var(--ink)",
                            lineHeight: 1,
                            letterSpacing: "-0.02em"
                          }}
                        >
                          {s.v}
                          {s.u && (
                            <span
                              style={{
                                fontFamily: "'Inter', sans-serif",
                                fontSize: "0.7em",
                                marginLeft: 4,
                                color: "var(--muted)",
                                fontWeight: 400
                              }}
                            >
                              {s.u}
                            </span>
                          )}
                        </div>
                        <div
                          className="mt-1.5"
                          style={{
                            fontSize: 11,
                            textTransform: "uppercase",
                            letterSpacing: "0.14em",
                            color: "var(--muted)"
                          }}
                        >
                          {s.k}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div
                    className="mt-5 flex items-center"
                    style={{ gap: 10, fontSize: 13, color: "var(--muted)" }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: "inline-block",
                        height: 6,
                        width: 6,
                        borderRadius: 999,
                        background: "var(--accent)"
                      }}
                    />
                    <span>
                      <strong style={{ color: "var(--ink)", fontWeight: 600 }}>
                        4.9
                      </strong>{" "}
                      · Loved by students nationwide
                    </span>
                  </div>
                </div>
              </Reveal>
            </div>

            {/* ── Right: bounded ink showcase card ── */}
            <Reveal delay={200} className="hero-showcase">
              <div
                className="relative"
                style={{
                  background: "var(--ink)",
                  color: "var(--paper)",
                  padding: "clamp(16px, 2vw, 22px)",
                  border: "1px solid var(--ink)",
                  boxShadow:
                    "0 36px 80px -48px rgba(11,11,10,0.45), 0 0 0 1px rgba(11,11,10,0.02)"
                }}
              >
                {/* Soft atmospheric glow inside the card */}
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "radial-gradient(70% 60% at 10% 0%, rgba(245,242,234,0.08), transparent 60%), " +
                      "radial-gradient(60% 50% at 95% 100%, rgba(177,86,31,0.22), transparent 55%)",
                    pointerEvents: "none"
                  }}
                />

                {/* Card header — editorial meta row */}
                <div
                  className="relative flex items-center justify-between"
                  style={{
                    padding: "4px 8px 14px",
                    borderBottom: "1px solid rgba(245,242,234,0.12)",
                    marginBottom: 14
                  }}
                >
                  <span
                    className="uppercase"
                    style={{
                      fontSize: 10.5,
                      letterSpacing: "0.18em",
                      color: "var(--muted-soft)"
                    }}
                  >
                    Dashboard · live preview
                  </span>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 10.5,
                      letterSpacing: "0.18em",
                      textTransform: "uppercase",
                      color: "var(--muted-soft)"
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: "inline-block",
                        height: 6,
                        width: 6,
                        borderRadius: 999,
                        background: "var(--accent)",
                        boxShadow: "0 0 0 3px rgba(177,86,31,0.18)"
                      }}
                    />
                    Synced
                  </span>
                </div>

                {/* Mockup — taller frame on large screens for a more product-forward hero */}
                <div className="relative hero-mock-frame">
                  <img
                    src="/images/anlyEx.png"
                    alt="Thinklytics analytics dashboard preview"
                    className="hero-mock-img block h-full w-full object-cover"
                    draggable={false}
                  />
                </div>

                {/* Card footer — inline KPI ledger */}
                <div
                  className="relative mt-4 grid grid-cols-3 gap-0"
                  style={{
                    borderTop: "1px solid rgba(245,242,234,0.12)",
                    paddingTop: 14
                  }}
                >
                  {[
                    { label: "Score", value: "1,450", hint: "+90 this month" },
                    { label: "Accuracy", value: "82%", hint: "rolling 30d" },
                    { label: "Drills", value: "48", hint: "this month" }
                  ].map((k, i) => (
                    <div
                      key={k.label}
                      className="px-3"
                      style={{
                        borderRight:
                          i < 2 ? "1px solid rgba(245,242,234,0.12)" : "none"
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          letterSpacing: "0.18em",
                          textTransform: "uppercase",
                          color: "var(--muted-soft)"
                        }}
                      >
                        {k.label}
                      </div>
                      <div
                        className="tabular-nums"
                        style={{
                          fontFamily: "var(--font-display, 'Fraunces', serif)",
                          fontWeight: 300,
                          fontSize: "clamp(1.4rem, 2vw, 1.75rem)",
                          color: "var(--paper)",
                          lineHeight: 1.1,
                          marginTop: 6,
                          letterSpacing: "-0.01em"
                        }}
                      >
                        {k.value}
                      </div>
                      <div
                        style={{
                          marginTop: 4,
                          fontSize: 11,
                          color: "var(--muted-soft)"
                        }}
                      >
                        {k.hint}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Floating chip — Focus Areas (top-left, crosses ink↔cream) */}
              <div
                aria-hidden="false"
                className="hero-chip hero-chip--tl"
                style={{
                  background: "var(--paper)",
                  border: "1px solid var(--line)",
                  padding: 14,
                  boxShadow: "0 20px 40px -28px rgba(11,11,10,0.35)"
                }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="eyebrow" style={{ fontSize: 10.5 }}>
                    Focus areas
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      color: "var(--accent)",
                      border: "1px solid var(--line)",
                      background: "var(--paper-warm)",
                      padding: "2px 8px",
                      letterSpacing: "0.1em",
                      textTransform: "uppercase"
                    }}
                  >
                    2 weak
                  </span>
                </div>
                {[
                  { l: "Geometry", p: 52 },
                  { l: "Grammar",  p: 68 },
                  { l: "Algebra",  p: 81 }
                ].map(({ l, p }) => (
                  <div key={l} className="mt-2">
                    <div className="flex items-center justify-between">
                      <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>{l}</span>
                      <span
                        className="tabular-nums"
                        style={{ fontSize: 11, color: "var(--muted)" }}
                      >
                        {p}%
                      </span>
                    </div>
                    <div style={{ height: 3, marginTop: 4, background: "var(--paper-warm)" }}>
                      <div style={{ width: `${p}%`, height: "100%", background: "var(--ink)" }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Floating chip — Score lift (bottom-right) */}
              <div
                className="hero-chip hero-chip--br"
                style={{
                  background: "var(--paper)",
                  border: "1px solid var(--line)",
                  padding: 14,
                  boxShadow: "0 20px 40px -28px rgba(11,11,10,0.35)"
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="eyebrow" style={{ fontSize: 10.5 }}>
                    Score lift
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      color: "var(--accent)",
                      border: "1px solid var(--line)",
                      background: "var(--paper-warm)",
                      padding: "2px 8px",
                      letterSpacing: "0.1em",
                      textTransform: "uppercase"
                    }}
                  >
                    +90
                  </span>
                </div>
                <div
                  className="tabular-nums"
                  style={{
                    fontFamily: "var(--font-display, 'Fraunces', serif)",
                    fontWeight: 300,
                    fontSize: "2rem",
                    color: "var(--ink)",
                    lineHeight: 1,
                    marginTop: 10,
                    letterSpacing: "-0.02em"
                  }}
                >
                  1,450
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                  from 1,360 last month
                </div>
                <div className="mt-3 flex items-end gap-[3px]" style={{ height: 28 }}>
                  {[38, 50, 44, 58, 62, 75, 88, 100].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1"
                      style={{
                        height: `${h}%`,
                        background: "var(--ink)",
                        opacity: 0.12 + i * 0.12
                      }}
                    />
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>

      {/* Hero layout CSS scoped to this component to avoid polluting tokens. */}
      <style>{`
        .hero-viewport {
          min-height: 100vh;
          min-height: 100dvh;
        }
        .hero-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(48px, 8vw, 72px);
          align-items: center;
        }
        @media (min-width: 1024px) {
          .hero-grid {
            grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
            gap: clamp(52px, 6.5vw, 96px);
            align-items: center;
          }
        }
        .hero-mock-frame {
          background: var(--paper-warm);
          overflow: hidden;
          aspect-ratio: 4 / 3;
          max-height: min(42vh, 480px);
          width: 100%;
        }
        @media (min-width: 640px) {
          .hero-mock-frame {
            aspect-ratio: 16 / 10;
            max-height: min(48vh, 540px);
          }
        }
        @media (min-width: 1024px) {
          .hero-mock-frame {
            max-height: min(52vh, 600px);
          }
        }
        .hero-mock-img { display: block; min-height: 0; }
        .hero-showcase {
          position: relative;
        }
        .hero-chip {
          position: absolute;
          width: 210px;
        }
        .hero-chip--tl { left: -22px;  top: 14%; }
        .hero-chip--br { right: -22px; bottom: 10%; width: 200px; }
        @media (max-width: 640px) {
          .hero-chip { display: none; }
        }
      `}</style>
    </section>
  );
};

/* -----------------------------------------------------------------------------
   ProcessShowcase — "Three moves, one rhythm."
   -----------------------------------------------------------------------------
   This is the page's signature dark moment. The previous version sat on cream
   and showed three skinny bars per step, which made it feel like a placeholder
   rather than a product. The redesign:

     • Full-bleed ink section (.hp-ink-section) — paper grain + bronze glow.
     • A massive Fraunces chapter numeral as a watermark behind the rail.
     • Rich, per-step product mocks instead of bars: a wrong-log capture form,
       a domain × difficulty heatmap, and a quiz UI with timer/choices.
     • Editorial gutter (eyebrow + caption + source line) frames the preview
       like a magazine spread, not a dashboard tile.
   ============================================================================= */
const PROCESS_STEPS = [
  {
    num: "01",
    kicker: "Capture",
    title: "Every mistake, in one place.",
    copy:
      "Log a wrong answer in seconds — section, domain, the choice you picked, the correct one. Thinklytics cross-references each entry with the SAT question bank so patterns surface on their own.",
    /* Editorial caption shown above the preview frame */
    figure: "Fig. 01 — Wrong-log capture",
    source: "Live · Question Bank · 1,820 entries",
    /* Discriminator for the preview renderer */
    mock: "capture",
    /* Tabular ledger that runs above the preview frame */
    ledger: [
      { k: "Logged this week",   v: "+14"  },
      { k: "Avg. tag depth",     v: "3.2"  },
      { k: "Auto-categorized",   v: "92%"  }
    ]
  },
  {
    num: "02",
    kicker: "Diagnose",
    title: "Pinpoint what's costing you points.",
    copy:
      "A single heatmap shows accuracy by section, domain, difficulty, and question type. Weak spots are flagged automatically — no scrolling through spreadsheets, no guesswork.",
    figure: "Fig. 02 — Accuracy heatmap",
    source: "Rolling 30 days · Filter: All sections",
    mock: "diagnose",
    ledger: [
      { k: "Weakest area",   v: "Geometry" },
      { k: "Below baseline", v: "3 cells"  },
      { k: "Coverage",       v: "84%"      }
    ]
  },
  {
    num: "03",
    kicker: "Drill",
    title: "Practice only where it matters.",
    copy:
      "Auto-generated quizzes pull from your own weak-spot list. Timers, elimination mode, and question flags match the real digital SAT experience — results flow back into your analytics instantly.",
    figure: "Fig. 03 — Targeted drill",
    source: "Tonight's session · 12 questions · ≈ 18 min",
    mock: "drill",
    ledger: [
      { k: "Drill length", v: "18 min" },
      { k: "Difficulty",   v: "Hard"   },
      { k: "Source pool",  v: "WL-12"  }
    ]
  }
];

/* ── Per-step product mock renderers ─────────────────────────────────────────
   Each renders a thin, plausible slice of the actual Thinklytics UI rather
   than abstract chart bars. Color-wise they use:
     • paper / paper-warm fills,
     • ink and accent strokes,
     • cream foreground text where they sit on ink.
   They are intentionally static (one quiet animation handled by ps-fade in
   the parent). The goal is "this looks like the product", not "this is a
   data viz toy".
   ──────────────────────────────────────────────────────────────────────── */
/* Capture — rebuilt as a single, top-to-bottom editorial composition so it
   reads with the same rhythm as Diagnose (caption → matrix → footer) and
   Drill (head → question → choices → footer). The previous 2-column form
   + side rail looked cramped against the others; this version uses one
   continuous panel with a quiet "recent" ribbon at the bottom. */
const CaptureMock = () => (
  <div className="ps-mock ps-mock--capture">
    <div className="ps-cap__head">
      <div className="ps-cap__head-l">
        <span className="ps-cap__eyebrow">Wrong log · entry 142</span>
        <span className="ps-cap__title">New wrong-log entry</span>
      </div>
      <span className="ps-tag ps-tag--accent">Auto-saving</span>
    </div>

    <div className="ps-cap__rows">
      <div className="ps-cap__row">
        <span className="ps-cap__label">Section</span>
        <span className="ps-cap__value">Math · Algebra</span>
      </div>
      <div className="ps-cap__row">
        <span className="ps-cap__label">Domain</span>
        <span className="ps-cap__value">Linear systems</span>
      </div>
      <div className="ps-cap__row">
        <span className="ps-cap__label">Picked</span>
        <span className="ps-cap__chip-row">
          <span className="ps-chip ps-chip--wrong">B · 12</span>
          <span className="ps-chip-arrow" aria-hidden="true">→</span>
          <span className="ps-chip ps-chip--right">D · 30</span>
        </span>
      </div>
      <div className="ps-cap__row">
        <span className="ps-cap__label">Tags</span>
        <span className="ps-cap__chip-row">
          <span className="ps-chip">elimination</span>
          <span className="ps-chip">careless</span>
          <span className="ps-chip ps-chip--more">+1</span>
        </span>
      </div>
    </div>

    <div className="ps-cap__recent">
      <div className="ps-cap__recent-head">
        <span className="ps-cap__recent-label">Recent · this week</span>
        <span className="ps-cap__recent-count tabular-nums">5 entries</span>
      </div>
      <div className="ps-cap__recent-row">
        {[
          { id: "WL-141", d: "Reading · Inference",   t: "1d" },
          { id: "WL-140", d: "Algebra · Linear sys.", t: "1d" },
          { id: "WL-139", d: "Writing · Transitions", t: "2d" }
        ].map((r) => (
          <div key={r.id} className="ps-cap__recent-cell">
            <span className="ps-cap__recent-id">{r.id}</span>
            <span className="ps-cap__recent-d">{r.d}</span>
            <span className="ps-cap__recent-t">{r.t} ago</span>
          </div>
        ))}
      </div>
    </div>

    <div className="ps-cap__cta">
      <span className="ps-cap__cta-meta">Saved 3 sec ago · synced to analytics</span>
      <span className="ps-cap__cta-button">Save & next →</span>
    </div>
  </div>
);

const DiagnoseMock = () => {
  /* Heatmap — rows are domains, columns are difficulty buckets. The numbers
     are the accuracy %. The "weak" cells (≤55%) get the accent border
     treatment so the eye is directed there immediately. */
  const matrix = [
    { d: "Algebra",   row: [88, 82, 74, 61] },
    { d: "Geometry",  row: [70, 64, 52, 41] },
    { d: "Reading",   row: [86, 78, 76, 70] },
    { d: "Writing",   row: [84, 80, 75, 64] },
    { d: "Functions", row: [82, 75, 66, 55] }
  ];
  const cols = ["Easy", "Med", "Hard", "V·Hard"];
  const cellTone = (n) => {
    if (n <= 55) return "ps-heat--weak";
    if (n <= 70) return "ps-heat--mid";
    if (n <= 80) return "ps-heat--ok";
    return "ps-heat--strong";
  };
  return (
    <div className="ps-mock ps-mock--diagnose">
      <div className="ps-heatmap__caption">
        <span className="ps-heatmap__caption-k">Domain × difficulty</span>
        <span className="ps-heatmap__caption-v">Accuracy, last 30 days</span>
      </div>
      <div className="ps-heatmap">
        <div className="ps-heatmap__head">
          <span className="ps-heatmap__head-spacer" />
          {cols.map((c) => (
            <span key={c} className="ps-heatmap__col">{c}</span>
          ))}
        </div>
        {matrix.map(({ d, row }) => (
          <div key={d} className="ps-heatmap__row">
            <span className="ps-heatmap__rowlabel">{d}</span>
            {row.map((n, i) => (
              <span
                key={i}
                className={`ps-heat ${cellTone(n)}`}
                style={{ "--n": n / 100 }}
              >
                <span className="ps-heat__n">{n}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="ps-heat-footer">
        <div className="ps-heat-legend">
          {[
            { c: "ps-heat--weak",   l: "≤ 55"  },
            { c: "ps-heat--mid",    l: "56–70" },
            { c: "ps-heat--ok",     l: "71–80" },
            { c: "ps-heat--strong", l: "81+"   }
          ].map(({ c, l }) => (
            <span key={l} className="ps-heat-legend__item">
              <span className={`ps-legend-swatch ${c}`} />
              {l}%
            </span>
          ))}
        </div>
        <span className="ps-heat-flag">
          <span className="ps-heat-flag__dot" /> 3 weak cells flagged
        </span>
      </div>
    </div>
  );
};

const DrillMock = () => (
  <div className="ps-mock ps-mock--drill">
    <div className="ps-drill__head">
      <div className="ps-drill__pill">
        <span className="ps-drill__pill-dot" /> Live · Question 4 of 12
      </div>
      <div className="ps-drill__timer">
        <span className="ps-drill__timer-label">Remaining</span>
        <span className="ps-drill__timer-val tabular-nums">12:45</span>
      </div>
    </div>
    <div className="ps-drill__progress" aria-hidden="true">
      <div className="ps-drill__progress-fill" />
    </div>
    <div className="ps-drill__question">
      <span className="ps-drill__qmeta">Math · Algebra · Hard</span>
      <p className="ps-drill__qtext">
        If 3<em>x</em> + 7 = 22, what is the value of 6<em>x</em> ?
      </p>
    </div>
    <div className="ps-drill__choices">
      {[
        { l: "A", v: "5",  state: "off" },
        { l: "B", v: "10", state: "elim" },
        { l: "C", v: "30", state: "selected" },
        { l: "D", v: "45", state: "off" }
      ].map((c) => (
        <div key={c.l} className={`ps-drill__choice ps-drill__choice--${c.state}`}>
          <span className="ps-drill__choice-letter">{c.l}</span>
          <span className="ps-drill__choice-val">{c.v}</span>
          {c.state === "elim" && <span className="ps-drill__choice-strike" aria-hidden="true" />}
        </div>
      ))}
    </div>
    <div className="ps-drill__footer">
      <span className="ps-drill__flag">
        <span className="ps-drill__flag-mark" /> Flagged for review
      </span>
      <span className="ps-drill__action">Submit & next →</span>
    </div>
  </div>
);

const ProcessShowcase = () => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef(null);

  // Observe whether the section is visible — only auto-advance when it is.
  useEffect(() => {
    if (!sectionRef.current) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio > 0.3),
      { threshold: [0, 0.3, 0.6, 1] }
    );
    io.observe(sectionRef.current);
    return () => io.disconnect();
  }, []);

  // Respect reduced motion — don't auto-advance at all.
  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  }, []);

  useEffect(() => {
    if (!inView || paused || reducedMotion) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % PROCESS_STEPS.length);
    }, 7200);
    return () => window.clearInterval(id);
  }, [inView, paused, reducedMotion]);

  const current = PROCESS_STEPS[active];

  const renderMock = () => {
    switch (current.mock) {
      case "capture":  return <CaptureMock />;
      case "diagnose": return <DiagnoseMock />;
      case "drill":    return <DrillMock />;
      default:         return null;
    }
  };

  return (
    <section
      id="how-it-works-stepper"
      ref={sectionRef}
      className="hp-section hp-ink-section"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Massive editorial chapter numeral — sits behind everything as a
          watermark. Updates with the active step so the page reads as a
          slowly-turning magazine spread. */}
      <div aria-hidden="true" className="ps-watermark">{current.num}</div>

      <div className="hp-container">
        <Reveal>
          <div className="ps-header">
            <div className="ps-header__lead">
              <span className="hp-eyebrow">How it works, in motion</span>
              <h2 className="hp-display mt-4">
                Three moves, <em>one</em> rhythm.
              </h2>
            </div>
            <div className="ps-header__right">
              <p className="hp-lede">
                Log, diagnose, drill — the same loop every top scorer runs.
                Thinklytics just makes it quieter, sharper, and yours.
              </p>
              <div className="ps-header__meta">
                <span className="ps-header__meta-k">Section</span>
                <span className="ps-header__meta-v">02 · Workflow</span>
                <span className="ps-header__meta-rule" aria-hidden="true" />
                <span className="ps-header__meta-k">Edition</span>
                <span className="ps-header__meta-v">Spring 2026</span>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="ps-grid">
          {/* ── Left rail: editorial table-of-contents ── */}
          <div role="tablist" aria-label="Workflow steps" className="ps-rail">
            {PROCESS_STEPS.map((s, i) => {
              const isActive = i === active;
              return (
                <button
                  key={s.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`ps-panel-${s.num}`}
                  id={`ps-tab-${s.num}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                      e.preventDefault();
                      setActive((a) => (a + 1) % PROCESS_STEPS.length);
                    }
                    if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                      e.preventDefault();
                      setActive((a) => (a - 1 + PROCESS_STEPS.length) % PROCESS_STEPS.length);
                    }
                  }}
                  className={`ps-tab hp-focusable ${isActive ? "ps-tab--active" : ""}`}
                >
                  <span className="ps-tab__rail" aria-hidden="true" />
                  <span className="ps-tab__num tabular-nums">{s.num}</span>
                  <span className="ps-tab__body">
                    <span className="ps-tab__kicker">{s.kicker}</span>
                    <span className="ps-tab__title">{s.title}</span>
                    <span className="ps-copy" data-open={isActive ? "true" : "false"}>
                      <span className="ps-copy-inner">{s.copy}</span>
                    </span>
                  </span>
                </button>
              );
            })}

            {/* Progress + step counter */}
            <div className="ps-rail__footer">
              <div className="ps-rail__dots">
                {PROCESS_STEPS.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Go to step ${i + 1}`}
                    onClick={() => setActive(i)}
                    className="hp-focusable ps-dot"
                    data-active={i === active ? "true" : "false"}
                  />
                ))}
              </div>
              <span className="ps-rail__counter tabular-nums">
                {String(active + 1).padStart(2, "0")} / {String(PROCESS_STEPS.length).padStart(2, "0")}
              </span>
            </div>
          </div>

          {/* ── Right: editorial preview frame ── */}
          <div
            id={`ps-panel-${current.num}`}
            role="tabpanel"
            aria-labelledby={`ps-tab-${current.num}`}
            className="ps-preview"
          >
            {/* Top meta strip — figure label / source / live dot */}
            <div className="ps-preview__meta">
              <span className="ps-preview__figure">{current.figure}</span>
              <span className="ps-preview__source">
                <span aria-hidden="true" className="ps-preview__source-dot" />
                {current.source}
              </span>
            </div>

            {/* The actual product mock card */}
            <div key={`mock-${active}`} className="ps-preview__frame ps-fade">
              {renderMock()}
            </div>

            {/* Inline ledger row — three KPIs that change with the step */}
            <div className="ps-preview__ledger">
              {current.ledger.map((l, i) => (
                <div key={l.k} className={`ps-ledger ${i === 0 ? "ps-ledger--lead" : ""}`}>
                  <span className="ps-ledger__k">{l.k}</span>
                  <span className="ps-ledger__v tabular-nums">{l.v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        /* Header — masthead style two-up */
        .ps-header {
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(20px, 3vw, 36px);
          margin-bottom: clamp(40px, 6vw, 64px);
        }
        @media (min-width: 960px) {
          .ps-header {
            grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
            align-items: end;
          }
        }
        .ps-header__right { display: flex; flex-direction: column; gap: 18px; }
        .ps-header__meta {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px 14px;
          padding-top: 16px;
          border-top: 1px solid rgba(245, 242, 234, 0.14);
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--muted-soft);
        }
        .ps-header__meta-k { color: var(--muted-soft); }
        .ps-header__meta-v { color: var(--paper); font-weight: 500; }
        .ps-header__meta-rule {
          flex: 0 0 auto;
          width: 22px;
          height: 1px;
          background: var(--accent);
          opacity: 0.7;
        }

        /* Watermark numeral — sits behind the rail/preview, anchored to the
           top-right of the section so it reads as a chapter mark. */
        .ps-watermark {
          position: absolute;
          right: clamp(-12px, -0.5vw, 24px);
          top: clamp(36px, 8vh, 96px);
          font-family: var(--font-display, 'Fraunces', serif);
          font-style: italic;
          font-weight: 200;
          font-size: clamp(16rem, 30vw, 32rem);
          line-height: 0.85;
          letter-spacing: -0.04em;
          color: rgba(245, 242, 234, 0.04);
          pointer-events: none;
          user-select: none;
          z-index: 0;
          mix-blend-mode: screen;
        }

        /* Grid: rail (left) + preview (right) */
        .ps-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(36px, 5vw, 64px);
          align-items: start;
          position: relative;
          z-index: 1;
        }
        @media (min-width: 1024px) {
          .ps-grid {
            grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
          }
        }

        /* ── Left rail (table of contents) ─────────────────────────────────── */
        .ps-rail { display: flex; flex-direction: column; }

        .ps-tab {
          position: relative;
          display: grid;
          grid-template-columns: 56px 1fr;
          align-items: start;
          gap: 18px;
          text-align: left;
          background: transparent;
          border: 0;
          border-top: 1px solid rgba(245, 242, 234, 0.14);
          padding: clamp(20px, 2.4vw, 28px) 8px clamp(20px, 2.4vw, 28px) 18px;
          cursor: pointer;
          width: 100%;
          color: var(--paper);
          transition: background 280ms ease;
        }
        .ps-tab:last-of-type { border-bottom: 1px solid rgba(245, 242, 234, 0.14); }
        .ps-tab:hover { background: rgba(245, 242, 234, 0.025); }

        .ps-tab__rail {
          position: absolute;
          left: 0; top: 0; bottom: 0;
          width: 2px;
          background: transparent;
          transition: background 240ms ease;
        }
        .ps-tab--active .ps-tab__rail { background: var(--accent); }

        .ps-tab__num {
          font-family: var(--font-display, 'Fraunces', serif);
          font-style: italic;
          font-weight: 300;
          font-size: 26px;
          line-height: 1;
          color: rgba(245, 242, 234, 0.42);
          padding-top: 4px;
          letter-spacing: -0.01em;
          transition: color 240ms ease;
        }
        .ps-tab--active .ps-tab__num { color: var(--accent); }

        .ps-tab__kicker {
          display: block;
          font-size: 10.5px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: rgba(245, 242, 234, 0.5);
          margin-bottom: 8px;
          transition: color 240ms ease;
        }
        .ps-tab--active .ps-tab__kicker { color: var(--accent); }

        .ps-tab__title {
          display: block;
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 400;
          font-size: clamp(1.15rem, 1.6vw, 1.45rem);
          line-height: 1.25;
          letter-spacing: -0.01em;
          color: rgba(245, 242, 234, 0.62);
          transition: color 240ms ease;
        }
        .ps-tab--active .ps-tab__title { color: var(--paper); }

        /* Inline copy reveal — animates with grid-row collapse so there is
           no layout jump as the active row changes. */
        .ps-copy {
          display: grid;
          grid-template-rows: 0fr;
          margin-top: 0;
          transition:
            grid-template-rows 420ms cubic-bezier(0.2, 0.8, 0.2, 1),
            margin-top 420ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }
        .ps-copy[data-open="true"] {
          grid-template-rows: 1fr;
          margin-top: 14px;
        }
        .ps-copy-inner {
          display: block;
          overflow: hidden;
          color: rgba(245, 242, 234, 0.68);
          font-size: 14.5px;
          line-height: 1.7;
          max-width: 48ch;
          opacity: 0;
          transform: translateY(4px);
          transition:
            opacity 360ms cubic-bezier(0.2, 0.8, 0.2, 1) 80ms,
            transform 360ms cubic-bezier(0.2, 0.8, 0.2, 1) 80ms;
        }
        .ps-copy[data-open="true"] .ps-copy-inner {
          opacity: 1;
          transform: translateY(0);
        }

        .ps-rail__footer {
          margin-top: 22px;
          display: flex;
          align-items: center;
          gap: 14px;
          padding-left: 18px;
        }
        .ps-rail__dots { display: inline-flex; align-items: center; gap: 8px; }
        .ps-dot {
          display: inline-block;
          height: 3px;
          width: 14px;
          background: rgba(245, 242, 234, 0.2);
          border: 0;
          padding: 0;
          cursor: pointer;
          transition: width 320ms ease, background 240ms ease;
        }
        .ps-dot[data-active="true"] {
          width: 32px;
          background: var(--paper);
        }
        .ps-rail__counter {
          margin-left: auto;
          font-size: 11px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: rgba(245, 242, 234, 0.55);
        }

        /* ── Preview frame ─────────────────────────────────────────────────── */
        .ps-preview {
          position: relative;
          display: flex;
          flex-direction: column;
        }

        .ps-preview__meta {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 14px;
          padding: 0 4px 14px;
          border-bottom: 1px solid rgba(245, 242, 234, 0.16);
          margin-bottom: 16px;
        }
        .ps-preview__figure {
          font-family: var(--font-display, 'Fraunces', serif);
          font-style: italic;
          font-weight: 300;
          font-size: 13.5px;
          color: var(--paper);
          letter-spacing: 0.005em;
        }
        .ps-preview__source {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 10.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: rgba(245, 242, 234, 0.55);
        }
        .ps-preview__source-dot {
          display: inline-block;
          height: 6px; width: 6px;
          border-radius: 999px;
          background: var(--accent);
          box-shadow: 0 0 0 3px rgba(177, 86, 31, 0.18);
        }

        /* The actual paper card holding the per-step product mock.
           Height is LOCKED so all three mocks stay exactly the same size —
           swapping between Capture / Diagnose / Drill no longer reflows the
           page. The preview is a flex column; each mock fills it with
           flex: 1 children so they all visually sit on the same baseline.
           Height transition is a guard for any hairline pixel difference
           caused by mock-specific paddings. */
        .ps-preview__frame {
          position: relative;
          background: var(--paper);
          color: var(--ink);
          border: 1px solid rgba(245, 242, 234, 0.12);
          padding: clamp(20px, 2.6vw, 30px);
          height: clamp(440px, 56vh, 540px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.05) inset,
            0 36px 80px -52px rgba(0, 0, 0, 0.6),
            0 0 0 1px rgba(11, 11, 10, 0.04);
        }
        .ps-preview__frame > * { flex: 1 1 auto; min-height: 0; }

        .ps-preview__ledger {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          margin-top: 16px;
          border-top: 1px solid rgba(245, 242, 234, 0.16);
          padding-top: 16px;
        }
        .ps-ledger {
          padding: 0 14px;
          border-left: 1px solid rgba(245, 242, 234, 0.14);
        }
        .ps-ledger:first-child { padding-left: 4px; border-left: 0; }
        .ps-ledger__k {
          display: block;
          font-size: 10.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: rgba(245, 242, 234, 0.5);
        }
        .ps-ledger__v {
          display: block;
          margin-top: 4px;
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 300;
          font-size: clamp(20px, 2.2vw, 28px);
          color: var(--paper);
          letter-spacing: -0.01em;
          line-height: 1.1;
        }
        .ps-ledger--lead .ps-ledger__v { color: var(--accent); }

        /* Pure opacity cross-fade — no translate, no height change.
           The frame itself is height-locked, so this swap can never push
           the page or "snap". */
        .ps-fade { animation: ps-fade-in 480ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
        @keyframes ps-fade-in {
          0%   { opacity: 0; }
          60%  { opacity: 0.6; }
          100% { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ps-fade { animation: none; }
        }

        /* ════════════════════════════════════════════════════════════════════
           Per-mock styles — kept here so the whole stepper lives in one place.
           ════════════════════════════════════════════════════════════════════ */

        /* All three mocks fill the locked frame from top to bottom and use
           the same baseline rhythm: a head row, a body region that flexes,
           a quiet ribbon, and a CTA / footer row. */
        .ps-mock {
          display: flex;
          flex-direction: column;
          height: 100%;
          gap: clamp(14px, 1.4vw, 18px);
        }

        /* ── 01 Capture — single-column editorial composition ──────────────── */
        .ps-cap__head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
          padding-bottom: 14px;
          border-bottom: 1px solid var(--line);
          flex: 0 0 auto;
        }
        .ps-cap__head-l { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .ps-cap__eyebrow {
          font-size: 10.5px;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ps-cap__title {
          font-family: var(--font-display, 'Fraunces', serif);
          font-size: clamp(17px, 1.7vw, 20px);
          font-weight: 400;
          color: var(--ink);
          letter-spacing: -0.012em;
          line-height: 1.2;
        }

        .ps-tag {
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 10px;
          font-weight: 500;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--muted);
          padding: 4px 9px;
          border: 1px solid var(--line);
          white-space: nowrap;
        }
        .ps-tag--accent {
          color: var(--accent);
          border-color: rgba(177, 86, 31, 0.32);
          background: rgba(177, 86, 31, 0.06);
        }
        .ps-tag--accent::before {
          content: "";
          width: 5px; height: 5px;
          background: var(--accent);
          border-radius: 999px;
          box-shadow: 0 0 0 3px rgba(177, 86, 31, 0.18);
        }

        /* Form rows expand to fill the middle of the frame so the whole
           composition sits on the same baseline as Diagnose / Drill. */
        .ps-cap__rows {
          display: flex;
          flex-direction: column;
          flex: 1 1 auto;
          min-height: 0;
        }
        .ps-cap__row {
          display: grid;
          grid-template-columns: 92px 1fr;
          gap: 14px;
          align-items: center;
          padding: 12px 0;
          border-bottom: 1px solid var(--line);
          flex: 1 1 0;
          min-height: 44px;
        }
        .ps-cap__rows .ps-cap__row:last-child { border-bottom: 0; }
        .ps-cap__label {
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ps-cap__value {
          font-size: 14px;
          color: var(--ink);
        }
        .ps-cap__chip-row {
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
        }

        .ps-chip-arrow {
          color: var(--muted);
          font-size: 11px;
          padding: 0 2px;
        }
        .ps-chip {
          font-size: 11px;
          letter-spacing: 0.04em;
          padding: 3px 8px;
          border: 1px solid var(--line);
          color: var(--ink);
          background: var(--paper);
          white-space: nowrap;
        }
        .ps-chip--wrong {
          color: #8C2E1E;
          border-color: rgba(140, 46, 30, 0.32);
          background: rgba(140, 46, 30, 0.06);
        }
        .ps-chip--right {
          color: var(--accent);
          border-color: rgba(177, 86, 31, 0.32);
          background: rgba(177, 86, 31, 0.06);
        }
        .ps-chip--more { color: var(--muted); }

        /* Recent ribbon — three compact tiles, replaces the old right rail.
           Reads as one horizontal stripe so the figure stays single-area. */
        .ps-cap__recent {
          flex: 0 0 auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding-top: 14px;
          border-top: 1px solid var(--line);
        }
        .ps-cap__recent-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ps-cap__recent-row {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .ps-cap__recent-cell {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 9px 11px;
          background: var(--paper-warm);
          border: 1px solid var(--line);
          min-width: 0;
        }
        .ps-cap__recent-id {
          font-family: ui-monospace, "JetBrains Mono", monospace;
          font-size: 10px;
          letter-spacing: 0.06em;
          color: var(--muted);
        }
        .ps-cap__recent-d {
          font-size: 12px;
          color: var(--ink-soft);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .ps-cap__recent-t {
          font-family: ui-monospace, "JetBrains Mono", monospace;
          font-size: 10px;
          letter-spacing: 0.06em;
          color: var(--muted-soft);
        }
        @media (max-width: 600px) {
          .ps-cap__recent-row {
            grid-template-columns: 1fr;
          }
        }

        .ps-cap__cta {
          flex: 0 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding-top: 14px;
          border-top: 1px solid var(--line);
        }
        .ps-cap__cta-meta {
          font-size: 10.5px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ps-cap__cta-button {
          font-size: 11.5px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--paper);
          background: var(--ink);
          padding: 8px 14px;
          border: 1px solid var(--ink);
          white-space: nowrap;
        }

        /* ── 02 Diagnose — heatmap ─────────────────────────────────────────── */
        .ps-mock--diagnose { gap: 14px; }
        .ps-heatmap__caption {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          padding-bottom: 10px;
          border-bottom: 1px solid var(--line);
          flex: 0 0 auto;
        }
        .ps-heatmap__caption-k {
          font-family: var(--font-display, 'Fraunces', serif);
          font-style: italic;
          font-weight: 400;
          font-size: 14px;
          color: var(--ink);
        }
        .ps-heatmap__caption-v {
          font-size: 10.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
        }

        .ps-heatmap {
          display: flex;
          flex-direction: column;
          gap: 6px;
          flex: 1 1 auto;
          min-height: 0;
        }
        .ps-heatmap__head,
        .ps-heatmap__row {
          display: grid;
          grid-template-columns: minmax(72px, 92px) repeat(4, minmax(0, 1fr));
          gap: 6px;
        }
        .ps-heatmap__row { flex: 1 1 0; min-height: 0; }
        .ps-heatmap__head { padding: 0 0 4px; flex: 0 0 auto; }
        .ps-heatmap__head-spacer { display: block; }
        .ps-heatmap__col {
          text-align: center;
          font-size: 10px;
          font-weight: 500;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--muted);
          padding: 4px 0;
        }
        .ps-heatmap__rowlabel {
          display: flex;
          align-items: center;
          font-size: 12.5px;
          color: var(--ink);
        }
        .ps-heat {
          position: relative;
          min-height: 36px;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(177, 86, 31, calc(var(--n, 0.5) * 0.85 + 0.05));
          color: var(--paper);
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 400;
          font-size: 13.5px;
          letter-spacing: 0;
          transition: transform 220ms ease, outline-color 200ms ease;
          outline: 1px solid transparent;
        }
        .ps-heat:hover { transform: scale(1.04); z-index: 1; outline-color: var(--ink); }
        .ps-heat__n { position: relative; z-index: 1; }
        .ps-heat--strong { background: rgba(11, 11, 10, 0.92);  color: var(--paper); }
        .ps-heat--ok     { background: rgba(11, 11, 10, 0.55);  color: var(--paper); }
        .ps-heat--mid    { background: rgba(177, 86, 31, 0.58); color: var(--paper); }
        .ps-heat--weak   {
          background: rgba(177, 86, 31, 0.95);
          color: var(--paper);
          outline: 1.5px solid var(--ink);
          outline-offset: -1.5px;
        }

        .ps-heat-footer {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px 16px;
          padding-top: 14px;
          border-top: 1px solid var(--line);
          font-size: 11px;
          color: var(--muted);
          flex: 0 0 auto;
        }
        .ps-heat-legend {
          display: inline-flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px 12px;
        }
        .ps-heat-legend__item {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.08em;
          color: var(--muted);
        }
        .ps-legend-swatch {
          display: inline-block;
          width: 10px; height: 10px;
          /* the .ps-heat--* classes below paint the swatch fill */
        }
        .ps-heat-flag {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--accent);
          white-space: nowrap;
        }
        .ps-heat-flag__dot {
          width: 7px; height: 7px;
          background: var(--accent);
          border-radius: 999px;
          box-shadow: 0 0 0 3px rgba(177, 86, 31, 0.18);
        }

        /* ── 03 Drill — quiz UI ────────────────────────────────────────────── */
        .ps-mock--drill { gap: 14px; }
        .ps-drill__head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding-bottom: 14px;
          border-bottom: 1px solid var(--line);
          flex: 0 0 auto;
        }
        .ps-drill__pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--ink);
          padding: 6px 11px;
          border: 1px solid var(--line);
          background: var(--paper-warm);
        }
        .ps-drill__pill-dot {
          width: 6px; height: 6px;
          background: var(--accent);
          border-radius: 999px;
          box-shadow: 0 0 0 3px rgba(177, 86, 31, 0.18);
        }
        .ps-drill__timer {
          display: inline-flex;
          align-items: baseline;
          gap: 10px;
        }
        .ps-drill__timer-label {
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ps-drill__timer-val {
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 300;
          font-size: clamp(22px, 2.4vw, 28px);
          color: var(--ink);
          letter-spacing: -0.012em;
          line-height: 1;
        }
        .ps-drill__progress {
          height: 3px;
          background: var(--paper-warm);
          overflow: hidden;
          flex: 0 0 auto;
        }
        .ps-drill__progress-fill {
          width: 33%;
          height: 100%;
          background: var(--ink);
          animation: ps-drill-fill 1200ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }
        @keyframes ps-drill-fill {
          from { width: 0; }
          to   { width: 33%; }
        }
        .ps-drill__question {
          padding: 18px 0;
          border-bottom: 1px solid var(--line);
          flex: 1 1 auto;
          min-height: 0;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        .ps-drill__qmeta {
          display: block;
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
          margin-bottom: 12px;
        }
        .ps-drill__qtext {
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 400;
          font-size: clamp(18px, 1.8vw, 22px);
          color: var(--ink);
          line-height: 1.4;
          margin: 0;
          letter-spacing: -0.012em;
          max-width: 36ch;
        }
        .ps-drill__qtext em {
          font-style: italic;
          font-weight: 500;
        }
        .ps-drill__choices {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          flex: 0 0 auto;
        }
        .ps-drill__choice {
          position: relative;
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 13px 16px;
          border: 1px solid var(--line);
          background: var(--paper);
          color: var(--ink);
          transition: background 200ms ease, border-color 200ms ease, color 200ms ease;
        }
        .ps-drill__choice--selected {
          background: var(--ink);
          border-color: var(--ink);
          color: var(--paper);
          box-shadow: 0 10px 22px -14px rgba(0, 0, 0, 0.5);
        }
        .ps-drill__choice--elim {
          color: var(--muted-soft);
          background: var(--paper-warm);
          border-color: var(--line);
        }
        .ps-drill__choice-letter {
          font-family: var(--font-display, 'Fraunces', serif);
          font-style: italic;
          font-weight: 400;
          font-size: 14px;
          color: var(--muted);
          width: 14px;
          text-align: center;
          line-height: 1;
        }
        .ps-drill__choice--selected .ps-drill__choice-letter { color: var(--accent); }
        .ps-drill__choice-val {
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 400;
          font-size: 17px;
          letter-spacing: -0.005em;
          line-height: 1;
        }
        .ps-drill__choice-strike {
          position: absolute;
          left: 16px; right: 16px;
          top: 50%;
          height: 1px;
          background: var(--muted-soft);
          opacity: 0.55;
          transform: translateY(-50%);
        }
        .ps-drill__footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding-top: 14px;
          margin-top: auto;
          border-top: 1px solid var(--line);
        }
        .ps-drill__flag {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ps-drill__flag-mark {
          display: inline-block;
          width: 8px; height: 10px;
          background: var(--accent);
          clip-path: polygon(0 0, 100% 0, 100% 75%, 50% 100%, 0 75%);
        }
        .ps-drill__action {
          font-size: 11.5px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--paper);
          background: var(--ink);
          padding: 8px 14px;
          border: 1px solid var(--ink);
          white-space: nowrap;
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-fade,
          .ps-copy,
          .ps-copy-inner,
          .ps-drill__progress-fill {
            animation: none !important;
            transition: none !important;
          }
          .ps-drill__progress-fill { width: 33%; }
        }
      `}</style>
    </section>
  );
};

/* -----------------------------------------------------------------------------
   Homepage root
   ----------------------------------------------------------------------------- */
const Homepage = ({ onGetStarted, onLogin }) => {
  useEffect(() => {
    const wasDark = document.documentElement.classList.contains("dark");
    document.documentElement.classList.remove("dark");
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((m) => {
        if (m.type === "attributes" && m.attributeName === "class") {
          if (document.documentElement.classList.contains("dark")) {
            document.documentElement.classList.remove("dark");
          }
        }
      });
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"]
    });
    return () => {
      observer.disconnect();
      if (wasDark) document.documentElement.classList.add("dark");
    };
  }, []);

  return (
    <div className="hp-root" style={{ color: "var(--ink)" }}>
      {/* Navigation — non-sticky on the homepage; back-to-top handles return. */}
      <Navbar onGetStarted={onGetStarted} onLogin={onLogin} nonSticky />

      <ScrollToTop />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <Hero onGetStarted={onGetStarted} onLogin={onLogin} />

      {/* ── Process stepper (now an ink editorial section) ───────────────── */}
      <ProcessShowcase />

      {/* ── Product surfaces — "Everything you need to excel" ──────────────
           Editorial dashboard preview with annotation chips and an inline
           ledger. Sits on cream so the previous ink section reads as a
           true contrast moment, not just a tone shift. */}
      <section id="features" className="hp-section hp-wash" style={{ position: "relative" }}>
        <div className="hp-container">
          <Reveal>
            <div
              className="grid mb-10 sm:mb-14"
              style={{
                gridTemplateColumns: "minmax(0, 1fr)",
                gap: "clamp(20px, 3vw, 36px)"
              }}
            >
              <div className="excel-head">
                <div className="excel-head__lead">
                  <span className="hp-eyebrow">The dashboard</span>
                  <h2 className="hp-display mt-4">
                    Everything you need to <em>excel</em>.
                  </h2>
                </div>
                <p className="hp-lede excel-head__copy">
                  Calm, connected tools that turn every practice session into
                  measurable progress — one quiet dashboard, one clear direction.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Editorial dashboard frame — paper surface, ink-glow shadow, and
              two annotation chips that point at real parts of the screenshot. */}
          <Reveal delay={120}>
            <div className="excel-stage">
              <div className="excel-frame">
                {/* meta strip */}
                <div className="excel-frame__meta">
                  <span className="excel-frame__title">Thinklytics · Analytics</span>
                  <span className="excel-frame__live">
                    <span aria-hidden="true" className="excel-frame__live-dot" />
                    Live preview · Spring 2026
                  </span>
                </div>
                <div className="excel-frame__image-wrap">
                  <img
                    src="/images/anlyEx.png"
                    alt="Thinklytics Analytics Dashboard"
                    className="block h-full w-full object-contain"
                    draggable={false}
                  />
                </div>

                {/* Inline KPI ledger — sits inside the frame so the screenshot
                    isn't a bare image floating on the page. */}
                <div className="excel-frame__ledger">
                  {[
                    { k: "Sections tracked", v: "4 · live" },
                    { k: "Auto-flagged",     v: "3 weak"  },
                    { k: "Sync",             v: "Realtime" },
                    { k: "Source",           v: "Your log" }
                  ].map((l) => (
                    <div key={l.k} className="excel-frame__ledger-cell">
                      <span className="excel-frame__ledger-k">{l.k}</span>
                      <span className="excel-frame__ledger-v">{l.v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Annotation chip — top right, points at the trend area */}
              <div className="excel-anno excel-anno--tr">
                <span className="excel-anno__lead">A</span>
                <div className="excel-anno__body">
                  <span className="excel-anno__k">Score trend</span>
                  <span className="excel-anno__v">7- and 30-day rolling</span>
                </div>
              </div>

              {/* Annotation chip — bottom left, points at the heatmap */}
              <div className="excel-anno excel-anno--bl">
                <span className="excel-anno__lead">B</span>
                <div className="excel-anno__body">
                  <span className="excel-anno__k">Domain heatmap</span>
                  <span className="excel-anno__v">Weak cells flagged</span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        <style>{`
          .excel-head {
            display: grid;
            grid-template-columns: 1fr;
            gap: clamp(18px, 2.4vw, 28px);
          }
          @media (min-width: 960px) {
            .excel-head {
              grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
              align-items: end;
            }
          }
          .excel-head__copy { max-width: 52ch; }

          .excel-stage {
            position: relative;
            margin: 0 auto;
            max-width: 1100px;
          }
          .excel-frame {
            position: relative;
            background: var(--paper);
            border: 1px solid var(--line);
            padding: clamp(10px, 1.4vw, 18px);
            box-shadow:
              0 1px 0 rgba(255, 255, 255, 0.5) inset,
              0 40px 80px -56px rgba(11, 11, 10, 0.34),
              0 14px 28px -20px rgba(11, 11, 10, 0.16);
          }
          .excel-frame__meta {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 4px 6px 12px;
            border-bottom: 1px solid var(--line);
            margin-bottom: 12px;
          }
          .excel-frame__title {
            font-size: 10.5px;
            letter-spacing: 0.18em;
            text-transform: uppercase;
            color: var(--muted);
          }
          .excel-frame__live {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            font-size: 10px;
            letter-spacing: 0.2em;
            text-transform: uppercase;
            color: var(--muted);
          }
          .excel-frame__live-dot {
            display: inline-block;
            width: 6px; height: 6px;
            background: var(--accent);
            border-radius: 999px;
            box-shadow: 0 0 0 3px rgba(177, 86, 31, 0.18);
          }
          .excel-frame__image-wrap {
            background: var(--paper-warm);
            overflow: hidden;
            border: 1px solid var(--line);
          }
          .excel-frame__ledger {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            margin-top: 14px;
            padding-top: 14px;
            border-top: 1px solid var(--line);
            gap: 0;
          }
          @media (min-width: 720px) {
            .excel-frame__ledger { grid-template-columns: repeat(4, 1fr); }
          }
          .excel-frame__ledger-cell {
            padding: 0 14px;
            border-left: 1px solid var(--line);
          }
          .excel-frame__ledger-cell:nth-child(1),
          .excel-frame__ledger-cell:nth-child(3) { border-left: 0; padding-left: 4px; }
          @media (min-width: 720px) {
            .excel-frame__ledger-cell:nth-child(1) { border-left: 0; padding-left: 4px; }
            .excel-frame__ledger-cell:nth-child(3) { border-left: 1px solid var(--line); padding-left: 14px; }
          }
          .excel-frame__ledger-k {
            display: block;
            font-size: 10px;
            letter-spacing: 0.18em;
            text-transform: uppercase;
            color: var(--muted);
          }
          .excel-frame__ledger-v {
            display: block;
            margin-top: 4px;
            font-family: var(--font-display, 'Fraunces', serif);
            font-weight: 400;
            font-size: clamp(15px, 1.3vw, 18px);
            color: var(--ink);
            letter-spacing: -0.005em;
          }

          /* Annotation chips — small editorial labels with a leading badge.
             Hidden on small screens so the dashboard image dominates. */
          .excel-anno {
            display: none;
          }
          @media (min-width: 1024px) {
            .excel-anno {
              position: absolute;
              display: inline-flex;
              align-items: center;
              gap: 12px;
              padding: 12px 16px;
              background: var(--paper);
              border: 1px solid var(--line);
              box-shadow: 0 18px 36px -22px rgba(11, 11, 10, 0.3);
            }
          }
          .excel-anno--tr { right: -28px; top: 18%; }
          .excel-anno--bl { left:  -28px; bottom: 22%; }
          .excel-anno__lead {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 28px; height: 28px;
            background: var(--ink);
            color: var(--accent);
            font-family: var(--font-display, 'Fraunces', serif);
            font-style: italic;
            font-size: 14px;
          }
          .excel-anno__body { display: flex; flex-direction: column; }
          .excel-anno__k {
            font-size: 10px;
            letter-spacing: 0.18em;
            text-transform: uppercase;
            color: var(--muted);
          }
          .excel-anno__v {
            font-family: var(--font-display, 'Fraunces', serif);
            font-weight: 400;
            font-size: 14px;
            color: var(--ink);
            letter-spacing: -0.005em;
            margin-top: 2px;
          }
        `}</style>
      </section>

      {/* ── One workflow. Every SAT tool. (MagicBento, sandpaper section) ──
           This is the section the user explicitly asked for the
           "sandpaper / sharpened" finish. Background uses .hp-sandpaper
           (warm paper + multiplied noise). The cards inside MagicBento have
           been re-skinned in MagicBento.css for premium hierarchy. */}
      <section id="about" className="hp-section hp-sandpaper" style={{ position: "relative" }}>
        <div aria-hidden="true" className="hp-sandpaper-edge-top" />
        <div aria-hidden="true" className="hp-sandpaper-edge-bottom" />

        <div className="hp-container hp-container--wide">
          <Reveal>
            <div className="flex flex-col items-start mb-10 sm:mb-14 md:flex-row md:items-end md:justify-between md:gap-12">
              <div style={{ maxWidth: 540 }}>
                <span className="hp-eyebrow">Platform features</span>
                <h2 className="hp-display mt-4">
                  One workflow. <em>Every</em> SAT tool.
                </h2>
              </div>
              <div style={{ maxWidth: 460 }} className="mt-6 md:mt-0">
                <p className="hp-lede">
                  Question bank, wrong log, timed quizzes, performance analytics,
                  and calendar planning — every feature feeds the next so a single
                  hour of practice gets you further than three of unfocused review.
                </p>
                <div className="mt-5 flex flex-wrap items-center" style={{ gap: 10 }}>
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="btn btn-sm group hp-focusable"
                  >
                    Get started free
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                  <span
                    className="inline-flex items-center"
                    style={{
                      gap: 8,
                      fontSize: 11,
                      letterSpacing: "0.16em",
                      textTransform: "uppercase",
                      color: "var(--muted)"
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: "inline-block",
                        width: 22,
                        height: 1,
                        background: "var(--accent)"
                      }}
                    />
                    6 modules · one experience
                  </span>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <MagicBento
              textAutoHide={true}
              enableStars={true}
              enableSpotlight={true}
              enableBorderGlow={true}
              enableTilt={true}
              enableMagnetism={true}
              clickEffect={true}
              spotlightRadius={400}
              particleCount={8}
              glowColor="177, 86, 31"
              disableAnimations={false}
            />
          </Reveal>
        </div>
      </section>

      {/* ── Five steps, one rhythm ───────────────────────────────────────── */}
      <section id="how-it-works" className="hp-section hp-wash" style={{ position: "relative" }}>
        <div className="hp-container">
          <Reveal>
            <div className="mb-14 text-center md:mb-16">
              <span className="hp-eyebrow">The process</span>
              <h2 className="hp-display mt-4">
                Five steps, <em>one</em> rhythm.
              </h2>
              <span
                aria-hidden="true"
                className="mx-auto mt-6 block"
                style={{
                  width: 28,
                  height: 1,
                  background: "var(--accent)",
                  opacity: 0.8
                }}
              />
            </div>
          </Reveal>

          <TracingBeam className="px-0 md:px-6">
            <div className="relative mx-auto max-w-3xl pt-4 antialiased">
              {FIVE_STEPS.map((item, index) => (
                <Reveal key={item.title} delay={index * 60} className="mb-14 last:mb-0">
                  <span
                    className="eyebrow"
                    style={{
                      display: "inline-block",
                      marginBottom: 12,
                      color: "var(--accent)"
                    }}
                  >
                    {item.badge}
                  </span>
                  <h3
                    style={{
                      marginBottom: 14,
                      fontFamily: "var(--font-display, 'Fraunces', serif)",
                      fontWeight: 400,
                      fontSize: "clamp(1.5rem, 2.4vw, 2rem)",
                      color: "var(--ink)",
                      letterSpacing: "-0.01em",
                      lineHeight: 1.2
                    }}
                  >
                    {item.title}
                  </h3>
                  <p
                    style={{
                      color: "var(--muted)",
                      lineHeight: 1.75,
                      fontSize: "clamp(15px, 1.05vw, 16.5px)",
                      maxWidth: "62ch"
                    }}
                  >
                    {item.copy}
                  </p>
                </Reveal>
              ))}
            </div>
          </TracingBeam>
        </div>
      </section>

      {/* ── Testimonials ─────────────────────────────────────────────────── */}
      <section id="testimonials" className="hp-section hp-tint" style={{ position: "relative" }}>
        <div className="hp-container">
          <Reveal>
            <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-[1fr_1.3fr] md:items-end md:gap-14">
              <div>
                <span className="hp-eyebrow">Word of mouth</span>
                <h2 className="hp-display mt-4">
                  Loved by <em>students</em> nationwide.
                </h2>
              </div>
              <p className="hp-lede">
                See how Thinklytics is transforming SAT prep for high
                schoolers, parents, and tutors across all 50 states.
              </p>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div
              className="relative"
              style={{
                /* Soft side fade — replaces the clipped inner tile. */
                maskImage:
                  "linear-gradient(to right, transparent 0, #000 7%, #000 93%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to right, transparent 0, #000 7%, #000 93%, transparent 100%)",
                paddingBlock: "clamp(24px, 3vw, 40px)"
              }}
            >
              <InfiniteMovingCards items={testimonials} direction="right" speed="slow" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      <div id="faq" className="relative">
        <QASection />
      </div>

      {/* ── Final CTA ────────────────────────────────────────────────────── */}
      <div id="contact" className="relative">
        <CallToAction />
      </div>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <div className="relative">
        <Footer />
      </div>
    </div>
  );
};

/* -----------------------------------------------------------------------------
   Data
   ----------------------------------------------------------------------------- */
const FIVE_STEPS = [
  {
    badge: "Step 01",
    title: "Browse the Question Bank",
    copy:
      "Start inside the Question Bank and narrow the full SAT catalog with precise filters for section, domain, question type, and difficulty. Rapid search lets you locate questions, passages, or explanations without scrolling through pages of content. Refine your selection as your goal changes, switching from a broad scan to a targeted set of skills in seconds."
  },
  {
    badge: "Step 02",
    title: "Log Mistakes and Import",
    copy:
      "Capture missed questions in the Wrong Log one at a time, or import them in bulk from CSV when you already have a set of results. Structured fields keep every entry organized and searchable. Export to PDF or CSV any time — a clean record of exactly what you missed, ready to review."
  },
  {
    badge: "Step 03",
    title: "Run Timed Practice Quizzes",
    copy:
      "Launch quizzes that match the moment — focused drills or longer timed sessions. Timers, elimination mode, and flagged questions mirror the real digital SAT. Pause, resume, and review explanations; results flow straight into your analytics and wrong log."
  },
  {
    badge: "Step 04",
    title: "Analyze Performance Trends",
    copy:
      "Your analytics break down accuracy by section, domain, difficulty, and question type. Charts surface where strength is growing and where accuracy is dropping. Adjust time ranges to compare recent practice with older sessions and set the next target with confidence."
  },
  {
    badge: "Step 05",
    title: "Plan Sessions on Your Calendar",
    copy:
      "Plan sessions on the built-in calendar, track upcoming practice, and attach daily notes on what you studied or what to revisit. A simple visual of past and upcoming sessions keeps the rhythm consistent week after week."
  }
];

const testimonials = [
  {
    quote:
      "This tool was a game-changer for my SAT prep. I pinpointed exactly where I was going wrong, tracked progress over time, and my score jumped 150 points in three months of focused practice.",
    name: "Sarah L.",
    title: "High School Student, California",
    avatar: "SL",
    stars: 5
  },
  {
    quote:
      "Being able to generate quizzes from my own mistakes is brilliant — the most efficient way I've studied. The analytics show exactly which topics still need work before test day.",
    name: "Michael C.",
    title: "SAT Prep Tutor",
    avatar: "MC",
    stars: 5
  },
  {
    quote:
      "I used to dread reviewing practice tests because it felt overwhelming. Thinklytics made it simple — even a bit fun. I finally broke 1500 after using it consistently for two months.",
    name: "Jessica P.",
    title: "High School Student, New York",
    avatar: "JP",
    stars: 5
  },
  {
    quote:
      "The analytics are fantastic. I could see my weak areas in the Reading section clearly and focused my efforts there. Highly recommend this platform.",
    name: "David H.",
    title: "High School Student, Texas",
    avatar: "DH",
    stars: 4
  },
  {
    quote:
      "As a parent, I love that my son has a structured way to learn from his errors instead of taking test after test. The calendar keeps him organized and consistent.",
    name: "Emily R.",
    title: "Parent, Florida",
    avatar: "ER",
    stars: 5
  }
];

export default Homepage;

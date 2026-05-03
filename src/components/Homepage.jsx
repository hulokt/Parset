import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUp } from "lucide-react";

import { InfiniteMovingCards } from "./ui/InfiniteMovingCards";
import { TracingBeam } from "./ui/tracing-beam";
import MagicBento from "./ui/MagicBento";
import Footer from "./Footer";
import QASection from "./QASection";
import CallToAction from "./CallToAction";
import Navbar from "./Navbar";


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
      className="relative"
      style={{ background: "var(--cream)", overflow: "hidden" }}
    >
      {/* Low-contrast radial depth */}
      <div aria-hidden="true" className="hp-glow" />

      {/* Spacer equal to the navbar height so the content never sits under it */}
      <div aria-hidden="true" className="hp-nav-spacer" />

      <div className="hp-container" style={{ position: "relative", zIndex: 1 }}>
        <div
          className="grid items-center"
          style={{
            gap: "clamp(40px, 6vw, 72px)",
            paddingTop: "clamp(16px, 3vh, 40px)",
            paddingBottom: "clamp(72px, 10vh, 128px)",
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
                    fontSize: "clamp(2.6rem, 5.6vw, 4.6rem)",
                    lineHeight: 1.02,
                    letterSpacing: "-0.025em",
                    color: "var(--ink)",
                    margin: 0,
                    maxWidth: "14ch"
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
                  style={{ maxWidth: "46ch" }}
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
                            fontSize: "clamp(1.4rem, 2vw, 1.85rem)",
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

                {/* Mockup */}
                <div
                  className="relative"
                  style={{ background: "var(--paper-warm)", overflow: "hidden" }}
                >
                  <img
                    src="/anlyEx.png"
                    alt="Thinklytics analytics dashboard preview"
                    className="block h-full w-full object-cover"
                    draggable={false}
                    style={{ display: "block" }}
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
        .hero-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(48px, 8vw, 72px);
          align-items: center;
        }
        @media (min-width: 1024px) {
          .hero-grid {
            grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
            gap: clamp(48px, 6vw, 88px);
          }
        }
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
   ProcessShowcase — the stepper that replaces the broken scroll-hijack.
     • Click or tab between steps.
     • Auto-advances every ~6s while the section is in view (pauses on hover
       and on focus-within to respect user intent).
     • Preview card cross-fades smoothly between step states.
   ----------------------------------------------------------------------------- */
const PROCESS_STEPS = [
  {
    num: "01",
    kicker: "Capture",
    title: "Every mistake, in one place.",
    copy:
      "Log a wrong answer in seconds — section, domain, the choice you picked, the correct one. Thinklytics cross-references each entry with the SAT question bank so patterns surface on their own.",
    kpiLabel: "Wrong log",
    kpiValue: "+14",
    kpiUnit: "this week",
    bars: [
      { l: "Algebra",  p: 62 },
      { l: "Geometry", p: 44 },
      { l: "Reading",  p: 71 }
    ]
  },
  {
    num: "02",
    kicker: "Diagnose",
    title: "Pinpoint what's costing you points.",
    copy:
      "A single heatmap shows accuracy by section, domain, difficulty, and question type. Weak spots are flagged automatically — no scrolling through spreadsheets, no guesswork.",
    kpiLabel: "Weakest area",
    kpiValue: "Geometry",
    kpiUnit: "52% accuracy",
    bars: [
      { l: "Algebra",  p: 74 },
      { l: "Geometry", p: 52 },
      { l: "Reading",  p: 76 }
    ]
  },
  {
    num: "03",
    kicker: "Drill",
    title: "Practice only where it matters.",
    copy:
      "Auto-generated quizzes pull from your own weak-spot list. Timers, elimination mode, and question flags match the real digital SAT experience — results flow back into your analytics instantly.",
    kpiLabel: "Tonight's drill",
    kpiValue: "12 qs",
    kpiUnit: "≈18 min",
    bars: [
      { l: "Algebra",  p: 88 },
      { l: "Geometry", p: 68 },
      { l: "Reading",  p: 82 }
    ]
  }
];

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
    }, 6000);
    return () => window.clearInterval(id);
  }, [inView, paused, reducedMotion]);

  const current = PROCESS_STEPS[active];

  return (
    <section
      id="how-it-works-stepper"
      ref={sectionRef}
      className="hp-section"
      style={{ position: "relative", background: "var(--cream)" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="hp-container">
        <Reveal>
          <div className="mb-10 grid grid-cols-1 items-end gap-6 md:mb-14 md:grid-cols-[1fr_1fr]">
            <div>
              <span className="hp-eyebrow">How it works, in motion</span>
              <h2 className="hp-display mt-4">
                Three moves, <em>one</em> rhythm.
              </h2>
            </div>
            <p className="hp-lede">
              Log, diagnose, drill — the same loop every top scorer runs.
              Thinklytics just makes it quieter, sharper, and yours.
            </p>
          </div>
        </Reveal>

        <div
          className="grid items-stretch"
          style={{
            gridTemplateColumns: "minmax(0, 1fr)",
            gap: "clamp(32px, 5vw, 56px)"
          }}
        >
          <div className="ps-grid">
            {/* ── Left rail: step list ── */}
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
                    className="hp-focusable"
                    style={{
                      position: "relative",
                      display: "grid",
                      gridTemplateColumns: "48px 1fr",
                      alignItems: "start",
                      gap: 16,
                      textAlign: "left",
                      background: "transparent",
                      border: 0,
                      borderTop: "1px solid var(--line)",
                      padding: "clamp(18px, 2vw, 22px) 8px",
                      cursor: "pointer",
                      color: "var(--ink)",
                      width: "100%"
                    }}
                  >
                    {/* Active rail indicator */}
                    <span
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: 2,
                        background: isActive ? "var(--accent)" : "transparent",
                        transition: "background 240ms ease"
                      }}
                    />
                    <span
                      className="tabular-nums"
                      style={{
                        fontFamily: "var(--font-display, 'Fraunces', serif)",
                        fontWeight: 300,
                        fontSize: 22,
                        color: isActive ? "var(--ink)" : "var(--muted-soft)",
                        lineHeight: 1,
                        paddingTop: 4,
                        transition: "color 240ms ease"
                      }}
                    >
                      {s.num}
                    </span>
                    <span>
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          textTransform: "uppercase",
                          letterSpacing: "0.18em",
                          color: isActive ? "var(--accent)" : "var(--muted)",
                          marginBottom: 6,
                          transition: "color 240ms ease"
                        }}
                      >
                        {s.kicker}
                      </span>
                      <span
                        style={{
                          display: "block",
                          fontFamily: "var(--font-display, 'Fraunces', serif)",
                          fontWeight: 400,
                          fontSize: "clamp(1.1rem, 1.6vw, 1.35rem)",
                          color: isActive ? "var(--ink)" : "var(--muted)",
                          letterSpacing: "-0.01em",
                          lineHeight: 1.25,
                          transition: "color 240ms ease"
                        }}
                      >
                        {s.title}
                      </span>
                      {/* Copy reveal — grid-row collapse keeps the row
                          vertical rhythm stable and cross-fades the text
                          instead of snapping it in/out. */}
                      <span
                        id={`ps-panel-${s.num}-copy`}
                        className="ps-copy"
                        data-open={isActive ? "true" : "false"}
                      >
                        <span className="ps-copy-inner">{s.copy}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
              <div style={{ borderTop: "1px solid var(--line)" }} />

              {/* Progress + controls */}
              <div
                className="mt-5 flex items-center"
                style={{ gap: 12, color: "var(--muted)", fontSize: 11, letterSpacing: "0.14em" }}
              >
                <div className="flex items-center" style={{ gap: 8 }}>
                  {PROCESS_STEPS.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Go to step ${i + 1}`}
                      onClick={() => setActive(i)}
                      className="hp-focusable"
                      style={{
                        display: "inline-block",
                        height: 3,
                        width: i === active ? 28 : 12,
                        background: i === active ? "var(--ink)" : "var(--line)",
                        border: 0,
                        padding: 0,
                        cursor: "pointer",
                        transition: "width 320ms ease, background 200ms ease"
                      }}
                    />
                  ))}
                </div>
                <span className="ml-auto tabular-nums uppercase">
                  {String(active + 1).padStart(2, "0")} / {String(PROCESS_STEPS.length).padStart(2, "0")}
                </span>
              </div>
            </div>

            {/* ── Right: preview card ── */}
            <div
              id={`ps-panel-${current.num}`}
              role="tabpanel"
              aria-labelledby={`ps-tab-${current.num}`}
              className="ps-preview"
            >
              <div
                className="relative"
                style={{
                  background: "var(--paper)",
                  border: "1px solid var(--line)",
                  padding: "clamp(22px, 3vw, 32px)",
                  minHeight: 460
                }}
              >
                <div
                  className="flex items-center justify-between pb-4 mb-5"
                  style={{ borderBottom: "1px solid var(--line)" }}
                >
                  <span className="eyebrow" style={{ color: "var(--muted)" }}>
                    Live in the dashboard
                  </span>
                  <span
                    className="inline-flex items-center gap-2"
                    style={{
                      fontSize: 10.5,
                      letterSpacing: "0.18em",
                      textTransform: "uppercase",
                      color: "var(--muted)"
                    }}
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
                    Step {active + 1}
                  </span>
                </div>

                {/* Full body cross-fade — remount on step change so the KPI,
                    bars and footnote all fade together rather than snapping. */}
                <div key={`body-${active}`} className="ps-body ps-fade">
                  <span
                    style={{
                      fontSize: 11,
                      textTransform: "uppercase",
                      letterSpacing: "0.18em",
                      color: "var(--muted)"
                    }}
                  >
                    {current.kpiLabel}
                  </span>
                  <div
                    className="tabular-nums leading-none"
                    style={{
                      fontFamily: "var(--font-display, 'Fraunces', serif)",
                      fontWeight: 300,
                      fontSize: "clamp(2.4rem, 4vw, 3.4rem)",
                      color: "var(--ink)",
                      marginTop: 8,
                      letterSpacing: "-0.02em"
                    }}
                  >
                    {current.kpiValue}
                    <span
                      style={{
                        display: "inline-block",
                        marginLeft: 10,
                        fontFamily: "'Inter', sans-serif",
                        fontSize: "0.38em",
                        color: "var(--muted)",
                        fontWeight: 400,
                        letterSpacing: 0,
                        verticalAlign: "middle"
                      }}
                    >
                      {current.kpiUnit}
                    </span>
                  </div>

                  {/* Bars */}
                  <div className="mt-10 space-y-4">
                    {current.bars.map((row, idx) => (
                      <div key={row.l} style={{ "--ps-bar-delay": `${120 + idx * 90}ms` }}>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>
                            {row.l}
                          </span>
                          <span
                            className="tabular-nums"
                            style={{ fontSize: 12, color: "var(--muted)" }}
                          >
                            {row.p}%
                          </span>
                        </div>
                        <div style={{ height: 4, background: "var(--paper-warm)" }}>
                          <div
                            className="ps-bar-fill"
                            style={{
                              "--ps-bar-w": `${row.p}%`,
                              height: "100%",
                              background: "var(--ink)"
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div
                    className="mt-8 pt-5 text-xs"
                    style={{ borderTop: "1px solid var(--line)", color: "var(--muted)" }}
                  >
                    Updates live as you log and drill — no manual syncing.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .ps-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(32px, 5vw, 56px);
          align-items: start;
        }
        @media (min-width: 960px) {
          .ps-grid { grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); }
        }
        .ps-rail { position: relative; }

        /* Cross-fade + slight lift for the whole preview body on step change. */
        .ps-fade {
          animation: ps-fade-in 560ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }
        @keyframes ps-fade-in {
          0%   { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }

        /* Bars — grow from 0 to target width on each remount, staggered so
           the body feels alive rather than instantly full. */
        .ps-bar-fill {
          width: 0;
          animation: ps-bar-grow 900ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
          animation-delay: var(--ps-bar-delay, 140ms);
          will-change: width;
        }
        @keyframes ps-bar-grow {
          from { width: 0; }
          to   { width: var(--ps-bar-w, 60%); }
        }

        /* Left-rail copy reveal — use a grid-row collapse so there's no
           layout jump, and fade the inner span in/out smoothly. */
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
          margin-top: 12px;
        }
        .ps-copy-inner {
          display: block;
          overflow: hidden;
          color: var(--muted);
          font-size: 14.5px;
          line-height: 1.65;
          max-width: 52ch;
          opacity: 0;
          transform: translateY(4px);
          transition:
            opacity 340ms cubic-bezier(0.2, 0.8, 0.2, 1) 80ms,
            transform 340ms cubic-bezier(0.2, 0.8, 0.2, 1) 80ms;
        }
        .ps-copy[data-open="true"] .ps-copy-inner {
          opacity: 1;
          transform: translateY(0);
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-fade,
          .ps-bar-fill,
          .ps-copy,
          .ps-copy-inner {
            animation: none !important;
            transition: none !important;
          }
          .ps-bar-fill { width: var(--ps-bar-w, 60%); }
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

      {/* ── Process stepper (replaces broken scroll-hijack) ──────────────── */}
      <ProcessShowcase />

      {/* ── Product surfaces — "Everything you need to excel" ────────────── */}
      <section id="features" className="hp-section hp-wash" style={{ position: "relative" }}>
        <div className="hp-container">
          <Reveal>
            <div className="flex flex-col items-center text-center mb-10 sm:mb-14">
              <span className="hp-eyebrow">The dashboard</span>
              <h2
                className="hp-display mt-4"
                style={{ maxWidth: "18ch", marginInline: "auto" }}
              >
                Everything you need to <em>excel</em>.
              </h2>
              <p className="hp-lede mt-5 mx-auto" style={{ textAlign: "center" }}>
                Calm, connected tools that turn every practice session into
                measurable progress — one quiet dashboard, one clear direction.
              </p>
            </div>
          </Reveal>

          {/* Editorial dashboard frame — no loud dark card, just a paper
              surface with a thin border and a gentle reveal. */}
          <Reveal delay={120}>
            <div className="relative mx-auto" style={{ maxWidth: 1080 }}>
              <div
                className="relative"
                style={{
                  background: "var(--paper)",
                  border: "1px solid var(--line)",
                  padding: "clamp(10px, 1.4vw, 16px)",
                  boxShadow:
                    "0 40px 80px -60px rgba(11,11,10,0.35), 0 8px 24px -16px rgba(11,11,10,0.12)"
                }}
              >
                {/* meta strip */}
                <div
                  className="flex items-center justify-between"
                  style={{
                    borderBottom: "1px solid var(--line)",
                    padding: "4px 6px 10px",
                    marginBottom: 10
                  }}
                >
                  <span
                    className="uppercase"
                    style={{
                      fontSize: 10.5,
                      letterSpacing: "0.18em",
                      color: "var(--muted)"
                    }}
                  >
                    Thinklytics · Analytics
                  </span>
                  <span
                    className="inline-flex items-center"
                    style={{
                      gap: 6,
                      fontSize: 10,
                      letterSpacing: "0.2em",
                      textTransform: "uppercase",
                      color: "var(--muted)"
                    }}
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
                    Live
                  </span>
                </div>
                <div
                  style={{
                    background: "var(--paper-warm)",
                    overflow: "hidden"
                  }}
                >
                  <img
                    src="/anlyEx.png"
                    alt="Thinklytics Analytics Dashboard"
                    className="block h-full w-full object-contain"
                    draggable={false}
                  />
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── One workflow. Every SAT tool. (MagicBento) ───────────────────── */}
      <section id="about" className="hp-section hp-tint" style={{ position: "relative" }}>
        <div className="hp-container">
          <Reveal>
            <div className="flex flex-col items-start mb-10 sm:mb-14 md:flex-row md:items-end md:justify-between md:gap-12">
              <div style={{ maxWidth: 540 }}>
                <span className="hp-eyebrow">Platform features</span>
                <h2 className="hp-display mt-4">
                  One workflow. <em>Every</em> SAT tool.
                </h2>
              </div>
              <div style={{ maxWidth: 420 }} className="mt-6 md:mt-0">
                <p className="hp-lede">
                  Question bank, wrong log, timed quizzes, performance analytics,
                  and calendar planning — every feature feeds the next.
                </p>
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="btn btn-sm group hp-focusable mt-5"
                >
                  Get started free
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </button>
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

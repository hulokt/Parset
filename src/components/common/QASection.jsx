import { useEffect, useRef, useState } from "react";
import { Plus, ArrowUpRight } from "lucide-react";

/* =============================================================================
   QASection — editorial FAQ spread.
   -----------------------------------------------------------------------------
   The previous FAQ was a single-column accordion sitting on cream. It looked
   broken because:
     • the section sat on the same background as the section above, so the
       seam disappeared,
     • each answer was one short paragraph, dangling under a 2px line — the
       layout had nothing to push against,
     • the questions felt sparse and not particularly helpful.

   This redesign:
     • Lives on a flat `--paper-warm` field so the block reads as one surface
       (no cream banding inside the section).
     • Uses a true 2-column editorial layout (sticky TOC on the left,
       expanded rich answer on the right).
     • Each answer is a small composed object: a lede paragraph, a 2-3 item
       "Key points" bullet list, and a "Related" footnote with related routes.
     • Answers are richer and more practical — they actually tell the user
       what they get.
   ============================================================================= */

const FAQS = [
  {
    q: "How does SAT wrong answer logging work?",
    lede:
      "Every wrong answer becomes a structured row, not a sticky note. You log section, domain, the choice you picked, the correct one — Thinklytics groups them by topic so weakness surfaces on its own.",
    points: [
      "Capture in seconds — no spreadsheet gymnastics, no markdown notes.",
      "Tag each entry with elimination, careless, timing, or content gap.",
      "Bulk import from CSV when you already have a results dump.",
      "Auto-link entries to the matching SAT question bank reference."
    ],
    related: ["Wrong Log", "Question Bank", "CSV Import"]
  },
  {
    q: "What analytics do you provide?",
    lede:
      "Analytics that map directly to test-day skills: accuracy by section and domain, trend lines, time-per-question, difficulty mix, and recommendations driven by your own log.",
    points: [
      "Domain × difficulty heatmap that flags weak cells automatically.",
      "Score trend with rolling 7- and 30-day windows.",
      "Time-per-question buckets — see which question types steal seconds.",
      "Personalized 'what to drill next' built from your weak-spot list."
    ],
    related: ["Analytics", "Heatmap", "Recommendations"]
  },
  {
    q: "Can I track multiple practice tests over time?",
    lede:
      "Yes — log unlimited practice tests, full quizzes, and shorter drills. Compare any two sittings side-by-side, watch your domain accuracy move week over week, and export the whole history any time.",
    points: [
      "Unlimited tests, drills, and timed sessions on every plan.",
      "Compare two sittings on a single screen with delta indicators.",
      "Filter history by date range, score band, or quiz type.",
      "Export full history as CSV or PDF — your data, your file."
    ],
    related: ["Quiz History", "Compare", "Export"]
  },
  {
    q: "How accurate are recommendations?",
    lede:
      "Recommendations are derived from your own data — never generic curricula. The more you log, the sharper they get. They're a starting point for a tutor, not a replacement.",
    points: [
      "Built from your weakest accuracy buckets and slowest question types.",
      "Recalculated after every quiz, drill, or wrong-log update.",
      "Confidence indicator — recs based on <30 entries are marked 'early'.",
      "Editable by you and your tutor — Thinklytics never overwrites notes."
    ],
    related: ["Recommendations", "Tutor mode", "Methodology"]
  },
  {
    q: "Is my study data secure and private?",
    lede:
      "All study data is encrypted at rest and in transit. We do not sell, share, or train third-party models on your study patterns. You own the export and the delete switch.",
    points: [
      "AES-256 encryption at rest, TLS 1.3 in transit.",
      "Row-level security — your data is segmented per account.",
      "One-click full export (JSON + PDF) from your account page.",
      "One-click permanent delete — gone within 24 hours, no grey areas."
    ],
    related: ["Security", "Privacy Policy", "Account & data"]
  },
  {
    q: "Can I use this for other standardized tests?",
    lede:
      "Right now Thinklytics is tuned specifically for the digital SAT — the question taxonomy, the section model, and the recommendations all assume the SAT. ACT, PSAT, and graduate-level support is on the roadmap.",
    points: [
      "ACT support — Q3 2026 (closed beta opens earlier).",
      "PSAT 8/9 and 10 — sharing the SAT engine, free for SAT users.",
      "GRE / GMAT — exploratory; depends on demand from current users.",
      "Founding-member pricing locks in for any new tests we ship."
    ],
    related: ["Roadmap", "ACT (beta)", "Founding plan"]
  },
  {
    q: "Is there a free plan or trial?",
    lede:
      "You can explore the core workflow on a free tier — question bank browsing, limited logging, and sample analytics — before upgrading. Paid plans unlock unlimited logging, full exports, and deeper history.",
    points: [
      "No credit card required to create an account and try the basics.",
      "Upgrade any time; your data carries forward with the same account.",
      "Founding-member pricing stays locked for early supporters.",
      "Email support@thinklytics.com if you need a classroom or tutor pilot."
    ],
    related: ["Pricing", "Get started", "Contact"]
  },
  {
    q: "How do timed practice quizzes work?",
    lede:
      "Quizzes mirror the digital SAT rhythm: per-section timers, flag-and-return, elimination mode, and instant scoring. Results write to your history, analytics, and wrong log automatically.",
    points: [
      "Build quizzes from filters or hand-picked questions from the bank.",
      "Pause and resume without losing position when life interrupts.",
      "Review explanations after submit; missed items can jump to the Wrong Log.",
      "Compare attempts over time from Quiz History."
    ],
    related: ["Practice", "Quiz History", "Wrong Log"]
  },
  {
    q: "Can I use Thinklytics on my phone?",
    lede:
      "Yes — the app is a responsive web experience. Use any modern phone or tablet browser; layouts reflow for narrow screens while keeping the same tools you use on desktop.",
    points: [
      "No separate install required — sign in from Safari, Chrome, or Edge.",
      "Touch-friendly controls for drills, logging, and calendar notes.",
      "Offline support is limited; you need connectivity to sync safely.",
      "Use the same account across devices without extra fees."
    ],
    related: ["Mobile", "Browser", "Account"]
  },
  {
    q: "Can tutors or parents see my progress?",
    lede:
      "Sharing is account-based: you control what others can see. Many students export PDFs or invite a tutor to review the same workspace — exact sharing options depend on your plan and org setup.",
    points: [
      "Exports (CSV/PDF) are always yours to hand to a coach or parent.",
      "Team and classroom features roll out on request for cohorts.",
      "Row-level security keeps each student's data isolated by default.",
      "Ask support about tutor dashboards if you run a prep studio."
    ],
    related: ["Export", "Privacy", "Support"]
  }
];

const QASection = () => {
  /* `openIndex`   — what the user has selected (changes immediately).
     `renderIndex` — what's painted in the answer panel after a short fade-out,
        then swap, then fade-in — fast enough to feel responsive without remount
        jank from a keyed panel. */
  const [openIndex, setOpenIndex] = useState(0);
  const [renderIndex, setRenderIndex] = useState(0);
  const [phase, setPhase] = useState("in"); // "in" | "out"

  const tocRef = useRef(null);
  /** First paint must not align the TOC — that used to call scrollIntoView on
   *  the active tab and scrolled the window toward #faq when the section was
   *  still below the fold (refresh landed between testimonials and FAQ). */
  const skipInitialTocAlignRef = useRef(true);

  /* Keep in sync with `.qa-answer__inner` opacity transition in scoped CSS. */
  const FAQ_FADE_MS = 100;

  /* Fade out → swap content → fade in. Delay matches fade duration so the
     old copy is fully hidden before the new copy appears. */
  useEffect(() => {
    if (openIndex === renderIndex) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduce) {
      setRenderIndex(openIndex);
      setPhase("in");
      return;
    }
    setPhase("out");
    const t = window.setTimeout(() => {
      setRenderIndex(openIndex);
      setPhase("in");
    }, FAQ_FADE_MS);
    return () => window.clearTimeout(t);
  }, [openIndex, renderIndex]);

  /* Keep the active TOC item visible inside the sticky rail only — never
     scrollIntoView on the button (that scrolls the document when #faq is
     below the fold). Only adjust the aside’s own scrollTop when the rail
     overflows, and only after the user has changed the topic at least once. */
  useEffect(() => {
    if (skipInitialTocAlignRef.current) {
      skipInitialTocAlignRef.current = false;
      return;
    }
    const inner = tocRef.current;
    if (!inner) return;
    const rail = inner.closest(".qa-toc");
    const active = inner.querySelector(`[data-faq-tab="${openIndex}"]`);
    if (!rail || !active) return;
    if (rail.scrollHeight <= rail.clientHeight + 2) return;

    const railRect = rail.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const pad = 12;
    if (activeRect.top < railRect.top + pad) {
      rail.scrollTop += activeRect.top - railRect.top - pad;
    } else if (activeRect.bottom > railRect.bottom - pad) {
      rail.scrollTop += activeRect.bottom - railRect.bottom + pad;
    }
  }, [openIndex]);

  const current = FAQS[renderIndex] ?? FAQS[0];

  return (
    <section
      id="faq"
      className="qa-section"
      aria-labelledby="qa-heading"
    >
      {/* Hairline rules separating the section from neighbours. */}
      <div aria-hidden="true" className="qa-rule qa-rule--top" />
      <div aria-hidden="true" className="qa-rule qa-rule--bottom" />

      <div className="hp-container">
        {/* Editorial header — masthead style two-up */}
        <header className="qa-head">
          <div className="qa-head__lead">
            <span className="hp-eyebrow">Questions, answered</span>
            <h2 id="qa-heading" className="hp-display mt-4">
              Frequently <em>asked</em>.
            </h2>
          </div>
          <div className="qa-head__right">
            <p className="hp-lede">
              Ten practical answers — what you get, how the data flows, and what
              we don't do. Still curious?{" "}
              <a
                href="mailto:support@thinklytics.com"
                className="qa-head__link"
              >
                Email the team →
              </a>
            </p>
            <div className="qa-head__meta">
              <span className="qa-head__meta-k">Updated</span>
              <span className="qa-head__meta-v">May 2026</span>
              <span className="qa-head__meta-rule" aria-hidden="true" />
              <span className="qa-head__meta-k">Avg. reply</span>
              <span className="qa-head__meta-v">&lt; 1 day</span>
            </div>
          </div>
        </header>

        {/* Two-column spread: TOC (left) · expanded answer (right) */}
        <div className="qa-spread">
          {/* ── Left: numbered TOC, sticky on desktop ────────────────────── */}
          <aside className="qa-toc" aria-label="FAQ topics">
            <div className="qa-toc__inner" ref={tocRef}>
              <div className="qa-toc__title">Topics</div>
              <ol className="qa-toc__list">
                {FAQS.map((f, i) => {
                  const isActive = i === openIndex;
                  return (
                    <li key={f.q} className={`qa-toc__item ${isActive ? "is-active" : ""}`}>
                      <button
                        type="button"
                        data-faq-tab={i}
                        onClick={() => setOpenIndex(i)}
                        aria-expanded={isActive}
                        aria-controls={`qa-panel-${i}`}
                        className="qa-toc__btn hp-focusable"
                      >
                        <span className="qa-toc__num tabular-nums">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="qa-toc__q">{f.q}</span>
                        <span className="qa-toc__chev" aria-hidden="true">
                          <Plus
                            className="h-3.5 w-3.5"
                            strokeWidth={1.6}
                            style={{
                              transform: isActive ? "rotate(45deg)" : "rotate(0)",
                              transition: "transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1)"
                            }}
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <div className="qa-toc__footer">
                <span>Need more?</span>
                <a href="mailto:support@thinklytics.com" className="qa-toc__email">
                  support@thinklytics.com
                </a>
              </div>
            </div>
          </aside>

          {/* ── Right: expanded answer ──────────────────────────────────── */}
          <div
            id={`qa-panel-${renderIndex}`}
            role="region"
            aria-labelledby={`qa-tab-${renderIndex}`}
            className="qa-answer"
          >
            <div
              className="qa-answer__inner"
              data-phase={phase}
              aria-live="polite"
            >
              <div className="qa-answer__head">
                <span className="qa-answer__num tabular-nums">
                  {String(renderIndex + 1).padStart(2, "0")} / {String(FAQS.length).padStart(2, "0")}
                </span>
                <h3 id={`qa-tab-${renderIndex}`} className="qa-answer__q">
                  {current.q}
                </h3>
              </div>

              <p className="qa-answer__lede">{current.lede}</p>

              <div className="qa-answer__points">
                <span className="qa-answer__points-label">Key points</span>
                <ul>
                  {current.points.map((p, i) => (
                    <li key={`${renderIndex}-${i}`}>
                      <span className="qa-answer__bullet" aria-hidden="true">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="qa-answer__related">
                <span className="qa-answer__related-label">Related</span>
                <div className="qa-answer__related-chips">
                  {current.related.map((r) => (
                    <span key={r} className="qa-answer__chip">
                      {r}
                      <ArrowUpRight className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .qa-section {
          position: relative;
          padding: clamp(80px, 11vh, 140px) 0;
          background: var(--paper-warm);
        }
        .qa-rule {
          position: absolute;
          left: 0; right: 0;
          height: 1px;
          background: var(--line);
          opacity: 0.4;
        }
        .qa-rule--top    { top: 0;    }
        .qa-rule--bottom { bottom: 0; }

        /* Header */
        .qa-head {
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(20px, 3vw, 36px);
          margin-bottom: clamp(40px, 6vw, 64px);
        }
        @media (min-width: 960px) {
          .qa-head {
            grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
            align-items: end;
          }
        }
        .qa-head__right { display: flex; flex-direction: column; gap: 16px; }
        .qa-head__link { color: var(--accent); border-bottom: 1px solid currentColor; }
        .qa-head__link:hover { color: var(--ink); }
        .qa-head__meta {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px 14px;
          padding-top: 14px;
          border-top: 1px solid var(--line);
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }
        .qa-head__meta-k { color: var(--muted); }
        .qa-head__meta-v { color: var(--ink); font-weight: 500; }
        .qa-head__meta-rule {
          flex: 0 0 auto;
          width: 22px;
          height: 1px;
          background: var(--accent);
          opacity: 0.7;
        }

        /* Two-column spread — shared panel height so the answer column never
           grows with content; topics card matches on large screens. */
        .qa-spread {
          --qa-panel-height: clamp(480px, 62vh, 720px);
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(28px, 4vw, 56px);
          align-items: start;
        }
        @media (min-width: 1024px) {
          .qa-spread {
            grid-template-columns: minmax(280px, 0.85fr) minmax(0, 1.15fr);
            gap: clamp(40px, 5vw, 80px);
            align-items: stretch;
          }
        }

        /* ── TOC ──────────────────────────────────────────────────────────── */
        .qa-toc {
          position: relative;
          display: flex;
          flex-direction: column;
          min-height: 0;
        }
        @media (min-width: 1024px) {
          .qa-toc {
            align-self: stretch;
            max-height: var(--qa-panel-height);
            overflow: hidden;
          }
        }
        .qa-toc__inner {
          background: var(--paper);
          border: 1px solid var(--line);
          padding: clamp(18px, 2vw, 24px);
          display: flex;
          flex-direction: column;
          gap: 16px;
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.4) inset,
            0 24px 50px -40px rgba(11, 11, 10, 0.18);
        }
        @media (min-width: 1024px) {
          .qa-toc__inner {
            flex: 1 1 auto;
            min-height: 0;
            height: var(--qa-panel-height);
            max-height: var(--qa-panel-height);
            overflow: hidden;
          }
        }
        .qa-toc__title {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 10.5px;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--muted);
          padding-bottom: 12px;
          border-bottom: 1px solid var(--line);
        }
        .qa-toc__title::before {
          content: "";
          display: inline-block;
          width: 22px;
          height: 1px;
          background: var(--accent);
        }
        .qa-toc__list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
        }
        @media (min-width: 1024px) {
          .qa-toc__list {
            flex: 1 1 auto;
            min-height: 0;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
          }
        }
        .qa-toc__item {
          border-bottom: 1px solid var(--line);
        }
        .qa-toc__item:last-child { border-bottom: 0; }

        .qa-toc__btn {
          display: grid;
          grid-template-columns: 28px 1fr 18px;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 14px 6px;
          background: transparent;
          border: 0;
          text-align: left;
          color: var(--ink);
          cursor: pointer;
          transition: background 220ms ease, color 220ms ease;
        }
        .qa-toc__btn:hover { background: var(--paper-warm); }
        .qa-toc__num {
          font-family: ui-monospace, "JetBrains Mono", monospace;
          font-size: 10.5px;
          letter-spacing: 0.08em;
          color: var(--muted);
        }
        .qa-toc__q {
          font-size: 13.5px;
          line-height: 1.5;
          color: var(--ink-soft);
          transition: color 220ms ease;
        }
        .qa-toc__chev {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: var(--muted);
          transition: color 220ms ease;
        }
        .qa-toc__item.is-active .qa-toc__btn { background: var(--paper-warm); }
        .qa-toc__item.is-active .qa-toc__num   { color: var(--accent); }
        /* Same type metrics as inactive — only ink color shifts so rows never
           reflow or grow when a topic is selected. */
        .qa-toc__item.is-active .qa-toc__q     { color: var(--ink); }
        .qa-toc__item.is-active .qa-toc__chev  { color: var(--accent); }

        .qa-toc__footer {
          flex-shrink: 0;
          margin-top: 3px;
          padding-top: 14px;
          border-top: 1px solid var(--line);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          font-size: 11px;
          letter-spacing: 0.06em;
          color: var(--muted);
        }
        .qa-toc__email { color: var(--ink); border-bottom: 1px solid var(--line); }
        .qa-toc__email:hover { color: var(--accent); border-color: currentColor; }
        @media (min-width: 1024px) {
          .qa-toc__footer { margin-top: auto; }
        }

        /* ── Answer ───────────────────────────────────────────────────────── */
        /* Locked height — content never changes outer box size; overflow scrolls. */
        .qa-answer {
          position: relative;
          background: var(--paper);
          border: 1px solid var(--line);
          padding: clamp(28px, 3.6vw, 48px) clamp(24px, 3vw, 44px);
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.45) inset,
            0 36px 72px -56px rgba(11, 11, 10, 0.25);
          box-sizing: border-box;
          height: var(--qa-panel-height);
          min-height: var(--qa-panel-height);
          max-height: var(--qa-panel-height);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .qa-answer__inner {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          transition: opacity 100ms ease;
          opacity: 1;
        }
        .qa-answer__inner[data-phase="out"] {
          opacity: 0;
        }
        @media (prefers-reduced-motion: reduce) {
          .qa-answer,
          .qa-answer__inner { transition: none !important; }
        }

        .qa-answer__head {
          display: grid;
          grid-template-columns: auto 1fr;
          column-gap: 16px;
          align-items: baseline;
          padding-bottom: 18px;
          border-bottom: 1px solid var(--line);
          margin-bottom: 22px;
        }
        .qa-answer__num {
          font-family: var(--font-display, 'Fraunces', serif);
          font-style: italic;
          font-weight: 300;
          font-size: 14px;
          color: var(--accent);
          letter-spacing: 0;
        }
        .qa-answer__q {
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 400;
          font-size: clamp(1.4rem, 2.4vw, 1.85rem);
          line-height: 1.2;
          letter-spacing: -0.012em;
          color: var(--ink);
          margin: 0;
          max-width: 38ch;
        }
        .qa-answer__lede {
          font-size: clamp(15px, 1.05vw, 16.5px);
          line-height: 1.75;
          color: var(--ink-soft);
          margin: 0 0 26px;
          max-width: 60ch;
        }

        .qa-answer__points {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 22px 0 22px;
          border-top: 1px solid var(--line);
          border-bottom: 1px solid var(--line);
        }
        .qa-answer__points-label {
          font-size: 10.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .qa-answer__points ul {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          grid-template-columns: 1fr;
          gap: 10px;
        }
        @media (min-width: 720px) {
          .qa-answer__points ul {
            grid-template-columns: 1fr 1fr;
            column-gap: 28px;
            row-gap: 14px;
          }
        }
        .qa-answer__points li {
          display: grid;
          grid-template-columns: 32px 1fr;
          align-items: baseline;
          gap: 10px;
          font-size: 14px;
          line-height: 1.6;
          color: var(--ink-soft);
        }
        .qa-answer__bullet {
          font-family: ui-monospace, "JetBrains Mono", monospace;
          font-size: 10.5px;
          letter-spacing: 0.08em;
          color: var(--accent);
          padding-top: 1px;
        }

        .qa-answer__related {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 14px;
          padding-top: 22px;
        }
        .qa-answer__related-label {
          font-size: 10.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .qa-answer__related-chips {
          display: inline-flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .qa-answer__chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          letter-spacing: 0.04em;
          padding: 6px 10px;
          background: var(--paper-warm);
          border: 1px solid var(--line);
          color: var(--ink);
          transition: background 200ms ease, color 200ms ease, border-color 200ms ease;
          cursor: default;
        }
        .qa-answer__chip:hover {
          background: var(--ink);
          color: var(--paper);
          border-color: var(--ink);
        }

      `}</style>
    </section>
  );
};

export default QASection;

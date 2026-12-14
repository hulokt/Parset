import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { routes } from '../../app/routes';
import { useAuth } from '../../contexts/AuthContext';

/* =============================================================================
   CallToAction — final editorial CTA band.
   -----------------------------------------------------------------------------
   Layout:
     • Left  — pitch / primary CTA / 3-up trust ledger.
     • Right — composed live-impact panel:
         (a) Editorial header (Live analytics summary · Live).
         (b) NEW "average score lift" ink block with sparkline.
            (kept from the redesign; user explicitly liked this).
         (c) RESTORED original "This month" cream tile + body copy + bars.
         (d) RESTORED original 2-row dl ledger with Active students &
             Questions logged plus their progress fills.
         (e) Footer note.
   ============================================================================= */

const CallToAction = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  const handleStartFree = () => navigate(user ? routes.selector : routes.signup);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden px-6 py-24 sm:py-28"
      style={{ background: 'var(--paper)' }}
    >
      {/* Top rule only — the Footer's newsletter band carries its own
          top border, so painting a bottom rule here would stack with it
          into a visibly heavier 2px line at the section seam. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'var(--line)' }}
      />

      {/* Faint editorial vertical crossline (desktop only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 -ml-px hidden h-full w-px md:block"
        style={{ background: 'var(--line)', opacity: 0.5 }}
      />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 md:grid-cols-2 md:gap-20">
        {/* ── Left ──────────────────────────────────────────────────────── */}
        <div
          className={`transition-all duration-1000 ease-out ${
            isVisible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
          }`}
        >
          <span className="eyebrow" style={{ color: 'var(--muted)' }}>
            Start free · No card required
          </span>

          <h2
            className="mt-5"
            style={{
              fontFamily: "var(--font-display, 'Fraunces', serif)",
              fontWeight: 300,
              fontSize: 'clamp(2.8rem, 5vw, 4.5rem)',
              lineHeight: 1.02,
              letterSpacing: '-0.02em',
              color: 'var(--ink)'
            }}
          >
            Stop guessing.
            <br />
            <em style={{ fontStyle: 'italic', color: 'var(--accent)' }}>Start improving</em>.
          </h2>

          <p
            className="mt-7 text-base leading-relaxed sm:text-lg"
            style={{ color: 'var(--muted)', maxWidth: '46ch' }}
          >
            Track your mistakes, see exactly which topics are costing you points, and
            watch your score climb. Free forever — sign up takes thirty seconds.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleStartFree}
              className="btn btn-lg group"
            >
              Get started free
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="btn-ghost btn-lg"
            >
              See how it works
            </a>
          </div>

          {/* Trust footnote */}
          <ul
            className="mt-10 flex flex-wrap gap-x-7 gap-y-2 text-xs sm:text-sm"
            style={{ color: 'var(--muted)' }}
          >
            {['No credit card', 'Free forever', '30-second sign-up'].map((item) => (
              <li key={item} className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-1 w-1 rounded-full"
                  style={{ background: 'var(--accent)' }}
                />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* ── Right — composed Live analytics summary panel ─────────────── */}
        <div
          className={`transition-all delay-200 duration-1000 ease-out ${
            isVisible ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
          }`}
        >
          <div
            className="border"
            style={{
              borderColor: 'rgba(180, 95, 42, 0.42)',
              background: 'var(--paper)',
              boxShadow: '0 34px 80px -66px rgba(11,11,10,0.45)'
            }}
          >
            {/* Header strip */}
            <div
              className="flex items-center justify-between border-b px-6 py-5"
              style={{ borderColor: 'var(--line)' }}
            >
              <span className="eyebrow" style={{ color: 'var(--muted)' }}>
                Live analytics summary
              </span>
              <span
                className="inline-flex items-center gap-1.5 text-xs"
                style={{ color: 'var(--muted)' }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ background: 'var(--accent)' }}
                />
                Live
              </span>
            </div>

            <div className="px-6 py-6">
              {/* ── (b) New "Average score lift" ink block — kept from
                     the redesign per user request. Replaces the old "Average
                     score lift" stat row. ─────────────────────────────────── */}
              <div className="cta-primary mb-6">
                <div className="cta-primary__top">
                  <span className="cta-primary__k">Average score lift</span>
                  <span className="cta-primary__delta">↑ 30 days</span>
                </div>
                <div className="cta-primary__row">
                  <div className="cta-primary__big tabular-nums">
                    +150
                    <span className="cta-primary__unit">pts</span>
                  </div>
                  <div className="cta-primary__spark" aria-hidden="true">
                    {[34, 46, 40, 58, 64, 72, 86, 100].map((h, i) => (
                      <span
                        key={i}
                        className="cta-primary__bar"
                        style={{
                          height: `${h}%`,
                          opacity: i === 7 ? 1 : 0.18 + i * 0.09,
                          background: i === 7 ? 'var(--accent)' : 'var(--paper)'
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="cta-primary__foot">
                  After 30 days of consistent logging — measured across 1,000+ students.
                </div>
              </div>

              {/* ── (c) RESTORED "This month" cream tile + bars ─────────── */}
              <div
                className="mb-6"
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--line)',
                  padding: '18px'
                }}
              >
                <div className="flex items-end justify-between gap-5">
                  <div>
                    <p className="eyebrow" style={{ color: 'var(--muted)' }}>This month</p>
                    <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
                      Progress from logged questions, timed drills, and review sessions.
                    </p>
                  </div>
                  <div className="flex items-end gap-[3px]" style={{ height: 42, minWidth: 110 }}>
                    {[34, 46, 40, 58, 64, 72, 86, 100].map((height, index) => (
                      <span
                        key={index}
                        aria-hidden="true"
                        className="flex-1"
                        style={{
                          height: `${height}%`,
                          background: index === 7 ? 'var(--accent)' : 'var(--ink)',
                          opacity: index === 7 ? 1 : 0.18 + index * 0.08
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* ── (d) RESTORED stat ledger — Active students + Questions
                     logged. The "Average score lift" row is intentionally
                     removed because it's covered by the ink block above. ── */}
              <dl className="grid gap-3">
                {[
                  {
                    label: 'Active students',
                    value: '1,000+',
                    unit: '',
                    detail: 'using analytics-led SAT review',
                    progress: 68
                  },
                  {
                    label: 'Questions logged',
                    value: '15K+',
                    unit: '',
                    detail: 'feeding targeted practice sessions',
                    progress: 91
                  }
                ].map((stat, i) => (
                  <div
                    key={stat.label}
                    className="grid gap-4 px-5 py-5 sm:grid-cols-[1fr_auto]"
                    style={{
                      border: '1px solid var(--line)',
                      background: '#ffffff'
                    }}
                  >
                    <div>
                      <dt
                        className="text-[0.75rem] uppercase"
                        style={{ color: 'var(--muted)', letterSpacing: '0.14em' }}
                      >
                        {stat.label}
                      </dt>
                      <p className="mt-2 text-xs" style={{ color: 'var(--muted-soft)' }}>
                        {stat.detail}
                      </p>
                      <div className="mt-4" style={{ height: 4, background: 'var(--line-soft)' }}>
                        <span
                          aria-hidden="true"
                          className="block h-full"
                          style={{
                            width: `${stat.progress}%`,
                            background: 'var(--ink)'
                          }}
                        />
                      </div>
                    </div>
                    <dd
                      className="flex items-baseline gap-1 text-right tabular-nums"
                      style={{
                        fontFamily: "var(--font-display, 'Fraunces', serif)",
                        fontWeight: 300,
                        fontSize: 'clamp(2rem, 3.5vw, 3rem)',
                        color: 'var(--ink)',
                        letterSpacing: '-0.02em',
                        lineHeight: 1
                      }}
                    >
                      {stat.value}
                      {stat.unit && (
                        <span
                          className="text-base font-normal"
                          style={{ color: 'var(--muted)', fontFamily: "'Inter', sans-serif" }}
                        >
                          {stat.unit}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div
              className="border-t px-6 py-4 text-xs"
              style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              Updated weekly · Sourced from anonymized user activity
            </div>
          </div>
        </div>
      </div>

      <style>{`
        /* Ink-block "Average score lift" — kept from the redesign per user
           feedback. Sits at the top of the right panel as the page's
           biggest editorial number. */
        .cta-primary {
          background: var(--ink);
          color: var(--paper);
          padding: clamp(18px, 2.2vw, 24px);
          position: relative;
          overflow: hidden;
        }
        .cta-primary::before {
          content: "";
          position: absolute;
          top: 0; left: 0;
          width: 32px; height: 2px;
          background: var(--accent);
        }
        .cta-primary__top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 10.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
        }
        .cta-primary__k     { color: var(--muted-soft); }
        .cta-primary__delta { color: var(--accent); }
        .cta-primary__row {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 24px;
          margin-top: 10px;
        }
        .cta-primary__big {
          font-family: var(--font-display, 'Fraunces', serif);
          font-weight: 300;
          font-size: clamp(2.6rem, 5vw, 4rem);
          line-height: 1;
          letter-spacing: -0.025em;
          color: var(--paper);
        }
        .cta-primary__unit {
          margin-left: 8px;
          font-family: var(--font-ui, 'Inter', sans-serif);
          font-weight: 400;
          font-size: 0.32em;
          color: var(--muted-soft);
          letter-spacing: 0.04em;
          vertical-align: middle;
        }
        .cta-primary__spark {
          display: flex;
          align-items: flex-end;
          gap: 4px;
          height: 56px;
          width: clamp(100px, 16vw, 150px);
        }
        .cta-primary__bar {
          flex: 1;
          background: var(--paper);
          opacity: 0.4;
          transition: opacity 200ms ease;
        }
        .cta-primary__foot {
          margin-top: 14px;
          padding-top: 12px;
          border-top: 1px solid rgba(255, 255, 255, 0.12);
          font-size: 11.5px;
          color: var(--muted-soft);
        }
      `}</style>
    </section>
  );
};

export default CallToAction;

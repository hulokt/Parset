import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const CallToAction = () => {
  const navigate = useNavigate();
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  const handleStartFree = () => navigate('/signup');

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
      className="relative overflow-hidden px-6 py-28 sm:py-32"
      style={{ background: 'var(--cream)' }}
    >
      {/* Top + bottom rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'var(--line)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
        style={{ background: 'var(--line)' }}
      />

      {/* Faint editorial grid lines (vertical) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 -ml-px hidden h-full w-px md:block"
        style={{ background: 'var(--line)', opacity: 0.5 }}
      />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 md:grid-cols-2 md:gap-20">
        {/* Left — number + body copy */}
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

          {/* Trust footnote — no green badges */}
          <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-2 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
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

        {/* Right — editorial stat ledger */}
        <div
          className={`transition-all delay-200 duration-1000 ease-out ${
            isVisible ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
          }`}
        >
          <div
            className="border"
            style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
          >
            <div
              className="flex items-center justify-between border-b px-6 py-4"
              style={{ borderColor: 'var(--line)' }}
            >
              <span className="eyebrow" style={{ color: 'var(--muted)' }}>
                Real numbers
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

            <dl className="divide-y" style={{ borderColor: 'var(--line)' }}>
              {[
                { label: 'Average score lift', value: '+150', unit: 'pts', detail: 'after 30 days of logging' },
                { label: 'Active students',    value: '1,000+', unit: '',     detail: 'across all 50 states'    },
                { label: 'Questions logged',   value: '15K+',   unit: '',     detail: 'and counting weekly'      }
              ].map((stat, i) => (
                <div
                  key={stat.label}
                  className="flex items-baseline justify-between gap-6 px-6 py-7"
                  style={{
                    borderColor: 'var(--line)',
                    borderTop: i === 0 ? '0' : '1px solid var(--line)'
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

            <div
              className="border-t px-6 py-4 text-xs"
              style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              Updated weekly · Sourced from anonymized user activity
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CallToAction;

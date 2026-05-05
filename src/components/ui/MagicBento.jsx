import { useRef, useEffect, useCallback, useState, createContext, useContext } from 'react';
import { gsap } from 'gsap';
import './MagicBento.css';

const SectionVisibleContext = createContext(false);

const DEFAULT_PARTICLE_COUNT = 12;
const DEFAULT_SPOTLIGHT_RADIUS = 300;
const DEFAULT_GLOW_COLOR = '59, 130, 246';
const MOBILE_BREAKPOINT = 768;

// ── Custom line icons — unified thin-stroke system ───────────────────────────
// All icons share the same stroke weight (1.4), the same viewBox, and
// the same visual complexity. They read as a coherent set.

const QuestionBankIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
    <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
    <rect x="11" y="2.5" width="6.5" height="6.5" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
    <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
    <path d="M11.5 14.25h5M11.5 17h3.5" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const WrongLogIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
    <path d="M5 2.5h6.5l4 4V17a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" stroke="#94a3b8" strokeWidth="1.4" />
    <path d="M11.5 2.5v4.5H16" stroke="#94a3b8" strokeWidth="1.4" />
    <path d="M7 11.5l2 2L13.5 8" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const QuizIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
    <circle cx="10" cy="10" r="7.5" stroke="#94a3b8" strokeWidth="1.4" />
    <path d="M10 6.5V10.75L12.5 12" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const AnalyticsIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
    <path d="M3 16.5h14" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M6 16.5V11M10 16.5V7.5M14 16.5v-5" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M3.5 11l4-3.5 3 2.5 4-5.5" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const HistoryIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
    <path d="M3.5 10a6.5 6.5 0 1 0 2.1-4.8" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M3.5 5.5v4h4" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M10 7.5v3l2 1.5" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const CalendarIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
    <rect x="2.5" y="4" width="15" height="13.5" rx="2" stroke="#94a3b8" strokeWidth="1.4" />
    <path d="M2.5 8.5h15" stroke="#94a3b8" strokeWidth="1.4" />
    <path d="M6.5 2.5v3M13.5 2.5v3" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
    <rect x="5.5" y="11" width="2.5" height="2.5" rx="0.5" fill="#94a3b8" />
    <rect x="10" y="11" width="2.5" height="2.5" rx="0.5" fill="#94a3b8" opacity="0.4" />
    <rect x="14.5" y="11" width="2.5" height="2.5" rx="0.5" fill="#94a3b8" opacity="0.2" />
  </svg>
);

// ── Animated value components (GSAP) ─────────────────────────────────────────

const AnimatedValue = ({ value, suffix = '', prefix = '', duration = 0.8, delay = 0, className = '', decimals = 0, format }) => {
  const elRef = useRef(null);
  const visible = useContext(SectionVisibleContext);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!visible || !elRef.current || hasAnimated.current) return;
    hasAnimated.current = true;

    const numeric = typeof value === 'string' ? parseFloat(value.replace(/[^0-9.-]/g, '')) || 0 : value;
    const obj = { v: 0 };
    gsap.to(obj, {
      v: numeric,
      duration,
      delay,
      ease: 'power2.out',
      onUpdate: () => {
        const n = decimals ? obj.v.toFixed(decimals) : Math.round(obj.v);
        elRef.current.textContent = prefix + (format ? format(n) : n) + suffix;
      }
    });
  }, [visible, value, suffix, prefix, duration, delay, decimals, format]);

  const display = format ? format(value) : (decimals ? Number(value).toFixed(decimals) : value);
  return <span ref={elRef} className={className}>{prefix}{display}{suffix}</span>;
};

// ── Product micro-UI previews ────────────────────────────────────────────────
// Professional design system: navy primary, slate secondary, brand blue accent.

/* Question Bank preview — 3 filter pills (down from 4 to give the chips
   more breathing room on narrow 1×1 cards) plus 2 data rows. The narrow
   1/4-width column on desktop made 4 chips wrap onto 2 lines, which is
   what was reading as "cramped". */
const QuestionBankPreview = () => (
  <div className="bento-preview">
    <div className="bento-filter-row">
      {['All', 'Math', 'Algebra'].map((label, i) => (
        <span key={label} className={`bento-pill ${i === 1 || i === 2 ? 'bento-pill--active' : ''}`}>
          {label}
        </span>
      ))}
    </div>
    <div className="bento-rows">
      {[
        { id: 'Q 142', domain: 'Geometry', diff: 'Hard',   dot: 'bento-dot--strong' },
        { id: 'Q 089', domain: 'Algebra',  diff: 'Medium', dot: 'bento-dot--mid'    },
      ].map(r => (
        <div key={r.id} className="bento-row">
          <span className="bento-row__id">{r.id}</span>
          <span className="bento-row__tag">{r.domain}</span>
          <span className="bento-row__trail">
            <span className={`bento-diff-dot ${r.dot}`} title={r.diff} aria-hidden="true" />
            <span className="bento-row__diff">{r.diff}</span>
          </span>
        </div>
      ))}
    </div>
  </div>
);

/* Wrong Log preview — 2 entries (was 3). Three rows + an actions footer
   could not fit cleanly inside a narrow 1×1 card without squashing the
   tag column to ellipsis on every row. Two rows + the actions footer
   reads as a real product slice. */
const WrongLogPreview = () => (
  <div className="bento-preview">
    <div className="bento-rows">
      {[
        { id: 'Q 34', domain: 'Reading · Detail', logged: true },
        { id: 'Q 71', domain: 'Math · Systems',   logged: true },
      ].map((r, i) => (
        <div key={i} className="bento-row">
          <span className="bento-row__id">{r.id}</span>
          <span className="bento-row__tag">{r.domain}</span>
          {r.logged
            ? <span className="bento-status bento-status--logged">Logged</span>
            : <span className="bento-status bento-status--pending">Draft</span>
          }
        </div>
      ))}
    </div>
    <div className="bento-actions-row">
      <span className="bento-action">Export CSV</span>
      <span className="bento-action-sep">·</span>
      <span className="bento-action">PDF</span>
      <span className="bento-action-sep">·</span>
      <span className="bento-action bento-action--primary">Import</span>
    </div>
  </div>
);

const QuizPreview = () => {
  const timerRef = useRef(null);
  const progressRef = useRef(null);
  const visible = useContext(SectionVisibleContext);

  useEffect(() => {
    if (!visible || !timerRef.current || !progressRef.current) return;
    gsap.fromTo(timerRef.current, { scale: 0.95, opacity: 0.8 }, {
      scale: 1,
      opacity: 1,
      duration: 0.5,
      ease: 'power2.out'
    });
    gsap.fromTo(progressRef.current, { scaleX: 0 }, {
      scaleX: 1,
      duration: 1,
      delay: 0.3,
      ease: 'power3.out',
      transformOrigin: 'left'
    });
  }, [visible]);

  return (
  <div className="bento-preview bento-preview--quiz">
    <div className="bento-quiz-header">
      <div className="bento-quiz-timer" ref={timerRef}>
        <svg width="12" height="12" viewBox="0 0 20 20" fill="none" className="bento-quiz-timer__icon">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.5"/>
          <path d="M10 6.5v4l2.5 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        <span className="bento-quiz-timer__display">12:45</span>
      </div>
      <span className="bento-quiz-counter">4 of 10</span>
    </div>
    <div className="bento-progress-track">
      <div className="bento-progress-fill" ref={progressRef} style={{ width: '40%' }} />
    </div>
    {/* Question stub */}
    <div className="bento-question-stub">
      <p className="bento-question-text">If 3<em>x</em> + 7 = 22, what is the value of 6<em>x</em>?</p>
    </div>
    <div className="bento-choices">
      {[['A', '5'], ['B', '10'], ['C', '30'], ['D', '45']].map(([letter, val], i) => (
        <div key={i} className={`bento-choice ${i === 2 ? 'bento-choice--selected' : ''}`}>
          <span className="bento-choice__letter">{letter}</span>
          <span className="bento-choice__val">{val}</span>
        </div>
      ))}
    </div>
  </div>
  );
};

const AnalyticsPreview = () => {
  const chartBarsRef = useRef([]);
  const visible = useContext(SectionVisibleContext);

  useEffect(() => {
    if (!visible || !chartBarsRef.current.length) return;
    chartBarsRef.current.forEach((el, i) => {
      if (!el) return;
      gsap.fromTo(el, { scaleY: 0 }, {
        scaleY: 1,
        duration: 0.55,
        delay: 0.08 * i,
        ease: 'power3.out',
        transformOrigin: 'bottom'
      });
    });
  }, [visible]);

  return (
  <div className="bento-preview bento-preview--analytics">
    <div className="bento-stats-row">
      <div className="bento-stat">
        <div className="bento-stat__val"><AnimatedValue value={84} suffix="%" duration={0.7} delay={0.1} /></div>
        <div className="bento-stat__label">Accuracy</div>
      </div>
      <div className="bento-stat">
        <div className="bento-stat__val"><AnimatedValue value={1420} duration={0.8} delay={0.15} format={(n) => Number(n).toLocaleString()} /></div>
        <div className="bento-stat__label">Est. score</div>
      </div>
      <div className="bento-stat bento-stat--gain">
        <div className="bento-stat__val"><AnimatedValue value={90} prefix="+ " suffix=" pts" duration={0.9} delay={0.25} /></div>
        <div className="bento-stat__label">30-day gain</div>
      </div>
    </div>
    <div className="bento-chart">
      {[52, 61, 58, 70, 68, 79, 84].map((h, i) => (
        <div key={i} className="bento-chart__bar-wrap">
          <div
            ref={(el) => { chartBarsRef.current[i] = el; }}
            className={`bento-chart__bar ${i >= 5 ? 'bento-chart__bar--highlight' : ''} ${i === 4 ? 'bento-chart__bar--mid' : ''}`}
            style={{ height: `${h}%` }}
          />
        </div>
      ))}
    </div>
    <div className="bento-domains">
      {[
        { name: 'Algebra',  pct: 88 },
        { name: 'Geometry', pct: 54 },
        { name: 'Reading',  pct: 76 },
        { name: 'Writing',  pct: 81 },
      ].map(d => (
        <div key={d.name} className="bento-domain-row">
          <span className="bento-domain-row__name">{d.name}</span>
          <div className="bento-domain-row__track">
            <div
              className="bento-domain-row__fill"
              style={{ width: `${d.pct}%` }}
            />
          </div>
          <span className="bento-domain-row__pct">{d.pct}%</span>
        </div>
      ))}
    </div>
  </div>
  );
};

/* History preview — 2 sessions (was 3). On narrow 1×1 cards the third
   row pushed the score into ellipsis. Two sessions plus a quiet "view all"
   footer line keeps the rhythm with Q-Bank / Wrong Log. */
const HistoryPreview = () => (
  <div className="bento-preview">
    <div className="bento-sessions">
      {[
        { name: 'Quiz #14', score: 1420, done: true,  date: 'Mar 5' },
        { name: 'Quiz #13', score: 1380, done: true,  date: 'Mar 2' },
      ].map((s, i) => (
        <div key={i} className="bento-session-row">
          <div className="bento-session-row__left">
            <span className="bento-session-row__name">{s.name}</span>
            <span className="bento-session-row__date">{s.date}</span>
          </div>
          {s.score != null && (
            <span className="bento-session-row__score tabular-nums">{s.score}</span>
          )}
        </div>
      ))}
    </div>
    <div className="bento-actions-row">
      <span className="bento-action">View all</span>
      <span className="bento-action-sep">·</span>
      <span className="bento-action bento-action--primary">Latest</span>
    </div>
  </div>
);

const CalendarPreview = () => {
  const days  = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const dates = [3, 4, 5, 6, 7, 8];
  const active = new Set([1, 3, 4]);
  return (
    <div className="bento-preview">
      <div className="bento-week">
        {days.map((d, i) => (
          <div key={i} className="bento-week__day">
            <div className="bento-week__label">{d}</div>
            <div className={`bento-week__cell ${active.has(i) ? 'bento-week__cell--active' : ''}`}>
              {dates[i]}
            </div>
          </div>
        ))}
      </div>
      <div className="bento-cal-sessions">
        {[
          { label: 'Math drill', duration: '45 min' },
          { label: 'Reading review', duration: '30 min' },
          { label: 'Full practice quiz', duration: '2 hr' },
        ].map((item, i) => (
          <div key={i} className="bento-cal-item">
            <span className="bento-cal-dot" />
            <span className="bento-cal-item__label">{item.label}</span>
            <span className="bento-cal-item__dur">{item.duration}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Card data ────────────────────────────────────────────────────────────────

const cardData = [
  {
    label: 'Question Bank',
    title: 'Browse & Filter',
    description: 'Narrow the full SAT catalog by section, domain, type, and difficulty — with instant fuzzy search.',
    icon: <QuestionBankIcon />,
    preview: <QuestionBankPreview />,
  },
  {
    label: 'Wrong Log',
    title: 'Log & Import Mistakes',
    description: 'Capture errors manually or bulk-import CSVs. Export your log as PDF or CSV any time.',
    icon: <WrongLogIcon />,
    preview: <WrongLogPreview />,
  },
  {
    label: 'Practice',
    title: 'Timed Practice Quizzes',
    description: 'Focused or full-length sessions with timers, elimination mode, and per-question flagging. Results flow straight into your analytics and wrong log.',
    icon: <QuizIcon />,
    preview: <QuizPreview />,
  },
  {
    label: 'Analytics',
    title: 'Performance Analytics',
    description: 'Results broken down by section, domain, difficulty, and question type. Adjustable time ranges to track improvement week over week.',
    icon: <AnalyticsIcon />,
    preview: <AnalyticsPreview />,
  },
  {
    label: 'History',
    title: 'Quiz History',
    description: 'Track completed and in-progress quizzes, filter by score or status, and revisit any question.',
    icon: <HistoryIcon />,
    preview: <HistoryPreview />,
  },
  {
    label: 'Planning',
    title: 'Study Calendar',
    description: 'Schedule sessions, attach daily notes, and maintain a consistent study rhythm week to week.',
    icon: <CalendarIcon />,
    preview: <CalendarPreview />,
  },
];

const createParticleElement = (x, y, color = DEFAULT_GLOW_COLOR) => {
  const el = document.createElement('div');
  el.className = 'particle';
  el.style.cssText = `
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: rgba(${color}, 1);
    box-shadow: 0 0 6px rgba(${color}, 0.6);
    pointer-events: none;
    z-index: 100;
    left: ${x}px;
    top: ${y}px;
  `;
  return el;
};

const calculateSpotlightValues = radius => ({
  proximity: radius * 0.5,
  fadeDistance: radius * 0.75
});

const updateCardGlowProperties = (card, mouseX, mouseY, glow, radius) => {
  const rect = card.getBoundingClientRect();
  const relativeX = ((mouseX - rect.left) / rect.width) * 100;
  const relativeY = ((mouseY - rect.top) / rect.height) * 100;

  card.style.setProperty('--glow-x', `${relativeX}%`);
  card.style.setProperty('--glow-y', `${relativeY}%`);
  card.style.setProperty('--glow-intensity', glow.toString());
  card.style.setProperty('--glow-radius', `${radius}px`);
};

const ParticleCard = ({
  children,
  className = '',
  disableAnimations = false,
  style,
  particleCount = DEFAULT_PARTICLE_COUNT,
  glowColor = DEFAULT_GLOW_COLOR,
  enableTilt = true,
  clickEffect = false,
  enableMagnetism = false
}) => {
  const cardRef = useRef(null);
  const particlesRef = useRef([]);
  const timeoutsRef = useRef([]);
  const isHoveredRef = useRef(false);
  const memoizedParticles = useRef([]);
  const particlesInitialized = useRef(false);
  const magnetismAnimationRef = useRef(null);
  const pointerFrameRef = useRef(null);
  const latestPointerRef = useRef(null);

  const initializeParticles = useCallback(() => {
    if (particlesInitialized.current || !cardRef.current) return;

    const { width, height } = cardRef.current.getBoundingClientRect();
    memoizedParticles.current = Array.from({ length: particleCount }, () =>
      createParticleElement(Math.random() * width, Math.random() * height, glowColor)
    );
    particlesInitialized.current = true;
  }, [particleCount, glowColor]);

  const clearAllParticles = useCallback(() => {
    timeoutsRef.current.forEach(clearTimeout);
    timeoutsRef.current = [];
    magnetismAnimationRef.current?.kill();

    particlesRef.current.forEach(particle => {
      gsap.to(particle, {
        scale: 0,
        opacity: 0,
        duration: 0.3,
        ease: 'back.in(1.7)',
        onComplete: () => {
          particle.parentNode?.removeChild(particle);
        }
      });
    });
    particlesRef.current = [];
  }, []);

  const animateParticles = useCallback(() => {
    if (!cardRef.current || !isHoveredRef.current) return;

    if (!particlesInitialized.current) {
      initializeParticles();
    }

    memoizedParticles.current.forEach((particle, index) => {
      const timeoutId = setTimeout(() => {
        if (!isHoveredRef.current || !cardRef.current) return;

        const clone = particle.cloneNode(true);
        cardRef.current.appendChild(clone);
        particlesRef.current.push(clone);

        gsap.fromTo(clone, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.7)' });

        gsap.to(clone, {
          x: (Math.random() - 0.5) * 100,
          y: (Math.random() - 0.5) * 100,
          rotation: Math.random() * 360,
          duration: 2 + Math.random() * 2,
          ease: 'none',
          repeat: -1,
          yoyo: true
        });

        gsap.to(clone, {
          opacity: 0.3,
          duration: 1.5,
          ease: 'power2.inOut',
          repeat: -1,
          yoyo: true
        });
      }, index * 100);

      timeoutsRef.current.push(timeoutId);
    });
  }, [initializeParticles]);

  useEffect(() => {
    if (disableAnimations || !cardRef.current) return;

    const element = cardRef.current;

    const handleMouseEnter = () => {
      isHoveredRef.current = true;
      animateParticles();

      if (enableTilt) {
        gsap.to(element, {
          rotateX: 5,
          rotateY: 5,
          duration: 0.3,
          ease: 'power2.out',
          transformPerspective: 1000
        });
      }
    };

    const handleMouseLeave = () => {
      isHoveredRef.current = false;
      clearAllParticles();

      if (enableTilt) {
        gsap.to(element, {
          rotateX: 0,
          rotateY: 0,
          duration: 0.3,
          ease: 'power2.out'
        });
      }

      if (enableMagnetism) {
        gsap.to(element, {
          x: 0,
          y: 0,
          duration: 0.3,
          ease: 'power2.out'
        });
      }
    };

    const applyPointerMove = () => {
      pointerFrameRef.current = null;
      if (!enableTilt && !enableMagnetism) return;
      if (!latestPointerRef.current) return;

      const rect = element.getBoundingClientRect();
      const x = latestPointerRef.current.clientX - rect.left;
      const y = latestPointerRef.current.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      if (enableTilt) {
        const rotateX = ((y - centerY) / centerY) * -10;
        const rotateY = ((x - centerX) / centerX) * 10;

        gsap.to(element, {
          rotateX,
          rotateY,
          duration: 0.1,
          ease: 'power2.out',
          transformPerspective: 1000
        });
      }

      if (enableMagnetism) {
        const magnetX = (x - centerX) * 0.05;
        const magnetY = (y - centerY) * 0.05;

        magnetismAnimationRef.current = gsap.to(element, {
          x: magnetX,
          y: magnetY,
          duration: 0.3,
          ease: 'power2.out'
        });
      }
    };

    const handleMouseMove = e => {
      latestPointerRef.current = { clientX: e.clientX, clientY: e.clientY };
      if (pointerFrameRef.current == null) {
        pointerFrameRef.current = requestAnimationFrame(applyPointerMove);
      }
    };

    const handleClick = e => {
      if (!clickEffect) return;

      const rect = element.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const maxDistance = Math.max(
        Math.hypot(x, y),
        Math.hypot(x - rect.width, y),
        Math.hypot(x, y - rect.height),
        Math.hypot(x - rect.width, y - rect.height)
      );

      const ripple = document.createElement('div');
      ripple.style.cssText = `
        position: absolute;
        width: ${maxDistance * 2}px;
        height: ${maxDistance * 2}px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(${glowColor}, 0.4) 0%, rgba(${glowColor}, 0.2) 30%, transparent 70%);
        left: ${x - maxDistance}px;
        top: ${y - maxDistance}px;
        pointer-events: none;
        z-index: 1000;
      `;

      element.appendChild(ripple);

      gsap.fromTo(
        ripple,
        {
          scale: 0,
          opacity: 1
        },
        {
          scale: 1,
          opacity: 0,
          duration: 0.8,
          ease: 'power2.out',
          onComplete: () => ripple.remove()
        }
      );
    };

    element.addEventListener('mouseenter', handleMouseEnter);
    element.addEventListener('mouseleave', handleMouseLeave);
    element.addEventListener('mousemove', handleMouseMove);
    element.addEventListener('click', handleClick);

    return () => {
      isHoveredRef.current = false;
      element.removeEventListener('mouseenter', handleMouseEnter);
      element.removeEventListener('mouseleave', handleMouseLeave);
      element.removeEventListener('mousemove', handleMouseMove);
      element.removeEventListener('click', handleClick);
      if (pointerFrameRef.current != null) {
        cancelAnimationFrame(pointerFrameRef.current);
        pointerFrameRef.current = null;
      }
      clearAllParticles();
    };
  }, [animateParticles, clearAllParticles, disableAnimations, enableTilt, enableMagnetism, clickEffect, glowColor]);

  return (
    <div
      ref={cardRef}
      className={`${className} particle-container`}
      style={{ ...style, position: 'relative', overflow: 'hidden' }}
    >
      {children}
    </div>
  );
};

const GlobalSpotlight = ({
  gridRef,
  disableAnimations = false,
  enabled = true,
  spotlightRadius = DEFAULT_SPOTLIGHT_RADIUS,
  glowColor = DEFAULT_GLOW_COLOR
}) => {
  const spotlightRef = useRef(null);
  const isInsideSection = useRef(false);
  const pointerFrameRef = useRef(null);
  const latestPointerRef = useRef(null);

  useEffect(() => {
    if (disableAnimations || !gridRef?.current || !enabled) return;

    const spotlight = document.createElement('div');
    spotlight.className = 'global-spotlight';
    spotlight.style.cssText = `
      position: fixed;
      width: 800px;
      height: 800px;
      border-radius: 50%;
      pointer-events: none;
      background: radial-gradient(circle,
        rgba(${glowColor}, 0.15) 0%,
        rgba(${glowColor}, 0.08) 15%,
        rgba(${glowColor}, 0.04) 25%,
        rgba(${glowColor}, 0.02) 40%,
        rgba(${glowColor}, 0.01) 65%,
        transparent 70%
      );
      z-index: 200;
      opacity: 0;
      transform: translate(-50%, -50%);
      mix-blend-mode: normal;
    `;
    document.body.appendChild(spotlight);
    spotlightRef.current = spotlight;

    const applyMouseMove = () => {
      pointerFrameRef.current = null;
      if (!spotlightRef.current || !gridRef.current) return;
      if (!latestPointerRef.current) return;

      const { clientX, clientY } = latestPointerRef.current;

      const section = gridRef.current.closest('.bento-section');
      const rect = section?.getBoundingClientRect();
      const mouseInside =
        rect && clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;

      isInsideSection.current = mouseInside || false;
      const cards = gridRef.current.querySelectorAll('.magic-bento-card');

      if (!mouseInside) {
        gsap.to(spotlightRef.current, {
          opacity: 0,
          duration: 0.3,
          ease: 'power2.out'
        });
        cards.forEach(card => {
          card.style.setProperty('--glow-intensity', '0');
        });
        return;
      }

      const { proximity, fadeDistance } = calculateSpotlightValues(spotlightRadius);
      let minDistance = Infinity;

      cards.forEach(card => {
        const cardElement = card;
        const cardRect = cardElement.getBoundingClientRect();
        const centerX = cardRect.left + cardRect.width / 2;
        const centerY = cardRect.top + cardRect.height / 2;
        const distance =
          Math.hypot(clientX - centerX, clientY - centerY) - Math.max(cardRect.width, cardRect.height) / 2;
        const effectiveDistance = Math.max(0, distance);

        minDistance = Math.min(minDistance, effectiveDistance);

        let glowIntensity = 0;
        if (effectiveDistance <= proximity) {
          glowIntensity = 1;
        } else if (effectiveDistance <= fadeDistance) {
          glowIntensity = (fadeDistance - effectiveDistance) / (fadeDistance - proximity);
        }

        updateCardGlowProperties(cardElement, clientX, clientY, glowIntensity, spotlightRadius);
      });

      gsap.to(spotlightRef.current, {
        left: clientX,
        top: clientY,
        duration: 0.1,
        ease: 'power2.out'
      });

      const targetOpacity =
        minDistance <= proximity
          ? 0.8
          : minDistance <= fadeDistance
            ? ((fadeDistance - minDistance) / (fadeDistance - proximity)) * 0.8
            : 0;

      gsap.to(spotlightRef.current, {
        opacity: targetOpacity,
        duration: targetOpacity > 0 ? 0.2 : 0.5,
        ease: 'power2.out'
      });
    };

    const handleMouseMove = e => {
      latestPointerRef.current = { clientX: e.clientX, clientY: e.clientY };
      if (pointerFrameRef.current == null) {
        pointerFrameRef.current = requestAnimationFrame(applyMouseMove);
      }
    };

    const handleMouseLeave = () => {
      isInsideSection.current = false;
      gridRef.current?.querySelectorAll('.magic-bento-card').forEach(card => {
        card.style.setProperty('--glow-intensity', '0');
      });
      if (spotlightRef.current) {
        gsap.to(spotlightRef.current, {
          opacity: 0,
          duration: 0.3,
          ease: 'power2.out'
        });
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      if (pointerFrameRef.current != null) {
        cancelAnimationFrame(pointerFrameRef.current);
        pointerFrameRef.current = null;
      }
      spotlightRef.current?.parentNode?.removeChild(spotlightRef.current);
    };
  }, [gridRef, disableAnimations, enabled, spotlightRadius, glowColor]);

  return null;
};

const BentoCardGrid = ({ children, gridRef }) => {
  const [visible, setVisible] = useState(false);

  const setRef = useCallback((node) => {
    // Assign to the parent's gridRef so GlobalSpotlight can still query it
    if (gridRef) gridRef.current = node;
    if (!node) return;

    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.06 }
    );
    obs.observe(node);
  }, [gridRef]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SectionVisibleContext.Provider value={visible}>
      <div
        ref={setRef}
        className={`card-grid bento-section${visible ? ' bento-section--visible' : ''}`}
      >
        {children}
      </div>
    </SectionVisibleContext.Provider>
  );
};

const useMobileDetection = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= MOBILE_BREAKPOINT);

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return isMobile;
};

const MagicBento = ({
  textAutoHide = false,
  enableStars = true,
  enableSpotlight = true,
  enableBorderGlow = true,
  disableAnimations = false,
  spotlightRadius = DEFAULT_SPOTLIGHT_RADIUS,
  particleCount = DEFAULT_PARTICLE_COUNT,
  enableTilt = true,
  glowColor = DEFAULT_GLOW_COLOR,
  clickEffect = true,
  enableMagnetism = true
}) => {
  const gridRef = useRef(null);
  const isMobile = useMobileDetection();
  const shouldDisableAnimations = disableAnimations || isMobile;

  return (
    <>
      {enableSpotlight && (
        <GlobalSpotlight
          gridRef={gridRef}
          disableAnimations={shouldDisableAnimations}
          enabled={enableSpotlight}
          spotlightRadius={spotlightRadius}
          glowColor={glowColor}
        />
      )}

      <BentoCardGrid gridRef={gridRef}>
        {cardData.map((card, index) => {
          const baseClassName = `magic-bento-card ${enableBorderGlow ? 'magic-bento-card--border-glow' : ''}`;
          const cardProps = {
            className: baseClassName,
            style: { '--glow-color': glowColor }
          };

          if (enableStars) {
            return (
              <ParticleCard
                key={index}
                {...cardProps}
                disableAnimations={shouldDisableAnimations}
                particleCount={particleCount}
                glowColor={glowColor}
                enableTilt={enableTilt}
                clickEffect={clickEffect}
                enableMagnetism={enableMagnetism}
              >
                {/* Top row: label chip + small icon accent */}
                <div className="magic-bento-card__top">
                  <span className="magic-bento-card__label">{card.label}</span>
                  <div className="magic-bento-card__icon-sm">{card.icon}</div>
                </div>

                {/* Feature title + one-line description */}
                <div className="magic-bento-card__body">
                  <h3 className="magic-bento-card__title">{card.title}</h3>
                  <p className="magic-bento-card__description">{card.description}</p>
                </div>

                {/* Product micro-UI preview */}
                {card.preview}
              </ParticleCard>
            );
          }

          return <div key={index} {...cardProps}>{/* fallback */}</div>;
        })}
      </BentoCardGrid>
    </>
  );
};

export default MagicBento;

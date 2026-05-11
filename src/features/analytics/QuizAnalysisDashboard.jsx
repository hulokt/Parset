import React, { useMemo, useState } from 'react';
import {
  Target,
  Shield,
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  Sparkles,
} from 'lucide-react';

/* ───────────────────────── helpers ───────────────────────── */
const safeArr = (v) => (Array.isArray(v) ? v : []);
const trim = (s, n = 220) => {
  if (typeof s !== 'string') return '';
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

/* ───────────────────────── primitives ───────────────────────── */

/**
 * The 4 hero insight cards.
 * tone: 'fix' | 'protect' | 'pattern' | 'drill'
 */
function InsightCard({ tone, icon: Icon, eyebrow, title, body, footnote }) {
  const palette = {
    fix:     { rule: 'var(--accent)', tag: 'var(--accent)' },
    protect: { rule: '#3F5A2A',       tag: '#3F5A2A'       },
    pattern: { rule: '#8C2E1E',       tag: '#8C2E1E'       },
    drill:   { rule: 'var(--ink)',    tag: 'var(--ink)'    },
  }[tone] || { rule: 'var(--ink)', tag: 'var(--ink)' };

  return (
    <div
      style={{
        background: 'var(--paper)',
        border: '1px solid var(--line)',
        borderLeft: `3px solid ${palette.rule}`,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Icon size={13} strokeWidth={2} style={{ color: palette.tag, flexShrink: 0 }} aria-hidden />
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 10, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: palette.tag }}>
          {eyebrow}
        </span>
      </div>
      <p style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: 17, lineHeight: 1.25, letterSpacing: '-0.01em', margin: 0, color: 'var(--ink)' }}>
        {title}
      </p>
      {body && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 12.5, lineHeight: 1.6, color: 'var(--ink-soft)', margin: 0 }}>
          {body}
        </p>
      )}
      {footnote && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 11, color: 'var(--muted)', margin: '4px 0 0', letterSpacing: '0.02em' }}>
          {footnote}
        </p>
      )}
    </div>
  );
}

/** Plain text disclosure (more analysis) */
function Disclosure({ label, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderTop: '1px solid var(--line)' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          width: '100%',
          padding: '8px 0',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: 'var(--font-ui)',
          fontSize: 12.5,
          fontWeight: 500,
          color: 'var(--ink)',
          letterSpacing: '0.005em',
        }}
      >
        <span>{label}</span>
        {open
          ? <ChevronDown size={14} style={{ color: 'var(--muted)' }} />
          : <ChevronRight size={14} style={{ color: 'var(--muted)' }} />}
      </button>
      {open && <div style={{ padding: '4px 0 16px' }}>{children}</div>}
    </div>
  );
}

/* ───────────────────────── insight derivation ─────────────────────────
 * The AI prompt produces general guidance. We synthesize specific
 * coaching cards from the highest-signal fields available.
 * Every card has a graceful fallback so the panel never feels empty.
 */

function deriveCoachParagraph(data) {
  const s = data?.student_friendly_summary?.short_message;
  if (typeof s === 'string' && s.trim().length > 30) return s.trim();

  const headline = data?.overall?.headline;
  const pattern = data?.overall?.main_pattern;
  if (headline && pattern) return `${headline} ${pattern}`;
  if (headline) return headline;
  return 'Your performance pattern will appear here once the analysis is complete.';
}

function deriveFixFirst(data) {
  const top = safeArr(data?.priority_growth_areas)[0];
  if (top) {
    const ev = top.evidence ? ` ${top.evidence}` : '';
    return {
      title: top.title || 'Fix this first',
      body: trim(`${top.likely_reason || 'This is the area that cost the most points in this quiz.'}${ev}`, 240),
      footnote: top.how_to_fix ? `Action — ${trim(top.how_to_fix, 130)}` : null,
    };
  }
  const oneLiner = data?.student_friendly_summary?.one_thing_to_fix_first;
  if (oneLiner) {
    return { title: 'Focus area', body: oneLiner, footnote: null };
  }
  return {
    title: 'Nothing critical to fix',
    body: 'Your accuracy is strong across the board on this quiz. Keep the routine you used here.',
    footnote: null,
  };
}

function deriveProtect(data) {
  const top = safeArr(data?.strengths)[0];
  if (top) {
    return {
      title: top.title || 'Strong area',
      body: trim(top.why_it_matters || top.evidence || 'You handled this skill cleanly. Keep the same approach.', 220),
      footnote: top.evidence && top.title !== top.evidence ? `Evidence — ${trim(top.evidence, 130)}` : null,
    };
  }
  const keep = data?.student_friendly_summary?.one_thing_to_keep_doing;
  if (keep) return { title: 'Keep this habit', body: keep, footnote: null };
  return {
    title: 'Build a baseline',
    body: 'Take another quiz so we can identify a clear strength to protect.',
    footnote: null,
  };
}

function deriveLostPoints(data) {
  const pat = safeArr(data?.mistake_patterns)[0];
  if (pat) {
    return {
      title: pat.pattern_name || 'Where points slipped',
      body: trim(pat.evidence || pat.fix || 'A repeating pattern showed up across the questions you missed.', 220),
      footnote: pat.fix && pat.evidence ? `Counter — ${trim(pat.fix, 130)}` : null,
    };
  }
  // Fallback: derive from priority_growth_areas[0].likely_reason
  const ga = safeArr(data?.priority_growth_areas)[0];
  if (ga?.likely_reason) {
    return {
      title: 'Why you lost points',
      body: trim(ga.likely_reason, 220),
      footnote: ga.evidence ? `Where — ${trim(ga.evidence, 130)}` : null,
    };
  }
  return {
    title: 'No clear mistake pattern',
    body: 'The few misses look isolated, not part of a recurring trap.',
    footnote: null,
  };
}

function deriveDrill(data) {
  const d = safeArr(data?.recommended_drills)[0];
  if (d) {
    const head = d.skill || d.question_type || 'Targeted drill';
    const parts = [];
    if (d.target_count != null) parts.push(`${d.target_count} reps`);
    if (d.difficulty_focus) parts.push(String(d.difficulty_focus).toLowerCase());
    if (d.question_type && d.skill && d.question_type !== d.skill) parts.push(d.question_type);
    const body = parts.length ? parts.join(' · ') : (d.success_goal || 'Run a focused drill on this skill.');
    return {
      title: head,
      body,
      footnote: d.success_goal ? `Goal — ${trim(d.success_goal, 130)}` : null,
    };
  }
  const today = safeArr(data?.study_plan?.next_24_hours)[0];
  if (today) {
    return {
      title: today.task || 'Today\'s task',
      body: today.reason ? trim(today.reason, 200) : (today.time_minutes ? `Plan ${today.time_minutes} min today.` : 'Spend a focused block on this today.'),
      footnote: today.time_minutes != null ? `Time — ${today.time_minutes} min` : null,
    };
  }
  return {
    title: 'Mixed practice',
    body: 'Run a 20-minute mixed quiz to keep all skill areas warm.',
    footnote: null,
  };
}

/* ───────────────────────── main component ───────────────────────── */

export default function QuizAnalysisDashboard({ analysis }) {
  const data = analysis && typeof analysis === 'object' ? analysis : {};
  const parseFailed = Boolean(data.parse_failed);

  const coachText = useMemo(() => deriveCoachParagraph(data), [data]);
  const fix       = useMemo(() => deriveFixFirst(data),     [data]);
  const protect   = useMemo(() => deriveProtect(data),      [data]);
  const lost      = useMemo(() => deriveLostPoints(data),   [data]);
  const drill     = useMemo(() => deriveDrill(data),        [data]);

  const hasMore = Boolean(
    safeArr(data.priority_growth_areas).length > 1 ||
    safeArr(data.strengths).length > 1 ||
    safeArr(data.mistake_patterns).length > 0 ||
    safeArr(data.timing_analysis ? [data.timing_analysis] : []).length > 0 ||
    safeArr(data.study_plan?.next_24_hours).length > 0 ||
    safeArr(data.study_plan?.next_7_days).length > 0
  );

  return (
    <div style={{ color: 'var(--ink)', fontFamily: 'var(--font-ui)' }}>

      {parseFailed && (
        <div style={{ display: 'flex', gap: 10, border: '1px solid var(--line)', borderLeft: '3px solid var(--accent)', background: 'var(--surface-header)', padding: '10px 12px', fontSize: 12.5, marginBottom: 16 }}>
          <AlertCircle size={14} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} aria-hidden />
          <div>
            <p style={{ fontWeight: 600, margin: '0 0 2px', color: 'var(--ink)' }}>Partial analysis</p>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
              The structured coach output was repaired or replaced with a safe template. Use Regenerate below.
            </p>
          </div>
        </div>
      )}

      {/* ── Coach paragraph ── */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Sparkles size={14} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden />
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink)', letterSpacing: '0.02em' }}>
            Coach take
          </span>
        </div>
        <p
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 300,
            fontSize: 17,
            lineHeight: 1.45,
            letterSpacing: '-0.005em',
            color: 'var(--ink)',
            margin: 0,
            maxWidth: '64ch',
          }}
        >
          {coachText}
        </p>
      </div>

      {/* ── 4 InsightCards ── */}
      <div className="qv-insight-grid">
        <InsightCard tone="fix"     icon={Target}      eyebrow="Fix first"          title={fix.title}     body={fix.body}     footnote={fix.footnote} />
        <InsightCard tone="protect" icon={Shield}      eyebrow="Protect this"       title={protect.title} body={protect.body} footnote={protect.footnote} />
        <InsightCard tone="pattern" icon={AlertCircle} eyebrow="Why points slipped" title={lost.title}    body={lost.body}    footnote={lost.footnote} />
        <InsightCard tone="drill"   icon={BookOpen}    eyebrow="Today's drill"      title={drill.title}   body={drill.body}   footnote={drill.footnote} />
      </div>

      {/* ── Disclosure: deeper analysis (optional, collapsed by default) ── */}
      {hasMore && (
        <div style={{ marginTop: 12 }}>
          <Disclosure label="More analysis — patterns, timing, and full plan">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

              {/* Additional priority areas */}
              {safeArr(data.priority_growth_areas).length > 1 && (
                <div>
                  <p style={{ fontSize: 10.5, fontWeight: 500, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 10px' }}>Other growth areas</p>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {safeArr(data.priority_growth_areas).slice(1).map((g, i) => (
                      <li key={i} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 10 }}>
                        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)', margin: 0 }}>{g.title}</p>
                        {g.evidence && <p style={{ fontSize: 12, color: 'var(--muted)', margin: '2px 0 0', lineHeight: 1.55 }}>{g.evidence}</p>}
                        {g.how_to_fix && <p style={{ fontSize: 12, color: 'var(--ink-soft)', margin: '2px 0 0', lineHeight: 1.55 }}><span style={{ color: 'var(--muted)' }}>Fix — </span>{g.how_to_fix}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Other strengths */}
              {safeArr(data.strengths).length > 1 && (
                <div>
                  <p style={{ fontSize: 10.5, fontWeight: 500, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 10px' }}>Other strengths</p>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {safeArr(data.strengths).slice(1).map((s, i) => (
                      <li key={i} style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
                        <span style={{ fontWeight: 500, color: 'var(--ink)' }}>{s.title}</span>
                        {s.evidence && <span style={{ color: 'var(--muted)' }}> — {s.evidence}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Mistake patterns beyond the first */}
              {safeArr(data.mistake_patterns).length > 1 && (
                <div>
                  <p style={{ fontSize: 10.5, fontWeight: 500, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 10px' }}>Other mistake patterns</p>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {safeArr(data.mistake_patterns).slice(1).map((p, i) => (
                      <li key={i} style={{ borderLeft: '2px solid #8C2E1E', paddingLeft: 10 }}>
                        <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)', margin: 0 }}>{p.pattern_name}</p>
                        {p.evidence && <p style={{ fontSize: 12, color: 'var(--muted)', margin: '2px 0 0', lineHeight: 1.55 }}>{p.evidence}</p>}
                        {p.fix && <p style={{ fontSize: 12, color: 'var(--ink-soft)', margin: '2px 0 0', lineHeight: 1.55 }}><span style={{ color: 'var(--muted)' }}>Counter — </span>{p.fix}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Timing */}
              {data.timing_analysis && (data.timing_analysis.timing_advice || data.timing_analysis.fast_miss_pattern || data.timing_analysis.slow_miss_pattern) && (
                <div>
                  <p style={{ fontSize: 10.5, fontWeight: 500, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Clock size={11} aria-hidden /> Timing
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, lineHeight: 1.6, color: 'var(--ink-soft)' }}>
                    {data.timing_analysis.fast_miss_pattern && (
                      <p style={{ margin: 0 }}><span style={{ color: 'var(--muted)' }}>Fast misses — </span>{data.timing_analysis.fast_miss_pattern}</p>
                    )}
                    {data.timing_analysis.slow_miss_pattern && (
                      <p style={{ margin: 0 }}><span style={{ color: 'var(--muted)' }}>Slow misses — </span>{data.timing_analysis.slow_miss_pattern}</p>
                    )}
                    {data.timing_analysis.timing_advice && (
                      <p style={{ margin: 0 }}>{data.timing_analysis.timing_advice}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Plan */}
              {(safeArr(data.study_plan?.next_7_days).length > 0 || safeArr(data.study_plan?.next_quiz_strategy).length > 0) && (
                <div>
                  <p style={{ fontSize: 10.5, fontWeight: 500, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)', margin: '0 0 10px' }}>Plan</p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    {safeArr(data.study_plan?.next_7_days).length > 0 && (
                      <div>
                        <p style={{ fontSize: 11, fontWeight: 500, color: 'var(--ink)', margin: '0 0 6px' }}>This week</p>
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {safeArr(data.study_plan?.next_7_days).slice(0, 4).map((t, i) => (
                            <li key={i} style={{ fontSize: 12, color: 'var(--ink-soft)', lineHeight: 1.55 }}>
                              <span style={{ fontWeight: 500, color: 'var(--ink)' }}>{t.task}</span>
                              {t.time_minutes != null && <span style={{ color: 'var(--muted)' }}> · {t.time_minutes} min</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {safeArr(data.study_plan?.next_quiz_strategy).length > 0 && (
                      <div>
                        <p style={{ fontSize: 11, fontWeight: 500, color: 'var(--ink)', margin: '0 0 6px' }}>Next quiz strategy</p>
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {safeArr(data.study_plan?.next_quiz_strategy).slice(0, 4).map((t, i) => (
                            <li key={i} style={{ fontSize: 12, color: 'var(--ink-soft)', lineHeight: 1.55 }}>{t}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          </Disclosure>
        </div>
      )}

      <style>{`
        .qv-insight-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1px;
          background: var(--line);
          border: 1px solid var(--line);
        }
        @media (max-width: 1100px) {
          .qv-insight-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 600px) {
          .qv-insight-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}

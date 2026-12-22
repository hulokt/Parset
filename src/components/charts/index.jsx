import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';
import { shiftDay, studyTime, weekStart } from '../../features/analytics/studyPerformance';
import { Collapse, Skeleton } from '../ui/controls';
import { axisTicks, clock, COLORS, dayLabel, periodLabel, timeTicks, useCount, useMarks, useSeen, ZONE_COLORS, zoneOf } from './chartUtils';
import './charts.css';

export * from './insights';
export { COLORS, useCount, useSeen, zoneOf } from './chartUtils';

const LEVELS = ['Hard', 'Medium', 'Easy', 'Unrated'];

export function ChartCard({ title, children, caption, heading: Heading = 'h2', className, surfaceClassName }) {
  return <section className={cn('pc-card', className)}>
    <div className={cn('pc-card__surface', surfaceClassName)}>{children}</div>
    {title && <div className="pc-card__caption"><Heading>{title}</Heading>{caption && <p>{caption}</p>}</div>}
  </section>;
}

/** Sits above the mark, or below when there is no room, and never leaves the viewport. */
export function ChartTooltip({ rect, title, rows = [], note }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const { offsetWidth: width, offsetHeight: height } = box;
    const top = rect.top - height - 10 >= 8 ? rect.top - height - 10 : Math.min(rect.bottom + 10, window.innerHeight - height - 8);
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8);
    box.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  });
  return createPortal(<div className="pc-tip" ref={ref} role="presentation"><strong>{title}</strong>
    {rows.length > 0 && <dl>{rows.map(row => <div key={row.label} style={{ display: 'contents' }}><dt>{row.color && <i className="pc-swatch" style={{ '--c': row.color }} />}{row.label}</dt><dd>{row.value}</dd></div>)}</dl>}
    {note && <p>{note}</p>}</div>, document.body);
}

/** True only for the entrance, so later value changes are not staggered. */
function useEntering(seen) {
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    if (!seen) return undefined;
    const timer = setTimeout(() => setEntering(false), 1000);
    return () => clearTimeout(timer);
  }, [seen]);
  return entering;
}

export function CountUp({ value, format = Math.round, active = true }) {
  const shown = useCount(value, active);
  return shown == null ? '—' : <><span aria-hidden="true">{format(shown)}</span><span className="ps-sr">{format(value)}</span></>;
}

/* ---- Outcomes over time ------------------------------------------------ */

const GHOST = [34, 28, 48, 40, 56, 46, 66, 58, 80, 74, 88];

export function OutcomeLegend({ unanswered }) {
  return <ul className="pc-legend">{['correct', 'incorrect'].map(outcome => <li key={outcome}><span className="pc-swatches">{['Easy', 'Medium', 'Hard'].map(level => <i key={level} style={{ '--c': COLORS[outcome][level] }} />)}</span>{outcome === 'correct' ? 'Correct' : 'Incorrect'}</li>)}
    <li>Lighter is easier</li>{unanswered && <li>Blank answers are in the details</li>}</ul>;
}

export function StackedOutcomeBars({ periods = [], loading, height = 176, label = 'Answers over time', emptyText = 'Finish a quiz to see your answers here.', formatLabel = periodLabel }) {
  const [ref, seen] = useSeen();
  const entering = useEntering(seen);
  const graded = periods.map(period => LEVELS.reduce((sum, level) => sum + period.correct[level] + period.incorrect[level], 0));
  const empty = !loading && !graded.some(Boolean);
  const ticks = axisTicks(Math.max(0, ...graded));
  const top = ticks.at(-1);
  const { active, markProps } = useMarks(periods.length);
  if (loading) return <div className="pc-bars" aria-busy="true" style={{ gridTemplateColumns: '1fr' }}><div className="pc-bars__plot" style={{ height }}>{GHOST.map((value, index) => <span key={index} className="pc-bars__slot"><Skeleton width="min(34px, 70%)" height={`${value}%`} radius="3px 3px 0 0" /></span>)}</div><div style={{ height: 26 }} /></div>;
  if (empty) return <div className="pc-bars pc-bars--empty" style={{ gridTemplateColumns: '1fr' }}><div className="pc-bars__plot" style={{ height }}>{GHOST.map((value, index) => <span key={index} className="pc-bars__slot"><span className="pc-bars__bar"><i style={{ '--h': `${height * value / 100}px` }} /></span></span>)}</div><div style={{ height: 26 }} /><div className="pc-empty-note"><span>{emptyText}</span></div></div>;
  const period = active && periods[active.index];
  return <figure ref={ref} className="pc-bars" data-seen={seen} data-entering={entering} aria-label={label} style={{ margin: 0 }}>
    <div className="pc-bars__y pc-axis" style={{ height, minWidth: `${String(top).length + 1}ch` }} aria-hidden="true">{ticks.map(tick => <span key={tick} style={{ bottom: height * tick / top }}>{tick}</span>)}</div>
    <div className="pc-bars__plot" style={{ height }}>
      {periods.map((item, index) => {
        const right = LEVELS.reduce((sum, level) => sum + item.correct[level], 0);
        return <span key={index} className="pc-bars__slot" role="img" aria-label={`${formatLabel(item, true)}: ${right} correct, ${graded[index] - right} incorrect${item.unanswered ? `, ${item.unanswered} blank` : ''}`} style={{ '--i': index }} {...markProps(index)}>
          <span className="pc-bars__bar">{['incorrect', 'correct'].flatMap(outcome => LEVELS.map(level => <i key={outcome + level} style={{ '--h': `${height * item[outcome][level] / top}px`, '--c': COLORS[outcome][level] }} />))}</span>
        </span>;
      })}
    </div>
    <div className="pc-bars__x pc-axis" aria-hidden="true">{periods.map((item, index) => <span key={index}>{formatLabel(item)}</span>)}</div>
    {period && <ChartTooltip rect={active.rect} title={formatLabel(period, true)} note={graded[active.index] ? null : 'No answers in this period'}
      rows={graded[active.index] ? [...['correct', 'incorrect'].flatMap(outcome => [...LEVELS].reverse().filter(level => period[outcome][level]).map(level => ({ color: COLORS[outcome][level], label: `${outcome === 'correct' ? 'Correct' : 'Incorrect'}, ${level.toLowerCase()}`, value: period[outcome][level] }))), ...(period.unanswered ? [{ color: 'var(--ps-blank)', label: 'Left blank', value: period.unanswered }] : [])] : []} />}
  </figure>;
}

/* ---- Accuracy by topic ------------------------------------------------- */

export function ZoneTrack({ name, sub, value, onClick, expanded, controls, title }) {
  const [ref, seen] = useSeen(.1);
  const shown = useCount(value, seen);
  const zone = zoneOf(value);
  const Tag = onClick ? 'button' : 'div';
  return <Tag ref={ref} {...(onClick ? { type: 'button', onClick, 'aria-expanded': expanded, 'aria-controls': controls } : {})} title={title} className={cn('pc-zone', value == null && 'pc-zone--empty')} data-seen={seen} data-mark={onClick ? '' : undefined}>
    <span style={{ minWidth: 0 }}><span className="pc-zone__name">{name}</span>{sub && <span className="pc-zone__sub">{sub}</span>}</span>
    <span className="pc-zone__track" aria-hidden="true"><i /><i /><i />{value != null && <span className="pc-zone__dot" style={{ '--v': `${value}%`, '--dot': ZONE_COLORS[zone] }} />}</span>
    <span className="pc-zone__value">{value == null ? '—' : <><span aria-hidden="true">{Math.round(shown)}<small>%</small></span><span className="ps-sr">{value}% accuracy</span></>}</span>
  </Tag>;
}

/** Topic rows that open their skills in place. */
export function ZoneTrackList({ items, loading, rows = 3 }) {
  const [open, setOpen] = useState(null);
  const id = useId();
  if (loading) return <div className="pc-zones" aria-busy="true">{Array.from({ length: rows }, (_, index) => <div key={index} className="pc-zone"><span><Skeleton width="80%" height={14} /><Skeleton width="45%" height={11} className="pc-skel-gap" /></span><Skeleton height={7} radius={4} /><Skeleton height={18} /></div>)}</div>;
  return <div className="pc-zones">{items.map((item, index) => {
    const expandable = item.children?.length > 0;
    return <div key={item.name}>
      <ZoneTrack {...item} onClick={expandable ? () => setOpen(open === item.name ? null : item.name) : item.onClick} expanded={expandable ? open === item.name : undefined} controls={expandable ? `${id}-${index}` : undefined} />
      {expandable && <Collapse open={open === item.name} id={`${id}-${index}`}><div className="pc-zones__children">{open === item.name && item.children.map(child => <ZoneTrack key={child.name} {...child} />)}</div></Collapse>}
    </div>;
  })}</div>;
}

/* ---- Time by difficulty ------------------------------------------------ */

const SIZE = 96, STROKE = 9, RADIUS = (SIZE - STROKE) / 2, ROUND = 2 * Math.PI * RADIUS;

export function TimeDonut({ mean, levels = [], loading, note }) {
  const [ref, seen] = useSeen();
  const shown = useCount(mean, seen);
  if (loading) return <div className="pc-donut" aria-busy="true"><Skeleton width={96} height={96} radius="50%" /><div style={{ display: 'grid', gap: 18 }}>{[0, 1, 2].map(key => <Skeleton key={key} height={16} />)}</div></div>;
  const present = levels.filter(level => level.share > 0);
  // Round caps extend past each arc, so the gap allows for a full stroke plus 4px of air.
  const gap = present.length > 1 ? STROKE + 4 : 0;
  const available = ROUND - gap * present.length;
  let offset = gap / 2;
  return <div className="pc-donut" ref={ref}>
    <div className="pc-donut__ring"><svg width={SIZE} height={SIZE} aria-hidden="true">
      {!present.length && <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="var(--ps-ramp-0)" strokeWidth={STROKE} />}
      {levels.map(level => {
        const length = level.share > 0 ? Math.max(.1, available * level.share) : 0;
        const start = offset;
        if (length) offset += length + gap;
        return length ? <circle key={level.difficulty} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={COLORS.difficulty[level.difficulty]} strokeWidth={STROKE} strokeLinecap={gap ? 'round' : 'butt'} strokeDasharray={`${seen ? length : 0.1} ${ROUND}`} strokeDashoffset={-start} opacity={seen ? 1 : 0} /> : null;
      })}
    </svg><span className="pc-donut__centre"><span aria-hidden="true">{shown == null ? '—' : studyTime(shown)}</span><span className="ps-sr">{mean == null ? 'No timing recorded' : `${studyTime(mean)} average per question`}</span><small aria-hidden="true">avg</small></span></div>
    <dl className="pc-donut__rows">{levels.map(level => <div key={level.difficulty}><dt><span className="ps-dot" style={{ color: level.count ? COLORS.difficulty[level.difficulty] : 'var(--ps-blank)' }} />{level.difficulty}</dt><dd>{studyTime(level.mean)}{note && <small>{note(level)}</small>}</dd></div>)}</dl>
  </div>;
}

/* ---- Pacing ------------------------------------------------------------ */

const PACE_GHOST = [[34, 62], [38, 66], [26, 58], [30, 72], [22, 48], [28, 60], [34, 78], [24, 52]];

export function PaceRange({ periods = [], target, loading, height = 168, emptyText = 'No timed answers yet.' }) {
  const [ref, seen] = useSeen();
  const entering = useEntering(seen);
  const { active, markProps } = useMarks(periods.length);
  const timed = periods.filter(period => period.timing);
  if (loading) return <div aria-busy="true" style={{ display: 'flex', alignItems: 'flex-end', height: height + 26, paddingBottom: 26, boxSizing: 'border-box' }}>{PACE_GHOST.map(([low, high], index) => <span key={index} style={{ flex: 1, height: '100%', position: 'relative' }}><span style={{ position: 'absolute', bottom: `${low}%`, height: `${high - low}%`, left: 'calc(50% - 7px)' }}><Skeleton width={14} height="100%" radius={7} /></span></span>)}</div>;
  if (!timed.length) return <div className="pc-pace pc-pace--empty" style={{ position: 'relative', gridTemplateColumns: '1fr' }}><div className="pc-pace__plot" style={{ height }}>{[0, 33, 66, 100].map(line => <span key={line} className="pc-pace__grid" style={{ bottom: `${line}%` }} />)}{PACE_GHOST.map(([low, high], index) => <span key={index} className="pc-pace__slot"><span className="pc-pace__bar" style={{ '--b': `${(low + high) / 2}%`, '--h': `${high - low}%` }} /></span>)}</div><div style={{ height: 26 }} /><div className="pc-empty-note"><span>{emptyText}</span></div></div>;
  const ticks = timeTicks(Math.max(target ? target * 1.1 : 0, ...timed.map(period => period.timing.upper)));
  const top = ticks.at(-1), at = value => `${100 * value / top}%`;
  const period = active && periods[active.index];
  const every = periods.length > 5 ? 2 : 1;
  return <figure ref={ref} className="pc-pace" data-seen={seen} data-entering={entering} aria-label="Time per question" style={{ margin: 0 }}>
    <div className="pc-pace__y pc-axis" style={{ height }} aria-hidden="true">{ticks.map(tick => <span key={tick} style={{ bottom: at(tick) }}>{clock(tick)}</span>)}</div>
    <div className="pc-pace__plot" style={{ height }}>
      {ticks.map(tick => <span key={tick} className="pc-pace__grid" style={{ bottom: at(tick) }} />)}
      {periods.map((item, index) => <span key={index} className="pc-pace__slot" role="img" aria-label={`${periodLabel(item, true)}: ${item.timing ? `usually ${studyTime(item.timing.median)}, most between ${studyTime(item.timing.lower)} and ${studyTime(item.timing.upper)}` : 'no timed answers'}`} style={{ '--i': index }} {...markProps(index)}>
        {item.timing && <><span className="pc-pace__bar" style={{ '--b': at((item.timing.lower + item.timing.upper) / 2), '--h': at(item.timing.upper - item.timing.lower), '--m': at(item.timing.median) }} /><span className="pc-pace__mid" style={{ '--m': at(item.timing.median) }} /></>}
      </span>)}
      {target && <span className="pc-pace__target" style={{ bottom: at(target), pointerEvents: 'none' }} />}
    </div>
    <div className="pc-pace__x pc-axis" aria-hidden="true">{periods.map((item, index) => <span key={index}>{(periods.length - 1 - index) % every === 0 ? periodLabel(item) : ''}</span>)}</div>
    {period && <ChartTooltip rect={active.rect} title={periodLabel(period, true)} note={period.timing ? `${period.timing.count} timed ${period.timing.count === 1 ? 'answer' : 'answers'}` : 'No timed answers'}
      rows={period.timing ? [{ label: 'Typical', value: studyTime(period.timing.median) }, { label: 'Middle half', value: `${studyTime(period.timing.lower)} to ${studyTime(period.timing.upper)}` }] : []} />}
  </figure>;
}

export function PaceLegend({ target }) {
  return <ul className="pc-legend"><li><span className="pc-pace__key" />Middle half</li><li><span className="pc-pace__key pc-pace__key--mid" />Typical</li>{target && <li><span className="pc-pace__key pc-pace__key--line" />SAT pace {clock(target)}</li>}</ul>;
}

/* ---- Daily activity ---------------------------------------------------- */

const RAMP = [0, 1, 2, 3, 4].map(level => `var(--ps-ramp-${level})`);

/** `days` maps YYYY-MM-DD to { questions, time, sessions }. */
export function ActivityGrid({ days = new Map(), today, months = 2, loading }) {
  const [ref, seen] = useSeen();
  const [year, month] = today.split('-').map(Number);
  const blocks = Array.from({ length: months }, (_, index) => {
    const at = year * 12 + month - 1 - (months - 1 - index);
    const first = `${Math.floor(at / 12)}-${String(at % 12 + 1).padStart(2, '0')}-01`;
    const length = new Date(Date.UTC(Math.floor(at / 12), at % 12 + 1, 0)).getUTCDate();
    return { first, lead: (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7, keys: Array.from({ length }, (_, day) => shiftDay(first, day)) };
  });
  const past = blocks.flatMap(block => block.keys).filter(key => key <= today);
  const { active, markProps } = useMarks(past.length, { columns: 7 });
  const amounts = past.map(key => days.get(key)?.questions || 0).filter(Boolean).sort((a, b) => a - b);
  const cut = fraction => amounts[Math.floor((amounts.length - 1) * fraction)] ?? 0;
  const levelOf = key => {
    const day = days.get(key);
    if (!day) return 0;
    if (!day.questions) return 1;
    return day.questions > cut(.85) ? 4 : day.questions > cut(.5) ? 3 : day.questions > cut(.2) ? 2 : amounts.length < 4 ? 3 : 1;
  };
  const key = active && past[active.index], day = key && days.get(key);
  return <div>
    <div className="pc-activity" ref={ref} style={{ '--months': months }} data-seen={loading ? true : seen} aria-busy={loading || undefined}>{blocks.map(block => <section key={block.first} className="pc-month"><h4>{dayLabel(block.first, { month: 'short', year: 'numeric' })}</h4>
      <div className="pc-month__grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((name, index) => <b key={index} aria-hidden="true">{name}</b>)}
        {block.lead > 0 && <span style={{ gridColumn: `span ${block.lead}` }} />}
        {block.keys.map((date, index) => {
          const week = Math.floor((block.lead + index) / 7);
          if (loading) return <span key={date} className="ps-skel" style={{ aspectRatio: 1, borderRadius: 4 }} />;
          if (date > today) return <span key={date} className="pc-cell pc-cell--future" style={{ '--w': week }} />;
          const item = days.get(date), at = past.indexOf(date);
          return <span key={date} className="pc-cell" role="img" data-today={date === today ? '' : undefined} style={{ '--c': RAMP[levelOf(date)], '--w': week }}
            aria-label={`${dayLabel(date, { month: 'long', day: 'numeric' })}: ${item ? `${item.questions} questions` : 'no practice'}`} {...markProps(at)} />;
        })}</div></section>)}</div>
    <div className="pc-scale" aria-hidden="true"><span>Less</span>{RAMP.map(color => <i key={color} style={{ '--c': color }} />)}<span>More</span></div>
    {active && <ChartTooltip rect={active.rect} title={dayLabel(key, { weekday: 'long', month: 'short', day: 'numeric' })} note={day ? null : 'No practice'}
      rows={day ? [{ label: 'Questions', value: day.questions }, ...(day.sessions ? [{ label: 'Sessions finished', value: day.sessions }] : []), ...(day.time ? [{ label: 'Study time', value: studyTime(day.time) }] : [])] : []} />}
  </div>;
}

/* ---- One quiz, question by question ------------------------------------ */

/** `questions`: { number, seconds, outcome, label }. `target` is a number, or a function of the question. */
export function QuestionTimeline({ questions = [], target, onSelect, height = 150 }) {
  const [ref, seen] = useSeen();
  const { active, markProps } = useMarks(questions.length, { onSelect: onSelect && (index => onSelect(questions[index], index)) });
  const timed = questions.filter(question => question.seconds != null);
  if (!timed.length) return <p className="ps-body">No time was recorded for these questions.</p>;
  const ticks = timeTicks(Math.max(target ? target * 1.1 : 0, ...timed.map(question => Math.max(question.seconds, question.target || 0))));
  const top = ticks.at(-1), every = questions.length > 40 ? 10 : questions.length > 15 ? 5 : 1;
  const question = active && questions[active.index];
  return <figure ref={ref} className="pc-time" data-seen={seen} aria-label="Time spent on each question" style={{ margin: 0 }}>
    <div className="pc-pace__y pc-axis" style={{ height }} aria-hidden="true">{ticks.map(tick => <span key={tick} style={{ bottom: `${100 * tick / top}%` }}>{clock(tick)}</span>)}</div>
    <div className="pc-time__plot" style={{ height }}>
      {questions.map((item, index) => <button type="button" key={item.number} className="pc-time__bar" style={{ '--h': `${100 * (item.seconds || 0) / top}%`, '--c': COLORS.outcome[item.outcome], '--i': index }} aria-label={`Question ${item.number}, ${item.outcome}, ${item.seconds == null ? 'no time recorded' : studyTime(item.seconds)}`} {...markProps(index)}><i />{item.target && <b style={{ bottom: `${100 * item.target / top}%` }} />}</button>)}
      {target && <span className="pc-time__target" style={{ bottom: `${100 * target / top}%` }} />}
    </div>
    <div className="pc-time__x pc-axis" aria-hidden="true">{questions.map((item, index) => <span key={item.number}>{index === 0 || item.number % every === 0 ? item.number : ''}</span>)}</div>
    {question && <ChartTooltip rect={active.rect} title={`Question ${question.number}`} note={question.label} rows={[{ color: COLORS.outcome[question.outcome], label: { correct: 'Correct', incorrect: 'Incorrect', unanswered: 'Left blank', ungraded: 'Not graded' }[question.outcome], value: question.seconds == null ? '—' : studyTime(question.seconds) }]} />}
  </figure>;
}

export function ScoreRing({ value, size = 132, stroke = 11, label = 'Score' }) {
  const [ref, seen] = useSeen();
  const shown = useCount(value, seen, 800);
  const radius = (size - stroke) / 2, around = 2 * Math.PI * radius;
  return <span ref={ref} className="pc-ring" role="img" aria-label={`${label}: ${value == null ? 'not graded' : `${value}%`}`} style={{ width: size, height: size }}>
    <svg width={size} height={size} aria-hidden="true"><circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--ps-ramp-0)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={ZONE_COLORS[zoneOf(value)] || 'transparent'} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${seen && value ? Math.max(.1, around * value / 100) : 0} ${around}`} opacity={value ? 1 : 0} /></svg>
    <span className="pc-ring__value" aria-hidden="true" style={{ fontSize: size * .25 }}><span>{shown == null ? '—' : <>{Math.round(shown)}<small>%</small></>}</span></span>
  </span>;
}

/** A thin split bar for one session in a list. */
export function OutcomeBar({ correct, incorrect, unanswered = 0 }) {
  const total = correct + incorrect + unanswered;
  return <span aria-hidden="true" style={{ display: 'flex', gap: 2, height: 5 }}>{total ? [['correct', correct], ['incorrect', incorrect], ['unanswered', unanswered]].filter(([, count]) => count > 0).map(([key, count]) => <i key={key} style={{ flex: `${count} 0 0`, borderRadius: 3, background: COLORS.outcome[key] }} />) : <i style={{ flex: 1, borderRadius: 3, background: 'var(--ps-ramp-0)' }} />}</span>;
}

export { weekStart };

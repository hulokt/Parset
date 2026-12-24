// Where a student started, where they are now, and which way each section is heading.
import { useState } from 'react';
import { ArrowRight } from '../../../components/ui/icons';
import { SCALES } from '../report/parse';
import { trendsOf } from '../report/trends';
import { MATH, READING } from '../taxonomy';
import { shortDay } from './bits';

const WIDTH = 640, HEIGHT = 220, PAD = { top: 26, right: 52, bottom: 30, left: 44 };
const SERIES = [['reading', READING, 'var(--ps-reading-writing)'], ['math', MATH, 'var(--ps-math)']];

/** Two section scores on their shared scale, spaced by the real time between tests. */
function Chart({ points, range }) {
  const [at, setAt] = useState(null);
  const times = points.map(item => Date.parse(item.test_date)), span = times.at(-1) - times[0] || 1;
  const x = index => PAD.left + (WIDTH - PAD.left - PAD.right) * (times[index] - times[0]) / span;
  const values = points.flatMap(item => [item.reading, item.math]).filter(value => value != null);
  const low = Math.max(range[0], Math.floor((Math.min(...values) - 40) / 100) * 100), high = Math.min(range[1], Math.ceil((Math.max(...values) + 40) / 100) * 100);
  const y = value => PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - (value - low) / (high - low || 1));
  const shown = at == null ? null : points[at];
  // End labels would overlap when the two latest scores are close, so they are pushed apart.
  const ends = SERIES.map(([field]) => ({ field, value: points.findLast(item => item[field] != null)?.[field] })).filter(item => item.value != null).map(item => ({ ...item, y: y(item.value) })).sort((a, b) => a.y - b.y);
  if (ends.length === 2 && ends[1].y - ends[0].y < 16) { const middle = (ends[0].y + ends[1].y) / 2; ends[0].y = middle - 8; ends[1].y = middle + 8; }
  return <figure className="trend-chart">
    <figcaption>{SERIES.map(([field, label, color]) => <span key={field}><i style={{ background: color }} />{label}</span>)}</figcaption>
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={points.map(item => `${shortDay(item.test_date, { month: 'long', day: 'numeric', year: 'numeric' })}: ${READING} ${item.reading ?? 'not given'}, ${MATH} ${item.math ?? 'not given'}`).join('. ')} onPointerLeave={() => setAt(null)}>
      {[low, (low + high) / 2, high].map(value => <g key={value}><line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(value)} y2={y(value)} /><text x={PAD.left - 10} y={y(value) + 4} textAnchor="end">{Math.round(value)}</text></g>)}
      {shown && <line className="trend-chart__cross" x1={x(at)} x2={x(at)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />}
      {SERIES.map(([field, , color]) => { const marks = points.map((item, index) => item[field] == null ? null : [x(index), y(item[field])]).filter(Boolean); return <g key={field}><polyline points={marks.map(mark => mark.join(',')).join(' ')} style={{ stroke: color }} />{marks.map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="4.5" style={{ fill: color }} />)}</g>; })}
      {ends.map(end => <text key={end.field} className="trend-chart__end" x={WIDTH - PAD.right + 12} y={end.y + 4}>{end.value}</text>)}
      {points.map((item, index) => (index === 0 || index === points.length - 1 || x(index) - x(0) > 90 && x(points.length - 1) - x(index) > 90) && <text key={item.id} x={x(index)} y={HEIGHT - 8} textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}>{shortDay(item.test_date, { month: 'short', year: 'numeric' })}</text>)}
      {points.map((item, index) => <rect key={item.id} x={x(index) - 20} y={PAD.top} width="40" height={HEIGHT - PAD.top - PAD.bottom} onPointerEnter={() => setAt(index)} onPointerDown={() => setAt(index)} />)}
    </svg>
    <p aria-hidden="true">{shown ? <><strong>{shortDay(shown.test_date, { month: 'long', day: 'numeric', year: 'numeric' })}</strong>{shown.kind === 'practice' ? ', practice' : ''}: {READING} {shown.reading ?? 'not given'}, {MATH} {shown.math ?? 'not given'}</> : 'Point at a test date to see its scores.'}</p>
  </figure>;
}

export default function ScoreTrend({ reports }) {
  const trend = trendsOf(reports);
  if (!trend) return null;
  const { points, latest, sections, domains, summary } = trend, moved = domains.filter(item => item.from !== item.to);
  const words = { up: 'Improving', down: 'Slipping', level: 'Holding steady' };
  return <section className="trend" aria-labelledby="trend-title">
    <header><h2 id="trend-title" className="ps-h2">Your scores over time</h2><p>{points.length} {trend.assessment} results, in the order you took them.</p></header>
    <div className="trend__now">
      <div className="trend__lead"><span>Where you stand now</span><strong>{latest.total ?? '—'}</strong><small>{shortDay(latest.test_date, { month: 'long', day: 'numeric', year: 'numeric' })}{sections.total && latest.total != null ? ` · best ${sections.total.best}` : ''}</small></div>
      {SERIES.map(([field, label]) => { const section = sections[field]; return <div key={field} className="trend__stat" data-direction={section?.direction}><span>{label}</span><strong>{latest[field] ?? '—'}</strong>{section && <small><b>{words[section.direction]}</b>{section.first}<ArrowRight aria-hidden="true" />{section.latest} ({section.change > 0 ? '+' : ''}{section.change})</small>}</div>; })}
    </div>
    <p className="trend__summary">{summary.join(' ')}</p>
    <Chart points={points} range={(SCALES[trend.assessment] ?? SCALES.SAT).section} />
    {moved.length > 0 && <ul className="trend__topics" aria-label="Topics that moved">{moved.map(item => <li key={item.name} data-direction={item.to > item.from ? 'up' : 'down'}><span>{item.name}</span><small>Level {item.from} to {item.to} of 7</small></li>)}</ul>}
  </section>;
}

import { cn } from '../../lib/utils';
import { studyTime } from '../../features/analytics/studyPerformance';
import { axisTicks, clock, COLORS, periodLabel, timeTicks, useCount, useMarks, useSeen, ZONE_COLORS, zoneOf } from './chartUtils';
import { ChartTooltip } from './index';
import './insights.css';

export const SECTION_COLORS = { Math: 'var(--ps-math)', 'Reading & Writing': 'var(--ps-reading-writing)' };
const answersText = count => `${count} ${count === 1 ? 'answer' : 'answers'}`;

function Blank({ height, children }) {
  return <div className="pi-blank" style={{ height }}><span>{children}</span></div>;
}

export function SectionLegend({ names = ['Reading & Writing', 'Math'] }) {
  return <ul className="pc-legend">{names.map(name => <li key={name}><span className="pi-dotkey" style={{ '--c': SECTION_COLORS[name] }} />{name}</li>)}</ul>;
}

/**
 * Lines over shared periods. `series`: { name, color, values, details? }. Quiet periods are
 * null and the line runs across them. `area` fills a single series down to the axis.
 */
export function TrendLines({ periods, series, height = 220, format = value => `${value}%`, max, target, targetLabel, area, label, emptyText = 'Finish a few quizzes to see a trend.' }) {
  const [ref, seen] = useSeen();
  const { active, markProps } = useMarks(periods.length);
  const values = series.flatMap(line => line.values).filter(value => value != null);
  if (!values.length) return <Blank height={height}>{emptyText}</Blank>;
  const ticks = max ? [0, 25, 50, 75, 100].map(part => part * max / 100) : axisTicks(Math.max(...values)), top = ticks.at(-1);
  const x = index => periods.length === 1 ? 50 : 100 * (index + .5) / periods.length, y = value => 100 - 100 * value / top;
  const lines = series.map(line => ({ ...line, points: line.values.map((value, index) => value == null ? null : [x(index), y(value), index]).filter(Boolean) }));
  const every = Math.ceil(periods.length / 8), period = active && periods[active.index];
  return <figure ref={ref} className="pi-trend" data-seen={seen} aria-label={label}>
    <div className="pi-y pc-axis" style={{ height, minWidth: `${format(top).length}ch` }} aria-hidden="true">{ticks.map(tick => <span key={tick} style={{ bottom: `${100 * tick / top}%` }}>{format(tick)}</span>)}</div>
    <div className="pi-trend__plot" style={{ height }}>
      {ticks.map(tick => <span key={tick} className="pi-grid" style={{ bottom: `${100 * tick / top}%` }} />)}
      {target != null && <span className="pi-target" style={{ bottom: `${100 * target / top}%` }}><b>{targetLabel}</b></span>}
      <div className="pi-trend__reveal"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{lines.map(line => { const path = line.points.map(([a, b], index) => `${index ? 'L' : 'M'}${a} ${b}`).join(''); return <g key={line.name} style={{ color: line.color }}>
        {area && line.points.length > 1 && <path className="pi-trend__area" d={`${path}L${line.points.at(-1)[0]} 100L${line.points[0][0]} 100Z`} />}
        <path className="pi-trend__line" d={path} /></g>; })}</svg></div>
      {lines.flatMap(line => line.points.map(([a, b, index]) => <i key={line.name + index} className="pi-dot" data-on={active?.index === index || undefined} style={{ left: `${a}%`, top: `${b}%`, '--c': line.color, '--i': index }} />))}
      <div className="pi-slots">{periods.map((item, index) => <span key={index} role="img" className="pi-slot" {...markProps(index)} data-mark={undefined} data-dim={undefined} data-on={active?.index === index || undefined}
        aria-label={`${item.label ?? periodLabel(item, true)}: ${series.map(line => `${line.name} ${line.values[index] == null ? 'no answers' : format(line.values[index])}`).join(', ')}`} />)}</div>
    </div>
    <div className="pi-x pc-axis" aria-hidden="true">{periods.map((item, index) => <span key={index}>{index % every === 0 ? item.label ?? periodLabel(item) : ''}</span>)}</div>
    {period && <ChartTooltip rect={active.rect} title={period.label ?? periodLabel(period, true)} note={period.note} rows={series.map(line => ({ color: line.color, label: line.name, value: line.values[active.index] == null ? '—' : <>{format(line.values[active.index])}{line.details?.[active.index] && <small className="pi-detail"> {line.details[active.index]}</small>}</> }))} />}
  </figure>;
}

/** Labelled columns. `items`: { label, value, note, color, faint }. */
export function Columns({ items, height = 200, format = value => `${value}%`, max, target, targetLabel, label, emptyText = 'Not enough answers yet.', onSelect, labels = true }) {
  const [ref, seen] = useSeen();
  const { active, markProps } = useMarks(items.length, { onSelect: onSelect && (index => onSelect(items[index])) });
  if (!items.some(item => item.value)) return <Blank height={height}>{emptyText}</Blank>;
  const top = max ?? axisTicks(Math.max(target ?? 0, ...items.map(item => item.value ?? 0))).at(-1), item = active && items[active.index], every = Math.ceil(items.length / 9);
  return <figure ref={ref} className="pi-cols" data-seen={seen} aria-label={label}>
    <div className="pi-cols__plot" style={{ height }}>
      {target != null && <span className="pi-target" style={{ bottom: `${100 * target / top}%` }}><b>{targetLabel}</b></span>}
      {items.map((entry, index) => <span key={index} className="pi-col" role="img" aria-label={`${entry.title ?? entry.label}: ${entry.value == null ? 'no answers' : format(entry.value)}${entry.note ? `, ${entry.note}` : ''}`} style={{ '--h': `${100 * (entry.value ?? 0) / top}%`, '--c': entry.color ?? 'var(--ps-math)', '--i': index }} {...markProps(index)}>
        <i>{labels && entry.value != null && <b>{format(entry.value)}</b>}</i></span>)}
    </div>
    <div className="pi-x pc-axis" aria-hidden="true">{items.map((entry, index) => <span key={index}>{index % every === 0 ? entry.label : ''}</span>)}</div>
    {item && <ChartTooltip rect={active.rect} title={item.title ?? item.label} note={item.note} rows={[{ color: item.color ?? 'var(--ps-math)', label: item.name ?? 'Accuracy', value: item.value == null ? '—' : format(item.value) }, ...(item.rows ?? [])]} />}
  </figure>;
}

/** Skills by how fast and how accurately they are answered. */
export function SkillScatter({ items, height = 330, onSelect }) {
  const [ref, seen] = useSeen();
  const { active, markProps } = useMarks(items.length, { onSelect: onSelect && (index => onSelect(items[index])) });
  if (!items.length) return <Blank height={height}>Skills appear here after five timed answers.</Blank>;
  const right = Math.max(2, Math.ceil(Math.max(...items.map(item => item.ratio)) * 4) / 4), low = Math.min(40, Math.floor(Math.min(...items.map(item => item.accuracy)) / 20) * 20);
  const x = value => 100 * value / right, y = value => 100 * (value - low) / (100 - low), biggest = Math.max(...items.map(item => item.count)), item = active && items[active.index];
  const across = Array.from({ length: Math.floor(right * 2) + 1 }, (_, index) => index / 2), up = Array.from({ length: (100 - low) / 20 + 1 }, (_, index) => low + index * 20);
  return <figure ref={ref} className="pi-scatter" data-seen={seen} aria-label="Speed and accuracy by skill">
    <div className="pi-y pc-axis" style={{ height, minWidth: '4ch' }} aria-hidden="true">{up.map(value => <span key={value} style={{ bottom: `${y(value)}%` }}>{value}%</span>)}</div>
    <div className="pi-scatter__plot" style={{ height }}>
      {up.map(value => <span key={value} className="pi-grid" style={{ bottom: `${y(value)}%` }} />)}
      <span className="pi-scatter__pace" style={{ left: `${x(1)}%` }} aria-hidden="true" />
      {[['Fast and accurate', 'left', 'top'], ['Slow but accurate', 'right', 'top'], ['Fast, with mistakes', 'left', 'bottom'], ['Slow, with mistakes', 'right', 'bottom']].map(([text, side, edge]) => <span key={text} className="pi-scatter__zone" style={{ [side]: 10, [edge]: 8 }} aria-hidden="true">{text}</span>)}
      {items.map((entry, index) => <span key={entry.section + entry.skill} className="pi-bubble" role="img" aria-label={`${entry.skill}: ${entry.accuracy}% correct, usually ${studyTime(entry.seconds)}`} {...markProps(index)}
        style={{ left: `${x(entry.ratio)}%`, bottom: `${y(entry.accuracy)}%`, '--s': `${Math.round(12 + 16 * Math.sqrt(entry.count / biggest))}px`, '--c': SECTION_COLORS[entry.section], '--i': index }} />)}
    </div>
    <div className="pi-scatter__x pc-axis" aria-hidden="true">{across.map(value => <span key={value} style={{ left: `${x(value)}%` }}>{value === 1 ? 'SAT pace' : value ? `${value}×` : '0'}</span>)}</div>
    {item && <ChartTooltip rect={active.rect} title={item.skill} note={item.domain} rows={[{ color: SECTION_COLORS[item.section], label: 'Accuracy', value: `${item.accuracy}%` }, { label: 'Usual time', value: studyTime(item.seconds) }, { label: 'Answers', value: item.count }]} />}
  </figure>;
}

/** Two values on one line per row: a hollow start and a filled end. */
export function Dumbbells({ items, from = 'Before', to = 'After', max = 100, format = value => `${value}%`, colorOf, end, label, emptyText, axis }) {
  const [ref, seen] = useSeen();
  const { active, markProps } = useMarks(items.length);
  if (!items.length) return <Blank height={220}>{emptyText}</Blank>;
  const item = active && items[active.index], at = value => `${Math.min(100, 100 * value / max)}%`;
  return <figure ref={ref} className="pi-bells" data-seen={seen} aria-label={label}>
    {items.map((entry, index) => <div key={entry.name} className="pi-bell" role="img" aria-label={`${entry.name}: ${from} ${entry.a == null ? 'none' : format(entry.a)}, ${to} ${entry.b == null ? 'none' : format(entry.b)}`} {...markProps(index)} style={{ '--c': colorOf?.(entry) ?? 'var(--ps-math)', '--i': index }}>
      <span className="pi-bell__name">{entry.name}{entry.sub && <small>{entry.sub}</small>}</span>
      <span className="pi-bell__track">{entry.a != null && entry.b != null && <i style={{ left: at(Math.min(entry.a, entry.b)), width: `${100 * Math.abs(entry.b - entry.a) / max}%` }} />}
        {entry.a != null && <b data-start="" style={{ left: at(entry.a), '--c': entry.startColor }} />}{entry.b != null && <b style={{ left: at(entry.b), '--c': entry.endColor }} />}</span>
      <span className="pi-bell__end ps-num">{end(entry)}</span></div>)}
    {axis && <div className="pi-bell pi-bells__axis pc-axis" aria-hidden="true"><span /><span className="pi-bell__track">{axis.map(value => <em key={value} style={{ left: at(value) }}>{format(value)}</em>)}</span><span /></div>}
    {item && <ChartTooltip rect={active.rect} title={item.name} note={item.note} rows={[{ label: from, value: item.a == null ? '—' : format(item.a) }, { label: to, value: item.b == null ? '—' : format(item.b) }]} />}
  </figure>;
}

/** Weekdays across, parts of the day down. Depth shows how much was answered; the number is accuracy. */
export function RhythmGrid({ rhythm }) {
  const [ref, seen] = useSeen();
  const cells = rhythm.flatMap(part => part.cells.map(cell => ({ ...cell, part })));
  const { active, markProps } = useMarks(cells.length, { columns: 7 });
  const most = Math.max(...cells.map(cell => cell.answered)), item = active && cells[active.index];
  if (!most) return <Blank height={240}>Your best study times appear here after your first quiz.</Blank>;
  const level = count => count ? Math.max(1, Math.ceil(4 * count / most)) : 0;
  return <figure ref={ref} className="pi-rhythm" data-seen={seen} aria-label="Answers and accuracy by weekday and time of day">
    <span />{rhythm[0].cells.map(cell => <b key={cell.day} aria-hidden="true">{cell.day.slice(0, 3)}</b>)}
    {rhythm.map((part, row) => [<b key={part.name} className="pi-rhythm__part">{part.name}</b>, ...part.cells.map((cell, column) => { const depth = level(cell.answered); return <span key={part.name + cell.day} className="pi-rhythm__cell" data-level={depth} role="img" aria-label={`${cell.day} ${part.name.toLowerCase()}: ${cell.answered ? `${answersText(cell.answered)}, ${cell.accuracy ?? 0}% correct` : 'no practice'}`} style={{ '--c': `var(--ps-ramp-${depth})`, '--i': row + column }} {...markProps(row * 7 + column)}>{cell.accuracy == null ? '' : `${cell.accuracy}%`}</span>; })])}
    {item && <ChartTooltip rect={active.rect} title={`${item.day} ${item.part.name.toLowerCase()}`} note={item.answered ? item.part.hours : 'No practice'} rows={item.answered ? [{ label: 'Answers', value: item.answered }, { label: 'Accuracy', value: item.accuracy == null ? '—' : `${item.accuracy}%` }] : []} />}
  </figure>;
}

/** Share of practice in each topic, with a line where the real test sits. */
export function MixBars({ items, color, label }) {
  const [ref, seen] = useSeen();
  const { active, markProps } = useMarks(items.length);
  const top = Math.max(40, ...items.map(item => Math.max(item.share ?? 0, item.test))) * 1.05, item = active && items[active.index];
  return <figure ref={ref} className="pi-mix" data-seen={seen} aria-label={label}>{items.map((entry, index) => <div key={entry.domain} className="pi-mix__row" role="img" aria-label={`${entry.domain}: ${entry.share ?? 0}% of your practice, about ${entry.test}% of the test`} {...markProps(index)}>
    <span>{entry.domain}</span><b className="ps-num">{entry.share == null ? '—' : `${entry.share}%`}</b>
    <span className="pi-mix__track"><i style={{ width: `${100 * (entry.share ?? 0) / top}%`, '--c': color, '--i': index }} /><em style={{ left: `${100 * entry.test / top}%` }} /></span></div>)}
    {item && <ChartTooltip rect={active.rect} title={item.domain} rows={[{ color, label: 'Your practice', value: item.share == null ? '—' : `${item.share}%` }, { label: 'On the test, about', value: `${item.test}%` }, { label: 'Answers', value: item.count }]} />}
  </figure>;
}

/** Steps that shrink from left to right, such as missed, tried again, corrected. */
export function Steps({ steps, emptyText }) {
  const [ref, seen] = useSeen();
  if (!steps[0].value) return <Blank height={200}>{emptyText}</Blank>;
  return <ol ref={ref} className="pi-steps" data-seen={seen}>{steps.map((step, index) => <li key={step.name} style={{ '--h': `${100 * step.value / steps[0].value}%`, '--c': step.color, '--i': index }}><StepValue value={step.value} seen={seen} /><span className="pi-steps__bar" aria-hidden="true"><i /></span><span>{step.name}</span><small>{index ? `${Math.round(100 * step.value / steps[0].value)}% of missed` : 'Questions'}</small></li>)}</ol>;
}
function StepValue({ value, seen }) { const shown = useCount(value, seen); return <strong className="ps-num">{Math.round(shown ?? 0)}</strong>; }

/** Every skill by difficulty, tinted by how it is going. Also the table view for the charts above. */
export function SkillHeat({ groups, levels }) {
  return <div className="ps-table-wrap"><table className="ps-table pi-heat"><thead><tr><th scope="col">Skill</th>{[...levels, 'Overall'].map(name => <th key={name} scope="col">{name}</th>)}<th scope="col">Usual time</th></tr></thead>
    {groups.map(group => <tbody key={group.name}><tr><th scope="rowgroup" colSpan={levels.length + 3}>{group.name}</th></tr>{group.skills.map(skill => <tr key={skill.skill}><td>{skill.skill}</td>
      {[...skill.levels, skill].map((stats, index) => <td key={index}><span className={cn('pi-heat__cell', index === levels.length && 'pi-heat__cell--all')} data-zone={zoneOf(stats.accuracy) ?? undefined}>{stats.graded ? <>{stats.accuracy}%<small>{stats.correct} of {stats.graded}</small></> : <span aria-label="Not practiced">—</span>}</span></td>)}
      <td className="ps-num">{studyTime(skill.seconds)}</td></tr>)}</tbody>)}</table></div>;
}

export const zoneColor = value => ZONE_COLORS[zoneOf(value)];
export { clock, COLORS, timeTicks };

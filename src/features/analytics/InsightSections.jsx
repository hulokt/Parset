import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChartCard, Columns, Dumbbells, MixBars, RhythmGrid, SECTION_COLORS, SectionLegend, SkillHeat, SkillScatter, Steps, TrendLines, zoneColor } from '../../components/charts';
import { Button, SegmentedControl } from '../../components/ui/controls';
import { routes } from '../../app/routes';
import { drillLink } from '../quiz/drillLink';
import { highlights, makeClock, positionBuckets, practiceMix, runningTotal, sectionTrend, skillMovers, skillScatter, speedBuckets, studyRhythm, timeByOutcome } from './insights';
import { DIFFICULTIES, groupRows, practiceProgress, studyTime, summarizeOutcomes, timingStats } from './studyPerformance';

const NAMES = ['Reading & Writing', 'Math'];
const answers = count => `${count.toLocaleString()} ${count === 1 ? 'answer' : 'answers'}`;
const signed = value => value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0';

function Group({ title, children }) {
  return <section className="insight-group"><h2 className="ps-h2">{title}</h2><div className="insight-grid">{children}</div></section>;
}

export function Highlights({ rows, timeZone }) {
  const found = useMemo(() => highlights(rows, makeClock(timeZone)), [rows, timeZone]);
  if (!found.length) return null;
  return <section className="insight-group"><h2 className="ps-h2">What stands out</h2><ul className="highlights">{found.map(item => <li key={item.kind}>
    <div><h3>{item.title}</h3><p>{item.text}</p></div><strong>{item.value}{item.unit && <small>{item.unit}</small>}</strong></li>)}</ul></section>;
}

export default function InsightSections({ rows, sessions, periods, timeZone, section }) {
  const navigate = useNavigate();
  const names = section ? [section] : NAMES;
  const [mixChoice, setMix] = useState('Reading & Writing'), mix = section || mixChoice;
  const data = useMemo(() => {
    const clockOf = makeClock(timeZone);
    return { rhythm: studyRhythm(rows, clockOf), speed: speedBuckets(rows), places: positionBuckets(rows), scatter: skillScatter(rows), movers: skillMovers(rows), outcomes: timeByOutcome(rows), mistakes: practiceProgress(rows) };
  }, [rows, timeZone]);
  const trend = sectionTrend(periods, names), totals = runningTotal(periods);
  const movers = data.movers.length > 7 ? [...data.movers.slice(0, 4), ...data.movers.slice(-3)] : data.movers;
  const scores = [...sessions].reverse().filter(item => item.score != null).slice(-24);
  const weekly = periods.map(period => ({ label: period, seconds: timingStats(period.rows)?.total ?? 0 }));
  const slowest = Math.max(60, ...data.outcomes.flatMap(item => [item.right ?? 0, item.wrong ?? 0]));
  const heat = names.map(name => ({ name, skills: [...groupRows(rows.filter(row => row.section === name && row.skill), row => row.skill)].map(([skill, list]) => ({ skill, ...summarizeOutcomes(list), seconds: timingStats(list)?.median ?? null, levels: DIFFICULTIES.map(level => summarizeOutcomes(list.filter(row => row.difficulty === level))) })).sort((a, b) => (a.accuracy ?? 101) - (b.accuracy ?? 101)) })).filter(group => group.skills.length);
  const typical = scores.length >= 3 ? Math.round(scores.reduce((sum, item) => sum + item.score, 0) / scores.length) : null;

  return <>
    <Highlights rows={rows} timeZone={timeZone} />
    <Group title="Progress">
      <ChartCard className="span-7" heading="h3" title="Accuracy by section" caption="How often you were right in each stretch of practice.">
        <TrendLines label="Accuracy by section over time" periods={periods} max={100} series={trend.map(line => ({ name: line.name, color: SECTION_COLORS[line.name], values: line.points.map(point => point.accuracy), details: line.points.map(point => point.count ? `of ${point.count}` : null) }))} />
        {names.length > 1 && <div className="chart-legend"><SectionLegend /></div>}
      </ChartCard>
      <ChartCard className="span-5" heading="h3" title="Skills on the move" caption="Your earlier answers in a skill (ring) against your later ones (dot).">
        <Dumbbells label="Change in accuracy by skill" from="Earlier" to="Later" items={movers.map(item => ({ name: item.skill, note: answers(item.count), a: item.before, b: item.after, change: item.change }))}
          colorOf={item => item.change > 0 ? 'var(--ps-correct)' : item.change < 0 ? 'var(--ps-incorrect)' : 'var(--ps-blank)'} end={item => signed(item.change)} emptyText="A skill appears here after ten answers." />
      </ChartCard>
      <ChartCard className="span-7" heading="h3" title="Every session score" caption={typical == null ? 'Each bar is one finished session. Select a bar to open it.' : `Each bar is one finished session, averaging ${typical}%. Select a bar to open it.`}>
        <Columns label="Score of each session" height={190} max={100} labels={scores.length <= 10} target={typical} targetLabel={`Average ${typical}%`} emptyText="Your scores appear here after your first quiz."
          items={scores.map(item => ({ label: new Date(`${item.day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), name: 'Score', value: item.score, note: `${item.correct} of ${item.total} correct`, color: zoneColor(item.score), id: item.rows[0].legacy_id || item.id }))} onSelect={item => navigate(routes.historyById(item.id))} />
      </ChartCard>
      <ChartCard className="span-5" heading="h3" title={`${(totals.at(-1)?.total ?? 0).toLocaleString()} answers and counting`} caption="Everything you have answered in this range, added up.">
        <TrendLines area height={182} label="Total answers over time" periods={periods} format={value => value.toLocaleString()} series={[{ name: 'Total answers', color: 'var(--ps-math)', values: totals.map(item => item.total), details: totals.map(item => item.added ? `+${item.added}` : null) }]} />
      </ChartCard>
    </Group>
    <Group title="Speed">
      <ChartCard className="span-7" heading="h3" title="Speed and accuracy by skill" caption="Each dot is a skill, larger when you have practiced it more. Select one to drill it.">
        <SkillScatter height={410} items={data.scatter} onSelect={item => navigate(drillLink(item))} />
        {names.length > 1 && <div className="chart-legend"><SectionLegend /></div>}
      </ChartCard>
      <div className="insight-stack span-5">
        <ChartCard heading="h3" title="How speed affects accuracy" caption="Accuracy by how long you took, against SAT pace.">
          <Columns label="Accuracy by answering speed" height={130} max={100} items={data.speed.map(item => ({ label: item.label.replace('Half to on pace', 'On pace').replace('Up to 1.5 times', 'To 1.5×').replace('1.5 to 2 times', 'To 2×').replace('Over double', 'Over 2×').replace('Under half', 'Under ½'), title: item.label, value: item.accuracy, note: answers(item.count) }))} />
        </ChartCard>
        <ChartCard heading="h3" title="Right answers and wrong answers" caption="Your usual time on questions you got right (green) and wrong (red).">
          <Dumbbells label="Usual time on right and wrong answers" from="When right" to="When wrong" max={slowest * 1.08} format={value => studyTime(value)} emptyText="Timed answers appear here."
            items={data.outcomes.filter(item => item.right != null || item.wrong != null).map(item => ({ name: item.difficulty, note: `${item.rightCount} right, ${item.wrongCount} wrong`, a: item.right, b: item.wrong, startColor: 'var(--ps-correct)', endColor: 'var(--ps-incorrect)' }))}
            colorOf={() => 'var(--ps-blank)'} end={item => item.a != null && item.b != null ? `${item.b >= item.a ? '+' : '−'}${studyTime(Math.abs(item.b - item.a))}` : '—'} />
        </ChartCard>
      </div>
    </Group>
    <Group title="Habits">
      <ChartCard className="span-7" heading="h3" title="When you do your best work" caption="Accuracy by weekday and time of day. Stronger blue means more practice.">
        <RhythmGrid rhythm={data.rhythm} />
      </ChartCard>
      <ChartCard className="span-5" heading="h3" title="Staying power" caption="Accuracy by where the question came in the session.">
        <Columns label="Accuracy by question number" height={196} max={100} items={data.places.map(item => ({ label: item.label, title: `Questions ${item.label}`, value: item.accuracy, note: answers(item.count) }))} />
      </ChartCard>
      <ChartCard className="span-12" heading="h3" title="Time spent answering" caption={`${studyTime(weekly.reduce((sum, item) => sum + item.seconds, 0))} on questions in this range.`}>
        <TrendLines area height={170} label="Time spent answering over time" periods={periods} format={value => `${Math.round(value)}m`} series={[{ name: 'Minutes', color: 'var(--ps-math)', values: weekly.map(item => Math.round(item.seconds / 60)) }]} />
      </ChartCard>
    </Group>
    <Group title="Topics and mistakes">
      <ChartCard className="span-7" heading="h3" title="Your practice and the real test" caption="Bars show where your practice went. The dark line marks roughly how much of the SAT that topic takes up.">
        {!section && <SegmentedControl size="sm" label="Section" className="pace-switch" value={mix} onChange={setMix} options={NAMES.map(value => ({ value, label: value }))} />}
        <MixBars key={mix} label={`${mix} practice by topic`} color={SECTION_COLORS[mix]} items={practiceMix(rows, mix)} />
      </ChartCard>
      <ChartCard className="span-5" heading="h3" title="Turning mistakes around" caption={<>Questions you missed, went back to, and then got right. <Link className="ps-link" to={routes.reviewMistakes}>Review Mistakes</Link></>}>
        <Steps emptyText="No missed questions in this range." steps={[{ name: 'Missed', value: data.mistakes.missed, color: 'var(--ps-incorrect)' }, { name: 'Tried again', value: data.mistakes.retried, color: 'var(--ps-medium)' }, { name: 'Corrected', value: data.mistakes.recovered, color: 'var(--ps-correct)' }]} />
      </ChartCard>
      {heat.length > 0 && <ChartCard className="span-12" heading="h3" title="Every skill at every level" caption="Weakest first in each section. Green is above 80%, amber is 60 to 80%, red is below 60%."><SkillHeat groups={heat} levels={DIFFICULTIES} /></ChartCard>}
    </Group>
  </>;
}

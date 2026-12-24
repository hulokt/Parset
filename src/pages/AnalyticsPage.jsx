import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, CircleHelp, SlidersHorizontal } from '../components/ui/icons';
import { routes } from '../app/routes';
import { useAuth } from '../contexts/AuthContext';
import { ActivityGrid, ChartCard, CountUp, OutcomeLegend, PaceLegend, PaceRange, StackedOutcomeBars, TimeDonut, ZoneTrack, ZoneTrackList } from '../components/charts';
import SessionRow, { SessionList } from '../components/quiz/SessionRow';
import { Button, Chip, Disclosure, EmptyState, Field, IconButton, Input, ProgressBar, SegmentedControl, Skeleton } from '../components/ui/controls';
import { Dialog, Popover, Select } from '../components/ui/overlays';
import InsightSections from '../features/analytics/InsightSections';
import AnalyticsPdfDownload from '../features/analytics/AnalyticsPdfDownload';
import {
  aggregateActivity, DIFFICULTIES, groupRows, makeDayKey, outcomePeriods, previousRange, rangeFigures, SAT_PACE,
  shiftDay, streaks, studyTime, summarizeOutcomes, timeByDifficulty, weakestSkills,
} from '../features/analytics/studyPerformance';
import { canonicalDomain, usePerformanceRows } from '../features/analytics/usePerformanceRows';
import { describeQuiz } from '../features/quiz/quizDisplay';
import { drillLink } from '../features/quiz/drillLink';
import { MATH_DOMAINS, READING_WRITING_DOMAINS } from '../lib/constants/satDomains';
import { getAllCatalogPreviews, getCatalogPreview } from '../lib/localCatalog';
import { WatchLink } from '../features/tutorials/Watch';
import '../styles/pages/analytics.css';

const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'all', label: 'All' }, { value: 'custom', label: 'Custom' }];
const SECTIONS = [['Reading & Writing', Object.values(READING_WRITING_DOMAINS)], ['Math', Object.values(MATH_DOMAINS)]];
const SOURCES = [{ value: 'catalog', label: 'Official practice' }, { value: 'user', label: 'Logged questions' }, { value: 'unknown', label: 'Unclassified practice' }];
const SESSION_TYPES = { practice: 'Practice', drill: 'Practice drill', testing: 'Timed test' };
const NO_FILTERS = { section: '', domain: '', skill: '', difficulty: '', session_type: '', source: 'catalog' };

const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
const typeLabel = type => SESSION_TYPES[type] || type;
const formatDay = (key, options) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { ...options, timeZone: 'UTC' });

const catalog = getAllCatalogPreviews().map(row => ({ ...row, domain: canonicalDomain(row.domain) }));
const catalogIds = new Map(catalog.flatMap(row => [[String(row.id).toLowerCase(), row.id], ...(row.questionBankItemId ? [[String(row.questionBankItemId).toLowerCase(), row.id]] : [])]));
const catalogId = key => catalogIds.get(String(key).toLowerCase()) ?? getCatalogPreview(String(key))?.id;

function Figure({ label, value, format, change, loading }) {
  return <div className="figure"><dt>{label}</dt>
    <dd>{loading ? <Skeleton width={112} height={40} /> : <CountUp value={value} format={format} />}</dd>
    <p>{loading ? <Skeleton width={144} height={14} /> : change ? <>
      {change.direction !== 0 && (change.direction > 0 ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />)}<span data-tone={change.tone}>{change.text}</span> {change.period}
    </> : 'No earlier practice to compare'}</p></div>;
}

function compare(now, before, { period, unit = value => Math.abs(value).toLocaleString(), graded = false }) {
  if (now == null || before == null) return null;
  const difference = Math.round(now - before);
  if (!difference) return { direction: 0, text: 'Same', period: `as ${period}` };
  return { direction: difference, tone: graded ? (difference > 0 ? 'good' : 'bad') : undefined, text: unit(Math.abs(difference)), period: `${difference > 0 ? 'more' : 'less'} than ${period}` };
}

function Filters({ rows, value, onChange, count }) {
  const names = key => [...new Set(rows.filter(row => row.source === value.source
    && (key === 'section' || !value.section || row.section === value.section)
    && (key !== 'skill' || !value.domain || row.domain === value.domain)).map(row => row[key]).filter(Boolean))].sort();
  const options = (all, values, label = item => item) => [{ value: '', label: all }, ...values.map(item => ({ value: item, label: label(item) }))];
  const set = (key, next) => onChange({ ...value, [key]: next, ...(key === 'source' || key === 'section' ? { domain: '', skill: '' } : key === 'domain' ? { skill: '' } : {}) });
  return <Popover label="Filters" className="analytics-filters" trigger={<Button icon={SlidersHorizontal}>Filters{count > 0 && ` (${count})`}</Button>}>
    {[['source', 'Source', SOURCES], ['section', 'Section', options('Both sections', SECTIONS.map(([name]) => name))], ['domain', 'Topic', options('All topics', names('domain'))], ['skill', 'Skill', options('All skills', names('skill'))],
      ['difficulty', 'Difficulty', options('All levels', DIFFICULTIES)], ['session_type', 'Session type', options('All sessions', names('session_type'), typeLabel)]].map(([key, label, items]) =>
      <div className="ps-field" key={key}><span aria-hidden="true">{label}</span><Select block label={label} value={value[key]} options={items} onChange={next => set(key, next)} /></div>)}
    {count > 0 && <Button variant="ghost" onClick={() => onChange(NO_FILTERS)}>Reset filters</Button>}
  </Popover>;
}

function SectionPanel({ name, domains, rows, loading }) {
  const byDomain = groupRows(rows, row => row.domain);
  const names = [...new Set([...domains, ...byDomain.keys()])].filter(domain => domain !== 'Unclassified' || byDomain.get(domain));
  const track = (label, group) => {
    const stats = summarizeOutcomes(group);
    return { name: label, value: stats.accuracy, sub: group.length ? plural(stats.answered, 'attempt') : 'Not practiced' };
  };
  return <section className="section-panel" aria-label={name}><h3 className="ps-h3">{name}</h3>
    <ZoneTrackList loading={loading} rows={4} items={names.map(domain => {
      const group = byDomain.get(domain) ?? [];
      return { ...track(domain, group), children: [...groupRows(group.filter(row => row.skill), row => row.skill)].map(([skill, list]) => track(skill, list)).sort((a, b) => (a.value ?? 101) - (b.value ?? 101)) };
    })} />
    <div className="section-panel__time"><TimeDonut loading={loading} {...timeByDifficulty(rows)} /></div>
  </section>;
}

function PaceCard({ rows, dayKey, from, to, loading, only }) {
  const timed = name => rows.filter(row => row.section === name && row.active_seconds != null).length;
  const [choice, setChoice] = useState(null);
  const section = only || choice || (timed('Math') > timed('Reading & Writing') ? 'Math' : 'Reading & Writing');
  const periods = outcomePeriods(rows.filter(row => row.section === section), dayKey, from, to, 8);
  const median = summarizePace(rows, section);
  const target = SAT_PACE[section];
  return <ChartCard title="See how you pace" caption={loading ? 'Your time per question beside SAT pace.' : median == null ? 'Timed answers will appear beside SAT pace.'
    : `You usually take ${studyTime(median)} per question. SAT pace is ${studyTime(target)}.`}>
    {!only && <SegmentedControl size="sm" label="Section" className="pace-switch" value={section} onChange={setChoice} options={[{ value: 'Reading & Writing', label: 'Reading & Writing' }, { value: 'Math', label: 'Math' }]} />}
    <PaceRange periods={periods} target={target} loading={loading} />
    <div className="chart-legend"><PaceLegend target={target} /></div>
  </ChartCard>;
}
function summarizePace(rows, section) {
  const values = rows.filter(row => row.section === section && row.active_seconds != null).map(row => Number(row.active_seconds)).sort((a, b) => a - b);
  if (!values.length) return null;
  const middle = (values.length - 1) / 2;
  return (values[Math.floor(middle)] + values[Math.ceil(middle)]) / 2;
}

function NextPractice({ rows }) {
  const skills = weakestSkills(rows);
  if (!skills.length) return null;
  return <section className="ps-section"><div className="ps-section__head"><h2 className="ps-h2">What to practice next</h2></div>
    <ul className="next-list">{skills.map(item => <li key={item.section + item.skill}>
      <ZoneTrack name={item.skill} sub={`${item.domain}, ${plural(item.graded, 'attempt')}`} value={item.accuracy} />
      <Button as={Link} to={drillLink(item)} aria-label={`Practice ${item.skill}`}>Practice</Button>
    </li>)}</ul></section>;
}

function RecentSessions({ sessions, quizzes }) {
  const byId = useMemo(() => new Map((quizzes ?? []).flatMap(quiz => [[String(quiz.id), quiz], [String(quiz.relationalId ?? quiz.id), quiz]])), [quizzes]);
  if (!sessions.length) return null;
  return <section className="ps-section"><div className="ps-section__head"><h2 className="ps-h2">Recent sessions</h2><Link className="ps-link" to={routes.history}>Quiz History</Link></div>
    <SessionList label="Recent sessions">{sessions.slice(0, 5).map(session => {
      const row = session.rows[0], quiz = byId.get(String(session.id)) ?? byId.get(String(row.legacy_id));
      const name = describeQuiz(quiz ?? { quizTitle: row.session_title, quizNumber: row.quiz_number }, session.rows);
      return <SessionRow key={session.id} to={routes.historyById(row.legacy_id || session.id)} date={formatDay(session.day, { month: 'short', day: 'numeric' })} weekday={formatDay(session.day, { weekday: 'short' })}
        {...name} mode={quiz?.quizMode === 'testing' ? 'Timed test' : typeLabel(row.session_type)} correct={session.correct} incorrect={session.incorrect} unanswered={session.unanswered + session.ungraded}
        score={session.score} total={session.total} seconds={session.full ? row.session_seconds : null} />;
    })}</SessionList></section>;
}

function Coverage({ rows, filters }) {
  const attempted = useMemo(() => new Set(rows.filter(row => row.outcome !== 'unanswered').map(row => catalogId(row.question_key)).filter(Boolean)), [rows]);
  return <div className="coverage">{SECTIONS.filter(([name]) => !filters.section || filters.section === name).map(([section]) => <div key={section}><h4>{section}</h4>
    <ul className="coverage__list">{[...groupRows(catalog.filter(row => row.section === section), row => row.domain)].map(([domain, items]) => {
      const done = items.filter(item => attempted.has(item.id)).length;
      return <li key={domain}><span>{domain}</span><ProgressBar label={`${domain} questions tried`} value={done} max={items.length} /><span className="ps-num">{done} of {items.length}</span></li>;
    })}</ul></div>)}</div>;
}

function TypeTable({ rows }) {
  return <div className="ps-table-wrap"><table className="ps-table"><thead><tr><th scope="col">Session type</th><th scope="col" data-num="">Answered</th><th scope="col" data-num="">Accuracy</th><th scope="col" data-num="">Completed</th></tr></thead>
    <tbody>{[...groupRows(rows, row => row.session_type)].map(([type, list]) => {
      const stats = summarizeOutcomes(list);
      return <tr key={type}><td>{typeLabel(type)}</td><td data-num="">{stats.answered}</td><td data-num="">{stats.accuracy == null ? '—' : `${stats.accuracy}%`}</td><td data-num="">{stats.completion}%</td></tr>;
    })}</tbody></table></div>;
}

const DEFINITIONS = [
  ['Accuracy', 'Correct answers out of the answers you gave. Blank questions do not count against it.'],
  ['Session score', 'Correct answers out of every question in the session, including blanks.'],
  ['Questions', 'Every answer you submitted. Practicing the same question again counts again.'],
  ['Study time', 'The full length of each finished session. When a filter covers part of a session, only the time on those questions counts.'],
  ['Changes', 'The same number of days just before the range you picked. For All, the last 30 days against the 30 days before.'],
  ['SAT pace', '71 seconds per Reading & Writing question and 95 per Math question, from the length of the digital SAT.'],
  ['Skills on the move', 'The first half of your answers in a skill against the second half. A skill needs ten answers to appear.'],
  ['Practice and the real test', 'College Board publishes roughly how much of each section every topic takes up. Real tests vary by a few questions.'],
  ['Pacing bars', 'The bar covers the middle half of your times. The dot is the time you usually take.'],
];

export default function AnalyticsPage(props) {
  const { user, profile } = useAuth();
  const { rows, loading, error, refresh } = usePerformanceRows(user?.id);
  const [range, setRange] = useState('all');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [filters, setFilters] = useState(NO_FILTERS);
  const [helpOpen, setHelpOpen] = useState(false);
  const zone = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dayKey = useMemo(() => makeDayKey(zone), [zone]);
  const today = dayKey(new Date());

  const scoped = useMemo(() => rows.filter(row => Object.entries(filters).every(([key, value]) => !value || row[key] === value)), [rows, filters]);
  const fullCounts = useMemo(() => new Map([...groupRows(rows, row => row.quiz_id)].map(([id, list]) => [id, list.length])), [rows]);
  const start = range === 'custom' ? custom.from : range === 'all' ? '' : shiftDay(today, 1 - Number(range));
  const to = range === 'custom' && custom.to ? custom.to : today;
  const now = useMemo(() => rangeFigures(scoped, dayKey, start, to, fullCounts), [scoped, dayKey, start, to, fullCounts]);
  const from = start || [...now.days.keys()].sort()[0] || shiftDay(to, -76);

  // "All" has nothing before it, so its change line describes the most recent month.
  const [recent, before] = useMemo(() => {
    const current = range === 'all' ? { from: shiftDay(today, -29), to: today } : { from: start, to };
    const earlier = previousRange(current.from, current.to);
    const past = earlier && rangeFigures(scoped, dayKey, earlier.from, earlier.to, fullCounts);
    return [range === 'all' ? rangeFigures(scoped, dayKey, current.from, current.to, fullCounts) : now, past?.stats.answered ? past : null];
  }, [range, scoped, dayKey, start, to, today, fullCounts, now]);
  const against = { period: range === 'all' ? 'the month before' : range === 'custom' ? 'the period before' : `the ${range} days before` };
  const change = (pick, options) => before && compare(pick(recent), pick(before), { ...against, ...options });

  const allDays = useMemo(() => aggregateActivity(scoped, dayKey), [scoped, dayKey]);
  const streak = streaks(allDays, today);
  const periods = useMemo(() => outcomePeriods(now.rows, dayKey, from, to), [now, dayKey, from, to]);
  const active = Object.keys(NO_FILTERS).filter(key => filters[key] !== NO_FILTERS[key]);
  const shownSections = SECTIONS.filter(([name]) => !filters.section || filters.section === name);
  const none = !loading && !scoped.length;

  return <div className="ps-page analytics">
    <header className="ps-header"><div className="watch-title"><h1 className="ps-title">Analytics</h1><WatchLink id="analytics" /></div>
      <div className="ps-header__actions">
        <SegmentedControl label="Date range" options={RANGES} value={range} onChange={setRange} />
        <Filters rows={rows} value={filters} onChange={setFilters} count={active.length} />
        <AnalyticsPdfDownload rows={rows} timeZone={zone} today={today} reportUser={props.reportUser} quizzes={props.allQuizzes} loading={loading} />
        <IconButton label="How this is calculated" icon={CircleHelp} onClick={() => setHelpOpen(true)} />
      </div>
    </header>
    {(active.length > 0 || range === 'custom') && <div className="analytics-scope">
      {range === 'custom' && <><Field label="From"><Input type="date" value={custom.from} max={custom.to || today} onChange={event => setCustom({ ...custom, from: event.target.value })} /></Field>
        <Field label="Until"><Input type="date" value={custom.to} min={custom.from || undefined} max={today} onChange={event => setCustom({ ...custom, to: event.target.value })} /></Field></>}
      {active.map(key => <Chip key={key} onRemove={() => setFilters({ ...filters, [key]: NO_FILTERS[key], ...(key === 'section' ? { domain: '', skill: '' } : key === 'domain' ? { skill: '' } : {}) })}>
        {key === 'source' ? SOURCES.find(item => item.value === filters.source).label : key === 'session_type' ? typeLabel(filters[key]) : filters[key]}</Chip>)}
    </div>}

    {error ? <EmptyState title="Your practice could not be loaded" actions={<Button variant="primary" onClick={refresh}>Try again</Button>}>Check your connection. Nothing you have done is lost.</EmptyState> : <>
      <dl className="figures">
        <Figure loading={loading} label="Accuracy" value={now.stats.accuracy} format={value => `${Math.round(value)}%`} change={change(item => item.stats.accuracy, { graded: true, unit: value => `${value} ${value === 1 ? 'point' : 'points'}` })} />
        <Figure loading={loading} label="Questions" value={now.stats.answered} format={value => Math.round(value).toLocaleString()} change={change(item => item.stats.answered)} />
        <Figure loading={loading} label="Sessions" value={now.sessions.length} format={value => Math.round(value).toLocaleString()} change={change(item => item.sessions.length)} />
        <Figure loading={loading} label="Study time" value={now.time} format={value => value ? studyTime(value) : '0m'} change={change(item => item.time, { unit: studyTime })} />
      </dl>
      <div className="analytics-grid">
        <ChartCard title="Know exactly where you stand" caption="Your answers over time, accuracy by topic, and time by difficulty. Open a topic to see its skills.">
          <StackedOutcomeBars periods={periods} loading={loading} emptyText={rows.length ? 'No practice matches this range and these filters.' : 'Finish a quiz to see your answers here.'} />
          <div className="chart-legend"><OutcomeLegend /></div>
          <div className="section-panels" data-single={shownSections.length === 1 || undefined}>{shownSections.map(([name, domains]) => <SectionPanel key={name} name={name} domains={domains} loading={loading} rows={now.rows.filter(row => row.section === name)} />)}</div>
        </ChartCard>
        <div className="analytics-side">
          <PaceCard rows={now.rows} dayKey={dayKey} from={from} to={to} loading={loading} only={filters.section} />
          <ChartCard title={streak.current > 1 ? `${streak.current} days in a row` : 'Track your daily activity'} className="activity-card"
            caption={streak.longest > 1 ? `Your longest run is ${streak.longest} days. You have practiced on ${plural(streak.active, 'day')}.` : 'See how daily practice adds up over time.'}>
            <ActivityGrid days={allDays} today={today} loading={loading} />
          </ChartCard>
        </div>
      </div>
      {none && !rows.length && <EmptyState title="Your progress starts with one quiz" actions={<Button as={Link} variant="primary" to={routes.drills}>Start a drill</Button>}>Ten questions are enough to see your first results here.</EmptyState>}
      {!loading && <><NextPractice rows={now.rows} />
        {now.rows.length > 0 && <InsightSections rows={now.rows} sessions={now.sessions} periods={periods} timeZone={zone} section={filters.section} />}
        <RecentSessions sessions={now.sessions} quizzes={props.allQuizzes} />
        {now.rows.length > 0 && <Disclosure title="More detail" className="ps-section"><div className="more-detail">
          {filters.source === 'catalog' && <section><h3 className="ps-h3">Question Bank questions tried</h3><Coverage rows={now.rows} filters={filters} /></section>}
          <section><h3 className="ps-h3">Results by session type</h3><TypeTable rows={now.rows} /></section>
        </div></Disclosure>}</>}
    </>}
    <Dialog open={helpOpen} onOpenChange={setHelpOpen} title="How this is calculated" width={560}>
      <dl className="definitions">{DEFINITIONS.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>
    </Dialog>
  </div>;
}

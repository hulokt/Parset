// Builds a plan with the student, one question at a time. The same screens change it later.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Disclosure, Field, IconButton, Input, SegmentedControl } from '../../../components/ui/controls';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Minus, PencilLine, Plus, ShieldCheck, Upload } from '../../../components/ui/icons';
import { Select } from '../../../components/ui/overlays';
import { daysBetween } from '../../analytics/studyPerformance';
import { suggestPaces } from '../engine/pace';
import { DATES_URL, isSatDate, isSchoolDay, schoolWindow, suggestedDate, upcomingDates } from '../satDates';
import { savePreferences } from '../studyStore';
import { KINDS, PHASES, hours, longDay, plural, reportName, shortDay, toneOf } from './bits';
import Journey, { drift, journeyOf, Sky } from './Journey';
import ScoreDialog from './ScoreDialog';
import './guide.css';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const YEAR = { month: 'long', day: 'numeric', year: 'numeric' };
const BLOCKED = { date_passed: 'That test date has passed. Choose a new one.', test_day: 'Your test is today, so there is nothing to plan. Good luck.', no_days: 'Set at least one study day.', no_questions: 'The Question Bank is not loaded yet. Try again in a moment.' };
export const TAKEN = [
  { value: 'yes', label: 'Yes, I have', about: 'We will start from your scores.' },
  { value: 'practice', label: 'Only a PSAT or a practice test', about: 'Those scores help too.' },
  { value: 'no', label: 'Not yet', about: 'A short check will show where to begin.' },
];
const START = { yes: 'report', practice: 'scores', no: 'diagnostic' };
const STEPS = ['taken', 'scores', 'date', 'goal', 'time', 'plan'];
const ten = value => Math.round(value / 10) * 10;
const inRange = value => Math.min(1600, Math.max(400, ten(value)));

function Question({ title, children, onBack, ready = true, next, onNext, busy, skip }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return <section className="guide__question"><h1 ref={heading} tabIndex={-1}>{title}</h1>{children}
    <footer>{onBack && <Button size="lg" variant="ghost" icon={ArrowLeft} onClick={onBack} disabled={busy}>Back</Button>}<span />{skip}{next && <Button size="lg" variant="primary" disabled={!ready} busy={busy} onClick={onNext}>{next}<ArrowRight aria-hidden="true" /></Button>}</footer></section>;
}

/** Large answers to one question. Choosing one is the whole interaction. */
export function Answers({ label, options, value, onPick }) {
  return <div className="answers" role="group" aria-label={label}>{options.map(option => <button type="button" key={option.value} aria-pressed={value === undefined ? undefined : value === option.value} onClick={() => onPick(option.value)}><span><strong>{option.label}</strong><small>{option.about}</small></span><ArrowRight aria-hidden="true" /></button>)}</div>;
}

function Scores({ study, practice, onOpen }) {
  const { report } = study, [over, setOver] = useState(false), input = useRef(null);
  const take = files => { const list = [...files]; if (list.length) onOpen({ file: list }); if (input.current) input.current.value = ''; };
  if (report) return <div className="guide-score"><div><strong>{report.total ?? 'Saved'}</strong><span>{reportName(report)}{report.test_date ? `, ${shortDay(report.test_date, YEAR)}` : ''}</span></div>
    <dl><div><dt>Reading & Writing</dt><dd>{report.reading ?? 'Not given'}</dd></div><div><dt>Math</dt><dd>{report.math ?? 'Not given'}</dd></div></dl>
    <p>{Object.keys(report.domains ?? {}).length ? 'We also have your level in each topic, so your first sessions can go straight to the ones that need work.' : 'A short check in your first session will show which topics need work.'}</p><Button icon={Plus} onClick={() => onOpen({})}>Add another result</Button></div>;
  return <><p className="guide__lead">{practice ? 'Upload the PDF from your PSAT or Bluebook practice test, and we will read it for you.' : 'Upload the score report PDF from College Board, and we will read it for you.'}</p>
    <label className="score-drop guide-drop" data-over={over || undefined} onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={event => { event.preventDefault(); setOver(false); take(event.dataTransfer.files); }}>
      <Upload aria-hidden="true" /><strong>Upload my score reports</strong><span>One or several PDFs. Drop them here, or choose them from this device</span><input ref={input} type="file" multiple accept="application/pdf,.pdf" onChange={event => take(event.target.files)} /></label>
    <button type="button" className="guide-alt" onClick={() => onOpen({ startWith: 'manual' })}><PencilLine aria-hidden="true" /><span><strong>I know my scores</strong><small>Type them in</small></span><ArrowRight aria-hidden="true" /></button>
    <p className="score-private"><ShieldCheck aria-hidden="true" />The file is read on this device and never uploaded. We keep only the scores you confirm.</p>
    <Disclosure title="Where do I find the PDF?"><ol className="guide-how"><li>Sign in to College Board and open your scores.</li><li>Open the details of your test and download the score report as a PDF.</li><li>Come back here and upload that file.</li></ol></Disclosure></>;
}

function Dates({ today, value, undecided, onPick }) {
  const dates = useMemo(() => upcomingDates(today), [today]), best = suggestedDate(today), school = schoolWindow(today);
  const official = dates.some(item => item.date === value), [atSchool, setAtSchool] = useState(Boolean(value) && !official && isSchoolDay(value)), [day, setDay] = useState(atSchool ? value : '');
  const tile = item => { const weeks = Math.round(item.days / 7); return <button type="button" key={item.date} aria-pressed={!undecided && !atSchool && value === item.date} onClick={() => { setAtSchool(false); onPick(item.date); }}>
    <strong>{shortDay(item.date, { month: 'long', day: 'numeric' })}</strong><span>{weeks} weeks away</span><small>{item.anticipated ? 'Date can still change' : item.closed ? 'Registration has closed' : `Register by ${shortDay(item.register < today ? item.late : item.register)}`}</small>{item.date === best && <em>Suggested</em>}</button>; };
  const years = [...new Set(dates.map(item => item.date.slice(0, 4)))];
  return <><p className="guide__lead">These are College Board’s own test dates. {best && `${shortDay(best)} leaves you enough time to prepare and still register.`}</p>
    {years.map(year => <section key={year} className="guide-dates"><h2>{year}</h2><div>{dates.filter(item => item.date.startsWith(year)).map(tile)}</div></section>)}
    <div className="guide-dates__other">{school && <button type="button" aria-pressed={atSchool && !undecided} onClick={() => { setAtSchool(true); onPick(isSchoolDay(day) ? day : null); }}>I am taking it at school</button>}<button type="button" aria-pressed={undecided} onClick={() => { setAtSchool(false); onPick(null, true); }}>I have not decided yet</button></div>
    {atSchool && !undecided && <div className="guide-school"><Field label="Your school’s test day" hint={`SAT School Day runs from ${shortDay(school.from)} to ${shortDay(school.to)}. Your counselor has the exact day.`} error={day && !isSchoolDay(day) ? 'Choose a weekday inside those dates.' : undefined}><Input type="date" min={school.from > today ? school.from : today} max={school.to} value={day} onChange={event => { setDay(event.target.value); onPick(isSchoolDay(event.target.value) ? event.target.value : null); }} /></Field></div>}
    {undecided && <p className="ps-notice">We will plan the next eight weeks and keep adding more. Choose a date later and the plan will stretch to it.</p>}
    <a className="ps-link guide-source" href={DATES_URL} target="_blank" rel="noopener noreferrer">See dates and register on College Board<ArrowUpRight aria-hidden="true" /></a></>;
}

function Goal({ draft, current, onChange }) {
  const goal = draft.goal_total ?? inRange(current ? current + 120 : 1300), chips = current ? [60, 120, 200].map(more => inRange(current + more)).filter((value, index, all) => value > current && all.indexOf(value) === index) : [1100, 1200, 1300, 1400, 1500];
  const set = value => onChange({ goal_total: inRange(value), goal_reading: null, goal_math: null }), low = Math.max(400, current ? inRange(current) : 400);
  return <><p className="guide__lead">{current ? `You are at ${current}. Your goal sets how much practice we suggest.` : 'Your goal sets how much practice we suggest. You can change it any time.'}</p>
    <div className="guide-goal"><IconButton bordered icon={Minus} label="Lower goal" disabled={goal <= 400} onClick={() => set(goal - 10)} /><output aria-live="polite">{goal}</output><IconButton bordered icon={Plus} label="Higher goal" disabled={goal >= 1600} onClick={() => set(goal + 10)} /></div>
    <input className="guide-range" type="range" aria-label="Goal score" min={low} max={1600} step={10} value={goal} style={{ '--at': `${100 * (goal - low) / Math.max(10, 1600 - low)}%` }} onChange={event => set(Number(event.target.value))} />
    <div className="guide-range__ends" aria-hidden="true"><span>{low}{current ? ' now' : ''}</span><span>1600</span></div>
    <div className="guide-chips" role="group" aria-label="Quick goals">{chips.map(value => <button type="button" key={value} aria-pressed={goal === value} onClick={() => set(value)}>{value}{current ? <small>{value - current} more</small> : null}</button>)}</div>
    <p className="ps-small">A goal guides your schedule. It is not a prediction.</p></>;
}

function Time({ draft, paces, pace, onPace, onChange }) {
  const own = pace === 'own', longest = Math.max(...paces.options.map(option => option.long));
  return <><p className="guide__lead">{paces.gap ? `For ${paces.gap} more points in ${plural(paces.weeks, 'week')}, we suggest the middle option.` : `For the ${plural(paces.weeks, 'week')} ahead, we suggest the middle option.`} It is a starting point, not a promise.</p>
    {paces.tight && <p className="ps-notice">That is a big goal for the time left. This schedule is full, so keep it only if it fits your life, or choose a later date.</p>}
    <div className="guide-paces" role="group" aria-label="Study time">{paces.options.map(option => <button type="button" key={option.value} aria-pressed={pace === option.value} onClick={() => onPace(option)}>
      <span className="guide-paces__name">{option.label}{option.value === 'steady' && <em>Suggested</em>}</span><strong>{option.usual} min<small>a day, {option.days} days a week</small></strong>
      <span className="guide-paces__week" aria-hidden="true">{option.day_minutes.map((minutes, index) => <i key={index}><b style={{ height: `${Math.max(6, 100 * minutes / longest)}%` }} data-rest={!minutes || undefined} />{DAYS[index][0]}</i>)}</span>
      <small>{hours(option.week)} a week{option.long !== option.usual ? `, ${option.long} min on Saturday` : ''}</small></button>)}</div>
    <button type="button" className="guide-alt" aria-expanded={own} onClick={() => onPace({ value: 'own', day_minutes: draft.day_minutes })}><PencilLine aria-hidden="true" /><span><strong>Set each day myself</strong><small>{own ? `${hours(draft.day_minutes.reduce((sum, value) => sum + value, 0))} a week` : 'Choose the minutes for every day'}</small></span></button>
    {own && <ul className="setup-week">{DAYS.map((day, index) => <li key={day}><label htmlFor={`setup-${day}`}>{day}</label><input id={`setup-${day}`} type="range" min={0} max={180} step={5} value={Math.min(180, draft.day_minutes[index])} style={{ '--at': `${100 * Math.min(180, draft.day_minutes[index]) / 180}%` }} aria-valuetext={draft.day_minutes[index] ? `${draft.day_minutes[index]} minutes` : 'Rest day'}
      onChange={event => onChange({ day_minutes: draft.day_minutes.map((value, at) => at === index ? Number(event.target.value) : value) })} /><output>{draft.day_minutes[index] ? `${draft.day_minutes[index]} min` : 'Rest'}</output></li>)}</ul>}
    <div className="guide-extra"><Field label="Full practice tests on"><Select label="Practice test day" value={String(draft.practice_day ?? 'none')} onChange={value => onChange({ practice_day: value === 'none' ? null : Number(value) })} options={[...DAYS.map((day, index) => ({ value: String(index), label: `${day}s` })), { value: 'none', label: 'No practice tests' }]} block /></Field>
      <Field label="I usually start at" hint="Optional, for your calendar"><Input type="time" value={draft.start_time ?? ''} onChange={event => onChange({ start_time: event.target.value || null })} /></Field>
      <div className="ps-field"><span>Sections</span><SegmentedControl label="Sections" value={draft.focus} onChange={focus => onChange({ focus })} options={[{ value: 'balanced', label: 'Balanced' }, { value: 'reading', label: 'More Reading' }, { value: 'math', label: 'More Math' }]} /></div></div></>;
}

function Overview({ built, today, satDate, previous }) {
  if (built.blocked) return <p className="ps-notice">{BLOCKED[built.blocked]}</p>;
  if (!built.tasks.length) return <p className="ps-notice">Your days are too short for a question. Add a few minutes.</p>;
  const { summary, tasks } = built, days = [...new Set(tasks.map(task => task.day))].slice(0, 4), tests = tasks.filter(task => task.kind === 'practice_test').length;
  return <><p className="guide__lead">{plural(tasks.length, 'session')} and {hours(Math.round(summary.minutes / 60) * 60)} of practice{tests ? `, with ${plural(tests, 'full practice test')}` : ''}. We adjust what is ahead as you finish sessions.</p>
    <div className="journey-card" {...drift}><Sky progress={.05} /><Journey {...journeyOf({ summary, tasks, today, satDate })} /></div>
    <ol className="guide-phases">{summary.phases.map(phase => <li key={phase.name}><time>{shortDay(phase.from)} to {shortDay(phase.to)}</time><div><strong>{PHASES[phase.name].title}</strong><p>{PHASES[phase.name].about}</p></div></li>)}</ol>
    <h2 className="guide__sub">Your first days</h2>
    <ol className="setup-plan">{days.map(day => <li key={day}><h3>{day === today ? 'Today' : longDay(day)}</h3>{tasks.filter(task => task.day === day).map(task => <div key={task.task_key} data-tone={toneOf(task.objective.section)}><strong>{task.title}</strong><small>{KINDS[task.kind]}, {plural(task.questions, 'question')}, about {hours(task.minutes)}</small></div>)}</li>)}</ol>
    {previous && <p className="ps-small">Finished, started and pinned sessions stay where they are.</p>}</>;
}

/** `begin` is an answer already given on Home, or the name of the step to edit. */
export default function PlanGuide({ study, begin = null, onDone, onClose }) {
  const { userId, preferences, today, report, plan } = study, editing = Boolean(plan), answered = TAKEN.some(option => option.value === begin) ? begin : null;
  const [taken, setTaken] = useState(answered ?? { report: 'yes', scores: 'practice', diagnostic: 'no' }[preferences.starting_point] ?? null);
  const [draft, setDraft] = useState(() => ({ sat_date: isSatDate(preferences.sat_date ?? '') && preferences.sat_date > today ? preferences.sat_date : null, goal_total: preferences.goal_total, goal_reading: preferences.goal_reading, goal_math: preferences.goal_math, day_minutes: preferences.day_minutes, start_time: preferences.start_time, practice_day: preferences.practice_day, focus: preferences.focus, starting_point: preferences.starting_point }));
  const [undecided, setUndecided] = useState(editing && !preferences.sat_date);
  const [step, setStep] = useState(() => answered ? answered === 'no' ? 'date' : 'scores' : editing ? STEPS.includes(begin) ? begin : 'date' : preferences.setup_state === 'started' ? STEPS[Math.min(preferences.setup_step, 4)] : 'taken');
  const [reached, setReached] = useState(editing ? STEPS.length : STEPS.indexOf(step)), [scores, setScores] = useState(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const current = report?.total ?? null, satDate = undecided ? null : draft.sat_date;
  const paces = useMemo(() => suggestPaces({ today, satDate, goal: draft.goal_total, current }), [today, satDate, draft.goal_total, current]);
  const [pace, setPace] = useState(editing ? 'own' : null);
  const values = useMemo(() => ({ ...draft, sat_date: satDate, starting_point: START[taken] ?? draft.starting_point }), [draft, satDate, taken]);
  const built = useMemo(() => step === 'plan' ? study.preview(values) : null, [step, values, report]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = changes => { setDraft(old => ({ ...old, ...changes })); setProblem(''); };
  // The suggested schedule follows the date and goal until the student chooses one.
  useEffect(() => { if (pace && pace !== 'own') { const option = paces.options.find(item => item.value === pace); if (option) setDraft(old => old.day_minutes.join() === option.day_minutes.join() ? old : { ...old, day_minutes: option.day_minutes }); } }, [paces, pace]);
  const go = (next, more = {}) => {
    setStep(next); setProblem(''); setReached(old => Math.max(old, STEPS.indexOf(next)));
    if (next === 'time' && !pace) setPace('steady');
    if (next === 'date' && !draft.sat_date && !undecided) change({ sat_date: suggestedDate(today) });
    if (!editing) savePreferences(userId, { ...values, ...more, setup_state: 'started', setup_step: STEPS.indexOf(next) }).catch(error => setProblem(error.message));
  };
  useEffect(() => { if (answered) go(answered === 'no' ? 'date' : 'scores', { starting_point: START[answered] }); else if (step === 'date' && !draft.sat_date && !undecided) change({ sat_date: suggestedDate(today) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const top = useRef(null);
  useEffect(() => { top.current?.closest('.app-content')?.scrollTo({ top: 0 }); }, [step]);
  const back = to => () => go(to), week = draft.day_minutes.reduce((sum, value) => sum + value, 0);
  const finish = async () => {
    setBusy(true); setProblem('');
    try { const saved = { ...values, setup_state: 'done', setup_step: 0 }; await savePreferences(userId, saved); await study.generate(saved); onDone(); }
    catch (error) { setProblem(error.message); setBusy(false); }
  };
  const summary = [
    { step: 'scores', label: 'Starting point', value: report ? `${reportName(report)}${report.total ? `, ${report.total}` : ''}` : taken === 'no' ? 'A short check' : null },
    { step: 'date', label: 'Test day', value: satDate ? shortDay(satDate, YEAR) : undecided ? 'Not decided' : null },
    { step: 'goal', label: 'Goal', value: draft.goal_total },
    { step: 'time', label: 'Study time', value: `${hours(week)} a week` },
  ];

  return <div className="guide" ref={top}>
    <div className="guide__bar"><ol aria-label={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}>{STEPS.map((name, index) => <li key={name} data-on={index <= STEPS.indexOf(step) || undefined} />)}</ol>{onClose && <Button variant="ghost" onClick={onClose} disabled={busy}>{editing ? 'Cancel' : 'Finish later'}</Button>}</div>
    <div className="guide__body"><div key={step}>
      {step === 'taken' && <Question title="Have you taken the SAT before?"><p className="guide__lead">Two minutes and a few questions, and you will have a plan up to test day.</p><Answers label="Have you taken the SAT before?" options={TAKEN} onPick={value => { setTaken(value); go(value === 'no' ? 'date' : 'scores', { starting_point: START[value] }); }} /></Question>}
      {step === 'scores' && <Question title={report ? 'We have your scores' : 'Let’s bring in your scores'} onBack={editing ? null : back('taken')} next={report ? 'Continue' : null} onNext={() => go('date')} skip={!report && <Button size="lg" onClick={() => go('date')}>I do not have them now</Button>}><Scores study={study} practice={taken === 'practice'} onOpen={setScores} /></Question>}
      {step === 'date' && <Question title={report ? 'When is your next SAT?' : 'When is your SAT?'} onBack={editing ? null : back(taken === 'no' ? 'taken' : 'scores')} next="Continue" ready={undecided || Boolean(satDate)} onNext={() => go('goal')}>{editing && preferences.sat_date && !isSatDate(preferences.sat_date) && <p className="ps-notice">{shortDay(preferences.sat_date, YEAR)} is not an official SAT date. Choose the one you are taking.</p>}<Dates today={today} value={draft.sat_date} undecided={undecided} onPick={(date, open = false) => { setUndecided(open); change({ sat_date: date }); }} /></Question>}
      {step === 'goal' && <Question title="What score are you aiming for?" onBack={back('date')} next="Continue" onNext={() => { const goal = draft.goal_total ?? inRange(current ? current + 120 : 1300); change({ goal_total: goal }); go('time', { goal_total: goal }); }} skip={<Button size="lg" variant="ghost" onClick={() => { const none = { goal_total: null, goal_reading: null, goal_math: null }; change(none); go('time', none); }}>No goal for now</Button>}><Goal draft={draft} current={current} onChange={change} /></Question>}
      {step === 'time' && <Question title="How much time do you have?" onBack={back('goal')} next="Build my plan" ready={week > 0} onNext={() => go('plan')}><Time draft={draft} paces={paces} pace={pace} onPace={option => { setPace(option.value); change({ day_minutes: option.day_minutes }); }} onChange={change} /></Question>}
      {step === 'plan' && <Question title={satDate ? `Your plan to ${shortDay(satDate, { month: 'long', day: 'numeric' })}` : 'Your next eight weeks'} onBack={back('time')} next={editing ? 'Save my plan' : 'Start this plan'} ready={Boolean(built?.tasks.length)} busy={busy} onNext={finish}><Overview built={built} today={today} satDate={satDate} previous={editing} /></Question>}
      {problem && <p className="ps-notice ps-notice--error" role="alert">{problem}</p>}
    </div>
    <aside className="guide__so-far" aria-label="Your answers"><h2>Your plan so far</h2><ul>{summary.map(item => { const place = STEPS.indexOf(item.step), seen = editing || (place < STEPS.indexOf(step) || (place <= reached && place !== STEPS.indexOf(step))), value = seen || step === item.step ? item.value : null; return <li key={item.step} data-now={step === item.step || undefined}><i aria-hidden="true">{seen && item.value ? <Check /> : null}</i><button type="button" disabled={!seen || busy} onClick={() => go(item.step)}><span>{item.label}</span><strong>{value ?? (seen ? 'None' : step === item.step ? 'Now' : 'Later')}</strong></button></li>; })}</ul>
      {satDate && <p>{plural(daysBetween(today, satDate), 'day')} from today</p>}</aside></div>
    {scores && <ScoreDialog userId={userId} today={today} kind={taken === 'practice' ? 'practice' : 'official'} startWith={scores.startWith} file={scores.file} onClose={() => setScores(null)} onSaved={() => { setScores(null); }} />}
  </div>;
}

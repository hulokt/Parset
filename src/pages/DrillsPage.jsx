// Timed practice sessions built from the student's unattempted SAT questions.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { routes } from '../app/routes';
import { ZoneTrack } from '../components/charts';
import SessionRow, { SessionList } from '../components/quiz/SessionRow';
import { Button, Chip, SegmentedControl, Stepper } from '../components/ui/controls';
import { Check } from '../components/ui/icons';
import StepDialog, { StepHeading } from '../components/ui/StepDialog';
import { useAuth } from '../contexts/AuthContext';
import { groupRows, SAT_PACE, sectionLabel, summarizeOutcomes, weakestSkills } from '../features/analytics/studyPerformance';
import { usePerformanceRows } from '../features/analytics/usePerformanceRows';
import { TimePicker } from '../features/bank/BankDialogs';
import DrillPreview from '../features/quiz/DrillPreview';
import { describeQuiz } from '../features/quiz/quizDisplay';
import { countAnsweredQuestions } from '../lib/quizSummary';
import {
  SAT_SECTIONS, DRILL_MIXED, DRILL_RANDOM, applyDrillFilters, buildDrillDomainOptions,
  buildDrillQuizTitle, defaultDrillDomainsForSection, drillCategoriesFromQuestions,
  drillSectionDisplayLabel, filterUnattemptedQuestions, pickRandomQuestions,
} from '../lib/drillUtils';
import { hydrateFullQuestionsInOrderForQuiz } from '../lib/questionDetailFetch';
import { WatchLink } from '../features/tutorials/Watch';
import '../styles/pages/drills.css';

const SUBJECTS = [SAT_SECTIONS.READING_WRITING, SAT_SECTIONS.MATH];
const DEFAULT_COUNT = 10;
const CARDS = [[SAT_SECTIONS.READING_WRITING, 'reading', 'Passages, grammar and vocabulary in context.'], [SAT_SECTIONS.MATH, 'math', 'Algebra, advanced math, data and geometry.'], [DRILL_MIXED, 'both', 'A mix of both sections, like a real test day.']];
const paceMinutes = (section, count) => Math.max(1, Math.round(count * (SAT_PACE[sectionLabel(section)] ?? 83) / 60));
const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
const drillDate = quiz => new Date((quiz.status === 'completed' ? quiz.endTime : quiz.startTime) || quiz.date);

function RecentDrills({ quizzes, rowsByQuiz, onResume }) {
  const recent = (quizzes ?? []).filter(quiz => (quiz.quizType === 'drill' || quiz.startedFrom === 'drills') && ['in_progress', 'completed'].includes(quiz.status))
    .sort((a, b) => new Date(b.lastUpdated || b.date) - new Date(a.lastUpdated || a.date)).slice(0, 5);
  if (!recent.length) return null;
  return <section className="ps-section"><div className="ps-section__head"><h2 className="ps-h2">Recent drills</h2><Link className="ps-link" to={routes.history}>Quiz History</Link></div>
    <SessionList label="Recent drills">{recent.map(quiz => {
      const rows = rowsByQuiz.get(String(quiz.relationalId ?? quiz.id)) ?? [], name = describeQuiz(quiz, rows), stats = rows.length ? summarizeOutcomes(rows) : null, date = drillDate(quiz), valid = Number.isFinite(date.getTime());
      const total = quiz.totalQuestions || stats?.total || 0, correct = stats?.correct ?? (Number(quiz.correctAnswers) || 0), blank = stats ? stats.unanswered + stats.ungraded : 0;
      if (quiz.status !== 'completed') return <SessionRow key={quiz.id} date={valid ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Undated'} weekday={valid ? date.toLocaleDateString(undefined, { weekday: 'short' }) : ''} title={name.title} mode="Practice drill" number={name.number} detail={name.detail} answered={quiz.answeredCount ?? countAnsweredQuestions(quiz.userAnswers, quiz.questions)} total={total || quiz.questions?.length || 0} onResume={() => onResume(quiz)} />;
      return <SessionRow key={quiz.id} to={routes.historyById(quiz.id)} date={valid ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Undated'} weekday={valid ? date.toLocaleDateString(undefined, { weekday: 'short' }) : ''} title={name.title} mode="Practice drill" number={name.number} detail={name.detail}
        correct={correct} incorrect={Math.max(0, total - correct - blank)} unanswered={blank} score={quiz.score == null ? stats?.score ?? null : Math.round(Number(quiz.score))} total={total} seconds={Number(quiz.timeSpent) || null} />;
    })}</SessionList></section>;
}

export default function DrillsPage({ questions = [], questionBankAnswerSummary, quizzes = [], onStartDrill, onResume }) {
  const [parameters, setParameters] = useSearchParams();
  const { user } = useAuth();
  const { rows: performanceRows } = usePerformanceRows(user?.id);
  const rowsByQuiz = useMemo(() => groupRows(performanceRows, row => String(row.quiz_id)), [performanceRows]);
  const [setupOpen, setSetupOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [section, setSection] = useState(DRILL_MIXED);
  const [domains, setDomains] = useState([]);
  const [difficulty, setDifficulty] = useState(DRILL_RANDOM);
  const [ownMinutes, setOwnMinutes] = useState(null);
  const [questionCount, setQuestionCount] = useState(10);
  const [isStarting, setIsStarting] = useState(false);
  const [message, setMessage] = useState('');
  const [focusSkill, setFocusSkill] = useState('');
  const startPending = useRef(false);

  const unattempted = useMemo(() => filterUnattemptedQuestions(questions, questionBankAnswerSummary), [questions, questionBankAnswerSummary]);
  const subjectCounts = useMemo(() => Object.fromEntries(SUBJECTS.map(subject => [
    subject, unattempted.filter(question => question.section === subject).length,
  ])), [unattempted]);
  const domainGroups = useMemo(() => buildDrillDomainOptions(unattempted, section), [unattempted, section]);
  const matching = useMemo(() => applyDrillFilters(unattempted, { section, domains, difficulty })
    .filter(question => !focusSkill || question.questionType === focusSkill), [unattempted, section, domains, difficulty, focusSkill]);
  const actualCount = Math.min(questionCount, matching.length);
  // The limit follows the pace of the real test until the student picks another.
  const suggested = paceMinutes(section, actualCount || questionCount), minutes = ownMinutes ?? suggested;
  const validMinutes = Number.isInteger(minutes) && minutes >= 1 && minutes <= 180;

  const startSetup = (subject, { domain, skill = '' } = {}) => {
    setSection(subject);
    const known = domain && buildDrillDomainOptions(unattempted, subject).some(group => group.options.some(option => option.name === domain && !option.disabled));
    setDomains(known ? [domain] : defaultDrillDomainsForSection(unattempted, subject));
    setDifficulty(DRILL_RANDOM);
    setOwnMinutes(null);
    setQuestionCount(DEFAULT_COUNT);
    setFocusSkill(skill && unattempted.some(question => question.section === subject && question.questionType === skill) ? skill : '');
    setStep(0);
    setMessage('');
    setSetupOpen(true);
  };

  useEffect(() => {
    const target = parameters.get('section');
    if (!SUBJECTS.includes(target) || !questions.length) return;
    startSetup(target, { domain: parameters.get('domain'), skill: parameters.get('skill') });
    setParameters({}, { replace: true });
  }, [parameters, questions.length, unattempted, setParameters]);

  const startDrill = async () => {
    if (startPending.current || !actualCount || !validMinutes || !onStartDrill) return;
    startPending.current = true;
    setIsStarting(true);
    setMessage('');
    try {
      const picked = pickRandomQuestions(matching, actualCount);
      const full = await hydrateFullQuestionsInOrderForQuiz(picked.map(({ id, origin }) => ({ id, origin: origin === 'catalog' ? 'catalog' : 'user' })));
      if (full.length !== picked.length) { setMessage('Some questions could not be loaded. Try again.'); return; }
      await onStartDrill(full, { quizType: 'drill', startedFrom: 'drills', timeLimitSeconds: minutes * 60, categories: drillCategoriesFromQuestions(picked), quizTitle: focusSkill ? `${focusSkill} drill` : buildDrillQuizTitle({ section, drillMinutes: minutes }) });
    } catch { setMessage('The drill could not start. Try again.'); }
    finally { startPending.current = false; setIsStarting(false); }
  };

  const recommended = useMemo(() => weakestSkills(performanceRows, { limit: 6 }).map(item => ({ ...item, pool: unattempted.filter(question => sectionLabel(question.section) === item.section && question.questionType === item.skill) })).filter(item => item.pool.length).slice(0, 3), [performanceRows, unattempted]);
  const changeSection = value => { setSection(value); setDomains(defaultDrillDomainsForSection(unattempted, value)); setFocusSkill(''); };
  const accuracyOf = subject => { const rows = subject === DRILL_MIXED ? performanceRows : performanceRows.filter(row => sectionLabel(row.section) === sectionLabel(subject)); return summarizeOutcomes(rows).accuracy; };
  const toggleTopic = name => setDomains(old => old.includes(name) ? old.filter(item => item !== name) : [...old, name]);

  return <div className="ps-page drills">
    <header className="ps-header"><div className="watch-title"><h1 className="ps-title">Practice Drills</h1><WatchLink id="practice-drills" /></div></header>
    <div className="drill-cards">{CARDS.map(([subject, kind, about]) => {
      const count = subject === DRILL_MIXED ? unattempted.length : subjectCounts[subject], accuracy = accuracyOf(subject), name = subject === DRILL_MIXED ? 'Both sections' : subject;
      return <article className="drill-card" key={subject}><DrillPreview kind={kind} />
        <div className="drill-card__copy"><h2>{name}</h2><p>{about}</p>
          <dl><div><dt>New questions</dt><dd>{count.toLocaleString()}</dd></div><div><dt>Your accuracy</dt><dd>{accuracy == null ? '—' : `${accuracy}%`}</dd></div></dl></div>
        <span className="drill-card__go ps-btn ps-btn--primary" aria-hidden="true">Start drill</span>
        <button type="button" className="ps-row-link" aria-label={`Start a drill: ${name}`} onClick={() => startSetup(subject)} /></article>;
    })}</div>
    {recommended.length > 0 && <section className="ps-section"><h2 className="ps-h2 drills__title">Recommended for you</h2><ul className="drill-next">{recommended.map(item => <li key={item.skill}>
      <ZoneTrack name={item.skill} value={item.accuracy} sub={`${item.correct} of ${item.graded} correct so far`} /><Button onClick={() => startSetup(item.pool[0].section, { domain: item.pool[0].domain, skill: item.skill })} aria-label={`Start a drill: ${item.skill}`}>Start</Button></li>)}</ul></section>}
    <RecentDrills quizzes={quizzes} rowsByQuiz={rowsByQuiz} onResume={onResume} />

    {setupOpen && <StepDialog title="Set up your drill" step={step} onStep={setStep} busy={isStarting} onClose={() => setSetupOpen(false)} action="Start drill" nextDisabled={!matching.length} actionDisabled={!actualCount || !validMinutes} onAction={startDrill}
      steps={[{ name: 'Topics', choice: focusSkill || (section === DRILL_MIXED ? 'Both sections' : section) }, { name: 'Length' }]}
      note={!domains.length ? 'Choose at least one topic' : !matching.length ? 'No new questions match' : undefined}
      aside={<dl className="drill-summary"><div><dt>{actualCount === 1 ? 'question' : 'questions'}</dt><dd>{actualCount}</dd></div><div><dt>{minutes === 1 ? 'minute' : 'minutes'}</dt><dd>{validMinutes ? minutes : '—'}</dd></div>{actualCount > 0 && validMinutes && <p>{Math.round(minutes * 60 / actualCount)} seconds for each question</p>}</dl>}>
      {step === 0 ? <div className="drill-setup"><StepHeading>What do you want to work on?</StepHeading>
        <SegmentedControl label="Section" value={section} onChange={changeSection} options={[...SUBJECTS, DRILL_MIXED].map(value => ({ value, label: value === DRILL_MIXED ? 'Both' : value }))} />
        {focusSkill && <div className="drill-setup__skill"><span>Skill</span><Chip label="Remove skill" onRemove={() => setFocusSkill('')}>{focusSkill}</Chip></div>}
        {domainGroups.map(group => <fieldset key={group.section}><legend>{domainGroups.length > 1 ? drillSectionDisplayLabel(group.section) : 'Topics'}</legend><div className="topic-tiles">{group.options.map(({ name, availableCount, disabled }) => <label key={name}><input type="checkbox" checked={domains.includes(name)} disabled={disabled} onChange={() => toggleTopic(name)} /><i aria-hidden="true"><Check /></i><span>{name}</span><small>{availableCount.toLocaleString()}</small></label>)}</div></fieldset>)}
        <div className="drill-setup__row"><span>Difficulty</span><SegmentedControl label="Difficulty" value={difficulty} onChange={setDifficulty} options={[{ value: DRILL_RANDOM, label: 'All' }, ...['Easy', 'Medium', 'Hard'].map(value => ({ value, label: value }))]} /></div></div>
        : <div className="drill-setup"><StepHeading>How long should it be?</StepHeading>
          <div className="drill-setup__row"><span>Questions</span><Stepper label="Questions" value={questionCount} onChange={setQuestionCount} max={50} /></div>
          <div className="drill-setup__counts" role="group" aria-label="Quick question counts">{[5, 10, 15, 20, 30].map(count => <button type="button" key={count} aria-pressed={questionCount === count} onClick={() => setQuestionCount(count)}>{count}</button>)}</div>
          {matching.length < questionCount && <p className="ps-notice">Only {plural(matching.length, 'new question')} {matching.length === 1 ? 'matches' : 'match'} your topics.</p>}
          <div><span className="drill-setup__label">Time limit</span><TimePicker value={minutes} onChange={setOwnMinutes} suggested={suggested} presets={[5, 15, 30]} /></div></div>}
      {message && <p className="ps-notice ps-notice--error" role="alert">{message}</p>}
    </StepDialog>}
  </div>;
}

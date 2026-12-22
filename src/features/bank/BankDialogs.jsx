import { useState } from 'react';
import MiniCalendar, { dayKey } from '../../components/ui/MiniCalendar';
import { Field, Input } from '../../components/ui/controls';
import StepDialog, { OptionTiles, StepHeading } from '../../components/ui/StepDialog';
import { SAT_PDF_EXPORT_MODE } from '../../lib/export/questionBankPdfExport';
import { DIFFICULTIES, SAT_PACE, sectionLabel } from '../analytics/studyPerformance';
import * as Art from './DialogArt';
import '../../styles/pages/bankDialogs.css';

const plural = (count, word = 'question') => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
const Problem = ({ children }) => children ? <p className="ps-notice ps-notice--error" role="alert">{children}</p> : null;
const paceSeconds = questions => questions.reduce((sum, item) => sum + (SAT_PACE[sectionLabel(item.section)] ?? 80), 0);

/** What is in the selection, by section and difficulty. */
export function SelectionSummary({ questions }) {
  const sections = ['Reading & Writing', 'Math'].map(name => [name, questions.filter(item => sectionLabel(item.section) === name).length]).filter(([, count]) => count);
  const levels = DIFFICULTIES.map(level => [level, questions.filter(item => (item.difficulty === 'Med' ? 'Medium' : item.difficulty) === level).length]).filter(([, count]) => count);
  return <div className="pick-summary"><p><strong>{questions.length.toLocaleString()}</strong>{questions.length === 1 ? 'question' : 'questions'}</p>
    <dl>{sections.map(([name, count]) => <div key={name}><dt>{name}</dt><dd>{count.toLocaleString()}</dd></div>)}</dl>
    {levels.length > 0 && <><div className="pick-summary__levels" aria-hidden="true">{levels.map(([level, count]) => <i key={level} data-level={level} style={{ flexGrow: count }} />)}</div>
      <dl>{levels.map(([level, count]) => <div key={level}><dt><i data-level={level} aria-hidden="true" />{level}</dt><dd>{count.toLocaleString()}</dd></div>)}</dl></>}</div>;
}

/** Choose a time limit: the pace of the real test, a round number, or any other. */
export function TimePicker({ value, onChange, suggested, presets = [10, 20, 30], max = 180 }) {
  const all = [...new Set([suggested, ...presets].filter(Boolean))], [other, setOther] = useState(!all.includes(value));
  return <div className="time-picker"><div role="radiogroup" aria-label="Time limit">{all.map(minutes => <button key={minutes} type="button" role="radio" aria-checked={!other && value === minutes} onClick={() => { setOther(false); onChange(minutes); }}><strong>{minutes}</strong><span>{minutes === suggested ? 'min, SAT pace' : 'min'}</span></button>)}
    <button type="button" role="radio" aria-checked={other} onClick={() => setOther(true)}><strong>…</strong><span>Other</span></button></div>
    {other && <Field label="Minutes" error={Number.isInteger(value) && value >= 1 && value <= max ? undefined : `Enter 1 to ${max}.`}><Input autoFocus type="number" min={1} max={max} value={value || ''} onChange={event => onChange(Number(event.target.value))} /></Field>}</div>;
}

const MODES = [
  { value: 'practice', label: 'Practice', description: 'Check each answer and read the explanation as you go.', art: <Art.PracticeArt /> },
  { value: 'testing', label: 'Test', description: 'Answer everything first, then see your results.', art: <Art.TestArt /> },
];
const TIMERS = [
  { value: 'stopwatch', label: 'Stopwatch', description: 'Counts up. Take as long as you need.', art: <Art.StopwatchArt /> },
  { value: 'countdown', label: 'Countdown', description: 'Ends the quiz when the time runs out.', art: <Art.CountdownArt /> },
];

export function QuizSetupDialog({ questions, busy, error, onStart, onClose }) {
  const suggested = Math.min(180, Math.max(1, Math.round(paceSeconds(questions) / 60)));
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState('practice');
  const [timer, setTimer] = useState('stopwatch');
  const [minutes, setMinutes] = useState(suggested);
  const valid = timer === 'stopwatch' || (Number.isInteger(minutes) && minutes >= 1 && minutes <= 180);
  return <StepDialog title="Set up your quiz" step={step} onStep={setStep} busy={busy} onClose={onClose} action="Start quiz" actionDisabled={!valid} onAction={() => onStart({ quizMode: mode, timerType: timer, durationMinutes: minutes })}
    steps={[{ name: 'Mode', choice: mode === 'practice' ? 'Practice' : 'Test' }, { name: 'Timer' }]} aside={<SelectionSummary questions={questions} />}>
    {step === 0 ? <><StepHeading>How do you want to work?</StepHeading><OptionTiles label="Mode" name="quiz-mode" value={mode} onChange={setMode} options={MODES} /></>
      : <><StepHeading>Do you want a time limit?</StepHeading><OptionTiles label="Timer" name="quiz-timer" value={timer} onChange={setTimer} options={TIMERS} />
        {timer === 'countdown' && <TimePicker value={minutes} onChange={setMinutes} suggested={suggested} />}</>}
    <Problem>{error}</Problem>
  </StepDialog>;
}

export function ScheduleDialog({ questions, busy, error, onSchedule, onClose }) {
  const today = new Date(), ahead = days => { const date = new Date(today); date.setDate(date.getDate() + days); return dayKey(date); };
  const [day, setDay] = useState(ahead(1));
  const quick = [['Today', 0], ['Tomorrow', 1], ['Saturday', (6 - today.getDay() + 7) % 7], ['Next week', 7]].filter(([, days], index, all) => all.findIndex(item => item[1] === days) === index);
  const date = new Date(`${day}T12:00:00`);
  return <StepDialog title="Schedule this quiz" width={820} busy={busy} onClose={onClose} action="Add to calendar" onAction={() => onSchedule(date)} aside={<SelectionSummary questions={questions} />}
    note={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`}>
    <StepHeading>Which day?</StepHeading>
    <div className="schedule-quick">{quick.map(([label, days]) => <button type="button" key={label} aria-pressed={day === ahead(days)} onClick={() => setDay(ahead(days))}>{label}</button>)}</div>
    <MiniCalendar key={quick.some(([, days]) => ahead(days) === day) ? day.slice(0, 7) : 'free'} value={day} min={ahead(0)} onChange={setDay} />
    <Problem>{error}</Problem>
  </StepDialog>;
}

const EXPORTS = [
  { value: SAT_PDF_EXPORT_MODE.QUESTIONS_ONLY, label: 'Questions', description: 'A PDF to print and work on, laid out like the official question bank.', art: <Art.SheetArt /> },
  { value: SAT_PDF_EXPORT_MODE.WITH_RATIONALE, label: 'Questions and answers', description: 'The same PDF with correct answers, explanations and video links.', art: <Art.SheetArt answers /> },
  { value: 'csv', label: 'Spreadsheet', description: 'Copies every question as CSV, ready to paste.', art: <Art.TableArt /> },
];
export function ExportDialog({ questions, pdf, copied, error, onCopy, onPdf, onClose }) {
  const [format, setFormat] = useState(EXPORTS[0].value), csv = format === 'csv';
  return <StepDialog title="Export questions" width={980} busy={pdf.active} onClose={onClose} action={csv ? (copied ? 'Copied' : 'Copy') : 'Download PDF'} onAction={() => csv ? onCopy() : onPdf(format)}
    note={pdf.active ? `${pdf.message}. Keep this page open.` : undefined} aside={<SelectionSummary questions={questions} />}>
    <StepHeading>Choose a format</StepHeading>
    <OptionTiles label="Format" name="export-format" columns={3} value={format} onChange={setFormat} options={EXPORTS.map(option => ({ ...option, disabled: pdf.active }))} />
    <Problem>{error}</Problem>
  </StepDialog>;
}
export { plural, paceSeconds };

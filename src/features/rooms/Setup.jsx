// What a room will study. The same rows set up a new room and change one that is still in the lobby.
import { SegmentedControl } from '../../components/ui/controls';
import { Select } from '../../components/ui/overlays';
import { getAllCatalogPreviews } from '../../lib/localCatalog';
import { SAT_PACE } from '../analytics/studyPerformance';
import { selectQuestions } from '../study/engine/select';
import { DOMAINS, MATH, READING } from '../study/taxonomy';

const TOPICS = [{ value: 'both', label: 'Everything' }, { value: MATH, label: 'All Math' }, { value: READING, label: 'All Reading & Writing' }, ...DOMAINS.map(domain => ({ value: domain.name, label: domain.name }))];
const HOW = [{ value: 'together', label: 'Solve together' }, { value: 'independent', label: 'Race the clock' }];
export const HOW_ABOUT = { together: 'Everyone sees the same question. Talk it through, then reveal the answer.', independent: 'The same questions, each on your own. Compare at the end.' };
const COUNTS = [5, 10, 15, 20, 30], LEVELS = [{ value: 'all', label: 'All' }, ...['Easy', 'Medium', 'Hard'].map(value => ({ value, label: value }))];
const EACH = [['0', 'No limit'], ['30', '30 seconds'], ['60', '1 minute'], ['90', '90 seconds'], ['120', '2 minutes']].map(([value, label]) => ({ value, label }));
export const START = { topic: 'both', mode: 'together', count: 10, level: 'all', pace: 'sat', each: 0 };

const domainsOf = topic => DOMAINS.filter(domain => topic === 'both' || domain.section === topic || domain.name === topic);
/** Seconds at the pace of the real test, in whole minutes. */
export function paceOf(topic, count) { const domains = domainsOf(topic), section = domains.length && domains.every(domain => domain.section === domains[0].section) ? domains[0].section : null; return Math.max(1, Math.round(count * (SAT_PACE[section] ?? 83) / 60)) * 60; }
export const minutesText = seconds => `${Math.round(seconds / 60)} min`;

/** Reads the rows' values back from a room. `level` is not stored, so it comes from this tab. */
export function setupOf(room, level = 'all', each = 0) {
  const topic = TOPICS.find(item => item.label === room.topic || (item.value === 'both' && room.topic === 'Both sections') || item.value === room.topic)?.value ?? 'chosen';
  return { topic, mode: room.mode, count: room.questions, level, each, pace: room.mode === 'together' || room.seconds === paceOf(topic, room.questions) ? 'sat' : room.seconds ? String(Math.round(room.seconds / 60)) : 'none' };
}

/** The questions and time limit for these choices. */
export function planOf({ topic, mode, count, level, pace = 'sat' }) {
  const domains = domainsOf(topic);
  const questions = selectQuestions({ objective: { type: 'mixed', domains: domains.map(domain => domain.name), levels: level === 'all' ? null : [level] }, count, questions: getAllCatalogPreviews(), today: '2000-01-01', seed: crypto.randomUUID() }).questions.map(question => question.id);
  return { mode, topic: TOPICS.find(item => item.value === topic)?.label ?? '', questions, seconds: mode !== 'independent' || pace === 'none' ? null : pace === 'sat' ? paceOf(topic, questions.length) : Number(pace) * 60 };
}

export default function Setup({ value, onChange, chosenLabel }) {
  const chosen = value.topic === 'chosen', counts = COUNTS.includes(value.count) ? COUNTS : [...COUNTS, value.count].sort((a, b) => a - b), change = patch => onChange({ ...value, ...patch }), race = value.mode === 'independent';
  const paces = [{ value: 'sat', label: `Test pace, ${minutesText(paceOf(value.topic, value.count))}` }, ...[...new Set([5, 10, 15, 30, 45, Number(value.pace) || 5])].sort((a, b) => a - b).map(minutes => ({ value: String(minutes), label: `${minutes} minutes` })), { value: 'none', label: 'No limit' }];
  return <div className="setup-rows">
    <div className="setup-rows__mode"><SegmentedControl label="How you study" value={value.mode} onChange={mode => { if (!chosen) change({ mode }); }} options={HOW.map(option => ({ ...option, disabled: chosen && option.value !== value.mode }))} /><p>{HOW_ABOUT[value.mode]}</p></div>
    <div><span>Topic</span><Select label="Topic" value={value.topic} onChange={topic => change({ topic })} options={chosen ? [{ value: 'chosen', label: chosenLabel || 'Chosen questions' }, ...TOPICS] : TOPICS} /></div>
    {!chosen && <div><span>Difficulty</span><SegmentedControl label="Difficulty" value={value.level} onChange={level => change({ level })} options={LEVELS} /></div>}
    <div><span>Questions</span>{chosen ? <strong>{value.count}</strong> : <SegmentedControl label="Questions" value={String(value.count)} onChange={count => change({ count: Number(count) })} options={counts.map(count => ({ value: String(count), label: String(count) }))} />}</div>
    {race ? <div><span>Time limit</span>{chosen ? <strong>{value.pace === 'none' ? 'No limit' : value.pace === 'sat' ? 'Test pace' : `${value.pace} minutes`}</strong> : <Select label="Time limit" value={value.pace} onChange={pace => change({ pace })} options={paces} />}</div>
      : <div><span>Time for each question</span><Select label="Time for each question" value={String(value.each)} onChange={each => change({ each: Number(each) })} options={EACH} /></div>}
  </div>;
}

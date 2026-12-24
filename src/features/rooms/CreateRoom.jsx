// Sets up a private room: which questions, how to work, and who to invite.
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import UsernameForm from '../../components/account/UsernameForm';
import { Button, Field, Input, SegmentedControl, Stepper } from '../../components/ui/controls';
import { Check } from '../../components/ui/icons';
import { Select } from '../../components/ui/overlays';
import StepDialog, { StepHeading } from '../../components/ui/StepDialog';
import { getAllCatalogPreviews } from '../../lib/localCatalog';
import { useHandle } from '../../lib/identity';
import { TimePicker } from '../bank/BankDialogs';
import { SAT_PACE } from '../analytics/studyPerformance';
import ChatAvatar from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import { selectQuestions } from '../study/engine/select';
import { DOMAINS, MATH, READING } from '../study/taxonomy';
import { createRoom } from './roomsStore';
import '../../styles/pages/drills.css';
import './rooms.css';

export const MODES = {
  independent: { label: 'Race the clock', about: 'Same questions, everyone on their own. Watch each other’s progress, compare at the end.' },
  together: { label: 'Solve it together', about: 'One question at a time with live cursors, shared highlighting and chat. Then reveal the answers.' },
};
const LEVELS = { all: null, Easy: ['Easy'], Medium: ['Medium'], Hard: ['Hard'] };

/** `chosen` are Question Bank ids picked elsewhere; `people` are connections to preselect. */
export default function CreateRoom({ chosen = null, people = [], defaults = {}, onClose, onCreated }) {
  const { connections } = useChat(), { handle, status: handleStatus } = useHandle();
  const [id] = useState(() => crypto.randomUUID()), [step, setStep] = useState(0), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), pressed = useRef(false);
  const [section, setSection] = useState(defaults.section ?? 'both'), [domains, setDomains] = useState(defaults.domains ?? []), [skill, setSkill] = useState('any'), [level, setLevel] = useState('all'), [count, setCount] = useState(10);
  const [mode, setMode] = useState('independent'), [timed, setTimed] = useState('timed'), [minutes, setMinutes] = useState(null), [name, setName] = useState(''), [invited, setInvited] = useState(people), [when, setWhen] = useState('');
  const available = DOMAINS.filter(domain => section === 'both' || domain.section === section), picked = available.filter(domain => domains.includes(domain.name));
  const skills = picked.length === 1 ? picked[0].skills : [];
  const questions = useMemo(() => {
    if (chosen) return chosen.slice(0, 30);
    const levels = LEVELS[level], objective = skill !== 'any' ? { type: 'skill', skill, levels } : { type: 'mixed', domains: (picked.length ? picked : available).map(domain => domain.name), levels };
    return selectQuestions({ objective, count, questions: getAllCatalogPreviews(), today: '2000-01-01', seed: id }).questions.map(question => question.id);
  }, [chosen, section, domains, skill, level, count, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const suggested = Math.max(1, Math.round(questions.length * (section === 'both' ? 83 : SAT_PACE[section] ?? 83) / 60)), limit = minutes ?? suggested;
  const topic = chosen ? `${questions.length} chosen questions` : skill !== 'any' ? skill : picked.length === 1 ? picked[0].name : section === 'both' ? picked.length ? `${picked.length} topics` : 'Both sections' : picked.length && picked.length < available.length ? `${section}, ${picked.length} topics` : section;
  const title = name.trim() || (chosen ? 'Chosen questions' : topic), scheduled = when ? new Date(when) : null, badTime = scheduled && (!Number.isFinite(+scheduled) || scheduled < Date.now() - 60000);
  const toggle = value => { setDomains(old => old.includes(value) ? old.filter(item => item !== value) : [...old, value]); setSkill('any'); };
  const create = async () => {
    if (pressed.current) return;
    pressed.current = true; setBusy(true); setProblem('');
    try { const room = await createRoom({ id, name: title.slice(0, 60), topic: topic.slice(0, 120), mode, questions, seconds: mode === 'independent' && timed === 'timed' ? limit * 60 : null, invite: invited, scheduledFor: scheduled?.toISOString() }); onCreated(room.id); }
    catch (error) { setProblem(error.message); } finally { pressed.current = false; setBusy(false); }
  };
  if (handleStatus === 'ready' && !handle) return <StepDialog title="Set up a room" onClose={onClose} action="Continue" actionDisabled note="Choose a username to continue"><div className="setup"><StepHeading description="The people you invite see this name. Your email and real name stay private.">First, choose a username</StepHeading><UsernameForm action="Save" autoFocus /></div></StepDialog>;

  return <StepDialog title="Set up a room" steps={[{ name: 'Questions', choice: `${questions.length} from ${topic}` }, { name: 'How you work', choice: MODES[mode].label }, { name: 'People' }]} step={step} onStep={next => { setStep(next); setProblem(''); }} busy={busy} onClose={onClose}
    action="Open the room" onAction={create} actionDisabled={!questions.length || badTime} nextDisabled={!questions.length || (step === 1 && mode === 'independent' && timed === 'timed' && !(limit >= 1 && limit <= 180))}>
    {step === 0 && <div className="drill-setup"><StepHeading description={chosen ? undefined : 'Everyone answers the same questions.'}>What will you work on?</StepHeading>
      {chosen ? <p className="ps-notice">{questions.length} questions from your Question Bank selection{chosen.length > 30 ? '. A room holds 30, so we kept the first 30' : ''}.</p> : <>
        <SegmentedControl label="Section" value={section} onChange={value => { setSection(value); setDomains([]); setSkill('any'); }} options={[{ value: 'both', label: 'Both' }, { value: READING, label: READING }, { value: MATH, label: MATH }]} />
        <fieldset><legend>Topics <span className="room-optional">Leave empty for all</span></legend><div className="topic-tiles">{available.map(domain => <label key={domain.name}><input type="checkbox" checked={domains.includes(domain.name)} onChange={() => toggle(domain.name)} /><i aria-hidden="true"><Check /></i><span>{domain.name}</span></label>)}</div></fieldset>
        {skills.length > 0 && <div className="drill-setup__row"><span>Skill</span><Select label="Skill" value={skill} onChange={setSkill} options={[{ value: 'any', label: 'Any skill' }, ...skills.map(value => ({ value, label: value }))]} /></div>}
        <div className="drill-setup__row"><span>Difficulty</span><SegmentedControl label="Difficulty" value={level} onChange={setLevel} options={[{ value: 'all', label: 'All' }, ...['Easy', 'Medium', 'Hard'].map(value => ({ value, label: value }))]} /></div>
        <div className="drill-setup__row"><span>Questions</span><Stepper label="Questions" value={count} onChange={setCount} max={30} /></div>
        <div className="drill-setup__counts" role="group" aria-label="Quick question counts">{[5, 10, 15, 20, 30].map(value => <button type="button" key={value} aria-pressed={count === value} onClick={() => setCount(value)}>{value}</button>)}</div>
        {questions.length < count && <p className="ps-notice">Only {questions.length} questions match.</p>}</>}</div>}
    {step === 1 && <div className="setup"><StepHeading>How do you want to work?</StepHeading>
      <fieldset className="setup-starts"><legend className="ps-sr">Way of working</legend>{Object.entries(MODES).map(([value, option]) => <label key={value}><input type="radio" name="room-mode" checked={mode === value} onChange={() => setMode(value)} /><i aria-hidden="true"><Check /></i><span><strong>{option.label}</strong><small>{option.about}</small></span></label>)}</fieldset>
      {mode === 'independent' ? <><div className="drill-setup__row"><SegmentedControl label="Timing" value={timed} onChange={setTimed} options={[{ value: 'timed', label: 'Time limit' }, { value: 'open', label: 'No limit' }]} /></div>
        {timed === 'timed' && <TimePicker value={limit} onChange={setMinutes} suggested={suggested} presets={[5, 15, 30]} />}
        <p className="ps-small">Others see how many questions you have answered, never your answers.</p></> : <p className="ps-small">Your answers go to your own history as shared work. They do not change your skill estimates, because you discussed them.</p>}</div>}
    {step === 2 && <div className="setup"><StepHeading description="Only the people you invite can find or open this room.">Who is joining?</StepHeading>
      {connections.length ? <fieldset className="room-people"><legend className="ps-sr">People to invite</legend>{connections.map(person => { const on = invited.includes(person.user_id); return <label key={person.user_id}><input type="checkbox" checked={on} disabled={!on && invited.length >= 5} onChange={() => setInvited(old => on ? old.filter(item => item !== person.user_id) : [...old, person.user_id])} /><ChatAvatar profile={person} size={34} /><span>{person.handle ? `@${person.handle}` : person.label}</span><i aria-hidden="true"><Check /></i></label>; })}</fieldset>
        : <div className="ps-notice"><span>You have no connections yet. You can make the room now and invite people after they accept your request in Messages.</span><Link className="ps-link" to={routes.messages}>Messages</Link></div>}
      {connections.length > 0 && <p className="ps-small">{invited.length} of 5 invited.</p>}
      <div className="room-extra"><Field label="Room name"><Input value={name} maxLength={60} placeholder={chosen ? 'Chosen questions' : topic} onChange={event => setName(event.target.value)} /></Field><Field label="Plan it for later" hint={badTime ? undefined : 'Optional'} error={badTime ? 'Choose a time in the future.' : undefined}><Input type="datetime-local" value={when} onChange={event => setWhen(event.target.value)} /></Field></div></div>}
    {problem && <p className="ps-notice ps-notice--error" role="alert">{problem}</p>}
  </StepDialog>;
}

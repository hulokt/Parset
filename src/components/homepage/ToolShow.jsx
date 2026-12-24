import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Checkbox } from '../ui/controls';
import { Bookmark, Check, X } from '../ui/publicIcons';
import { FocusText, Reveal } from './HomeEffects';
import '../quiz/questionTable.css';
import '../quiz/questionView.css';

/** Plays a short scene once when it comes into view, then rests on the finished picture. Pointing at the card plays it again. */
function useScene(steps, ms, delay = 0) {
  const ref = useRef(null);
  // The finished picture is what the prerendered page and calm visitors see. Everyone else starts from the first beat, before anything is drawn.
  const [beat, setBeat] = useState(steps - 1), [playing, setPlaying] = useState(false);
  useLayoutEffect(() => { if (typeof IntersectionObserver !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setBeat(0); }, []);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let timer;
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) return; observer.disconnect(); timer = setTimeout(() => setPlaying(true), delay); }, { threshold: .6 });
    observer.observe(ref.current);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, [delay]);
  useEffect(() => {
    if (!playing) return undefined;
    if (beat === steps - 1) { setPlaying(false); return undefined; }
    const timer = setTimeout(() => setBeat(beat + 1), ms);
    return () => clearTimeout(timer);
  }, [playing, beat, steps, ms]);
  const replay = event => { if (event.pointerType === 'mouse' && !playing && beat === steps - 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setBeat(0); setPlaying(true); } };
  return [ref, beat, replay];
}

const ROWS = [
  ['If 3x + 7 = 22, what is the value of 6x − 4?', 'Linear equations in one variable', 'Easy'],
  ['Which finding, if true, would most directly support the claim?', 'Command of Evidence', 'Hard'],
  ['What is the minimum value of f(x) = (x − 3)² − 4?', 'Nonlinear functions', 'Hard'],
  ['Which choice completes the text with the most logical transition?', 'Transitions', 'Medium'],
];
/** Picking questions in the Question Bank. */
function Practice({ beat }) {
  const picked = [1, 2, 3].slice(0, beat);
  return <div className="show-sheet show-bank">
    <div className="show-bank__bar"><strong>{picked.length} selected</strong><Button variant="primary" size="sm" disabled={!picked.length} tabIndex={-1} data-press={beat === 4 || undefined}>Start quiz</Button></div>
    <ul style={{ '--q-cols': '20px minmax(0, 1fr) auto' }}>{ROWS.map(([stem, skill, level], index) => <li key={stem} className="q-row" data-selected={picked.includes(index) || undefined}><Checkbox hideLabel label={stem} checked={picked.includes(index)} readOnly tabIndex={-1} /><div className="q-row__copy"><strong>{stem}</strong><p>{skill}</p></div><span className="difficulty" data-level={level}>{level}</span></li>)}</ul>
  </div>;
}

const CHOICES = ['similarly', 'therefore', 'instead', 'for example'];
/** A question laid out like the test: choose, check, then read why. */
function Understand({ beat }) {
  return <div className="show-sheet show-item">
    <div className="show-item__bar"><b>12</b><span><Bookmark />Mark for Review</span></div>
    <p>The result was surprising; <u />, the team ran the experiment again.</p>
    <ol>{CHOICES.map((choice, index) => { const state = index === 2 && beat ? beat > 1 ? 'missed' : 'chosen' : index === 1 && beat > 1 ? 'answer' : undefined; return <li key={choice} data-state={state}><i>{state === 'missed' ? <X /> : state === 'answer' ? <Check /> : 'ABCD'[index]}</i>{choice}</li>; })}</ol>
    <dl data-on={beat > 2 || undefined}><div><dt>Why B works</dt><dd>Running it again is a result of the surprise.</dd></div><div><dt>Why C does not</dt><dd>“Instead” would mean they did something else.</dd></div></dl>
  </div>;
}

/* One missed question, and each time it comes back. */
const LOOKS = [['Today', 'Missed it', 'missed'], ['In 2 days', 'Got it right', 'right'], ['In 6 days', 'Got it right', 'right'], ['In 14 days', 'Learned', 'done']];
function Review({ beat }) {
  return <div className="show-sheet show-recall">
    <p>What is the minimum value of <span><i>f</i>(<i>x</i>) = (<i>x</i> − 3)² − 4?</span></p>
    <ol>{LOOKS.map(([when, result, kind], index) => <li key={when} data-kind={kind} data-on={index <= beat || undefined}><i>{kind === 'missed' ? <X /> : <Check />}</i><span>{when}</span><b>{result}</b></li>)}</ol>
  </div>;
}

const TOPICS = [['Algebra', 58, 86], ['Transitions', 49, 77], ['Command of Evidence', 62, 71], ['Nonlinear functions', 34, 45]];
/** Where each topic was, and where it is now. */
function Analyze({ beat }) {
  return <div className="show-sheet show-shift"><p><span data-then />Four weeks ago<span />Now</p>
    <ul>{TOPICS.map(([name, then, now], index) => <li key={name} data-on={index < beat || undefined} style={{ '--then': `${then}%`, '--now': `${index < beat ? now : then}%` }}><div><strong>{name}</strong>{index === 3 && <small>Up next</small>}<b>{index < beat ? now : then}%</b></div><span><i /><i data-then /><i data-now /></span></li>)}</ul></div>;
}

/* May 3 to June 5, 2027: the last five weeks before a real SAT date. m = Math, r = Reading and Writing. */
const DAYS = [
  'm Algebra|r Transitions||m Circles|r Inferences|m Percentages|', 'r Boundaries|m Functions||r Evidence|m Triangles|t Practice test|', 'm Review|r Vocabulary||m Equations|r Structure|m Ratios|',
  'r Transitions|m Volume||r Inferences|m Functions|t Practice test|', 'm Review|r Review||m Mixed set||s SAT|',
].flatMap(week => week.split('|').slice(0, 7));
const dated = index => new Date(2027, 4, 3 + index);
/** The weeks before the test, filling up one by one. */
function Plan({ beat }) {
  return <div className="show-sheet show-month"><header><strong>May 2027</strong><span><i data-kind="m" />Math</span><span><i data-kind="r" />Reading and Writing</span></header>
    <ol className="show-month__names">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <li key={day}>{day}</li>)}</ol>
    <ol>{DAYS.slice(0, 34).map((entry, index) => { const kind = entry[0], day = dated(index); return <li key={index} data-kind={kind} data-on={Math.floor(index / 7) < beat || undefined}><b>{day.getDate() === 1 ? 'Jun 1' : day.getDate()}</b>{entry && <span>{entry.slice(2)}</span>}</li>; })}</ol></div>;
}

const TOOLS = [
  ['practice', 'Practice', 'Filter thousands of questions by skill and difficulty, pick the ones you want, and go.', Practice, 5, 700],
  ['understand', 'Understand', 'See why the right answer works and where yours went wrong.', Understand, 4, 1100],
  ['review', 'Review', 'A question you miss comes back after 2 days, then 6, then 14, until it sticks.', Review, 4, 1100],
  ['analyze', 'Analyze', 'Watch each topic move, and see which one to work on next.', Analyze, 5, 500],
  ['plan', 'Plan', 'Pick an SAT date and the time you have. Your sessions are laid out all the way to test day.', Plan, 6, 450],
];

function Tool({ name, title, text, Scene, steps, ms, order }) {
  const [ref, beat, replay] = useScene(steps, ms, order % 2 * 500);
  return <Reveal as="article" className="show-card" data-tool={name} onPointerEnter={replay}><div className="show-card__copy"><h3>{title}</h3><p>{text}</p></div><div className="show-card__scene" ref={ref} aria-hidden="true" inert=""><Scene beat={beat} /></div></Reveal>;
}

export default function ToolShow() {
  return <section className="home-section" id="study-loop" aria-labelledby="tools-title"><div className="home-wrap">
    <FocusText id="tools-title" text="Explore your SAT study tools" />
    <div className="show-grid">{TOOLS.map(([name, title, text, Scene, steps, ms], order) => <Tool key={name} {...{ name, title, text, Scene, steps, ms, order }} />)}</div>
  </div></section>;
}

import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, ChevronDown, Pause, Pencil, Play, Undo2, X } from '../ui/publicIcons';
import { clock } from '../charts/chartUtils';
import { FocusText } from './HomeEffects';

const QUESTIONS = [
  { section: 'Reading & Writing', passage: 'The campus library recently extended its opening hours, ______ students more time to study.', prompt: 'Which choice completes the text so that it conforms to the conventions of Standard English?', choices: ['giving', 'gives', 'gave', 'give'], answer: 'A', why: '“Giving” starts a participial phrase that describes the result of extending the library’s hours. The other choices would add a second verb without a subject or a conjunction.' },
  { section: 'Reading & Writing', passage: 'The new museum guide is very ______: in just two pages, it tells visitors everything they need to plan a visit.', prompt: 'Which choice completes the text with the most logical and precise word or phrase?', choices: ['confusing', 'concise', 'expensive', 'ancient'], answer: 'B', why: '“Concise” means giving a lot of information in few words, which matches a guide that covers everything in just two pages.' },
  { section: 'Reading & Writing', passage: 'Many desert plants store water in thick stems and lose very little of it through their leaves. ______ they can survive for months without rain.', prompt: 'Which choice completes the text with the most logical transition?', choices: ['For example,', 'As a result,', 'However,', 'Similarly,'], answer: 'B', why: 'Surviving without rain is a consequence of storing water and losing little of it, so the sentence needs a transition that shows a result.' },
];
const LETTERS = ['A', 'B', 'C', 'D'], EMPTY = { chosen: null, struck: [], checked: null, flagged: false, shown: false, marked: [] };

/** The app's own test screen, with three original questions. */
export default function PracticeExample() {
  const [at, setAt] = useState(0), [answers, setAnswers] = useState(() => QUESTIONS.map(() => EMPTY));
  const [seconds, setSeconds] = useState(0), [seen, setSeen] = useState(false), [paused, setPaused] = useState(false), [hidden, setHidden] = useState(false);
  const [crossing, setCrossing] = useState(false), [marking, setMarking] = useState(false), [list, setList] = useState(false);
  const screen = useRef(null), navigator = useRef(null);
  const question = QUESTIONS[at], state = answers[at], solved = state.checked === question.answer;
  const change = patch => setAnswers(all => all.map((item, index) => index === at ? { ...item, ...patch } : item));

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: .4 });
    observer.observe(screen.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || paused) return undefined;
    const timer = setInterval(() => setSeconds(value => value + 1), 1000);
    return () => clearInterval(timer);
  }, [seen, paused]);
  useEffect(() => {
    if (!list) return undefined;
    const close = event => { if (event.type === 'keydown' ? event.key === 'Escape' : !navigator.current.contains(event.target)) setList(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [list]);

  const go = index => { setAt(index); setList(false); };
  const strike = letter => change({ struck: state.struck.includes(letter) ? state.struck.filter(item => item !== letter) : [...state.struck, letter], ...(state.chosen === letter && { chosen: null, checked: null }) });
  const mark = event => {
    if (!marking) return;
    const picked = window.getSelection(), words = [...event.currentTarget.querySelectorAll('[data-word]')];
    const chosen = picked.isCollapsed ? [event.target.closest('[data-word]')].filter(Boolean) : words.filter(word => picked.containsNode(word, true));
    const ids = chosen.map(word => Number(word.dataset.word)), on = ids.some(id => !state.marked.includes(id));
    picked.removeAllRanges();
    if (ids.length) change({ marked: on ? [...new Set([...state.marked, ...ids])] : state.marked.filter(id => !ids.includes(id)) });
  };

  return <section className="home-section home-try" id="try-question" aria-labelledby="try-title"><div className="home-wrap">
    <FocusText id="try-title" text="Try an SAT-style question" />
    <form className="exam" ref={screen} onSubmit={event => { event.preventDefault(); if (state.chosen) change({ checked: state.chosen, shown: state.chosen === question.answer }); }}>
      <header className="exam__head">
        <div><h3>Practice quiz</h3><span>{question.section}</span></div>
        <div className="exam__timer"><span role="timer" aria-label="Time spent" data-hidden={hidden || undefined}>{clock(seconds)}</span>
          <div><button type="button" aria-label={paused ? 'Resume timer' : 'Pause timer'} onClick={() => setPaused(!paused)}>{paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</button><button type="button" aria-label={hidden ? 'Show timer' : 'Hide timer'} onClick={() => setHidden(!hidden)}>{hidden ? 'Show' : 'Hide'}</button></div></div>
        <div className="exam__tools">{question.passage && <button type="button" aria-pressed={marking} onClick={() => setMarking(!marking)}><Pencil aria-hidden="true" />Highlight</button>}</div>
      </header>
      <div className="exam__body" data-single={!question.passage || undefined} key={at}>
        {question.passage && <div className="exam__passage"><small>Passage</small><p data-marking={marking || undefined} onPointerUp={mark}>{question.passage.split(' ').map((word, index) => <span key={index} data-word={index} data-marked={state.marked.includes(index) || undefined}>{word === '______' ? <><span aria-hidden="true">______</span><span className="ps-sr">blank</span></> : word}{' '}</span>)}</p></div>}
        <div className="exam__question">
          <div className="exam__bar"><b>{at + 1}</b><button type="button" aria-pressed={state.flagged} onClick={() => change({ flagged: !state.flagged })}><Bookmark weight={state.flagged ? 'fill' : 'regular'} aria-hidden="true" />Mark for Review</button>
            <button type="button" className="exam__cross" aria-pressed={crossing} aria-label="Eliminate answers" title="Eliminate answers" onClick={() => setCrossing(!crossing)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m9 15 3-7 3 7m-5-2h4M3 17 21 7" /></svg></button></div>
          <fieldset disabled={solved}><legend>{question.prompt}</legend>{question.choices.map((text, index) => {
            const letter = LETTERS[index], result = state.checked === letter ? letter === question.answer ? 'correct' : 'incorrect' : undefined, out = state.struck.includes(letter);
            return <div className="exam__row" key={letter}><label data-state={result} data-out={out || undefined}>
              <input type="radio" className="ps-sr" name={`sample-${at}`} value={letter} checked={state.chosen === letter} onChange={() => change({ chosen: letter, checked: null, struck: state.struck.filter(item => item !== letter) })} />
              <i aria-hidden="true">{result === 'correct' ? <Check /> : result === 'incorrect' ? <X /> : letter}</i><span>{text}</span></label>
              {crossing && <button type="button" aria-pressed={out} aria-label={`${out ? 'Restore' : 'Eliminate'} option ${letter}`} onClick={() => strike(letter)}>{out ? <Undo2 aria-hidden="true" /> : <s aria-hidden="true">{letter}</s>}</button>}</div>;
          })}</fieldset>
          <div className="exam__check">{!solved && <button type="submit" className="exam__solid" disabled={!state.chosen || state.checked === state.chosen}>Check Answer</button>}{state.checked && !state.shown && <button type="button" onClick={() => change({ shown: true })}>Show explanation</button>}</div>
          <p className="ps-sr" role="status">{state.checked && (solved ? 'Correct' : 'Incorrect')}</p>
          {state.shown && <div className="exam__why"><h4>Explanation</h4><p>{question.why}</p></div>}
        </div>
      </div>
      <footer className="exam__foot"><span>Practice mode</span>
        <div ref={navigator}><button type="button" className="exam__solid" aria-expanded={list} aria-controls="exam-list" onClick={() => setList(!list)}>{at + 1} of {QUESTIONS.length}<ChevronDown aria-hidden="true" /></button>
          {list && <div id="exam-list">{answers.map((item, index) => <button type="button" key={index} aria-current={index === at ? 'step' : undefined} data-done={item.chosen ? '' : undefined} aria-label={`Question ${index + 1}${item.flagged ? ', marked for review' : ''}`} onClick={() => go(index)}>{index + 1}{item.flagged && <Bookmark weight="fill" aria-hidden="true" />}</button>)}</div>}</div>
        <div><button type="button" className="exam__quiet" disabled={at === 0} onClick={() => go(at - 1)}>Previous</button><button type="button" className="exam__solid" disabled={at === QUESTIONS.length - 1} onClick={() => go(at + 1)}>Next</button></div>
      </footer>
    </form>
  </div></section>;
}

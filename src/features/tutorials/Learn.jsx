// Tutorials: one page with the video, the whole library beside it, and the transcript. Choosing a tutorial changes the video and the address, and nothing else moves.
// It serves visitors (/tutorials) and students inside the app (/learn).
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { useInBrowser } from '../../app/prerendered';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Search, X } from '../../components/ui/publicIcons';
import { CATEGORIES, TUTORIALS, after, before, clock, file, place, search, spoken, toWatch, tutorial } from './catalog';
import Player from './Player';
import { LibraryIcon } from './playerIcons';
import { DONE, resumeAt, useWatched } from './progress';
import transcripts from './transcripts.js';
import './tutorials.css';

const PANEL = 'parset:tutorials-library', PLAY = { play: true };
const panelHidden = () => { try { return localStorage.getItem(PANEL) === 'hidden'; } catch { return false; } };
const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
/** Scrolls inside a list, and never the page around it. */
const reveal = (box, row, behavior) => { const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top; if (top < 40 || top + row.offsetHeight > box.clientHeight - 24) box.scrollTo({ top: Math.max(0, box.scrollTop + top - box.clientHeight / 3), behavior }); };

/** The tutorial an address without a name stands for. Each visit in the history keeps its own, so Back returns to the video that was there. */
function useShown(id, watched, begun) {
  const { key } = useLocation(), memory = useRef({ last: null, at: {} }), kept = memory.current;
  if (id) { kept.last = id; return tutorial(id); }
  const visit = kept.at[key] ??= kept.last ? { id: kept.last } : { open: true };
  if (visit.open && (!visit.id || !begun.current)) visit.id = toWatch(watched).id;
  kept.last = visit.id;
  return tutorial(visit.id);
}

function Picture({ item, watched }) {
  const part = watched[item.id] === DONE ? 0 : resumeAt(watched, item) / item.seconds;
  return <span className="tut-picture"><img src={file(item, 'jpg')} alt="" width="1280" height="720" loading="lazy" decoding="async" /><span className="tut-picture__time" aria-hidden="true">{clock(item.seconds)}</span>{part > 0 && <i style={{ width: `${100 * part}%` }} aria-hidden="true" />}</span>;
}

function Row({ item, base, watched, current }) {
  const seen = watched[item.id] === DONE, rest = resumeAt(watched, item), said = current ? 'Now showing' : seen ? 'Watched' : rest ? `Continue at ${clock(rest)}` : '';
  return <li><Link className="tut-row" to={`${base}/${item.id}`} state={PLAY} aria-current={current ? 'true' : undefined} aria-label={`${item.title}, ${spoken(item.seconds)}${said ? `, ${said}` : ''}`}><Picture item={item} watched={watched} />
    <span className="tut-row__text"><span>{item.title}</span>{said && <small data-done={(seen && !current) || undefined}>{seen && !current && <Check aria-hidden="true" />}{said}</small>}</span></Link></li>;
}

function Library({ base, item, watched }) {
  const [query, setQuery] = useState(''), [closed, setClosed] = useState([]), box = useRef(null), finding = Boolean(query.trim()), found = search(query, '', transcripts);
  useEffect(() => { setClosed(list => list.filter(name => name !== item.category)); const row = box.current.querySelector('[aria-current]'); if (row && box.current.scrollHeight > box.current.clientHeight) reveal(box.current, row, 'auto'); }, [item.id, item.category]);
  return <>
    <label className="tut-search"><Search aria-hidden="true" /><span className="ps-sr">Search tutorials</span><input type="search" value={query} placeholder="Search tutorials" onChange={event => setQuery(event.target.value)} />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X aria-hidden="true" /></button>}</label>
    <p className="ps-sr" role="status">{finding ? `${found.length} ${found.length === 1 ? 'tutorial' : 'tutorials'}` : ''}</p>
    <div className="tut-list" ref={box}>
      {CATEGORIES.map(name => { const all = TUTORIALS.filter(other => other.category === name), items = finding ? found.filter(other => other.category === name) : all, open = finding || !closed.includes(name); return items.length > 0 && <section key={name} aria-label={name}>
        <h3><button type="button" aria-expanded={open} onClick={() => setClosed(open ? [...closed, name] : closed.filter(other => other !== name))} disabled={finding}><span>{name}</span><small>{finding ? items.length : `${all.filter(other => watched[other.id] === DONE).length} of ${all.length} watched`}</small>{!finding && <ChevronDown aria-hidden="true" />}</button></h3>
        {open && <ul>{items.map(other => <Row key={other.id} item={other} base={base} watched={watched} current={other.id === item.id} />)}</ul>}</section>; })}
      {!found.length && <div className="tut-none"><p>No tutorial matches “{query.trim()}”.</p><button type="button" onClick={() => setQuery('')}>Show all tutorials</button></div>}
    </div></>;
}

/** What is said, under its chapters. Choosing a line plays from there. The list follows the video, except while someone is reading ahead in it. */
function Transcript({ item, time, onPick }) {
  const box = useRef(null), reading = useRef(0), lines = transcripts[item.id] ?? [], now = time > .5 ? lines.findLastIndex(([at]) => time >= at - .2) : -1, chapters = item.chapters.length > 1 ? item.chapters : [{ at: 0 }];
  const touch = () => { reading.current = Date.now(); };
  useEffect(() => { box.current.scrollTop = 0; reading.current = 0; }, [item.id]);
  useEffect(() => { const row = box.current.querySelector('[data-line][aria-current]'); if (row && Date.now() - reading.current > 5000) reveal(box.current, row, smooth()); }, [now]);
  const start = index => index ? chapters[index].at - .3 : -1;
  return <div ref={box} className="tut-lines" tabIndex={0} role="group" aria-label="Transcript" onWheel={touch} onTouchMove={touch}>{chapters.map((chapter, index) => <section key={chapter.at}>
    {chapter.title && <h3><button type="button" className="tut-chapter" aria-current={time > .5 && time >= start(index) && (index === chapters.length - 1 || time < start(index + 1)) ? 'true' : undefined} onClick={() => onPick(chapter.at)}><time>{clock(chapter.at)}</time>{chapter.title}</button></h3>}
    <ol>{lines.map(([at, text], line) => at >= start(index) && (index === chapters.length - 1 || at < start(index + 1)) && <li key={at}><button type="button" data-line aria-current={line === now ? 'true' : undefined} onClick={() => onPick(at)}><time>{clock(at)}</time><span>{text}</span></button></li>)}</ol></section>)}</div>;
}

function Around({ item, base, watched, finish, action: Action }) {
  const last = before(item.id), next = after(item.id), missed = TUTORIALS.filter(other => other.id !== item.id && watched[other.id] !== DONE);
  return <nav className="tut-around" aria-label="Previous and next tutorial">
    {last ? <Link className="tut-back" to={`${base}/${last.id}`} state={PLAY} aria-label={`Previous: ${last.title}`}><ArrowLeft aria-hidden="true" />Previous</Link> : <span />}
    {next ? <Link className="tut-next" to={`${base}/${next.id}`} state={PLAY} aria-label={`Up next: ${next.title}, ${spoken(next.seconds)}`}><Picture item={next} watched={watched} /><span><small>Up next{next.category !== item.category && ` in ${next.category}`}</small><strong>{next.title}</strong></span><ArrowRight aria-hidden="true" /></Link>
      : <div className="tut-end"><p><strong>This is the last tutorial.</strong> {missed.length ? `You have not watched ${missed.length === 1 ? 'one of the others' : `${missed.length} of the others`} yet.` : 'You have watched all of them.'}</p>{missed.length ? <Link to={`${base}/${missed[0].id}`} state={PLAY}>Watch {missed[0].title}</Link> : <Action to={finish.to}>{finish.label}</Action>}</div>}
  </nav>;
}

export default function Learn({ id, base, start = 0, finish, action: Action = Link }) {
  const watched = useWatched(), begun = useRef(false), item = useShown(id, watched, begun), control = useRef(null), top = useRef(null), shown = useRef(item.id);
  const { state } = useLocation(), arrived = useNavigationType(), [clockAt, setTime] = useState({ id: item.id, at: 0 }), [chosen, setChosen] = useState(null), [tab, setTab] = useState(id ? 'said' : 'library');
  const time = clockAt.id === item.id ? clockAt.at : 0, next = after(item.id), inBrowser = useInBrowser(), list = chosen ?? !(inBrowser && panelHidden()), Title = id ? 'h1' : 'h2', pick = at => control.current.seek(at);
  useEffect(() => { if (start > 0) control.current?.seek(start); }, [item.id, start]);
  // A new choice made far down the page brings the video back into view. If it is already there, nothing moves.
  useEffect(() => { if (shown.current === item.id) return; shown.current = item.id; const box = top.current.getBoundingClientRect(); if (box.top < 0 || box.top > innerHeight / 2) top.current.scrollIntoView({ block: 'start', behavior: smooth() }); }, [item.id]);
  const flip = () => { setChosen(!list); try { localStorage.setItem(PANEL, list ? 'hidden' : 'shown'); } catch { /* storage may be blocked */ } };
  return <div className="tut"><div className="tut-page" data-list={list ? 'shown' : 'hidden'} data-tab={tab}>
    <header className="tut-head">{id ? <Link to={base} className="tut-head__name">Tutorials</Link> : <h1 className="tut-head__name">Tutorials</h1>}<span>{place(item.id) + 1} of {TUTORIALS.length}</span>
      <button type="button" className="tut-toggle" aria-expanded={list} aria-controls="tut-library" onClick={flip}><LibraryIcon aria-hidden="true" />{list ? 'Hide library' : 'Show library'}</button></header>
    <div className="tut-video" ref={top}><Player item={item} control={control} autoStart={Boolean(state?.play) && arrived === 'PUSH' && !start} next={next && { title: next.title, to: `${base}/${next.id}`, state: PLAY }} onTime={at => { begun.current = true; setTime({ id: item.id, at }); }} /></div>
    <section className="tut-about" aria-labelledby="tut-title"><div className="tut-about__text"><Title id="tut-title">{item.title}</Title><p>{item.description}</p></div><Action className="tut-button" to={item.page}>{item.open}<ArrowRight aria-hidden="true" /></Action>
      <Around item={item} base={base} watched={watched} finish={finish} action={Action} /></section>
    <div className="tut-tabs" role="group" aria-label="Show">{[['library', 'All tutorials'], ['said', 'Transcript']].map(([name, label]) => <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}>{label}</button>)}</div>
    <aside className="tut-library" id="tut-library" aria-labelledby="tut-library-name"><h2 id="tut-library-name" className="ps-sr">All tutorials</h2><Library base={base} item={item} watched={watched} /></aside>
    <section className="tut-said" aria-labelledby="tut-said"><h2 id="tut-said">Transcript</h2><Transcript item={item} time={time} onPick={pick} /></section>
  </div></div>;
}

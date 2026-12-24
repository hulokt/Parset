// A session in progress. This is the quiz page, with other people in it: same header, same question, same tools.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import ImageModal from '../../components/common/ImageModal';
import VideoExplanationControl from '../../components/common/VideoExplanationControl';
import { RoomCall } from '../calls/CallStrip';
import { AnnotatePopover, clampPassageSplit, cleanAnswerChoice, EliminateButton, EXAM_CONTENT_CSS, moveQuestionGridFocus, QuestionToolbar, readStoredPassageSplitPercent, savePassageSplit } from '../../components/quiz/examParts';
import { MathCalculatorModal, MathReferenceModal } from '../../components/quiz/MathQuizTools';
import SprDirectionsPanel from '../../components/quiz/SprDirectionsPanel';
import { AnswerOption } from '../../components/quiz/StudyUi';
import { Button, Skeleton } from '../../components/ui/controls';
import { BookOpen, Bookmark, Calculator, ChevronDown, EllipsisVertical, HandRaise, Link2, LogOut, MessageCircle, Pause, Pencil, Play, Settings, Smile, Users, X } from '../../components/ui/icons';
import { Dialog } from '../../components/ui/overlays';
import { getCatalogPreview } from '../../lib/localCatalog';
import { getPassageHtmlForQuestion, getPromptHtmlForQuestion, isMathSection, shouldShowPassagePanel, shouldShowSprDirectionsPanel } from '../../lib/mathQuestionContent';
import { resolveMcqCorrectLetter } from '../../lib/quiz/mcqAnswerMapping';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';
import { isSprQuestion } from '../../lib/sprAnswerGrading';
import { toYoutubeWatchUrl } from '../../lib/youtubeUrl';
import ChatAvatar from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import { colorOf, REACTIONS } from './live';
import AnswerTags from './AnswerTags';
import { MeetingDialog, MeetingLink } from './Meeting';
import { selectionWithin, wrapMark } from './marks';
import { nameOf } from './RoomPeople';
import { Typed } from './RoomQuestion';
import RoomSettings from './Settings';
import Side, { Dock, toolsOf, useSideWidth } from './Side';
import './stage.css';

const clock = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const DOCKED = '(min-width: 900px)', ROOMY = 720, BLANK = { crossed: [], marks: [] };
const useMedia = query => { const [on, setOn] = useState(() => window.matchMedia(query).matches); useEffect(() => { const media = window.matchMedia(query), change = () => setOn(media.matches); change(); media.addEventListener('change', change); return () => media.removeEventListener('change', change); }, [query]); return on; };

/** The timer in the middle of the quiz header. Counts down to a moment on the server's clock, or up from the start. */
function Timer({ room, questionEnds, serverNow, onZero, onPause }) {
  const [, tick] = useState(0), [hidden, setHidden] = useState(false), told = useRef(null), stopped = room.paused_at ? new Date(room.paused_at).getTime() : null;
  useEffect(() => { if (stopped) return undefined; const timer = setInterval(() => tick(value => value + 1), 500); return () => clearInterval(timer); }, [stopped]);
  const until = questionEnds ?? (room.deadline ? new Date(room.deadline).getTime() : null), now = stopped ?? serverNow();
  const seconds = until ? Math.max(0, Math.ceil((until - now) / 1000)) : Math.max(0, Math.floor((now - new Date(room.started_at).getTime()) / 1000));
  useEffect(() => { if (!until || seconds > 0 || told.current === until) return; told.current = until; setTimeout(onZero, 700); }, [until, seconds, onZero]);
  return <div className="quiz-timer-block" data-hidden={hidden}>
    <span className="quiz-timer-label">{stopped ? 'Paused' : questionEnds ? 'This question' : until ? 'Remaining' : 'Elapsed'}</span>
    <span className="quiz-timer-value" role="timer" data-urgent={Boolean(until) && seconds <= (questionEnds ? 10 : 60)}>{clock(seconds)}</span>
    <div className="quiz-timer-controls">
      {room.is_host && <button type="button" className="quiz-timer-icon-btn" aria-label={stopped ? 'Resume for everyone' : 'Pause for everyone'} onClick={onPause}>{stopped ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}</button>}
      <button type="button" className="quiz-timer-toggle app-btn-ghost" aria-label={hidden ? 'Show timer' : 'Hide timer'} onClick={() => setHidden(!hidden)}>{hidden ? 'Show' : 'Hide'}</button>
    </div></div>;
}

/** Question text with everyone's highlights in it. It is only rebuilt when a highlight changes, so a selection is not lost. */
function Marked({ html, marks, spot, ...props }) {
  const root = useRef(null), key = JSON.stringify(marks);
  useLayoutEffect(() => { root.current.innerHTML = html; for (const { mark, by } of JSON.parse(key)) wrapMark(root.current, mark.slice(1), by); }, [html, key]);
  return <div ref={root} data-spot={spot} data-mark={spot} {...props} />;
}

/** Other people's pointers, placed against the same part of the question they are on, wherever it is on this screen. */
function Cursors({ board, cursors, members, at }) {
  const [places, setPlaces] = useState([]);
  useEffect(() => { // Not a layout effect: this sits inside the board, whose ref is only set after its children's layout effects.
    const root = board.current;
    const place = () => {
      const base = root.getBoundingClientRect();
      setPlaces(Object.entries(cursors).filter(([, cursor]) => cursor.q === at).map(([id, cursor]) => {
        const spot = cursor.spot === 'board' ? root : root.querySelector(`[data-spot="${cursor.spot}"]`);
        if (!spot) return null;
        const box = spot.getBoundingClientRect();
        return { id, left: box.left - base.left + cursor.x * box.width, top: box.top - base.top + cursor.y * box.height };
      }).filter(Boolean));
    };
    place();
    window.addEventListener('resize', place); root.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); root.removeEventListener('scroll', place, true); };
  }, [board, cursors, at]);
  return <div className="room-cursors" aria-hidden="true">{places.map(place => { const person = members.find(item => item.user_id === place.id); return person && <span key={place.id} style={{ transform: `translate(${place.left}px, ${place.top}px)`, '--who': colorOf(members, place.id) }}><svg viewBox="0 0 16 18" width="16" height="18"><path d="M1 1l13 7.4-5.6 1.4L5.6 16z" /></svg><b>{nameOf(person)}</b></span>; })}</div>;
}

/** Closes a small menu on Escape or a press outside it. */
function useDismiss(open, anchor, close) {
  const act = useRef(close); act.current = close;
  useEffect(() => {
    if (!open) return undefined;
    const press = event => { if (!anchor.current?.contains(event.target)) act.current(); }, key = event => { if (event.key === 'Escape') { act.current(); anchor.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', press); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key); };
  }, [open, anchor]);
}

export default function Stage({ room, run, busy, answer, unsent, questions, serverNow, load, problem, notice, setNotice, onLeave, session }) {
  const together = room.mode === 'together', { live, calls, settings, changeSettings, host } = session, { connections } = useChat(), { share } = live, { voice } = calls;
  const docked = useMedia(DOCKED), body = useRef(null), [roomy, setRoomy] = useState(() => window.innerWidth >= 1100), [sideWidth, setSideWidth] = useSideWidth(body);

  // Where we are. In a shared session anyone may look back at earlier questions without moving the group.
  const [picked, setPicked] = useState(() => Math.max(0, room.question_ids.findIndex((_, index) => !room.answers[index]))), [view, setView] = useState(null);
  useEffect(() => { setView(null); }, [room.position]);
  const at = together ? view ?? room.position : picked, current = !together || at === room.position, id = room.question_ids[at], detail = questions.details.get(id);
  const question = useMemo(() => detail && { ...getCatalogPreview(id), ...detail }, [detail, id]);
  const spr = question ? isSprQuestion(question) : false, math = isMathSection(question?.section ?? getCatalogPreview(id)?.section);
  const revealed = together && (at < room.position || room.revealed), paused = Boolean(room.paused_at), chosen = unsent.get(at) ?? room.answers[at]?.answer ?? null;
  const given = index => unsent.get(index) ?? room.answers[index]?.answer, done = room.question_ids.filter((_, index) => given(index)).length, last = at === room.questions - 1;

  // My own work on each question.
  const [work, setWork] = useState({}), mine = work[at] ?? BLANK, change = patch => setWork(old => ({ ...old, [at]: { ...(old[at] ?? BLANK), ...patch } }));
  const [flags, setFlags] = useState(new Set()), [eliminating, setEliminating] = useState(false), [typing, setTyping] = useState(false), [hand, setHand] = useState(false);
  const [line, setLine] = useState(null), [meeting, setMeeting] = useState(false), [wideBoard, setWideBoard] = useState(false), [open, setOpen] = useState(null), [tool, setTool] = useState(null), [setup, setSetup] = useState(false), [asking, setAsking] = useState(false), [image, setImage] = useState(null);
  const [wantedTab, setTab] = useState(() => together && window.innerWidth >= 1280 ? 'chat' : null), tools = toolsOf(room, settings), tab = tools.includes(wantedTab) ? wantedTab : null, seen = useRef(room.notes.length);
  const closeSide = useCallback(() => setTab(null), []), chatOpen = tab === 'chat'; if (chatOpen) seen.current = room.notes.length;
  const unread = chatOpen ? 0 : room.notes.slice(seen.current).filter(note => note.user_id !== room.me).length;
  const toggle = name => setOpen(old => old === name ? null : name), more = useRef(null), react = useRef(null), navigator = useRef(null), pen = useRef(null);
  useDismiss(open === 'more', more, () => setOpen(null)); useDismiss(open === 'react', react, () => setOpen(null)); useDismiss(open === 'questions', navigator, () => setOpen(null));

  // Who else is here, and what they are showing on this question.
  const person = userId => room.members.find(item => item.user_id === userId) ?? {}, tint = userId => colorOf(room.members, userId);
  const here = room.members.filter(item => item.status === 'joined' && (item.online || item.user_id === room.me)), waiting = here.filter(item => item.user_id === room.me ? !given(room.position) : !item.answered);
  const peers = together ? Object.entries(live.peers).filter(([, peer]) => peer.q === at) : [];
  const showPick = together && (revealed || settings.picks === 'live' || (settings.picks === 'after' && !waiting.length));
  const theirs = showPick ? peers.filter(([, peer]) => peer.pick) : [], theirMarks = settings.marking ? peers : [];

  const [endsAt, setEndsAt] = useState(null);
  useEffect(() => { // The host keeps the time for each question, and reveals when it runs out.
    if (!room.is_host || !together) return;
    const next = settings.seconds && !room.revealed && !room.paused_at ? serverNow() + settings.seconds * 1000 : null;
    setEndsAt(next); share({ endsAt: next });
  }, [room.is_host, together, settings.seconds, room.position, room.revealed, room.paused_at, serverNow, share]);
  useEffect(() => { if (together) share({ q: at, pick: showPick ? chosen : null, crossed: settings.marking && eliminating ? mine.crossed : [], marks: settings.marking ? mine.marks : [], line, typing, hand }); }, [share, together, at, showPick, chosen, settings.marking, eliminating, mine, line, typing, hand]);
  useEffect(() => { setHand(false); }, [room.position]);

  const reveal = () => run('reveal', { position: room.position, anyway: true }), revealNow = useRef(reveal); revealNow.current = reveal;
  const picks = `${chosen}|${theirs.map(([userId, peer]) => userId + peer.pick).join()}`, ready = room.is_host && together && settings.auto && !room.revealed && !paused && !waiting.length;
  useEffect(() => { if (!ready) return undefined; const timer = setTimeout(() => revealNow.current(), 3000); return () => clearTimeout(timer); }, [ready, picks, room.position]);

  // Highlighting works as it does on the quiz page: choose a color, then select words.
  const [marker, setMarker] = useState('yellow'), board = useRef(null), marking = open === 'mark', add = useRef(null);
  add.current = () => {
    for (const name of ['passage', 'stem']) {
      const range = selectionWithin(board.current?.querySelector(`[data-mark="${name}"]`));
      if (range) { change({ marks: [...mine.marks, [name, ...range, marker]].slice(-60) }); window.getSelection().removeAllRanges(); return; }
    }
  };
  useEffect(() => {
    if (!marking) return undefined;
    const end = () => requestAnimationFrame(() => add.current()), press = event => { if (!pen.current?.contains(event.target) && !event.target.closest?.('[data-mark]')) setOpen(null); };
    document.addEventListener('mouseup', end); document.addEventListener('touchend', end, { passive: true }); document.addEventListener('pointerdown', press);
    return () => { document.removeEventListener('mouseup', end); document.removeEventListener('touchend', end); document.removeEventListener('pointerdown', press); };
  }, [marking]);
  const marksOn = name => [...mine.marks.filter(mark => mark[0] === name).map(mark => ({ mark })), ...theirMarks.flatMap(([userId, peer]) => peer.marks.filter(mark => mark[0] === name).map(mark => ({ mark, by: { name: nameOf(person(userId)), color: tint(userId) } })))];

  const track = event => {
    if (!together || !settings.cursors || event.pointerType === 'touch') return;
    const spot = event.target.closest('[data-spot]') ?? board.current, box = spot.getBoundingClientRect();
    live.point({ q: at, spot: spot === board.current ? 'board' : spot.dataset.spot, x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
  };

  const locked = paused || revealed || !current, select = value => { if (!locked) void answer(at, value); };
  const options = question ? question.options || Object.values(question.answerChoices || {}) : [], right = revealed && question ? resolveMcqCorrectLetter(question) : null, correct = room.answers[at]?.correct;
  const go = index => { if (together) setView(index === room.position ? null : index); else setPicked(index); setOpen(null); };
  useEffect(() => { board.current?.querySelectorAll('[data-exam-scroll]').forEach(pane => pane.scrollTo({ top: 0 })); }, [at]);
  useEffect(() => {
    const key = event => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || document.querySelector('[role="dialog"], dialog[open]') || event.target.closest?.('input, textarea, select, [contenteditable], [role="textbox"], iframe')) return;
      if (/^[1-4]$/.test(event.key) && !spr && options[event.key - 1] && !(eliminating && mine.crossed.includes('ABCD'[event.key - 1]))) { event.preventDefault(); select('ABCD'[event.key - 1]); }
    };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  });

  // The question decides its own layout by the width it really has, so a narrow window or an open panel never squeezes two columns.
  useEffect(() => { const watch = new ResizeObserver(([entry]) => setRoomy(entry.contentRect.width >= ROOMY)); watch.observe(board.current); return () => watch.disconnect(); }, []);
  // A screen that starts being shared opens beside the question when there is room for it.
  const sharer = calls.room?.sharer ?? null, watching = calls.room?.mine; useEffect(() => { if (together && sharer && watching && window.innerWidth >= 1100) setTab('screen'); }, [together, sharer, watching]);

  // The split between the passage and the question.
  const [split, setSplit] = useState(readStoredPassageSplitPercent), [dragging, setDragging] = useState(false), area = useRef(null);
  const drag = event => { if (!dragging) return; const box = area.current.getBoundingClientRect(), next = clampPassageSplit(100 * (event.clientX - box.left) / box.width, box.width); setSplit(next); savePassageSplit(next); };

  const passage = question && shouldShowPassagePanel(question), directions = question && shouldShowSprDirectionsPanel(question), passageHtml = passage ? sanitizeQuestionHtml(getPassageHtmlForQuestion(question) || '') : '', stemHtml = question ? sanitizeQuestionHtml(getPromptHtmlForQuestion(question) || '') : '';
  const picksOn = letter => theirs.filter(([, peer]) => peer.pick === letter), crossesOn = letter => revealed ? [] : theirMarks.filter(([, peer]) => peer.crossed.includes(letter));
  const video = question && toYoutubeWatchUrl(question.explanationVideoUrl), groupPicks = current && room.picks ? Object.entries(room.picks).sort(([a], [b]) => a.localeCompare(b)) : [];

  const passagePart = passage && <div className={marking ? 'quiz-passage-annotate-active' : ''}>
    {question.passageImage && <img src={question.passageImage} alt="Passage" className="max-h-80 rounded shadow border mb-2 mx-auto w-full object-contain cursor-pointer" onClick={() => setImage(question.passageImage)} />}
    {passageHtml && <Marked key={`passage-${id}`} spot="passage" html={passageHtml} marks={marksOn('passage')} className={`quiz-passage-text quiz-content-text text-base leading-relaxed${marking ? ' quiz-passage-annotate-active' : ''}`} />}</div>;

  const questionPart = question && <>
    {stemHtml && <div className="flex-shrink-0 mb-4 mt-4"><Marked key={`stem-${id}`} spot="stem" html={stemHtml} marks={marksOn('stem')} className={`quiz-content-text text-base${math && !spr ? ' quiz-math-mcq-prompt' : ''}`} /></div>}
    <div className="exam-answers">
      {spr ? <div className="exam-spr" data-spot="typed">
        <Typed key={`${at}-${revealed}`} id={`room-spr-${at}`} value={chosen} onAnswer={select} disabled={locked} feedback={revealed ? correct ? 'correct' : 'revealed' : null} />
        {revealed && <p role="status" data-feedback={correct ? 'correct' : 'revealed'}>{correct ? 'Correct!' : `Correct answer: ${question.correctAnswer ?? 'See the explanation.'}`}</p>}
        {theirs.length > 0 && <ul className="room-typed">{theirs.map(([userId, peer]) => <li key={userId}><b style={{ '--who': tint(userId) }}>{nameOf(person(userId))}</b><span>{peer.pick}</span></li>)}</ul>}
      </div> : options.map((option, index) => {
        const letter = String.fromCharCode(65 + index), selected = chosen === letter, out = eliminating && mine.crossed.includes(letter), good = revealed && letter === right, bad = revealed && selected && !good;
        const about = ([userId]) => ({ id: userId, name: nameOf(person(userId)), color: tint(userId), profile: { label: person(userId).handle, ...connections.find(item => item.user_id === userId), user_id: userId } });
        return <div className="exam-answer-row" key={letter} data-spot={`choice-${letter}`}>
          <div className="room-answer"><AnswerOption letter={letter} content={cleanAnswerChoice(option)} selected={selected} className={`${good ? 'correct-answer' : bad ? 'incorrect-answer' : selected ? 'selected' : ''}${out && !selected && !revealed ? ' eliminated' : ''}`}
            disabled={locked || (out && !selected)} onSelect={() => select(letter)} feedback={good ? selected ? 'Your answer, correct' : 'Correct answer' : bad ? 'Your answer, incorrect' : undefined} /><AnswerTags people={picksOn(letter).map(about)} crossed={crossesOn(letter).map(about)} revealed={revealed} /></div>
          {eliminating && !revealed && <EliminateButton letter={letter} eliminated={out} disabled={selected && !out} onToggle={() => change({ crossed: out ? mine.crossed.filter(item => item !== letter) : [...mine.crossed, letter] })} />}
        </div>; })}
      {revealed && <p className="room-verdict" role="status"><strong data-good={correct || undefined}>{!chosen ? 'You did not answer this one.' : correct ? 'You got it right.' : 'Not this time.'}</strong>{groupPicks.length > 0 && ` ${groupPicks.map(([choice, count]) => `${count} chose ${choice}`).join(', ')}.`}</p>}
      {revealed && (question.explanation || question.explanationImage || video) && <section className="quiz-explanation-panel"><h2 className="quiz-explanation-panel__title">Explanation</h2>
        {question.explanationImage && <img src={question.explanationImage} alt="Explanation diagram" />}
        {question.explanation && <div className="quiz-content-text" dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(question.explanation) }} />}
        {video && <VideoExplanationControl explanationVideoUrl={question.explanationVideoUrl} />}</section>}
    </div></>;

  const toolbar = <QuestionToolbar number={at + 1} flagged={flags.has(id)} onFlag={() => setFlags(old => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; })} canEliminate={!spr} eliminating={eliminating} onEliminating={() => setEliminating(!eliminating)} />;
  const loading = questions.failed ? <div className="room-loading"><p>This question did not load. Check your connection.</p><Button onClick={questions.retry}>Try again</Button></div> : <div className="room-loading" role="status"><span className="ps-sr">Loading question</span>{[100, 94, 97, 60].map(width => <Skeleton key={width} width={`${width}%`} />)}</div>;
  const status = !together ? unsent.size ? 'Saving' : `${done} of ${room.questions} answered` : !current ? 'Looking back. The others are on another question.' : room.revealed ? room.is_host ? 'Talk it over, then move on.' : 'The host moves everyone on.' : ready ? 'Everyone has picked. Revealing the answer.' : waiting.length ? `${here.length - waiting.length} of ${here.length} have picked` : 'Everyone has picked.';
  const mathTools = [['calculator', 'Calculator', Calculator], ['reference', 'Reference', BookOpen]];
  const badges = { chat: unread ? { count: unread, words: `${unread} new` } : null, screen: sharer && tab !== 'screen' ? { words: `${nameOf(person(sharer))} is sharing` } : null };

  return <div className={`quiz-page-container study-surface study-quiz room-exam flex flex-col overflow-hidden${marking ? ' quiz-page-container--annotate' : ''}`} data-math={math || undefined} style={{ background: 'var(--paper)', color: 'var(--ink)' }}>
    <style>{EXAM_CONTENT_CSS}</style>
    <header className="quiz-main-header"><div className="quiz-main-header__row">
      <div className="quiz-main-header__title"><h1>{room.name}</h1>{question?.section && <span className="study-quiz-section">{question.section}</span>}
        <details className="study-directions"><summary>Directions</summary><div>{together ? 'Pick an answer whenever you like. You can change it until the host reveals the answer.' : 'Answer on your own. You can go back to any question until you finish or time runs out.'}</div></details></div>
      <div className="quiz-main-header__timer"><Timer room={room} questionEnds={together && !room.revealed && !paused ? room.is_host ? endsAt : live.peers[host]?.endsAt : null} serverNow={serverNow} onZero={together && room.is_host ? reveal : load} onPause={() => run(paused ? 'resume' : 'pause')} /></div>
      <div className="study-testing-tools">{together && <RoomCall roomId={room.id} />}
        {math && mathTools.map(([key, label, Icon]) => <button type="button" key={key} aria-pressed={tool === key} aria-label={label} title={label} onClick={() => setTool(tool === key ? null : key)}><Icon size={18} aria-hidden="true" /><span>{label}</span></button>)}
        <div className="exam-tool-anchor" ref={pen}><button type="button" aria-pressed={marking} aria-expanded={marking} aria-label="Highlight" title="Highlight" onClick={() => toggle('mark')}><Pencil size={17} aria-hidden="true" /><span>Highlight</span></button>
          {marking && <AnnotatePopover color={marker} onColor={setMarker} onClear={() => change({ marks: [] })} />}</div>
        {together && <>
          <div className="exam-tool-anchor" ref={react}><button type="button" aria-expanded={open === 'react'} aria-label="Reactions" title="Reactions" onClick={() => toggle('react')}><Smile size={18} aria-hidden="true" /><span>Reactions</span></button>
            {open === 'react' && <div className="exam-more-menu room-react"><div>{Object.entries(REACTIONS).map(([kind, [emoji, label]]) => <button type="button" key={kind} aria-label={label} title={label} onClick={() => live.react(kind)}>{emoji}</button>)}</div><button type="button" aria-pressed={hand} onClick={() => { setHand(!hand); setOpen(null); }}><HandRaise size={17} aria-hidden="true" />{hand ? 'Lower your hand' : 'Raise your hand'}</button></div>}</div>
        </>}
        {!docked && <button type="button" className="room-exam__panel" aria-pressed={Boolean(tab)} aria-label={together ? unread ? `Chat, ${unread} new` : 'Chat' : 'People'} title={together ? 'Chat and tools' : 'People'} onClick={() => setTab(tab ? null : tools[0])}>{together ? <MessageCircle size={18} aria-hidden="true" /> : <Users size={18} aria-hidden="true" />}{unread > 0 ? <i className="room-unread">{unread}</i> : badges.screen && <i className="room-unread" data-dot="" />}</button>}
        <div className="exam-tool-anchor" ref={more}><button type="button" aria-label="More options" aria-expanded={open === 'more'} title="More options" onClick={() => toggle('more')}><EllipsisVertical size={18} aria-hidden="true" /><span>More</span></button>
          {open === 'more' && <div className="exam-more-menu" onClick={() => setOpen(null)}>
            {!docked && tools.slice(1).map(key => <button type="button" key={key} onClick={() => setTab(key)}>{{ people: 'People', board: 'Whiteboard', notes: 'Notes', screen: sharer ? 'Watch the shared screen' : 'Screen sharing' }[key]}</button>)}
            {room.is_host && together && <button type="button" onClick={() => setSetup(true)}><Settings size={17} aria-hidden="true" />Session settings</button>}
            {room.is_host && <button type="button" onClick={() => run(paused ? 'resume' : 'pause')}>{paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}{paused ? 'Resume for everyone' : 'Pause for everyone'}</button>}
            {room.is_host && together && !settings.call && <button type="button" onClick={() => setMeeting(true)}><Link2 size={17} aria-hidden="true" />Use another meeting app</button>}
            {room.is_host && <button type="button" onClick={() => onLeave('end')}><X size={17} aria-hidden="true" />End for everyone</button>}
            <button type="button" className="room-danger" onClick={() => onLeave('leave')}><LogOut size={17} aria-hidden="true" />Leave room</button></div>}</div>
      </div></div></header>

    {(problem === 'offline' || notice || paused || voice.error || settings.call || (sharer && !docked && tab !== 'screen') || (room.host_away && !room.is_host)) && <div className="room-exam__notices">
      {problem === 'offline' && <p role="status">You are offline. We keep your answers here and send them when you are back.</p>}
      {(notice || voice.error) && <p role="alert">{notice || voice.error}</p>}
      {paused && <p role="status">Paused by the host.{room.is_host && <button type="button" onClick={() => run('resume')}>Resume</button>}</p>}
      {settings.call && <MeetingLink room={room} settings={settings} changeSettings={changeSettings} />}
      {sharer && !docked && tab !== 'screen' && <p role="status">{nameOf(person(sharer))} is sharing a screen.<button type="button" onClick={() => setTab('screen')}>Watch</button></p>}
      {room.host_away && !room.is_host && <p role="status">The host has been away for a while.<button type="button" onClick={() => run('claim_host')}>Take over as host</button></p>}</div>}

    <div className="room-exam__body" ref={body}>
      <div className="room-exam__question" ref={board} onPointerMove={track} onPointerLeave={() => together && live.point({ q: at, spot: null })}>
        {!roomy ? <div className="quiz-mobile-stack flex flex-col min-h-0 h-full"><div className="quiz-mobile-question-toolbar flex-shrink-0">{toolbar}</div>
          <div className="quiz-mobile-scroll flex-1 min-h-0 overflow-y-auto" data-exam-scroll>{!question ? loading : <>
            {directions && <div className="quiz-mobile-spr-directions p-4 border-b" style={{ borderColor: 'var(--line)' }}><SprDirectionsPanel compact /></div>}
            {passage && <div className="quiz-mobile-passage p-4 border-b" style={{ borderColor: 'var(--line)' }}>{passagePart}</div>}
            <div className="p-4 flex flex-col w-full">{questionPart}</div></>}</div></div>
          : <div ref={area} className="flex flex-row overflow-hidden min-h-0 h-full w-full" onPointerMove={drag} onPointerUp={() => setDragging(false)}>
            {(passage || directions) && <><div className="study-passage-pane overflow-y-auto flex flex-col h-full min-h-0 min-w-0" data-exam-scroll style={{ background: 'var(--paper)', flex: directions ? '0 0 44%' : `0 0 ${split}%`, maxWidth: directions ? '48%' : '78%' }}>
              {directions ? <SprDirectionsPanel /> : <><p className="text-sm app-eyebrow m-0 mb-4" style={{ color: 'var(--muted)' }}>Passage</p>{passagePart}</>}</div>
              {directions ? <div role="separator" aria-orientation="vertical" className="quiz-split-divider h-full" style={{ width: 1 }} /> : <div role="separator" tabIndex={0} aria-label="Resize passage pane" aria-orientation="vertical" aria-valuenow={Math.round(split)} aria-valuemin={22} aria-valuemax={78} className={`quiz-split-divider h-full${dragging ? ' quiz-split-divider--active' : ''}`}
                onPointerDown={event => { event.preventDefault(); setDragging(true); }} onKeyDown={event => { const step = { ArrowLeft: -4, ArrowRight: 4 }[event.key]; if (!step) return; event.preventDefault(); const next = clampPassageSplit(split + step, area.current.clientWidth); setSplit(next); savePassageSplit(next); }} />}</>}
            <div className={`flex-1 min-w-0 overflow-y-auto flex flex-col h-full${math && !passage && !directions ? ' items-center' : ''}`} data-exam-scroll style={{ background: 'var(--paper)' }}>
              <div className={`study-question-pane w-full ${math && !passage && !directions ? 'max-w-[720px] px-6 py-6' : directions ? 'max-w-[680px] px-8 py-6' : 'p-6'}`}>{toolbar}{question ? questionPart : loading}</div></div></div>}
        {together && settings.cursors && <Cursors board={board} cursors={live.cursors} members={room.members} at={at} />}
        {live.reactions.length > 0 && <ul className="room-reactions" aria-live="polite">{live.reactions.map(item => <li key={item.id}><span aria-hidden="true">{REACTIONS[item.kind][0]}</span><strong>{item.from === room.me ? 'You' : nameOf(person(item.from))}</strong><span className="ps-sr">{REACTIONS[item.kind][1]}</span></li>)}</ul>}
      </div>
      {tab && <>{!docked && <button type="button" className="room-side__scrim" aria-label="Close panel" onClick={closeSide} />}<Side {...{ room, run, busy, session, at, tab, tools, docked, wideBoard }} width={sideWidth} onWidth={setSideWidth} onWideBoard={() => setWideBoard(!wideBoard)} onTab={setTab} onLine={setLine} onTyping={setTyping} onClose={closeSide} onError={setNotice} /></>}
      {docked && <Dock tools={tools} tab={tab} onTab={setTab} badges={badges} />}
    </div>

    <footer className="quiz-footer-bar exam-footer">
      <div className="room-crew"><ul aria-label="Who is here">{here.map(item => { const raised = item.user_id === room.me ? hand : live.peers[item.user_id]?.hand, picked = together ? !waiting.includes(item) : item.finished, name = item.user_id === room.me ? 'You' : nameOf(item);
        return <li key={item.user_id} title={name} data-done={picked || undefined} data-speaking={voice.speaking.includes(item.user_id) || undefined}><ChatAvatar profile={{ label: item.handle, ...connections.find(other => other.user_id === item.user_id), user_id: item.user_id }} size={32} />{raised && <i title={`${name} raised a hand`}>✋</i>}<span className="ps-sr">{name}{picked ? ', picked' : ''}{raised ? ', hand raised' : ''}</span></li>; })}</ul><span role="status">{status}</span></div>
      <div className="exam-footer-navigator" ref={navigator}>
        <button type="button" className="exam-action exam-action-primary quiz-nav-pill-btn" aria-haspopup="dialog" aria-label={`Question ${at + 1} of ${room.questions}`} aria-expanded={open === 'questions'} onClick={() => toggle('questions')}>{at + 1} of {room.questions}<ChevronDown size={16} aria-hidden="true" /></button>
        {open === 'questions' && <div role="dialog" aria-label="Question navigator" className="quiz-question-nav-modal"><div className="study-navigator-title"><div><h2>{room.name}</h2><p>{together ? 'You can look back at finished questions.' : `${done} of ${room.questions} answered`}</p></div><button type="button" className="app-btn-ghost" aria-label="Close navigation" onClick={() => setOpen(null)}><X size={17} aria-hidden="true" /></button></div>
          <div className="study-question-legend"><span data-kind="current">Current</span><span data-kind="answered">Answered</span><span data-kind="unanswered">Unanswered</span></div>
          <div className="study-question-grid" onKeyDown={moveQuestionGridFocus}>{Array.from({ length: room.questions }, (_, index) => <button key={index} type="button" className="study-question-tile" disabled={together && index > room.position} data-answered={Boolean(given(index))} aria-current={index === at ? 'step' : undefined} aria-label={`Question ${index + 1}, ${given(index) ? 'answered' : 'unanswered'}`} onClick={() => go(index)}>{index + 1}{flags.has(room.question_ids[index]) && <Bookmark size={13} className="study-quiz-bookmark" fill="currentColor" aria-hidden="true" />}</button>)}</div></div>}</div>
      <div className="exam-footer-actions">
        <button type="button" className="exam-action exam-action-secondary" disabled={at === 0} onClick={() => go(at - 1)}>Previous</button>
        {!current ? <button type="button" className="exam-action exam-action-primary" onClick={() => go(room.position)}>Back to the group</button>
          : !together ? <button type="button" className="exam-action exam-action-primary" onClick={() => last ? setAsking(true) : go(at + 1)}>{last ? 'Finish' : 'Next'}</button>
            : room.is_host && (room.revealed ? <button type="button" className="exam-action exam-action-primary" disabled={busy === 'next'} onClick={() => run('next', { position: at })}>{last ? 'See the recap' : 'Next question'}</button>
              : <button type="button" className="exam-action exam-action-primary" disabled={paused || busy === 'reveal'} onClick={reveal}>Reveal answers</button>)}
      </div></footer>

    {meeting && <MeetingDialog onClose={() => setMeeting(false)} onSave={call => changeSettings({ call })} />}
    {setup && <Dialog open onOpenChange={next => { if (!next) setSetup(false); }} title="Session settings" description="These apply to everyone in the room." width={560} footer={<Button variant="primary" onClick={() => setSetup(false)}>Done</Button>}><RoomSettings settings={settings} onChange={changeSettings} timed /></Dialog>}
    {asking && <Dialog open onOpenChange={next => { if (!next) setAsking(false); }} title="Finish your set?" width={420} footer={<><Button onClick={() => setAsking(false)}>Keep working</Button><Button variant="primary" busy={busy === 'finish'} onClick={async () => { if (await run('finish')) setAsking(false); }}>Finish</Button></>}><p className="ps-body">{done < room.questions ? `${room.questions - done} of ${room.questions} questions have no answer. ` : ''}You cannot change your answers after this.</p></Dialog>}
    <ImageModal isOpen={Boolean(image)} imageSrc={image ?? ''} imageAlt="Passage" onClose={() => setImage(null)} />
    <MathCalculatorModal open={math && tool === 'calculator'} onClose={() => setTool(null)} quizSessionKey={`room-${room.id}`} /><MathReferenceModal open={math && tool === 'reference'} onClose={() => setTool(null)} quizSessionKey={`room-${room.id}`} />
  </div>;
}

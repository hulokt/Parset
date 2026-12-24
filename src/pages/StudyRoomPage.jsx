// One study room, from the invitation to the results.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { routes } from '../app/routes';
import UsernameForm from '../components/account/UsernameForm';
import { Button, Checkbox, EmptyState, IconButton, Skeleton } from '../components/ui/controls';
import { ArrowLeft, Check, Copy, X } from '../components/ui/icons';
import { Dialog } from '../components/ui/overlays';
import CreateRoom, { MODES } from '../features/rooms/CreateRoom';
import Lobby from '../features/rooms/Lobby';
import { useImmersive } from '../features/rooms/immersive';
import RoomChat from '../features/rooms/RoomChat';
import { asText } from '../features/rooms/notes';
import { RoomPeople, nameOf } from '../features/rooms/RoomPeople';
import { useRoomSession } from '../features/rooms/session';
import Stage from '../features/rooms/Stage';
import RoomQuestion, { useRoomQuestions } from '../features/rooms/RoomQuestion';
import { useRoom } from '../features/rooms/roomsStore';
import ChatAvatar from '../features/chat/ChatAvatar';
import { useChat } from '../features/chat/ChatProvider';
import { drillLink } from '../features/quiz/drillLink';
import { useHandle } from '../lib/identity';
import { getCatalogPreview } from '../lib/localCatalog';
import { roomTime } from './StudyTogetherPage';
import '../features/rooms/rooms.css';
import '../features/rooms/stage.css';

/** The invitation, for anyone who arrives by link. */
function Invitation({ room, run, busy }) {
  const { handle, status } = useHandle(), { connections } = useChat(), navigate = useNavigate(), minutes = room.seconds ? Math.round(room.seconds / 60) : null;
  const facts = [`${room.questions} questions`, room.topic || 'Mixed topics', MODES[room.mode].label, minutes && `${minutes} minutes`].filter(Boolean).join(', ');
  return <section className="room-door"><ChatAvatar size={72} profile={{ label: room.host ?? '?', user_id: room.id, ...connections.find(item => item.handle === room.host) }} />
    <h1>{room.host ? `@${room.host}` : 'Someone you know'} invited you to study</h1><p>{facts}.{room.scheduled_for ? ` Planned for ${roomTime(room.scheduled_for)}.` : ''}{room.people > 0 ? ` ${room.people} ${room.people === 1 ? 'person is' : 'people are'} in the room.` : ''}</p>
    {status === 'ready' && !handle ? <div className="room-door__name"><p>Choose a username to join.</p><UsernameForm action="Save" /></div> : <div className="room-door__actions"><Button size="lg" variant="primary" busy={busy === 'accept'} onClick={() => run('accept')}>Join</Button><Button size="lg" disabled={Boolean(busy)} onClick={async () => { if (await run('decline')) navigate(routes.studyTogether); }}>Decline</Button></div>}
    <small>Others see your username and your progress. Your score stays private unless you share it.</small></section>;
}

/** What everyone wrote together, for as long as this tab has it. */
function SharedNotes({ page }) {
  const [copied, setCopied] = useState(false), text = asText(page).trim();
  return text && <section className="recap-notes"><h2 className="ps-h3">Shared notes<Button size="sm" icon={copied ? Check : Copy} onClick={() => navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {})}>{copied ? 'Copied' : 'Copy'}</Button></h2><p>{text}</p></section>;
}

function Recap({ room, run, busy, questions, session, onError, onAgain }) {
  const [open, setOpen] = useState(null), done = room.status === 'ended', answered = Object.values(room.answers), right = answered.filter(item => item.correct).length, missed = room.question_ids.filter((_, at) => room.answers[at] && !room.answers[at].correct);
  const counts = {}; for (const id of missed) { const row = getCatalogPreview(id); if (row?.questionType) (counts[row.questionType] ??= { count: 0, row }).count++; }
  const weakest = Object.values(counts).sort((a, b) => b.count - a.count)[0]?.row, shownId = open == null ? null : room.question_ids[open];
  const share = Math.round(100 * right / room.questions), shared = room.members.filter(person => person.correct != null).sort((a, b) => b.correct - a.correct);
  return <div className="room-recap"><section className="room-score">
      <div className="room-ring" style={{ '--share': `${share}%` }} role="img" aria-label={`${right} of ${room.questions} right`}><strong>{right}</strong><span>of {room.questions}</span></div>
      <div className="room-score__copy"><p>{done ? share >= 80 ? 'Strong session.' : share >= 50 ? 'Solid work.' : 'Good practice. The misses are where you gain.' : 'You are finished.'}</p>
        <ol className="room-score__strip" aria-hidden="true">{room.question_ids.map((id, at) => <li key={id} data-state={!room.answers[at] ? 'blank' : room.answers[at].correct ? 'correct' : 'incorrect'} />)}</ol>
        <small>{answered.length < room.questions ? `${room.questions - answered.length} without an answer. ` : ''}{room.mode === 'together' ? 'Saved as shared work, so it does not change your skill estimates.' : 'Saved to your own Quiz History.'}</small>
        {!done && <p className="ps-notice" role="status">Others are still working. The group recap appears when they finish.</p>}
        <div className="room-score__actions">{answered.length > 0 && done && <Button as={Link} variant="primary" to={routes.historyById(`room-${room.id}`)}>Open full results</Button>}{missed.length > 0 && <Button as={Link} to={routes.reviewMistakes}>Review mistakes</Button>}{weakest && <Button as={Link} to={drillLink({ section: weakest.section, domain: weakest.domain, skill: weakest.questionType })}>Practice {weakest.questionType}</Button>}{done && <Button onClick={onAgain}>Plan another room</Button>}</div></div>
      {done && shared.length > 1 && <ol className="room-board" aria-label="Shared scores">{shared.map((person, index) => <li key={person.user_id} data-me={person.user_id === room.me || undefined}><b>{index + 1}</b><span>{person.user_id === room.me ? 'You' : nameOf(person)}</span><strong>{person.correct}</strong></li>)}</ol>}
    </section>
    <section><h2 className="ps-h2">Questions</h2><ol className="room-answers">{room.question_ids.map((id, at) => { const mine = room.answers[at], row = getCatalogPreview(id), group = room.group_correct?.[at]; return <li key={id}><button type="button" aria-expanded={open === at} onClick={() => setOpen(open === at ? null : at)}><i data-state={!mine ? 'blank' : mine.correct ? 'correct' : 'incorrect'} aria-hidden="true">{!mine ? '' : mine.correct ? <Check /> : <X />}</i><span><strong>{at + 1}. {row?.questionType ?? 'Question'}</strong><small>{!mine ? 'No answer' : mine.correct ? 'Correct' : 'Incorrect'}{group != null ? `, ${group} of ${room.took_part} people got it` : ''}</small></span></button>
      {open === at && <RoomQuestion name={`recap-${at}`} detail={questions.details.get(shownId)} failed={questions.failed} onRetry={questions.retry} answer={mine?.answer} correct={mine?.correct} revealed disabled />}</li>; })}</ol></section>
    <aside><h2 className="ps-h3">Who took part</h2><RoomPeople room={room} run={run} session={session} onError={onError} />{done && answered.length > 0 && <Checkbox label="Share my score with this room" checked={room.share_result} disabled={busy === 'share'} onChange={event => run('share', { on: event.target.checked })} />}<SharedNotes page={session.live.page} /><h2 className="ps-h3 recap-chat">Chat</h2><RoomChat room={room} run={run} busy={busy} live={session.live} /></aside></div>;
}

export default function StudyRoomPage({ calendarEvents, upsertCalendarEvent }) {
  const { roomId } = useParams(), navigate = useNavigate();
  const { room, problem, notice, setNotice, busy, run, answer, unsent, load, serverNow, apply } = useRoom(roomId), session = useRoomSession(roomId, room), questions = useRoomQuestions(room?.question_ids ?? []);
  const [leaving, setLeaving] = useState(null), [again, setAgain] = useState(false);
  useImmersive(room?.my_status === 'joined' && room.status === 'active' && !(room.mode === 'independent' && room.finished));
  const back = <Link className="ps-link room-back" to={routes.studyTogether}><ArrowLeft aria-hidden="true" />Study Together</Link>;
  if (problem === 'gone' || problem === 'unavailable') return <div className="ps-page rooms">{back}<EmptyState title={problem === 'gone' ? 'This room is not open to you' : 'Study rooms are not switched on yet'} actions={<Button as={Link} to={routes.studyTogether}>Your rooms</Button>}>{problem === 'gone' ? 'It may have closed, or the invitation was withdrawn. Work you finished is in your Quiz History.' : 'This part of Parset is not ready on our server.'}</EmptyState></div>;
  if (!room) return <div className="ps-page rooms">{back}{problem ? <EmptyState title="We could not reach the room" actions={<Button variant="primary" onClick={load}>Try again</Button>}>Check your connection.</EmptyState> : <div role="status" style={{ display: 'grid', gap: 14, marginTop: 24 }}><span className="ps-sr">Opening the room</span><Skeleton width={280} height={38} /><Skeleton height={220} radius={18} /></div>}</div>;
  if (room.my_status === 'invited') return <div className="ps-page rooms">{back}{notice && <p className="ps-notice ps-notice--error" role="alert">{notice}</p>}<Invitation room={room} run={run} busy={busy} /></div>;

  const closed = room.status === 'closed', working = room.status === 'active' && !(room.mode === 'independent' && room.finished);
  const leave = async () => { const command = leaving; if (await run(command)) { setLeaving(null); if (command !== 'end') navigate(routes.studyTogether); } };
  const addToCalendar = async () => { try { const start = new Date(room.scheduled_for), end = new Date(+start + (room.seconds ?? 2700) * 1000), two = value => String(value).padStart(2, '0'); await upsertCalendarEvent({ id: room.id, type: 'custom', title: `Study room: ${room.name}`, content: room.topic, date: `${start.getFullYear()}-${two(start.getMonth() + 1)}-${two(start.getDate())}`, startAt: start.toISOString(), endAt: end.toISOString(), allDay: false }); } catch { setNotice('We could not add it to your calendar. Try again.'); } };
  const stage = working && <><Stage key={room.id} {...{ room, run, busy, answer, unsent, questions, serverNow, load, problem, notice, setNotice }} session={session} onLeave={setLeaving} /></>;
  return <div className="ps-page rooms">{!working && back}
    {!working && room.status !== 'lobby' && <header className="room-head"><h1>{room.name}</h1></header>}
    {!working && problem === 'offline' && <p className="ps-notice" role="status">You are offline. We keep your answers here and send them when you are back.</p>}
    {!working && notice && <p className="ps-notice ps-notice--error" role="alert">{notice}</p>}
    {!working && !closed && room.status !== 'ended' && room.host_away && !room.is_host && <p className="ps-notice" role="status"><span>The host has been away for a while.</span><button type="button" className="ps-link" onClick={() => run('claim_host')}>Take over as host</button></p>}
    {closed ? <EmptyState title="This room was cancelled" actions={<Button as={Link} to={routes.studyTogether}>Your rooms</Button>} />
      : room.status === 'lobby' ? <><Lobby room={room} run={run} busy={busy} apply={apply} onLeave={setLeaving} session={session} onError={setNotice} onCalendar={addToCalendar} added={(Array.isArray(calendarEvents) ? calendarEvents : []).some(event => String(event.id) === room.id)} /></>
        : working ? stage : <Recap room={room} run={run} busy={busy} questions={questions} session={session} onError={setNotice} onAgain={() => setAgain(true)} />}
    {leaving && <Dialog open onOpenChange={open => { if (!open) setLeaving(null); }} width={430} title={{ leave: 'Leave this room?', end: 'End the session for everyone?', close: 'Cancel this room?' }[leaving]} footer={<><Button onClick={() => setLeaving(null)}>Stay</Button><Button variant="danger" busy={busy === leaving} onClick={leave}>{{ leave: 'Leave', end: 'End session', close: 'Cancel room' }[leaving]}</Button></>}><p className="ps-body">{leaving === 'close' ? 'Everyone you invited loses the invitation.' : leaving === 'end' ? 'Every answer sent so far is saved to its owner’s history.' : `Answers you have sent are saved to your history. You need a new invitation to come back.${room.is_host ? ' Someone else becomes the host.' : ''}`}</p></Dialog>}
    {again && <CreateRoom people={room.members.filter(person => person.user_id !== room.me).map(person => person.user_id)} onClose={() => setAgain(false)} onCreated={id => navigate(routes.studyRoom(id))} />}
  </div>;
}

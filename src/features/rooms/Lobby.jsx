// Before a session starts: who is here, what you will work on, and one place to say you are ready or to begin.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Disclosure, IconButton } from '../../components/ui/controls';
import { Calendar, Link2, LogOut, MoreHorizontal, X } from '../../components/ui/icons';
import { Menu, MenuItem, MenuSeparator } from '../../components/ui/overlays';
import { RoomCall } from '../calls/CallStrip';
import { MODES } from './CreateRoom';
import { MeetingDialog, MeetingLink } from './Meeting';
import RoomChat from './RoomChat';
import { nameOf, RoomPeople } from './RoomPeople';
import { configureRoom } from './roomsStore';
import RoomSettings, { PICKS } from './Settings';
import Setup, { minutesText, planOf, setupOf } from './Setup';

const when = value => new Date(value).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const list = people => { const names = people.map(nameOf); return names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(' and '); };

export default function Lobby({ room, run, busy, apply, session, onError, onCalendar, added, onLeave }) {
  const location = useLocation(), navigate = useNavigate(), { live, settings, changeSettings } = session, together = room.mode === 'together';
  const [inviting, setInviting] = useState(Boolean(location.state?.inviting)), [meeting, setMeeting] = useState(false), [copied, setCopied] = useState(false), [level, setLevel] = useState(location.state?.level ?? 'all'), [draft, setDraft] = useState(null), [called, setCalled] = useState(null), [typing, setTyping] = useState(false);
  const joined = room.members.filter(person => person.status === 'joined'), others = joined.filter(person => person.role !== 'host'), waiting = others.filter(person => !person.ready), pending = room.members.filter(person => person.status === 'invited'), here = joined.filter(person => person.online || person.user_id === room.me);
  const invite = on => { setInviting(on); if (!on && location.state?.inviting) navigate(location.pathname, { replace: true, state: { level } }); }; // so a reload does not open it again
  const { share, nudged } = live;
  useEffect(() => { share({ typing, q: -1 }); }, [share, typing]);
  useEffect(() => { nudged.current = from => setCalled(nameOf(room.members.find(person => person.user_id === from) ?? {})); return () => { nudged.current = null; }; }, [nudged, room.members]);
  useEffect(() => { if (room.ready) setCalled(null); }, [room.ready]);

  const setup = draft ?? setupOf(room, level, settings.seconds);
  const change = async next => {
    if (next.each !== setup.each) { changeSettings({ seconds: next.each }); return; }
    setDraft(next); setLevel(next.level);
    const plan = planOf(next);
    if (!plan.questions.length) { setDraft(null); onError('No questions match those choices.'); return; }
    await apply(() => configureRoom(room.id, plan)); setDraft(null);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}`); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { onError('The link could not be copied. Copy it from the address bar.'); } };
  const line = room.is_host ? !others.length ? pending.length ? `Waiting for ${list(pending)} to join.` : 'Invite someone to begin.' : waiting.length ? `Waiting for ${list(waiting)}.` : pending.length ? `Everyone here is ready. ${list(pending)} can join after you start.` : 'Everyone is ready.'
    : called ? `${called} is waiting for you.` : room.ready ? waiting.filter(person => person.user_id !== room.me).length ? `Waiting for ${list(waiting.filter(person => person.user_id !== room.me))}.` : 'Ready. The host starts the session.' : 'The host is waiting for you to be ready.';
  const facts = [['How you study', MODES[room.mode].label], ['Topic', room.topic || 'Mixed'], ['Questions', room.questions], together ? settings.seconds > 0 && ['Time for each question', settings.seconds % 60 ? `${settings.seconds} seconds` : `${settings.seconds / 60} min`] : ['Time limit', room.seconds ? minutesText(room.seconds) : 'None'], together && ['Answers are shown', PICKS.find(item => item.value === settings.picks)?.label]].filter(Boolean);

  return <div className="lobby">
    <div className="lobby__main">
      <header className="lobby__head"><div><h1>{room.name}</h1><p>{here.length} of {room.members.length} here{room.scheduled_for ? `, planned for ${when(room.scheduled_for)}` : ''}</p></div>
        <RoomCall roomId={room.id} labels />
        <Menu trigger={<IconButton bordered icon={MoreHorizontal} label="Room options" />}>
          <MenuItem icon={Link2} onSelect={copy}>Copy room link</MenuItem>
          {room.scheduled_for && <MenuItem icon={Calendar} disabled={added} onSelect={onCalendar}>{added ? 'In your calendar' : 'Add to my calendar'}</MenuItem>}
          {room.is_host && !settings.call && <MenuItem icon={Link2} onSelect={() => setMeeting(true)}>Use another meeting app</MenuItem>}
          <MenuSeparator />{room.is_host && <MenuItem icon={X} onSelect={() => onLeave('close')}>Cancel this room</MenuItem>}<MenuItem icon={LogOut} danger onSelect={() => onLeave('leave')}>Leave room</MenuItem></Menu></header>
      {copied && <p className="ps-notice" role="status">Link copied. Only people you invite can use it.</p>}
      <MeetingLink room={room} settings={settings} changeSettings={changeSettings} />
      <section aria-label="People"><RoomPeople room={room} run={run} session={session} onError={onError} big inviting={inviting} onInviting={invite} /></section>
      <section aria-labelledby="lobby-plan"><h2 id="lobby-plan" className="ps-h2">The session</h2>
        {room.is_host ? <><Setup value={setup} onChange={change} chosenLabel={room.topic} />{together && <Disclosure title="More options" className="lobby__more"><RoomSettings settings={settings} onChange={changeSettings} /></Disclosure>}</>
          : <dl className="lobby__facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}</section>
      <footer className="room-bar" data-called={called || undefined}><p role="status">{line}</p>
        {room.is_host ? <Button size="lg" variant="primary" busy={busy === 'start'} disabled={!others.length || waiting.length > 0} onClick={() => run('start')}>Start</Button>
          : <Button size="lg" variant={room.ready ? undefined : 'primary'} busy={busy === 'ready'} aria-pressed={room.ready} onClick={() => run('ready', { on: !room.ready })}>{room.ready ? 'Not ready yet' : 'I am ready'}</Button>}</footer>
    </div>
    <aside className="lobby__chat" aria-label="Room chat"><h2>Chat</h2><RoomChat room={room} run={run} busy={busy} live={live} onTyping={setTyping} /></aside>
    {meeting && <MeetingDialog onClose={() => setMeeting(false)} onSave={call => changeSettings({ call })} />}
  </div>;
}

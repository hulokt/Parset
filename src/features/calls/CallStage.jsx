// The call, given the whole workspace: who is in it, a shared screen, and one bar of controls.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { routes } from '../../app/routes';
import ReportDialog from '../../components/account/ReportDialog';
import { Button } from '../../components/ui/controls';
import { Ban, Flag, MessageCircle, MicOff, Minimize2, MoreHorizontal, ScreenShare, Speaker, SpeakerOff } from '../../components/ui/icons';
import { Dialog, Menu, MenuItem, Tooltip } from '../../components/ui/overlays';
import { chatBlockUser } from '../../lib/chat/chatApi';
import ChatAvatar, { toneOf } from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import { useCalls } from './CallProvider';
import { CallButton, CallStatus, CallTrouble, DeviceMenu, EndButton, MicButton, ScreenView, ShareButton } from './CallParts';
import './calls.css';

function Tile({ person, small, menu }) {
  const { connections } = useChat(), known = connections.find(item => item.user_id === person.id);
  const words = person.link === 'ringing' ? 'Ringing' : person.link === 'failed' ? 'Could not connect' : person.link === 'connecting' ? 'Connecting' : person.hushed ? 'Muted for you' : null;
  const face = { ...person.profile, ...known, user_id: person.id };
  return <li className="call-tile" data-tone={toneOf(face)} data-speaking={(person.speaking && !person.muted) || undefined} data-link={person.link}>
    <span className="call-tile__face"><ChatAvatar profile={face} size={small ? 44 : 132} /></span>
    <span className="call-tile__name">{person.muted && <MicOff aria-label="Microphone off" />}{person.screen && <ScreenShare aria-label="Sharing their screen" />}<strong>{person.name}</strong></span>
    {words && !small && <small>{words}</small>}{menu}</li>;
}

export default function CallStage() {
  const calls = useCalls(), { takeStage, view } = calls;
  useEffect(() => takeStage(), [takeStage]);
  return view === 'full' ? <Stage {...calls} /> : null;
}

function Stage({ call, people, voice, minimize, phase }) {
  const root = useRef(null), navigate = useNavigate(), { pathname } = useLocation(), from = useRef(pathname), { openConversation, loadConnections } = useChat();
  const [reporting, setReporting] = useState(null), [blocking, setBlocking] = useState(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  useEffect(() => { // Going somewhere else shrinks the call instead of hiding the page you asked for.
    if (from.current !== pathname) minimize();
  }, [pathname, minimize]);
  useEffect(() => {
    const opener = document.activeElement; root.current?.focus({ preventScroll: true });
    const key = event => { if (event.key === 'Escape' && !event.defaultPrevented && !document.fullscreenElement && !document.querySelector('.ps-dialog, .ps-pop')) minimize(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); if (opener?.isConnected) opener.focus?.({ preventScroll: true }); };
  }, [minimize]);
  const chat = () => { minimize(); if (call.room) navigate(routes.studyRoom(call.id)); else { navigate(routes.messages); void openConversation?.(call.id); } };
  const block = async () => { setBusy(true); try { await chatBlockUser(blocking.id); void loadConnections?.(); setBlocking(null); if (!call.group) minimize(); } catch { setProblem('We could not block them. Try again from Messages.'); } finally { setBusy(false); } };
  const sharer = voice.screen && people.find(person => person.id === voice.screen.id), alone = !sharer && !voice.sharing;
  const menu = person => !person.me && person.link !== 'ringing' && <Menu trigger={<button type="button" className="call-tile__more" aria-label={`Options for ${person.name}`}><MoreHorizontal aria-hidden="true" /></button>}>
    <MenuItem icon={person.hushed ? Speaker : SpeakerOff} onSelect={() => voice.hush(person.id)}>{person.hushed ? 'Hear them again' : 'Mute for me'}</MenuItem>
    <MenuItem icon={Flag} onSelect={() => setReporting({ name: person.name, context: call.room ? 'room' : 'chat', contextId: call.id, subjectId: person.id })}>Report</MenuItem>
    <MenuItem icon={Ban} danger onSelect={() => { setProblem(''); setBlocking(person); }}>Block</MenuItem></Menu>;
  return <section className="call-stage" ref={root} tabIndex={-1} aria-label={`Call with ${call.title}`} data-phase={phase} data-screen={!alone || undefined}>
    <header><div><h2>{call.title}</h2><CallStatus /></div><Tooltip label="Minimize" side="bottom"><button type="button" className="call-btn call-btn--plain" aria-label="Minimize call" onClick={minimize}><Minimize2 aria-hidden="true" /></button></Tooltip></header>
    <div className="call-stage__body">
      {sharer ? <ScreenView stream={voice.screen.stream} name={sharer.name} /> : voice.sharing && <div className="call-sharing"><ScreenShare aria-hidden="true" /><h3>You are sharing your screen</h3><p>Everyone in the call can see what you picked.</p><Button onClick={voice.stopSharing}>Stop sharing</Button></div>}
      <ul className="call-tiles" data-count={people.length}>{people.map(person => <Tile key={person.id} person={person} small={!alone} menu={menu(person)} />)}</ul>
    </div>
    <CallTrouble />
    <footer className="call-bar" aria-label="Call controls" role="toolbar">
      <span className="call-pair"><MicButton /><DeviceMenu /></span><ShareButton />
      <CallButton label={call.room ? 'Back to the session' : 'Open the chat'} icon={MessageCircle} onClick={chat} /><EndButton /></footer>
    <ReportDialog target={reporting} onClose={() => setReporting(null)} onBlock={reporting ? () => setBlocking(people.find(person => person.id === reporting.subjectId)) : null} />
    {blocking && <Dialog open onOpenChange={next => { if (!next) setBlocking(null); }} width={420} title={`Block ${blocking.name}?`} description="They cannot message, call or invite you, and you leave this call." footer={<><Button onClick={() => setBlocking(null)}>Cancel</Button><Button variant="danger" busy={busy} onClick={block}>Block</Button></>}>{problem && <p className="ps-notice ps-notice--error" role="alert">{problem}</p>}</Dialog>}
  </section>;
}

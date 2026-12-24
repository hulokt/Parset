// The buttons of a call. Every place that shows a call uses these, so a button means the same thing everywhere.
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Maximize, Mic, MicOff, PhoneOff, ScreenShare } from '../../components/ui/icons';
import { Menu, MenuItem, MenuLabel, MenuSeparator, Tooltip } from '../../components/ui/overlays';
import { canShare } from '../rooms/voice';
import { useCalls } from './CallProvider';
import { clock, phaseText } from './callState';
import './calls.css';

export function CallButton({ label, icon: Icon, side = 'top', children, tone, ...props }) {
  return <Tooltip label={label} side={side}><button type="button" className="call-btn" data-tone={tone} aria-label={label} {...props}><Icon aria-hidden="true" />{children}</button></Tooltip>;
}

function Clock({ since }) {
  const [, tick] = useState(0);
  useEffect(() => { const timer = setInterval(() => tick(value => value + 1), 1000); return () => clearInterval(timer); }, []);
  return <time role="timer" aria-label="Call length">{clock(Date.now() - since)}</time>;
}
/** "Calling…", "Connecting…" or the clock. */
export function CallStatus() {
  const { call, phase, notice } = useCalls(), text = call ? phaseText(phase, { room: call.room }) : notice?.text;
  return <span className="call-status" data-phase={phase}><span role="status">{text}</span>{!text && call?.since && <Clock since={call.since} />}</span>;
}

/** Turns my microphone on and off. It only exists while I am in the call, so it can never start or join one. */
export function MicButton({ side }) {
  const { voice } = useCalls();
  return <CallButton label={voice.muted ? 'Turn microphone on' : 'Turn microphone off'} side={side} icon={voice.muted ? MicOff : Mic} tone={voice.muted ? 'off' : undefined} data-live={(!voice.muted && voice.speaking.length > 0) || undefined} aria-pressed={!voice.muted} disabled={!voice.on} onClick={voice.mute} />;
}
export function ShareButton({ side }) {
  const { voice, people } = useCalls();
  if (!canShare() || !voice.on) return null;
  const other = voice.screen && people.find(person => person.id === voice.screen.id), label = voice.sharing ? 'Stop sharing your screen' : other ? `${other.name} is already sharing` : 'Share your screen';
  return <CallButton label={label} side={side} icon={ScreenShare} tone={voice.sharing ? 'on' : undefined} aria-pressed={voice.sharing} aria-disabled={Boolean(other) || undefined} onClick={() => { if (!other) (voice.sharing ? voice.stopSharing : voice.shareScreen)(); }} />;
}
export function EndButton({ side, children }) {
  const { call, people, end } = useCalls(), label = call?.ringing ? 'Cancel call' : call?.group && people.length > 1 ? 'Leave call' : call?.room ? 'Leave call' : 'End call';
  return <CallButton label={label} side={side} icon={PhoneOff} tone="end" onClick={() => end()}>{children && <span>{label}</span>}</CallButton>;
}

/** Which microphone and speaker. The names only exist after the browser has allowed the microphone. */
export function DeviceMenu() {
  const { voice } = useCalls(), { mics, speakers, mic, speaker } = voice.devices;
  const list = (items, now, pick) => items.map(item => <MenuItem key={item.id} onSelect={() => pick(item.id)}>{item.name}{item.id === now && <span className="ps-item__end"><Check className="ps-item__check" aria-label="In use" /></span>}</MenuItem>);
  return <Menu side="top" align="start" className="call-devices" trigger={<button type="button" className="call-btn call-btn--more" aria-label="Microphone and speaker" title="Microphone and speaker" disabled={!voice.on}><ChevronDown aria-hidden="true" /></button>}>
    <MenuLabel>Microphone</MenuLabel>{list(mics, mic, voice.pickMic)}
    {speakers.length > 0 && <><MenuSeparator /><MenuLabel>Speaker</MenuLabel>{list(speakers, speaker, voice.pickSpeaker)}</>}
  </Menu>;
}

/** Problems that need words. Rendered once per surface. */
export function CallTrouble() {
  const { voice, people } = useCalls(), failed = people.filter(person => person.link === 'failed').map(person => person.name);
  if (!voice.error && !failed.length) return null;
  return <p className="call-trouble" role="alert">{voice.error || `Your network would not connect you to ${failed.join(', ')}. Try another network, such as a phone hotspot.`}</p>;
}

/** Plays a shared screen. `small` leaves out the caption, for previews. */
export function ScreenView({ stream, name, small, children }) {
  const video = useRef(null), frame = useRef(null);
  useEffect(() => { const player = video.current; if (!player) return undefined; player.srcObject = stream; void player.play().catch(() => {}); return () => { player.srcObject = null; }; }, [stream]);
  const fill = () => { if (frame.current.requestFullscreen) void (document.fullscreenElement ? document.exitFullscreen() : frame.current.requestFullscreen()).catch(() => {}); else video.current.webkitEnterFullscreen?.(); };
  if (small) return <video ref={video} className="call-preview" autoPlay muted playsInline aria-label={`${name}’s screen`} />;
  return <figure className="call-screen" ref={frame}><video ref={video} autoPlay muted playsInline onDoubleClick={fill} aria-label={`${name}’s screen`} />
    <figcaption><span><i aria-hidden="true" />{name} is sharing</span>{children}<CallButton label="Full screen" icon={Maximize} onClick={fill} /></figcaption></figure>;
}

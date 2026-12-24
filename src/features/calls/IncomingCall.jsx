// Someone is calling, on whatever page you are on.
import { useEffect } from 'react';
import { Button } from '../../components/ui/controls';
import { Phone, PhoneOff } from '../../components/ui/icons';
import { useSoundSettings } from '../../contexts/SoundSettingsContext';
import ChatAvatar from '../chat/ChatAvatar';
import { useCalls } from './CallProvider';
import './calls.css';

/** Two soft notes every three seconds. Browsers keep it silent until the page has been clicked once. */
function ring() {
  let context;
  try { context = new AudioContext(); } catch { return () => {}; }
  const note = (pitch, at) => {
    const tone = context.createOscillator(), volume = context.createGain();
    tone.frequency.value = pitch; tone.connect(volume).connect(context.destination);
    volume.gain.setValueAtTime(0, at); volume.gain.linearRampToValueAtTime(.09, at + .03); volume.gain.exponentialRampToValueAtTime(.0001, at + .5);
    tone.start(at); tone.stop(at + .55);
  };
  const play = () => { if (context.state === 'running') { note(587, context.currentTime); note(784, context.currentTime + .22); } };
  play(); const timer = setInterval(play, 3000);
  return () => { clearInterval(timer); void context.close().catch(() => {}); };
}

export default function IncomingCall() {
  const { incoming, answer, decline, can, call } = useCalls() ?? {}, { soundEnabled } = useSoundSettings(), ringing = Boolean(incoming && !incoming.missed && !incoming.busy);
  useEffect(() => ringing && soundEnabled ? ring() : undefined, [ringing, soundEnabled]);
  if (!incoming) return null;
  const { name, group, missed, busy, from } = incoming;
  const about = !can ? 'This browser cannot make calls.' : missed ? group ? `Missed call in ${group}` : 'Missed call' : `${group ? `Calling ${group}` : 'Voice call'}${call ? '. Answering ends the call you are in.' : ''}`;
  return <aside className="ring-card" data-ringing={ringing || undefined} role="alert"><span className="ring-card__face"><ChatAvatar size={52} profile={{ label: name.replace('@', ''), user_id: from }} /></span>
    <div className="ring-card__who"><strong>{name}</strong><p>{about}</p></div>
    <div className="ring-card__answer">{missed ? <>{can && <Button busy={busy} variant="primary" onClick={() => answer(true)}>Call back</Button>}<Button onClick={decline}>Close</Button></>
      : <><button type="button" className="call-btn" data-tone="end" aria-label="Decline" title="Decline" disabled={busy} onClick={decline}><PhoneOff aria-hidden="true" /></button>{can && <button type="button" className="call-btn" data-tone="answer" aria-label="Answer" title="Answer" disabled={busy} onClick={() => answer(false)}><Phone aria-hidden="true" /></button>}</>}</div></aside>;
}

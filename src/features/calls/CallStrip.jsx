// The minimized call where the page has a place for it: under a chat's header, and in a session's header.
import { useEffect } from 'react';
import { Maximize2, Phone } from '../../components/ui/icons';
import { Tooltip } from '../../components/ui/overlays';
import ChatAvatar from '../chat/ChatAvatar';
import { canTalk } from '../rooms/voice';
import { useCalls } from './CallProvider';
import { CallButton, CallStatus, CallTrouble, EndButton, MicButton, ScreenView, ShareButton } from './CallParts';
import './calls.css';

/** While a page shows the call itself, the floating control steps aside. */
function useSlot(id) { const { takeSlot } = useCalls(); useEffect(() => takeSlot(id), [takeSlot, id]); }
export const Faces = ({ people, size = 28 }) => <span className="call-faces" aria-hidden="true">{people.slice(0, 4).map(person => <span key={person.id} data-speaking={(person.speaking && !person.muted) || undefined}><ChatAvatar profile={person.profile} size={size} /></span>)}</span>;

export function ChatCallStrip({ conversationId }) {
  const { call, notice, people, voice, view, expand } = useCalls(), mine = call?.id === conversationId;
  useSlot(conversationId);
  if (mine ? view === 'full' : call || notice?.id !== conversationId) return null;
  return <section className="call-strip" aria-label="Call">
    {mine && <Faces people={people} />}<CallStatus />
    {mine && <div className="call-strip__buttons">{voice.screen && <button type="button" className="call-strip__screen" aria-label="Open the shared screen" onClick={expand}><ScreenView small stream={voice.screen.stream} name="Shared" /></button>}
      <MicButton side="bottom" /><ShareButton side="bottom" /><CallButton label="Open the call" side="bottom" icon={Maximize2} onClick={expand} /><EndButton side="bottom" /></div>}
    <CallTrouble /></section>;
}

/** A room's call, in one place: join it, or mute, open and leave it. */
export function RoomCall({ roomId, labels }) {
  const { room, call, voice, joinRoom, expand, can, people } = useCalls(), mine = room?.id === roomId && room.mine;
  useSlot(roomId);
  if (!can || room?.id !== roomId) return null;
  if (!mine) { const count = room.talking.length; return <Tooltip label={count ? `Join ${count} ${count === 1 ? 'person' : 'people'} in the call` : 'Start a call with this room'} side="bottom"><button type="button" className="room-call__join" data-on={count > 0 || undefined} disabled={!room.open} onClick={joinRoom}><Phone aria-hidden="true" /><span>{count ? `Join call (${count})` : labels ? 'Start a call' : 'Call'}</span></button></Tooltip>; }
  return <div className="room-call" role="group" aria-label="Call">{labels && <><Faces people={people} /><CallStatus /></>}
    {voice.busy || !voice.on ? <CallStatus /> : <><MicButton side="bottom" />{labels && <ShareButton side="bottom" />}<CallButton label="Open the call" side="bottom" icon={Maximize2} onClick={expand} /></>}<EndButton side="bottom" />{call && labels && <CallTrouble />}</div>;
}

// A shared screen beside the question, never on top of it.
import { Button } from '../../components/ui/controls';
import { Maximize2, ScreenShare } from '../../components/ui/icons';
import { CallButton, ScreenView } from '../calls/CallParts';
import { canShare } from './voice';
import { nameOf } from './RoomPeople';

export default function RoomScreenPanel({ room, calls }) {
  const { voice, room: place, joinRoom, expand, can } = calls, mine = place?.mine && voice.on, sharer = place?.sharer && nameOf(room.members.find(person => person.user_id === place.sharer) ?? {});
  if (mine && voice.screen) return <section className="room-screen" aria-label="Shared screen"><ScreenView stream={voice.screen.stream} name={sharer ?? 'Someone'}><CallButton label="Open the call window" icon={Maximize2} onClick={expand} /></ScreenView></section>;
  return <section className="room-screen room-screen--none" aria-label="Shared screen"><ScreenShare aria-hidden="true" />
    {voice.sharing ? <><h3>You are sharing your screen</h3><p>Everyone in the call can see it.</p><Button onClick={voice.stopSharing}>Stop sharing</Button></>
      : sharer ? mine ? <><h3>{sharer} is sharing</h3><p>The picture is on its way.</p></> : <><h3>{sharer} is sharing a screen</h3><p>Join the call to watch. Your microphone turns on when you join.</p><Button variant="primary" onClick={joinRoom}>Join the call</Button></>
        : <><h3>No one is sharing</h3>{!mine ? <><p>Screens are shared inside the room’s call.</p>{can && <Button disabled={!place?.open} onClick={joinRoom}>Join the call</Button>}</> : canShare() ? <><p>Your browser asks which window or tab to show.</p><Button onClick={voice.shareScreen}>Share your screen</Button></> : <p>Share from a computer. This device can only watch.</p>}</>}
    {voice.error && <p role="alert">{voice.error}</p>}</section>;
}

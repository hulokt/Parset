// Study invitations, at the top of the conversation list where you would look for them.
import { useState } from 'react';
import { Button, IconButton } from '../../components/ui/controls';
import { UsersThree, X } from '../../components/ui/icons';
import { useJoinRoom } from '../rooms/InviteToast';
import { refreshRooms, roomCommand, useRooms } from '../rooms/roomsStore';

export default function ChatStudyInvites() {
  const { rooms } = useRooms(), { join, joining } = useJoinRoom(), [busy, setBusy] = useState(null), waiting = rooms.filter(room => room.my_status === 'invited').slice(0, 3);
  const decline = async id => { setBusy(id); try { await roomCommand(id, 'decline'); } catch { /* the list below stays as it was */ } setBusy(null); void refreshRooms(); };
  if (!waiting.length) return null;
  return <ul className="chat-invites" aria-label="Study invitations">{waiting.map(room => <li key={room.id}><UsersThree aria-hidden="true" /><span><b>{room.host ? `@${room.host}` : 'A friend'} invited you to study</b><small>{room.questions} questions, {room.topic || room.name}</small></span>
    <Button size="sm" variant="primary" busy={joining === room.id} onClick={() => join(room.id)}>Join</Button><IconButton label="Decline" icon={X} disabled={busy === room.id} onClick={() => decline(room.id)} /></li>)}</ul>;
}

// Pick a friend and the invitation goes out at once.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import CopyUsername from '../../components/account/CopyUsername';
import { Button } from '../../components/ui/controls';
import { Dialog } from '../../components/ui/overlays';
import { useHandle } from '../../lib/identity';
import ChatAvatar from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import { nameOf } from './RoomPeople';

/** `members` are the people already in the room. `onInvite` resolves to true when the invitation was sent. */
export default function InviteDialog({ members = [], onInvite, onClose, problem }) {
  const { connections } = useChat(), { handle } = useHandle(), [sending, setSending] = useState(null), full = members.length >= 6;
  const invite = async id => { setSending(id); await onInvite(id); setSending(null); };
  return <Dialog open onOpenChange={next => { if (!next) onClose(); }} title="Invite friends" description="They get the invitation right away and can join while you set things up." width={460} footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
    {problem && <p className="ps-notice ps-notice--error" role="alert">{problem}</p>}
    {connections.length ? <ul className="invite-list">{connections.map(person => { const inside = members.find(item => item.user_id === person.user_id); return <li key={person.user_id}><ChatAvatar profile={person} size={44} /><strong>{person.handle ? nameOf(person) : person.label}</strong>
      {inside ? <span role="status">{inside.status === 'invited' ? 'Invited' : 'In the room'}</span> : <Button variant="primary" busy={sending === person.user_id} disabled={full || Boolean(sending)} aria-label={`Invite ${nameOf(person)}`} onClick={() => invite(person.user_id)}>Invite</Button>}</li>; })}</ul>
      : <div className="invite-none"><p className="ps-body">You have no friends here yet. Send them your username, or add them with theirs.</p>{handle && <CopyUsername handle={handle} />}<Button as={Link} to={routes.messages}>Add a friend</Button></div>}
    {full && <p className="ps-small">This room is full. It holds six people.</p>}</Dialog>;
}

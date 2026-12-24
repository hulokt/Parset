// Private rooms with people you already know: invitations, open rooms, and what you did together.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import { Button, EmptyState, Skeleton } from '../components/ui/controls';
import { ChevronRight } from '../components/ui/icons';
import ChatAvatar from '../features/chat/ChatAvatar';
import CopyUsername from '../components/account/CopyUsername';
import { useChat } from '../features/chat/ChatProvider';
import { useJoinRoom } from '../features/rooms/InviteToast';
import NewRoom from '../features/rooms/NewRoom';
import { useHandle } from '../lib/identity';
import CreateRoom, { MODES } from '../features/rooms/CreateRoom';
import { refreshRooms, roomCommand, useRooms } from '../features/rooms/roomsStore';
import { WatchLink } from '../features/tutorials/Watch';
import '../features/rooms/rooms.css';

export const roomTime = value => new Date(value).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const facts = room => [`${room.questions} question${room.questions === 1 ? '' : 's'}`, room.topic !== room.name && room.topic, MODES[room.mode].label.toLowerCase(), room.seconds && `${Math.round(room.seconds / 60)} min`].filter(Boolean).join(', ');

function Faces({ people }) {
  const { connections } = useChat();
  return <span className="room-faces" aria-hidden="true">{people.slice(0, 6).map(person => <ChatAvatar key={person.user_id} size={30} profile={{ label: person.handle, ...connections.find(item => item.user_id === person.user_id), user_id: person.user_id }} />)}</span>;
}

function RoomRow({ room }) {
  const date = new Date(room.ended_at ?? room.created_at);
  return <li className="room-row"><Link className="ps-row-link" to={routes.studyRoom(room.id)} aria-label={`Open ${room.name}`} />
    <div><strong>{room.name}</strong><small>{facts(room)}</small></div><Faces people={room.members} />
    <span className="room-row__state" data-live={room.status === 'active' || undefined}>{room.status === 'active' ? 'In progress' : room.status === 'ended' ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : room.scheduled_for ? roomTime(room.scheduled_for) : 'Waiting to start'}</span><ChevronRight aria-hidden="true" /></li>;
}

export default function StudyTogetherPage() {
  const { status, rooms } = useRooms(), { handle } = useHandle(), navigate = useNavigate(), location = useLocation(), wanted = location.state?.newRoom;
  const [creating, setCreating] = useState(wanted?.chosen ? wanted : null), [error, setError] = useState(''), [busy, setBusy] = useState(null), [showAll, setShowAll] = useState(false), { join, joining } = useJoinRoom();
  const invitations = rooms.filter(room => room.my_status === 'invited'), joined = rooms.filter(room => room.my_status === 'joined'), open = joined.filter(room => room.status !== 'ended'), past = joined.filter(room => room.status === 'ended');
  const close = () => { setCreating(null); if (wanted) navigate(location.pathname, { replace: true }); };
  const decline = async room => { setBusy(room.id); setError(''); try { await roomCommand(room.id, 'decline'); } catch (cause) { setError(cause.message); } finally { setBusy(null); void refreshRooms(); } };
  return <div className="ps-page rooms">
    <header className="ps-header"><div><div className="watch-title"><h1 className="ps-title">Study Together</h1><WatchLink id="study-together" /></div><p className="ps-body">Work through real questions with friends, live.</p></div>{handle && <CopyUsername handle={handle} />}</header>
    {error && <p className="ps-notice ps-notice--error" role="alert">{error}</p>}
    {status === 'loading' ? <div role="status" style={{ display: 'grid', gap: 12 }}><span className="ps-sr">Loading your rooms</span>{[1, 2, 3].map(item => <Skeleton key={item} height={76} radius={16} />)}</div>
      : status === 'unavailable' ? <EmptyState title="Study rooms are not switched on yet" actions={<Button as={Link} to={routes.messages}>Open Messages</Button>}>This part of Parset is not ready on our server. You can still message the people you study with.</EmptyState>
        : status === 'error' ? <EmptyState title="Your rooms did not load" actions={<Button variant="primary" onClick={refreshRooms}>Try again</Button>}>Check your connection.</EmptyState>
          : <>{invitations.length > 0 && <section aria-label="Invitations"><ul className="room-invites">{invitations.map(room => <li key={room.id}><Faces people={room.members} /><div><strong>{room.host ? `@${room.host}` : 'A friend'} invited you to study</strong><p>{facts(room)}{room.scheduled_for ? `. ${roomTime(room.scheduled_for)}` : ''}</p></div><div><Button variant="primary" busy={joining === room.id} onClick={() => join(room.id)}>Join</Button><Button busy={busy === room.id} onClick={() => decline(room)}>Decline</Button></div></li>)}</ul></section>}
              <NewRoom people={wanted?.chosen ? [] : wanted?.people} onError={setError} onMore={setCreating} />
              {open.length > 0 && <section aria-labelledby="room-open"><h2 id="room-open" className="ps-h2">Open rooms</h2><ul className="room-list">{open.map(room => <RoomRow key={room.id} room={room} />)}</ul></section>}
              {past.length > 0 && <section aria-labelledby="room-past"><h2 id="room-past" className="ps-h2">Finished</h2><ul className="room-list">{(showAll ? past : past.slice(0, 8)).map(room => <RoomRow key={room.id} room={room} />)}</ul>{past.length > 8 && !showAll && <Button size="sm" onClick={() => setShowAll(true)}>Show all {past.length}</Button>}</section>}</>}
    {creating && status !== 'unavailable' && <CreateRoom {...creating} onClose={close} onCreated={id => navigate(routes.studyRoom(id), { replace: Boolean(wanted) })} />}
  </div>;
}

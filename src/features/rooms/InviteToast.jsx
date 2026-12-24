// An invitation finds you on whatever page you are on.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { routes } from '../../app/routes';
import { Button } from '../../components/ui/controls';
import ChatAvatar from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import { refreshRooms, roomCommand, useRooms } from './roomsStore';
import './invites.css';

const KEY = 'parset:invites:hidden';
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? []; } catch { return []; } };

export function useJoinRoom() {
  const navigate = useNavigate(), [joining, setJoining] = useState(null);
  /** Anything that stops the join, such as a missing username, is explained on the room's own page. */
  const join = async id => { setJoining(id); try { await roomCommand(id, 'accept'); } catch { /* the room page says why */ } setJoining(null); void refreshRooms(); navigate(routes.studyRoom(id)); };
  return { join, joining };
}

export default function InviteToast() {
  const { connections } = useChat(), { rooms } = useRooms(), { pathname } = useLocation(), { join, joining } = useJoinRoom(), [hidden, setHidden] = useState(read);
  const room = rooms.find(item => item.my_status === 'invited' && !hidden.includes(item.id) && Date.now() - new Date(item.created_at) < 864e5);
  if (!room || pathname === routes.studyTogether || pathname === routes.studyRoom(room.id)) return null;
  const hide = () => setHidden(old => { const next = [...old, room.id].slice(-50); try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage may be blocked */ } return next; });
  return <aside className="invite-toast" role="alert"><ChatAvatar size={46} profile={{ label: room.host ?? '?', user_id: room.id, ...connections.find(item => item.handle === room.host) }} />
    <div><strong>{room.host ? `@${room.host}` : 'A friend'} invited you to study</strong><p>{room.status === 'active' ? 'The session is under way.' : `${room.questions} questions, ${room.topic || room.name}.`}</p>
      <div><Button variant="primary" busy={joining === room.id} onClick={() => join(room.id)}>Join</Button><Button onClick={hide}>Not now</Button></div></div></aside>;
}

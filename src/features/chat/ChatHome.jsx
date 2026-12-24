// What Messages shows before a chat is open: the people you study with, and the three things you do with them.
import { useNavigate } from 'react-router-dom';
import { routes } from '../../app/routes';
import CopyUsername from '../../components/account/CopyUsername';
import { Button, IconButton } from '../../components/ui/controls';
import { MessageCircle, Phone, UserPlus, Users, UsersThree } from '../../components/ui/icons';
import { Tooltip } from '../../components/ui/overlays';
import { profileLabel } from '../../lib/chat/chatProfile';
import { useHandle } from '../../lib/identity';
import { useCalls } from '../calls/CallProvider';
import ChatAvatar from './ChatAvatar';
import { WatchLink } from '../tutorials/Watch';

export default function ChatHome({ people, currentUserId, onOpen, onDialog }) {
  const navigate = useNavigate(), calls = useCalls(), { handle } = useHandle();
  const call = person => { onOpen(person.conversation_id); calls.start({ id: person.conversation_id, title: person.label || profileLabel(person), group: false, people: [{ user_id: currentUserId, name: 'You' }, { user_id: person.user_id, name: person.label || profileLabel(person) }] }); };
  if (!people.length) return <div className="chat-home"><h2 className="ps-h2">Add a friend to start</h2><p>Send them your username, or add them with theirs. You can chat, call and study together once they accept.</p>
    {handle && <CopyUsername handle={handle} />}<Button variant="primary" icon={UserPlus} onClick={() => onDialog('new')}>Add a friend</Button><WatchLink id="friends" /></div>;
  return <div className="chat-home"><header><div className="watch-title"><h2 className="ps-h2">People you study with</h2><WatchLink id="messages" /></div><div><Button size="sm" icon={UserPlus} onClick={() => onDialog('new')}>Add a friend</Button><Button size="sm" icon={Users} onClick={() => onDialog('group')}>New group</Button></div></header>
    <ul>{people.slice(0, 8).map(person => { const name = person.label || profileLabel(person); return <li key={person.user_id}><button type="button" onClick={() => onOpen(person.conversation_id)}><ChatAvatar profile={person} size={44} /><span><b>{name}</b>{person.handle && name !== `@${person.handle}` && <small>@{person.handle}</small>}</span></button>
      <Tooltip label="Message"><IconButton label={`Message ${name}`} icon={MessageCircle} onClick={() => onOpen(person.conversation_id)} /></Tooltip>
      {calls?.can && <Tooltip label="Call"><IconButton label={`Call ${name}`} icon={Phone} onClick={() => call(person)} /></Tooltip>}
      <Tooltip label="Study together"><IconButton label={`Study with ${name}`} icon={UsersThree} onClick={() => navigate(routes.studyTogether, { state: { newRoom: { people: [person.user_id] } } })} /></Tooltip></li>; })}</ul></div>;
}

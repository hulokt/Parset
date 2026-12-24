// People asking to message you, group invites, and requests you are waiting on.
import { ArrowLeft, Ban, Check, MoreHorizontal, X } from '../../components/ui/icons';
import { Button, IconButton } from '../../components/ui/controls';
import { Menu, MenuItem } from '../../components/ui/overlays';
import { formatChatTime, profileLabel } from '../../lib/chat/chatProfile';
import ChatAvatar from './ChatAvatar';

export default function ChatRequests({ directRequests, sentRequests, groupInvites, profiles, currentUserId, busy, onBack, onRespondDirect, onCancel, onRespondGroup, onBlock }) {
  const incoming = directRequests.filter(r => r.recipient_id === currentUserId), sent = sentRequests;
  const invites = groupInvites.filter(i => i.invited_user_id === currentUserId), sentInvites = groupInvites.filter(i => i.invited_by === currentUserId && i.invited_user_id !== currentUserId);
  const answer = (respond, id) => <div className="chat-request__answer">
    <Button variant="primary" size="sm" icon={Check} disabled={busy} onClick={() => respond(id, 'accept')}>Accept</Button>
    <Button size="sm" disabled={busy} onClick={() => respond(id, 'decline')}>Decline</Button></div>;
  return <>
    <header className="chat-list-head chat-list-head--sub"><IconButton label="Back to messages" icon={ArrowLeft} onClick={onBack} /><h2 className="ps-h2">Requests</h2></header>
    <div className="chat-scroll">
      {!incoming.length && !invites.length && <div className="chat-list-none"><h3>No one is waiting</h3><p>New message requests and group invites land here first.</p></div>}
      {(incoming.length > 0 || invites.length > 0) && <ul className="chat-requests">
        {incoming.map(r => { const name = r.sender_name || profileLabel(profiles[r.sender_id]); return <li key={r.id}>
          <ChatAvatar profile={profiles[r.sender_id] ?? { display_name: name }} size={48} />
          <div><b>{name}</b><small>Wants to connect</small></div><time>{formatChatTime(r.created_at)}</time>
          {r.message && <p>{r.message}</p>}
          {answer(onRespondDirect, r.id)}
          <Menu trigger={<IconButton label={`More for ${name}`} icon={MoreHorizontal} />}><MenuItem danger icon={Ban} onSelect={() => onBlock(r.sender_id)}>Block {name}</MenuItem></Menu>
        </li>; })}
        {invites.map(i => { const group = i.group_name || i.group?.name || 'Group'; return <li key={i.id}>
          <ChatAvatar profile={{ display_name: group }} isGroup size={48} />
          <div><b>{group}</b><small>{i.inviter_name || profileLabel(profiles[i.invited_by])} invited you · {i.member_count ?? 0} {i.member_count === 1 ? 'member' : 'members'}</small></div><time>{formatChatTime(i.created_at)}</time>
          {i.message && <p>{i.message}</p>}
          {answer(onRespondGroup, i.id)}
        </li>; })}
      </ul>}
      {(sent.length > 0 || sentInvites.length > 0) && <section className="chat-sent"><h3>Sent</h3><p>For privacy, we can't show whether a request was seen or declined. It leaves this list when they accept, or after 30 days.</p><ul>
        {sent.map(r => <li key={r.id}><ChatAvatar profile={{ display_name: r.label.replace(/^@/, '') }} size={40} /><div><b>{r.label}</b><small>Sent {formatChatTime(r.created_at)}</small></div>
          <Button variant="ghost" size="sm" icon={X} disabled={busy} aria-label={`Cancel request to ${r.label}`} onClick={() => onCancel(r.id)}>Cancel</Button></li>)}
        {sentInvites.map(i => <li key={i.id}><ChatAvatar profile={profiles[i.invited_user_id]} size={40} /><div><b>{profileLabel(profiles[i.invited_user_id])}</b><small>Invited to {i.group_name || 'your group'}</small></div></li>)}
      </ul></section>}
    </div>
  </>;
}

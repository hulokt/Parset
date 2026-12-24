// Details for one person: who they are, what you have shared, and block or delete.
import { ArrowLeft, Ban, Flag, MessageCircle, Trash2, X } from '../../components/ui/icons';
import { Button, IconButton } from '../../components/ui/controls';
import { profileLabel } from '../../lib/chat/chatProfile';
import { AttachmentView } from './ChatConversation';
import ChatAvatar from './ChatAvatar';

export function SharedFiles({ messages, conversationId }) {
  const files = messages.filter(m => !m.deleted_at && !m.status).flatMap(m => m.attachments ?? []).reverse();
  if (!files.length) return null;
  const images = files.filter(a => a.type === 'image'), other = files.filter(a => a.type !== 'image');
  return <section className="chat-shared"><h3>Shared</h3>
    {images.length > 0 && <div className="chat-shared__images">{images.slice(0, 9).map(a => <AttachmentView key={a.storage_path} attachment={a} conversationId={conversationId} thumb />)}</div>}
    {other.slice(0, 8).map(a => <AttachmentView key={a.storage_path} attachment={a} conversationId={conversationId} />)}
  </section>;
}

export default function ChatProfileDrawer({ profile, isSelf, isBlocked, role, online, conversationId, messages, busy, onBack, onClose, onMessage, onBlock, onUnblock, onReport, onDelete }) {
  const name = profileLabel(profile);
  return <>
    <header className="chat-details-head">{onBack && <IconButton label="Back to group" icon={ArrowLeft} onClick={onBack} />}<h2 className="ps-h3">Details</h2><IconButton label="Close details" icon={X} onClick={onClose} /></header>
    <div className="chat-scroll chat-details">
      <div className="chat-who"><ChatAvatar profile={profile} size={96} online={online || undefined} /><h3>{name}</h3>{profile?.handle && name !== `@${profile.handle}` && <p>@{profile.handle}</p>}
        {(isBlocked || role || online) && <span>{isBlocked ? 'Blocked' : role ? { owner: 'Owner', admin: 'Admin', member: 'Member' }[role] : 'Online'}</span>}
        {onMessage && !isSelf && !isBlocked && <Button variant="primary" icon={MessageCircle} onClick={onMessage}>Message</Button>}</div>
      <SharedFiles messages={messages} conversationId={conversationId} />
      {!isSelf && <div className="chat-details__end">
        {isBlocked ? <Button icon={Ban} disabled={busy} onClick={onUnblock}>Unblock</Button> : <button type="button" onClick={onBlock}><Ban aria-hidden="true" />Block {name}</button>}
        <button type="button" onClick={onReport}><Flag aria-hidden="true" />Report {name}</button>
        {onDelete && <button type="button" onClick={onDelete}><Trash2 aria-hidden="true" />Remove connection</button>}
      </div>}
    </div>
  </>;
}

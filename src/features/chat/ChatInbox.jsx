// The conversation list: search, filters, requests, pins, drafts and unread state.
import { useState } from 'react';
import { ArrowRight, Bell, BellOff, LogOut, MoreHorizontal, PictureInPicture2, Pin, PinOff, Trash2, UserPlus } from '../../components/ui/icons';
import { Tooltip } from '../../components/ui/overlays';
import { Button, IconButton, SearchInput, SegmentedControl, Skeleton } from '../../components/ui/controls';
import { Menu, MenuItem, MenuSeparator } from '../../components/ui/overlays';
import { formatChatTime, profileLabel } from '../../lib/chat/chatProfile';
import { draftKey, drafts, previewText } from '../../lib/chat/messageFormat';
import ChatAvatar from './ChatAvatar';
import ChatInboxAddMenu from './ChatInboxAddMenu';
import ChatStudyInvites from './ChatStudyInvites';

const FILTERS = [{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread' }, { value: 'groups', label: 'Groups' }];
const latest = c => Date.parse(c.last_message?.created_at ?? c.updated_at) || 0;

function usePins(userId) {
  const key = `parset:chat-pins:${userId}`;
  const [pins, setPins] = useState(() => { try { const saved = JSON.parse(localStorage.getItem(key)); return Array.isArray(saved) ? saved : []; } catch { return []; } });
  const toggle = id => {
    const next = pins.includes(id) ? pins.filter(pin => pin !== id) : [...pins, id];
    setPins(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode: pins last for this visit */ }
  };
  return [pins, toggle];
}

export default function ChatInbox({ conversations, profiles, currentUserId, activeId, loading, requestCount, hasRequests, expanded, onSelect, onOpenRequests, onMinimise, onDialog, onMute, onDelete, onLeave }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [pins, togglePin] = usePins(currentUserId);
  const needle = query.trim().toLocaleLowerCase();

  const rows = conversations.map(c => {
    const isGroup = c.type === 'group', peerId = !isGroup && c.members?.find(m => m.user_id !== currentUserId)?.user_id, last = c.last_message;
    const text = previewText(last), mine = last?.sender_id === currentUserId;
    return {
      c, isGroup, title: isGroup ? c.name || 'Group' : profileLabel(profiles[peerId]), profile: isGroup ? { display_name: c.name || 'Group', avatar_url: c.avatar_url } : profiles[peerId],
      preview: last ? `${mine ? 'You: ' : isGroup ? `${profileLabel(profiles[last.sender_id])}: ` : ''}${text}` : isGroup ? 'Group created' : 'Say hello',
      unread: c.unread_count ?? 0, muted: !!c.membership?.muted, handle: !isGroup && profiles[peerId]?.handle, pinned: pins.includes(c.id), draft: c.id === activeId ? '' : drafts.get(draftKey(currentUserId, c.id)),
    };
  }).filter(row => (filter === 'all' || (filter === 'unread' ? row.unread > 0 || row.c.id === activeId : row.isGroup)) && (!needle || `${row.title} ${row.handle || ''} ${row.preview}`.toLocaleLowerCase().includes(needle)))
    .sort((a, b) => b.pinned - a.pinned || latest(b.c) - latest(a.c));

  return <>
    <header className="chat-list-head">
      {expanded ? <h1 className="ps-title">Messages</h1> : <h2 className="ps-sr">Conversations</h2>}
      {expanded && <Tooltip label="Open in a small window" side="bottom"><IconButton label="Open in a small window" icon={PictureInPicture2} className="chat-minimise" onClick={onMinimise} /></Tooltip>}
      <ChatInboxAddMenu onDialog={onDialog} />
    </header>
    <div className="chat-list-tools">
      <SearchInput label="Search your chats" value={query} onChange={event => setQuery(event.target.value)} />
      {!needle && conversations.length > 0 && <SegmentedControl label="Show" size="sm" options={FILTERS} value={filter} onChange={setFilter} />}
    </div>
    <div className="chat-scroll">
      {!needle && <ChatStudyInvites />}
      {hasRequests && !needle && <button type="button" className="chat-requests-row" onClick={onOpenRequests}>
        <span aria-hidden="true"><UserPlus /></span><b>Requests</b>{requestCount > 0 && <em aria-label={`${requestCount} waiting`}>{requestCount}</em>}<ArrowRight aria-hidden="true" />
      </button>}
      {loading && <div className="chat-list-loading" role="status" aria-label="Loading conversations">{[0, 1, 2, 3].map(i => <div key={i}><Skeleton width={42} height={42} radius="50%" /><span><Skeleton width="55%" height={14} /><Skeleton width="85%" height={12} /></span></div>)}</div>}
      {rows.length > 0 && <ul className="chat-rows">{rows.map(({ c, isGroup, title, profile, preview, unread, pinned, muted, draft }) => <li key={c.id}>
        <button type="button" className="chat-card" aria-current={activeId === c.id || undefined} data-unread={(unread > 0 && !muted) || undefined} onClick={() => onSelect(c.id)}>
          <ChatAvatar profile={profile} isGroup={isGroup} size={42} />
          <span className="chat-card__name">{title}</span>
          <time>{muted && <BellOff aria-label="Muted" />}{pinned && <Pin fill="currentColor" aria-label="Pinned" />}{formatChatTime(c.last_message?.created_at ?? c.updated_at)}</time>
          <span className="chat-card__text">{draft ? <><b>Draft:</b> {draft}</> : preview}</span>
          {unread > 0 && <em aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</em>}
        </button>
        <Menu trigger={<IconButton label={`Options for ${title}`} icon={MoreHorizontal} className="chat-card__more" />}>
          <MenuItem icon={pinned ? PinOff : Pin} onSelect={() => togglePin(c.id)}>{pinned ? 'Unpin' : 'Pin to top'}</MenuItem>
          <MenuItem icon={muted ? Bell : BellOff} onSelect={() => onMute(c, !muted)}>{muted ? 'Unmute' : 'Mute'}</MenuItem><MenuSeparator />
          {isGroup ? c.membership?.role !== 'owner' && <MenuItem danger icon={LogOut} onSelect={() => onLeave(c)}>Leave group</MenuItem> : <MenuItem danger icon={Trash2} onSelect={() => onDelete(c)}>Remove connection</MenuItem>}
        </Menu>
      </li>)}</ul>}
      {!loading && !rows.length && <div className="chat-list-none">
        {needle ? <><h3>No matches</h3><p>This searches the chats you already have.</p><Button onClick={() => onDialog('new')}>Add someone new</Button></>
          : conversations.length ? <><h3>{filter === 'unread' ? 'All caught up' : 'No groups yet'}</h3><p>{filter === 'unread' ? 'New messages show up here.' : 'Start one to study with several people.'}</p>{filter === 'groups' && <Button onClick={() => onDialog('group')}>New group</Button>}</>
            : <><h3>No conversations yet</h3><p>Add a friend with their exact username or email. You can chat once they accept.</p><Button variant="primary" onClick={() => onDialog('new')}>Add someone</Button></>}
      </div>}
    </div>
  </>;
}

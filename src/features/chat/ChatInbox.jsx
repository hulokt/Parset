// Conversation list with last message preview and unread state.
import React, { useState } from 'react';
import { Search } from '../../components/ui/icons';
import ChatAvatar from './ChatAvatar';
import ChatInboxAddMenu from './ChatInboxAddMenu';
import { profileLabel, formatChatTime } from '../../lib/chat/chatProfile';

function groupChatAvatarProfile(conversation) {
  if (!conversation) return { display_name: 'Group' };
  return {
    display_name: conversation.name || 'Group',
    avatar_url: conversation.avatar_url ?? null,
  };
}

export default function ChatInbox({
  conversations,
  profiles,
  currentUserId,
  activeId,
  onSelect,
  onStartChat,
  onOpenContacts,
  onFindPeople,
  onCreateGroup,
}) {
  const [query, setQuery] = useState('');
  const addMenu = (
    <ChatInboxAddMenu
      onOpenContacts={onOpenContacts}
      onFindPeople={onFindPeople}
      onCreateGroup={onCreateGroup}
    />
  );

  if (!conversations.length) {
    return (
      <div className="chat-inbox-wrap">
        <div className="chat-inbox-toolbar">
          <span className="chat-inbox-toolbar__label">Chats</span>
          {addMenu}
        </div>
        <div className="chat-empty">
          <h4>No conversations yet</h4>
          <p className="text-sm mb-4">Message a contact, find someone new, or create a group.</p>
          <button type="button" className="chat-btn chat-btn-primary" onClick={onStartChat}>
            Find people
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-inbox-wrap">
      <div className="chat-inbox-toolbar">
        <label className="chat-inbox-search"><Search size={15} aria-hidden="true" /><input type="search" aria-label="Search conversations" placeholder="Search chats" value={query} onChange={event => setQuery(event.target.value)} /></label>
        {addMenu}
      </div>
      <div className="chat-scroll">
      {conversations.map((c) => {
        const isGroup = c.type === 'group';
        const other = !isGroup
          ? (c.members ?? []).find((m) => m.user_id !== currentUserId)
          : null;
        const title = isGroup
          ? c.name || 'Group'
          : profileLabel(profiles[other?.user_id], currentUserId);
        const last = c.last_message;
        const senderProfile = last ? profiles[last.sender_id] : null;
        const preview = last
          ? `${isGroup && last.sender_id !== currentUserId ? `${profileLabel(senderProfile, currentUserId)}: ` : ''}${last.body}`
          : 'No messages yet';
        const needle = query.trim().toLocaleLowerCase();
        if (needle && !`${title} ${preview}`.toLocaleLowerCase().includes(needle)) return null;

        return (
          <button
            key={c.id}
            type="button"
            className={`chat-card ${activeId === c.id ? 'active' : ''}`}
            onClick={() => onSelect(c.id)}
          >
            <ChatAvatar
              profile={isGroup ? groupChatAvatarProfile(c) : profiles[other?.user_id]}
              isGroup={isGroup}
            />
            <div className="chat-card-main">
              <div className="chat-card-top">
                <p className="chat-card-name">
                  {title}
                  {isGroup && <span className="chat-tag ml-2">Group</span>}
                </p>
                <span className="chat-card-time">
                  {formatChatTime(last?.created_at ?? c.updated_at)}
                </span>
              </div>
              <p className="chat-card-preview">{preview}</p>
            </div>
            {(c.unread_count ?? 0) > 0 && (
              <span className="chat-badge">{c.unread_count > 99 ? '99+' : c.unread_count}</span>
            )}
          </button>
        );
      })}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import ChatAvatar from './ChatAvatar';
import { formatChatTime } from '../../lib/chat/chatProfile';

export default function ChatGroups({
  groups,
  onOpenGroup,
  onCreateGroup,
  loading,
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [allowInvites, setAllowInvites] = useState(false);
  const [maxMembers, setMaxMembers] = useState(50);
  const [error, setError] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Group name is required');
      return;
    }
    try {
      await onCreateGroup({
        name: trimmed,
        description: description.trim(),
        allow_member_invites: allowInvites,
        max_members: Math.min(50, Math.max(2, parseInt(maxMembers, 10) || 50)),
      });
      setShowCreate(false);
      setName('');
      setDescription('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="chat-scroll">
      <div className="p-3 border-b border-[var(--chat-border-soft)]">
        <button
          type="button"
          className="chat-btn chat-btn-primary w-full"
          onClick={() => setShowCreate((v) => !v)}
        >
          {showCreate ? 'Cancel' : 'Create group'}
        </button>
      </div>

      {showCreate && (
        <form className="p-3 space-y-2 border-b border-[var(--chat-border-soft)]" onSubmit={handleCreate}>
          <input
            className="chat-input"
            maxLength={40}
            placeholder="Group name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <textarea
            className="chat-textarea"
            maxLength={200}
            rows={2}
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label className="text-xs block">
            Max members (2–50)
            <input
              type="number"
              min={2}
              max={50}
              className="chat-input mt-1"
              value={maxMembers}
              onChange={(e) => setMaxMembers(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={allowInvites}
              onChange={(e) => setAllowInvites(e.target.checked)}
            />
            Allow members to invite others
          </label>
          {error && <div className="chat-alert chat-alert-error">{error}</div>}
          <button type="submit" className="chat-btn chat-btn-primary w-full" disabled={loading}>
            Create
          </button>
        </form>
      )}

      {!groups.length && !showCreate && (
        <div className="chat-empty">
          <h4>No groups yet</h4>
          <p className="text-sm">Create a group to chat with multiple people.</p>
        </div>
      )}

      {groups.map((g) => (
        <button
          key={g.id}
          type="button"
          className="chat-card"
          onClick={() => onOpenGroup(g.id)}
        >
          <ChatAvatar
            profile={{
              display_name: g.name || 'Group',
              avatar_url: g.avatar_url ?? null,
            }}
            isGroup
          />
          <div className="chat-card-main">
            <div className="chat-card-top">
              <p className="chat-card-name">{g.name || 'Group'}</p>
              <span className="chat-card-time">
                {formatChatTime(g.last_message?.created_at ?? g.updated_at)}
              </span>
            </div>
            <p className="chat-card-preview">
              {g.description || `${g.member_count ?? 0} members`}
              {' · '}
              {g.membership?.role ?? 'member'}
            </p>
          </div>
          {(g.unread_count ?? 0) > 0 && (
            <span className="chat-badge">{g.unread_count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

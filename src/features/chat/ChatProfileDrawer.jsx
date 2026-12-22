// Side drawer with profile info and block/unblock actions.
import React from 'react';
import { X } from '../../components/ui/icons';
import ChatAvatar from './ChatAvatar';
import { profileLabel } from '../../lib/chat/chatProfile';

export default function ChatProfileDrawer({
  profile,
  userId,
  role,
  online,
  showOnline,
  isSelf,
  isBlocked,
  canOpenChat,
  onClose,
  onOpenChat,
  onBlock,
  onUnblock,
  busy,
}) {
  if (!userId) return null;

  const name = profile?.label || profileLabel(profile) || 'User';
  const email = profile?.email || '—';

  return (
    <>
      <div className="chat-profile-backdrop" onClick={onClose} aria-hidden />
      <aside className="chat-profile-drawer" role="dialog" aria-label="User profile">
        <header className="chat-profile-drawer-header">
          <h3>Profile</h3>
          <button type="button" className="chat-icon-btn" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </header>
        <div className="chat-profile-drawer-body">
          <div className="chat-profile-hero">
            <ChatAvatar profile={profile} size={64} online={showOnline && online} />
            <h4>{name}</h4>
            <p className="chat-profile-email">{email}</p>
            {showOnline && online != null && !isSelf && (
              <p className="chat-profile-status">{online ? 'Online' : 'Offline'}</p>
            )}
            {role && <span className="chat-tag">{role}</span>}
          </div>

          <div className="chat-profile-field">
            <span className="chat-profile-field-label">Bio</span>
            <p className="chat-profile-field-value">
              {profile?.bio?.trim() || 'No bio yet.'}
            </p>
          </div>

          <div className="chat-profile-actions">
            {canOpenChat && onOpenChat && (
              <button type="button" className="chat-btn chat-btn-primary w-full" onClick={onOpenChat} disabled={busy}>
                Open chat
              </button>
            )}
            {!isSelf && isBlocked && onUnblock && (
              <button type="button" className="chat-btn w-full" onClick={onUnblock} disabled={busy}>
                Unblock
              </button>
            )}
            {!isSelf && !isBlocked && onBlock && (
              <button type="button" className="chat-btn chat-btn-danger w-full" onClick={onBlock} disabled={busy}>
                Block
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

// Group name, members, invites, and role management.
import React, { useEffect, useState } from 'react';
import ChatAvatar from './ChatAvatar';
import { profileLabel, formatFullTime } from '../../lib/chat/chatProfile';
import ChatPeople from './ChatPeople';

const GROUP_STATUS = {
  can_invite: { label: 'Can invite', canInvite: true },
  already_member: { label: 'Already in this group', canInvite: false },
  invite_pending: { label: 'Invite pending', canInvite: false },
  you_blocked: { label: 'You blocked this user', canInvite: false },
  blocked_you: { label: 'This user cannot be invited', canInvite: false },
  connected: { label: 'Can invite', canInvite: true },
  available: { label: 'Can invite', canInvite: true },
};

export default function ChatGroupSettings({
  conversation,
  members,
  pendingInvites,
  profiles,
  currentUserId,
  myRole,
  onBack,
  onSave,
  onUploadGroupPhoto,
  onInvite,
  onLoadContacts,
  onRemove,
  onPromote,
  onDemote,
  onLeave,
  onArchive,
  onSearch,
  loading,
  onOpenProfile,
}) {
  const isOwner = myRole === 'owner';
  const isAdmin = myRole === 'admin' || isOwner;
  const [name, setName] = useState(conversation?.name ?? '');
  const [description, setDescription] = useState(conversation?.description ?? '');
  const [allowInvites, setAllowInvites] = useState(!!conversation?.allow_member_invites);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteTab, setInviteTab] = useState('contacts');
  const [contacts, setContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [msg, setMsg] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(conversation?.avatar_url ?? null);

  useEffect(() => {
    setAvatarPreview(conversation?.avatar_url ?? null);
  }, [conversation?.avatar_url]);

  useEffect(() => {
    if (!showInvite || inviteTab !== 'contacts' || !onLoadContacts) return;
    setContactsLoading(true);
    onLoadContacts()
      .then((data) => {
        setContacts(data.contacts ?? []);
      })
      .catch((e) => setMsg({ type: 'error', text: e.message }))
      .finally(() => setContactsLoading(false));
  }, [showInvite, inviteTab, onLoadContacts]);

  const handleSave = async () => {
    try {
      await onSave({ name: name.trim(), description: description.trim(), allow_member_invites: allowInvites });
      setMsg({ type: 'success', text: 'Group updated.' });
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  const inviteContact = async (userId) => {
    try {
      await onInvite(userId, '');
      setMsg({ type: 'success', text: 'Invite sent.' });
      const data = await onLoadContacts();
      setContacts(data.contacts ?? []);
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  return (
    <div className="chat-scroll">
      <header className="chat-conv-header">
        <button type="button" className="chat-btn chat-btn-sm" onClick={onBack}>←</button>
        <div className="chat-conv-header-info">
          <h3>Group settings</h3>
          <p>{conversation?.name}</p>
        </div>
      </header>

      {msg && (
        <div className={`chat-alert chat-alert-${msg.type === 'error' ? 'error' : 'success'}`}>
          {msg.text}
        </div>
      )}

      <div className="p-3 space-y-2">
        {isAdmin && onUploadGroupPhoto && (
          <div className="chat-group-photo-row">
            <ChatAvatar
              profile={{ display_name: name, avatar_url: avatarPreview }}
              isGroup
              size={56}
            />
            <div className="chat-group-photo-actions">
              <label className="chat-btn chat-btn-sm">
                {photoBusy ? 'Uploading…' : 'Change group photo'}
                <input
                  type="file"
                  className="hidden"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={photoBusy || loading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setPhotoBusy(true);
                    setMsg(null);
                    try {
                      const url = await onUploadGroupPhoto(file);
                      setAvatarPreview(url);
                      setMsg({ type: 'success', text: 'Group photo updated.' });
                    } catch (err) {
                      setMsg({ type: 'error', text: err.message });
                    } finally {
                      setPhotoBusy(false);
                    }
                  }}
                />
              </label>
              <p className="text-[12px] text-[var(--chat-muted)] m-0">WebP, max 32 KB</p>
            </div>
          </div>
        )}
        {isAdmin ? (
          <>
            <input className="chat-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <textarea
              className="chat-textarea"
              rows={2}
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <label className="flex gap-2 text-xs items-center">
              <input type="checkbox" checked={allowInvites} onChange={(e) => setAllowInvites(e.target.checked)} />
              Allow member invites
            </label>
            <button type="button" className="chat-btn chat-btn-primary w-full" onClick={handleSave} disabled={loading}>
              Save changes
            </button>
            <button type="button" className="chat-btn w-full" onClick={() => setShowInvite((v) => !v)}>
              {showInvite ? 'Hide invite' : 'Invite member'}
            </button>
          </>
        ) : (
          <>
            <p className="text-sm font-medium m-0">{conversation?.name}</p>
            <p className="text-xs text-[var(--chat-muted)]">{conversation?.description || 'No description'}</p>
          </>
        )}
      </div>

      {showInvite && isAdmin && (
        <div className="border-t border-[var(--chat-border-soft)]">
          <div className="flex border-b border-[var(--chat-border-soft)]">
            <button
              type="button"
              className={`flex-1 py-2 text-xs ${inviteTab === 'contacts' ? 'font-semibold border-b-2 border-[var(--chat-accent)]' : ''}`}
              onClick={() => setInviteTab('contacts')}
            >
              My contacts
            </button>
            <button
              type="button"
              className={`flex-1 py-2 text-xs ${inviteTab === 'search' ? 'font-semibold border-b-2 border-[var(--chat-accent)]' : ''}`}
              onClick={() => setInviteTab('search')}
            >
              Search users
            </button>
          </div>
          {inviteTab === 'contacts' && (
            <div className="p-2">
              {contactsLoading && <p className="text-xs text-center py-2">Loading contacts…</p>}
              {!contactsLoading && !contacts.length && (
                <p className="text-xs text-[var(--chat-muted)] px-2 py-3">No direct chat contacts yet.</p>
              )}
              {contacts.map((c) => {
                const st = GROUP_STATUS[c.status] ?? GROUP_STATUS.can_invite;
                return (
                  <div key={c.user_id} className="chat-member-row">
                    <ChatAvatar profile={c} size={36} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium m-0">{c.label || profileLabel(c)}</p>
                      <p className="text-xs text-[var(--chat-muted)] m-0">{c.email || '—'}</p>
                      <p className="text-[12px] text-[var(--chat-muted)]">{st.label}</p>
                    </div>
                    {st.canInvite && (
                      <button
                        type="button"
                        className="chat-btn chat-btn-sm chat-btn-primary"
                        disabled={loading}
                        onClick={() => inviteContact(c.user_id)}
                      >
                        Invite
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {inviteTab === 'search' && (
            <ChatPeople
              onSearch={(q) => onSearch(q, conversation.id)}
              onInviteToGroup={onInvite}
              groupInviteId={conversation.id}
              sending={loading}
            />
          )}
        </div>
      )}

      <p className="chat-section-title">Members ({members.filter((m) => m.status === 'active').length})</p>
      {members.filter((m) => m.status === 'active').map((m) => {
        const p = profiles[m.user_id];
        return (
          <div key={m.user_id} className="chat-member-row">
            <button type="button" className="chat-people-card-main flex-1" onClick={() => onOpenProfile?.(m.user_id, { role: m.role })}>
              <ChatAvatar profile={p} size={36} />
              <div className="flex-1 min-w-0 text-left">
                <p className="text-sm font-medium m-0">{profileLabel(p, currentUserId)}</p>
                <p className="text-xs text-[var(--chat-muted)] m-0">{p?.email}</p>
                <p className="text-[12px] text-[var(--chat-muted)] capitalize">{m.role}</p>
              </div>
            </button>
            {isOwner && m.user_id !== currentUserId && m.role === 'member' && (
              <button type="button" className="chat-btn chat-btn-sm" onClick={() => onPromote(m.user_id)}>
                Promote
              </button>
            )}
            {isOwner && m.role === 'admin' && (
              <button type="button" className="chat-btn chat-btn-sm" onClick={() => onDemote(m.user_id)}>
                Demote
              </button>
            )}
            {isAdmin && m.user_id !== currentUserId && m.role !== 'owner' && (
              <button type="button" className="chat-btn chat-btn-danger chat-btn-sm" onClick={() => onRemove(m.user_id)}>
                Remove
              </button>
            )}
          </div>
        );
      })}

      {pendingInvites?.length > 0 && isAdmin && (
        <>
          <p className="chat-section-title">Pending invites</p>
          {pendingInvites.map((inv) => (
            <div key={inv.id} className="px-3 py-2 text-xs text-[var(--chat-muted)]">
              {profileLabel(profiles[inv.invited_user_id], currentUserId)} — pending
            </div>
          ))}
        </>
      )}

      <div className="p-3 flex flex-col gap-2">
        {!isOwner && (
          <button type="button" className="chat-btn w-full" onClick={onLeave} disabled={loading}>
            Leave group
          </button>
        )}
        {isOwner && (
          <button type="button" className="chat-btn chat-btn-danger w-full" onClick={onArchive} disabled={loading}>
            Archive group
          </button>
        )}
      </div>
    </div>
  );
}

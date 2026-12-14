// User search and invite flows for starting DMs or adding group members.
import React, { useEffect, useState } from 'react';
import ChatAvatar from './ChatAvatar';
import { profileLabel } from '../../lib/chat/chatProfile';

const DM_STATUS_UI = {
  self: { message: 'This is you.', canSend: false },
  you_blocked: { message: 'You blocked this user.', canSend: false },
  blocked_you: { message: 'User blocked you.', canSend: false },
  blocked: { message: 'This user blocked you or cannot be contacted.', canSend: false },
  request_sent: { message: 'Request pending.', canSend: false },
  request_received: { message: 'This user already sent you a request. Check Requests.', canSend: false },
  connected: { message: null, canSend: false, openChat: true },
  requests_disabled: { message: 'User does not allow direct requests.', canSend: false },
  available: { message: null, canSend: true },
};

const GROUP_STATUS_UI = {
  self: { message: 'This is you.', canSend: false },
  you_blocked: { message: 'You blocked this user.', canSend: false },
  blocked_you: { message: 'This user cannot be invited.', canSend: false },
  can_invite: { message: null, canSend: true },
  already_member: { message: 'Already in this group.', canSend: false },
  invite_pending: { message: 'Invite pending.', canSend: false },
  connected: { message: null, canSend: true },
  available: { message: null, canSend: true },
};

const REQUEST_MAX = 300;

function ContactCard({
  contact,
  profile,
  isBlocked,
  onOpenChat,
  onOpenProfile,
  onBlock,
  onUnblock,
  busy,
}) {
  const p = profile || contact;
  return (
    <div className={`chat-people-card ${isBlocked ? 'chat-people-card-blocked' : ''}`}>
      <button type="button" className="chat-people-card-main" onClick={() => onOpenProfile(contact.user_id)}>
        <ChatAvatar profile={p} size={40} />
        <div className="chat-people-card-info">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="chat-people-card-name">{contact.label || profileLabel(p)}</p>
            {isBlocked && <span className="chat-tag chat-tag-blocked">Blocked</span>}
          </div>
          <p className="chat-people-card-email">{contact.email || p?.email || '—'}</p>
        </div>
      </button>
      <div className="chat-people-card-actions">
        <button type="button" className="chat-btn chat-btn-sm chat-btn-primary" disabled={busy} onClick={() => onOpenChat(contact.conversation_id)}>
          Open chat
        </button>
        <button type="button" className="chat-btn chat-btn-sm" disabled={busy} onClick={() => onOpenProfile(contact.user_id)}>
          Profile
        </button>
        {isBlocked ? (
          <button type="button" className="chat-btn chat-btn-sm" disabled={busy} onClick={() => onUnblock(contact.user_id)}>
            Unblock
          </button>
        ) : (
          <button type="button" className="chat-btn chat-btn-sm chat-btn-danger" disabled={busy} onClick={() => onBlock(contact.user_id)}>
            Block
          </button>
        )}
      </div>
    </div>
  );
}

function BlockedCard({ row, profile, onUnblock, busy }) {
  return (
    <div className="chat-people-card">
      <div className="chat-people-card-main">
        <ChatAvatar profile={profile} size={40} />
        <div className="chat-people-card-info">
          <p className="chat-people-card-name">{profileLabel(profile)}</p>
          <p className="chat-people-card-email">{profile?.email || row.blocked_id}</p>
        </div>
      </div>
      <div className="chat-people-card-actions">
        <button type="button" className="chat-btn chat-btn-sm" disabled={busy} onClick={() => onUnblock(row.blocked_id)}>
          Unblock
        </button>
      </div>
    </div>
  );
}

function SearchResultCard({
  result,
  groupInviteId,
  contacts,
  onOpenProfile,
  onOpenChat,
  onSendRequest,
  onInviteToGroup,
  sending,
}) {
  const [note, setNote] = useState('');
  const [requestSent, setRequestSent] = useState(false);
  const [error, setError] = useState(null);

  const statusMap = groupInviteId ? GROUP_STATUS_UI : DM_STATUS_UI;
  const ui = statusMap[result.status] ?? (groupInviteId ? GROUP_STATUS_UI.can_invite : DM_STATUS_UI.available);
  const canSend = statusMap[result.status]?.canSend ?? false;
  const canOpenChat = !groupInviteId && result.status === 'connected';
  const connectedConvId = result.conversation_id
    ?? contacts.find((c) => c.user_id === result.user_id)?.conversation_id;

  const handleSend = async () => {
    if (!canSend) return;
    setError(null);
    try {
      if (groupInviteId && onInviteToGroup) {
        await onInviteToGroup(result.user_id, note.trim());
      } else {
        await onSendRequest(result.user_id, note.trim());
        setRequestSent(true);
      }
      setNote('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="chat-people-search-result">
      <button type="button" className="chat-people-card-main w-full" onClick={() => onOpenProfile?.(result.user_id)}>
        <ChatAvatar profile={result} size={40} />
        <div className="chat-people-card-info text-left">
          <p className="chat-people-card-name">{result.label || profileLabel(result)}</p>
          <p className="chat-people-card-email">{result.email || '—'}</p>
        </div>
      </button>
      {ui.message && <div className="chat-alert chat-alert-info mt-2">{ui.message}</div>}
      {error && <div className="chat-alert chat-alert-error mt-2">{error}</div>}
      {canOpenChat && connectedConvId && (
        <button
          type="button"
          className="chat-btn chat-btn-primary w-full mt-2"
          disabled={sending}
          onClick={() => onOpenChat(connectedConvId)}
        >
          Open chat
        </button>
      )}
      {canSend && !requestSent && (
        <>
          <textarea
            className="chat-textarea mt-2"
            rows={2}
            maxLength={REQUEST_MAX}
            placeholder="Optional message"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button type="button" className="chat-btn chat-btn-primary w-full mt-2" disabled={sending} onClick={handleSend}>
            {sending ? 'Sending…' : groupInviteId ? 'Send group invite' : 'Send request'}
          </button>
        </>
      )}
      {requestSent && (
        <div className="chat-alert chat-alert-info mt-2">Request sent.</div>
      )}
    </div>
  );
}

function FindPeopleSearch({
  onSearch,
  onSendRequest,
  onOpenChat,
  onOpenProfile,
  contacts = [],
  groupInviteId,
  onInviteToGroup,
  sending,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const runSearch = async (e) => {
    e.preventDefault();
    const q = query.trim();
    setHasSearched(true);

    if (!q || q.length < 2) {
      setError('Enter at least 2 characters (name or email).');
      setResults([]);
      return;
    }

    setSearching(true);
    setError(null);
    setResults([]);
    try {
      const data = await onSearch(q);
      setResults(data.users ?? []);
    } catch (err) {
      setError(err.message);
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const showNoResults = hasSearched && !searching && !error && !results.length;

  return (
    <div className="chat-find-search">
      <p className="chat-find-search__intro">Find someone by name or email.</p>
      <form onSubmit={runSearch} className="chat-find-search__form">
        <label className="chat-find-search__label" htmlFor="chat-find-query">
          Search
        </label>
        <input
          id="chat-find-query"
          className="chat-input chat-find-search__input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Smith or alex@school.edu"
          autoComplete="off"
        />
        <button type="submit" className="chat-btn chat-btn-primary chat-find-search__submit" disabled={searching || sending}>
          {searching ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error && <div className="chat-alert chat-alert-error">{error}</div>}
      {showNoResults && <div className="chat-alert chat-alert-info">No users found.</div>}

      {results.length > 1 && (
        <p className="text-xs text-[var(--chat-muted)] mb-2">{results.length} matches</p>
      )}

      <div className="space-y-3">
        {results.map((result) => (
          <SearchResultCard
            key={result.user_id}
            result={result}
            groupInviteId={groupInviteId}
            contacts={contacts}
            onOpenProfile={onOpenProfile}
            onOpenChat={onOpenChat}
            onSendRequest={onSendRequest}
            onInviteToGroup={onInviteToGroup}
            sending={sending}
          />
        ))}
      </div>
    </div>
  );
}

export default function ChatPeople({
  contacts = [],
  blocked = [],
  blockedIds = new Set(),
  profiles = {},
  onOpenChat,
  onOpenProfile,
  onBlock,
  onUnblock,
  onSearch,
  onSendRequest,
  sending,
  groupInviteId,
  onInviteToGroup,
  busy,
  initialSection,
}) {
  const [section, setSection] = useState(initialSection || 'contacts');

  useEffect(() => {
    if (initialSection) setSection(initialSection);
  }, [initialSection]);

  if (groupInviteId) {
    return (
      <div className="chat-scroll p-3">
        <FindPeopleSearch
          onSearch={onSearch}
          onSendRequest={onSendRequest}
          onOpenProfile={onOpenProfile}
          groupInviteId={groupInviteId}
          onInviteToGroup={onInviteToGroup}
          sending={sending}
        />
      </div>
    );
  }

  return (
    <div className="chat-scroll">
      <div className="chat-people-subnav" role="tablist" aria-label="People views">
        {[
          { id: 'contacts', label: 'Contacts' },
          { id: 'find', label: 'Find' },
          { id: 'blocked', label: 'Blocked' },
        ].map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            className={`chat-people-subnav__btn ${section === id ? 'active' : ''}`}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="p-3">
        {section === 'contacts' && (
          <>
            {!contacts.length && (
              <p className="chat-empty text-sm py-6">No contacts yet. Search for someone to start a chat.</p>
            )}
            {contacts.map((c) => (
              <ContactCard
                key={c.user_id}
                contact={c}
                profile={profiles[c.user_id]}
                isBlocked={blockedIds.has(c.user_id)}
                onOpenChat={onOpenChat}
                onOpenProfile={onOpenProfile}
                onBlock={onBlock}
                onUnblock={onUnblock}
                busy={busy}
              />
            ))}
          </>
        )}

        {section === 'find' && (
          <FindPeopleSearch
            onSearch={onSearch}
            onSendRequest={onSendRequest}
            onOpenChat={onOpenChat}
            onOpenProfile={onOpenProfile}
            contacts={contacts}
            sending={sending}
          />
        )}

        {section === 'blocked' && (
          <>
            {!blocked.length && (
              <p className="chat-empty text-sm py-6">No blocked users.</p>
            )}
            {blocked.map((row) => (
              <BlockedCard
                key={row.id || row.blocked_id}
                row={row}
                profile={profiles[row.blocked_id]}
                onUnblock={onUnblock}
                busy={busy}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

export { FindPeopleSearch };

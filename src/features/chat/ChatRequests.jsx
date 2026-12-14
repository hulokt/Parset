// Incoming direct-message and group-invite requests.
import React, { useState } from 'react';
import ChatAvatar from './ChatAvatar';
import { profileLabel, formatFullTime } from '../../lib/chat/chatProfile';

function useActionState() {
  const [busyKey, setBusyKey] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const run = async (key, fn) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ key, type: 'success', text: 'Done.' });
    } catch (e) {
      setFeedback({ key, type: 'error', text: e.message });
    } finally {
      setBusyKey(null);
    }
  };

  return { busyKey, feedback, run };
}

function DirectCard({ req, profiles, currentUserId, incoming, onRespond, onBlock, actionState }) {
  const peerId = incoming ? req.sender_id : req.recipient_id;
  const peer = profiles[peerId];
  const name = incoming
    ? (req.sender_name || profileLabel(peer, currentUserId))
    : (req.recipient_name || profileLabel(peer, currentUserId));
  const email = incoming ? (req.sender_email || peer?.email) : (req.recipient_email || peer?.email);
  const prefix = `direct-${req.id}`;

  return (
    <div className="chat-request-card">
      <div className="flex gap-3">
        <ChatAvatar profile={peer} />
        <div className="flex-1 min-w-0">
          <h4>{name}</h4>
          <p className="chat-request-meta">{email || '—'}</p>
          {req.message && <p className="text-sm mt-2">{req.message}</p>}
          <p className="chat-request-meta">{formatFullTime(req.created_at)}</p>
          {!incoming && (
            <p className="chat-request-meta">
              Status: <strong>{req.status}</strong>
            </p>
          )}
          {actionState.feedback?.key?.startsWith(prefix) && (
            <p className={`text-xs mt-1 ${actionState.feedback.type === 'error' ? 'text-red-600' : 'text-green-700'}`}>
              {actionState.feedback.text}
            </p>
          )}
          <div className="chat-request-actions">
            {incoming && req.status === 'pending' && (
              <>
                <button
                  type="button"
                  className="chat-btn chat-btn-primary chat-btn-sm"
                  disabled={!!actionState.busyKey}
                  onClick={() => actionState.run(`${prefix}-accept`, () => onRespond(req.id, 'accept'))}
                >
                  {actionState.busyKey === `${prefix}-accept` ? '…' : 'Accept'}
                </button>
                <button
                  type="button"
                  className="chat-btn chat-btn-sm"
                  disabled={!!actionState.busyKey}
                  onClick={() => actionState.run(`${prefix}-decline`, () => onRespond(req.id, 'decline'))}
                >
                  {actionState.busyKey === `${prefix}-decline` ? '…' : 'Decline'}
                </button>
                <button
                  type="button"
                  className="chat-btn chat-btn-danger chat-btn-sm"
                  disabled={!!actionState.busyKey}
                  onClick={() => actionState.run(`${prefix}-block`, () => onBlock(peerId))}
                >
                  {actionState.busyKey === `${prefix}-block` ? '…' : 'Block'}
                </button>
              </>
            )}
            {!incoming && req.status === 'pending' && (
              <button
                type="button"
                className="chat-btn chat-btn-sm"
                disabled={!!actionState.busyKey}
                onClick={() => actionState.run(`${prefix}-cancel`, () => onRespond(req.id, 'cancel'))}
              >
                {actionState.busyKey === `${prefix}-cancel` ? '…' : 'Cancel'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GroupInviteCard({ inv, profiles, currentUserId, onRespond, actionState }) {
  const incoming = inv.invited_user_id === currentUserId;
  const inviter = profiles[inv.invited_by];
  const inviterName = inv.inviter_name || profileLabel(inviter, currentUserId);
  const inviterEmail = inv.inviter_email || inviter?.email;
  const prefix = `group-${inv.id}`;

  return (
    <div className="chat-request-card">
      <h4>{inv.group_name || inv.group?.name || 'Group invite'}</h4>
      <p className="chat-request-meta">
        From {inviterName}
        {inviterEmail ? ` · ${inviterEmail}` : ''}
      </p>
      <p className="chat-request-meta">
        {inv.member_count ?? 0} member{(inv.member_count ?? 0) === 1 ? '' : 's'}
        {' · '}
        {inv.status}
      </p>
      {inv.message && <p className="text-sm mt-2">{inv.message}</p>}
      <p className="chat-request-meta">{formatFullTime(inv.created_at)}</p>
      {actionState.feedback?.key?.startsWith(prefix) && (
        <p className={`text-xs mt-1 ${actionState.feedback.type === 'error' ? 'text-red-600' : 'text-green-700'}`}>
          {actionState.feedback.text}
        </p>
      )}
      {incoming && inv.status === 'pending' && (
        <div className="chat-request-actions">
          <button
            type="button"
            className="chat-btn chat-btn-primary chat-btn-sm"
            disabled={!!actionState.busyKey}
            onClick={() => actionState.run(`${prefix}-accept`, () => onRespond(inv.id, 'accept'))}
          >
            {actionState.busyKey === `${prefix}-accept` ? '…' : 'Accept'}
          </button>
          <button
            type="button"
            className="chat-btn chat-btn-sm"
            disabled={!!actionState.busyKey}
            onClick={() => actionState.run(`${prefix}-decline`, () => onRespond(inv.id, 'decline'))}
          >
            {actionState.busyKey === `${prefix}-decline` ? '…' : 'Decline'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function ChatRequests({
  directRequests,
  groupInvites,
  profiles,
  currentUserId,
  onRespondDirect,
  onRespondGroup,
  onBlock,
}) {
  const actionState = useActionState();

  const incomingDirect = directRequests.filter(
    (r) => r.recipient_id === currentUserId && r.status === 'pending',
  );
  const outgoingDirect = directRequests.filter(
    (r) => r.sender_id === currentUserId && r.status === 'pending',
  );
  const incomingInvites = groupInvites.filter(
    (i) => i.invited_user_id === currentUserId && i.status === 'pending',
  );

  const empty =
    !incomingDirect.length &&
    !outgoingDirect.length &&
    !incomingInvites.length;

  if (empty) {
    return (
      <div className="chat-empty">
        <h4>No requests</h4>
        <p className="text-sm">Incoming and outgoing chat requests appear here.</p>
      </div>
    );
  }

  return (
    <div className="chat-scroll">
      {incomingDirect.length > 0 && (
        <>
          <p className="chat-section-title">Incoming requests</p>
          {incomingDirect.map((r) => (
            <DirectCard
              key={r.id}
              req={r}
              profiles={profiles}
              currentUserId={currentUserId}
              incoming
              onRespond={onRespondDirect}
              onBlock={onBlock}
              actionState={actionState}
            />
          ))}
        </>
      )}
      {incomingInvites.length > 0 && (
        <>
          <p className="chat-section-title">Group invites</p>
          {incomingInvites.map((i) => (
            <GroupInviteCard
              key={i.id}
              inv={i}
              profiles={profiles}
              currentUserId={currentUserId}
              onRespond={onRespondGroup}
              actionState={actionState}
            />
          ))}
        </>
      )}
      {outgoingDirect.length > 0 && (
        <>
          <p className="chat-section-title">Outgoing requests</p>
          {outgoingDirect.map((r) => (
            <DirectCard
              key={r.id}
              req={r}
              profiles={profiles}
              currentUserId={currentUserId}
              incoming={false}
              onRespond={onRespondDirect}
              onBlock={onBlock}
              actionState={actionState}
            />
          ))}
        </>
      )}
    </div>
  );
}

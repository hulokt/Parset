// Active conversation thread: messages, attachments, typing, and edits.
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Settings, MoreVertical, Check, CheckCheck, Paperclip, FileText } from '../../components/ui/icons';
import ChatAvatar from './ChatAvatar';
import { profileLabel, formatFullTime } from '../../lib/chat/chatProfile';
import { canModifyMessage } from '../../lib/chat/messageUtils';
import { formatFileSize, getAttachmentSignedUrl, preparePendingAttachment, revokePendingPreview, validatePendingBatch } from '../../lib/chat/chatAttachments';
import { MAX_ATTACHMENTS_PER_MESSAGE } from '../../lib/chat/convCacheUtils';
import ChatImagePreviewModal from './ChatImagePreviewModal';

const MAX_LEN = 2000;

// Unsent text survives switching conversations, minimising and page changes. Memory only.
const drafts = new Map();

const CHAT_BUBBLE_KEYS = new Set(['Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape']);

// Keep arrow/enter keys inside the chat composer from bubbling to the page.
function stopChatKeyBubble(e) {
  e.stopPropagation();
  if (CHAT_BUBBLE_KEYS.has(e.key)) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
    }
  }
}

function shortenUploadName(filename, maxLen = 8) {
  if (!filename) return 'file';
  const base = filename.replace(/\.[^.]+$/, '') || filename;
  if (base.length <= maxLen) return base;
  return `${base.slice(0, Math.max(1, maxLen - 1))}…`;
}

function PendingAttachmentChip({ item, onRemove, onOpenPreview }) {
  const isImage = item.type === 'image' && item.previewUrl;
  const shortName = shortenUploadName(item.filename);
  const sizeLabel = formatFileSize(item.compressedSize ?? item.prepared?.size_bytes);

  const openPreview = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isImage && item.previewUrl) onOpenPreview(item.previewUrl);
  };

  return (
    <div className="chat-pending-chip" title={item.filename}>
      <div className="chat-pending-chip-thumb-wrap">
        <button
          type="button"
          className="chat-pending-chip-thumb-btn"
          onPointerDown={openPreview}
          disabled={!isImage}
          aria-label={isImage ? `Preview ${item.filename}` : item.filename}
        >
          {isImage ? (
            <img src={item.previewUrl} alt="" className="chat-pending-chip-thumb" draggable={false} />
          ) : (
            <span className="chat-pending-chip-file-icon">
              <FileText size={14} />
            </span>
          )}
        </button>
        <button
          type="button"
          className="chat-pending-chip-remove"
          aria-label="Remove attachment"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(item.id);
          }}
        >
          ×
        </button>
      </div>
      <span className="chat-pending-chip-name">{shortName}</span>
      <span className="chat-pending-chip-size">{sizeLabel}</span>
    </div>
  );
}

function MessageReceipt({ message, peerLastReadAt, deliveredAtByMessageId }) {
  if (!message?.id || String(message.id).startsWith('temp-')) return null;
  if (message.deleted_at) return null;

  const created = new Date(message.created_at).getTime();
  const readAt = peerLastReadAt ? new Date(peerLastReadAt).getTime() : 0;
  const deliveredAt = deliveredAtByMessageId?.[message.id];
  const isRead = readAt > 0 && created <= readAt;
  const isDelivered = isRead || !!deliveredAt;

  const className = `chat-msg-receipt${isRead ? ' read' : ''}`;
  const title = isRead ? 'Seen' : isDelivered ? 'Delivered' : 'Sent';

  if (isDelivered) {
    return (
      <span className={className} title={title} aria-label={title}>
        <CheckCheck size={12} strokeWidth={2.5} />
      </span>
    );
  }

  return (
    <span className={className} title={title} aria-label={title}>
      <Check size={12} strokeWidth={2.5} />
    </span>
  );
}

function AttachmentView({ attachment, conversationId }) {
  const [url, setUrl] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!attachment?.storage_path || !conversationId) return;
    let cancelled = false;
    setLoadError(false);
    getAttachmentSignedUrl(conversationId, attachment.storage_path)
      .then((signed) => { if (!cancelled) setUrl(signed); })
      .catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [attachment?.storage_path, conversationId]);

  if (!attachment) return null;
  const isImage = attachment.type === 'image' || attachment.mime_type?.startsWith('image/');

  const openPreview = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isImage) setPreviewOpen(true);
  };

  if (isImage) {
    return (
      <>
        <button type="button" className="chat-attachment-image-btn" onPointerDown={openPreview}>
          {url ? (
            <img src={url} alt="" className="chat-attachment-image" draggable={false} />
          ) : loadError ? (
            <span className="chat-attachment-loading">Image unavailable</span>
          ) : (
            <span className="chat-attachment-loading">Loading image…</span>
          )}
        </button>
        <ChatImagePreviewModal
          open={previewOpen}
          src={url}
          loading={previewOpen && !url && !loadError}
          error={loadError}
          onClose={() => setPreviewOpen(false)}
        />
      </>
    );
  }

  return (
    <a
      className="chat-attachment-file"
      href={url || '#'}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => { if (!url) e.preventDefault(); }}
    >
      {isImage ? <FileText size={18} /> : <Paperclip size={16} />}
      <span className="chat-attachment-file-info">
        <span className="chat-attachment-file-name">{attachment.filename || 'File'}</span>
        <span className="chat-attachment-file-size">{formatFileSize(attachment.size_bytes)}</span>
      </span>
    </a>
  );
}

function MessageAttachments({ attachments, conversationId }) {
  const list = Array.isArray(attachments) ? attachments : [];
  if (!list.length) return null;
  return (
    <div className="chat-msg-attachments">
      {list.map((att) => (
        <AttachmentView
          key={att.storage_path || att.filename}
          attachment={att}
          conversationId={conversationId}
        />
      ))}
    </div>
  );
}

function ConvHeaderMenu({ onDeleteChat }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  if (!onDeleteChat) return null;

  return (
    <div className="chat-msg-menu-wrap" ref={ref}>
      <button
        type="button"
        className="chat-icon-btn"
        aria-label="Chat options"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
          setConfirmDelete(false);
        }}
      >
        <MoreVertical size={14} />
      </button>
      {open && (
        <div className="chat-msg-menu-pop chat-conv-menu-pop">
          {!confirmDelete ? (
            <button type="button" className="danger" onClick={() => setConfirmDelete(true)}>
              Delete chat
            </button>
          ) : (
            <>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  setOpen(false);
                  setConfirmDelete(false);
                  onDeleteChat();
                }}
              >
                Confirm delete
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function TypingBubble({ names, isGroup }) {
  if (!names?.length) return null;
  const label = names.length === 1
    ? names[0]
    : names.length === 2
      ? `${names[0]} and ${names[1]}`
      : isGroup
        ? `${names[0]} and ${names.length - 1} other${names.length - 1 === 1 ? '' : 's'}`
        : names.join(', ');

  return (
    <div className="chat-msg-row other chat-typing-row">
      <div className="chat-typing-bubble">
        {isGroup && names.length === 1 && (
          <span className="chat-typing-name">{names[0]}</span>
        )}
        {isGroup && names.length > 1 && (
          <span className="chat-typing-name">{label}</span>
        )}
        <span className="chat-typing-dots" aria-label={`${label} is typing`}>
          <span /><span /><span />
        </span>
      </div>
    </div>
  );
}

function MessageMenu({ onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  return (
    <div className="chat-msg-menu-wrap" ref={ref}>
      <button
        type="button"
        className="chat-msg-menu-btn"
        aria-label="Message options"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
          setConfirmDelete(false);
        }}
      >
        <MoreVertical size={14} />
      </button>
      {open && (
        <div className="chat-msg-menu-pop">
          {!confirmDelete ? (
            <>
              <button type="button" onClick={() => { setOpen(false); onEdit(); }}>Edit</button>
              <button type="button" className="danger" onClick={() => setConfirmDelete(true)}>Delete</button>
            </>
          ) : (
            <>
              <button type="button" className="danger" onClick={() => { setOpen(false); setConfirmDelete(false); onDelete(); }}>
                Confirm delete
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function ChatConversation({
  conversation,
  messages,
  profiles,
  currentUserId,
  typingNames,
  onlineCount,
  peerOnline,
  isGroup,
  blockStatus = 'none',
  peerLastReadAt = null,
  deliveredAtByMessageId = {},
  onBack,
  onSend,
  onEditMessage,
  onDeleteMessage,
  onTyping,
  onOpenSettings,
  onOpenProfile,
  onUnblock,
  onDeleteChat,
  sending,
  sendError,
  loading,
}) {
  const draftKey = `${currentUserId}:${conversation?.id}`;
  const [draft, setDraft] = useState(() => ({ key: draftKey, value: drafts.get(draftKey) || '' }));
  const text = draft.key === draftKey ? draft.value : drafts.get(draftKey) || '';
  const setText = (value) => {
    if (value) drafts.set(draftKey, value);
    else drafts.delete(draftKey);
    setDraft({ key: draftKey, value });
  };
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [actionError, setActionError] = useState(null);
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [preparingAttachment, setPreparingAttachment] = useState(false);
  const [pendingPreviewSrc, setPendingPreviewSrc] = useState(null);
  const bottomRef = useRef(null);
  const listRef = useRef(null);
  const fileInputRef = useRef(null);
  const composerRef = useRef(null);
  const nearBottomRef = useRef(true);
  const focusedRef = useRef(false);

  const messagingBlocked = !isGroup && blockStatus !== 'none';
  useEffect(() => {
    const input = composerRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 140) + 'px';
  }, [text, messagingBlocked]);

  const pendingRef = useRef([]);
  pendingRef.current = pendingAttachments;

  useEffect(() => () => {
    pendingRef.current.forEach(revokePendingPreview);
  }, []);

  const scrollToBottom = useCallback((smooth) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  useEffect(() => {
    if (nearBottomRef.current) scrollToBottom(true);
  }, [messages.length, typingNames?.length, scrollToBottom]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const peerId = (conversation?.members ?? []).find((m) => m.user_id !== currentUserId)?.user_id;
  const peer = profiles[peerId];

  const title = isGroup
    ? conversation?.name || 'Group'
    : profileLabel(peer, currentUserId);

  let subtitle = isGroup
    ? `${conversation?.member_count ?? conversation?.members?.length ?? 0} members`
    : '';

  if (isGroup && onlineCount > 0) {
    subtitle += ` · ${onlineCount} online`;
  } else if (!isGroup && messagingBlocked) {
    subtitle = blockStatus === 'you_blocked' ? 'Blocked' : 'Unavailable';
  } else if (!isGroup && peerOnline != null) {
    subtitle = peerOnline ? 'Online' : 'Offline';
  }

  const syncTyping = (value, focused) => {
    if (messagingBlocked) return;
    const hasText = value.trim().length > 0;
    if (hasText && focused) {
      onTyping('typing');
    } else if (!hasText) {
      onTyping('stop');
    } else if (!focused) {
      onTyping('blur');
    }
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    const hasText = trimmed && /\S/.test(trimmed);
    const hasPending = pendingAttachments.length > 0;
    if ((!hasText && !hasPending) || sending || preparingAttachment || messagingBlocked) return;

    const batchErr = validatePendingBatch(pendingAttachments);
    if (batchErr) {
      setActionError(batchErr);
      return;
    }

    try {
      onTyping('stop');
      await onSend(hasText ? trimmed : '', pendingAttachments);
      setText('');
      setPendingAttachments([]);
      nearBottomRef.current = true;
      scrollToBottom(true);
      setActionError(null);
    } catch {
      /* parent shows error */
    }
  };

  const removePendingAttachment = (id) => {
    setPendingAttachments((prev) => {
      const item = prev.find((p) => p.id === id);
      if (item) revokePendingPreview(item);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleFilePick = async (e) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length || messagingBlocked) return;

    if (pendingAttachments.length + files.length > MAX_ATTACHMENTS_PER_MESSAGE) {
      setActionError(`Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} attachments per message`);
      return;
    }

    setPreparingAttachment(true);
    setActionError(null);
    const prepared = [];
    try {
      for (const file of files) {
        prepared.push(await preparePendingAttachment(file));
      }
      setPendingAttachments((prev) => {
        const next = [...prev, ...prepared];
        const err = validatePendingBatch(next);
        if (err) {
          prepared.forEach(revokePendingPreview);
          setActionError(err);
          return prev;
        }
        return next;
      });
    } catch (err) {
      prepared.forEach(revokePendingPreview);
      setActionError(err.message);
    } finally {
      setPreparingAttachment(false);
    }
  };

  const handleKeyDown = (e) => {
    stopChatKeyBubble(e);
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSend();
    }
    if (e.key === 'Escape' && editingId) {
      e.preventDefault();
      setEditingId(null);
      setEditText('');
    }
  };

  const saveEdit = async () => {
    if (!editingId || !editText.trim()) return;
    setActionError(null);
    try {
      await onEditMessage(editingId, editText.trim());
      setEditingId(null);
      setEditText('');
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleDelete = async (messageId) => {
    setActionError(null);
    try {
      await onDeleteMessage(messageId);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleTextChange = (e) => {
    const v = e.target.value.slice(0, MAX_LEN);
    setText(v);
    syncTyping(v, focusedRef.current);
  };

  const handleFocus = () => {
    if (messagingBlocked) return;
    focusedRef.current = true;
    if (text.trim()) onTyping('typing');
  };

  const handleBlur = () => {
    if (messagingBlocked) return;
    focusedRef.current = false;
    onTyping('blur');
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <header className="chat-conv-header">
        <button type="button" className="chat-btn chat-btn-sm" onClick={onBack}>
          ←
        </button>
        {!isGroup && peerId ? (
          <button
            type="button"
            className="chat-conv-header-info chat-conv-header-btn chat-conv-header-with-avatar"
            onClick={() => onOpenProfile?.(peerId, { conversationId: conversation?.id })}
          >
            <ChatAvatar profile={peer} size={36} />
            <div>
              <h3>{title}</h3>
              <p>{subtitle}</p>
            </div>
          </button>
        ) : (
          <div className="chat-conv-header-info chat-conv-header-with-avatar">
            {isGroup && (
              <ChatAvatar
                profile={{
                  display_name: conversation?.name,
                  avatar_url: conversation?.avatar_url,
                }}
                isGroup
                size={36}
              />
            )}
            <div>
              <h3>{title}</h3>
              <p>{subtitle}</p>
            </div>
          </div>
        )}
        {isGroup && onOpenSettings && (
          <button type="button" className="chat-icon-btn" onClick={onOpenSettings} aria-label="Settings">
            <Settings size={14} />
          </button>
        )}
        {!isGroup && <ConvHeaderMenu onDeleteChat={onDeleteChat} />}
      </header>

      <div className="chat-messages" ref={listRef} onScroll={onScroll}>
        {loading && !messages.length && (
          <p className="text-center text-xs text-[var(--chat-muted)] py-4">Loading…</p>
        )}
        {messages.map((m, index) => {
          const own = m.sender_id === currentUserId;
          const created = new Date(m.created_at);
          const before = messages[index - 1];
          const after = messages[index + 1];
          const day = created.toDateString();
          const newDate = !before || new Date(before.created_at).toDateString() !== day;
          const sameRun = other => other?.sender_id === m.sender_id && new Date(other.created_at).toDateString() === day &&
            Math.abs(created.getTime() - Date.parse(other.created_at)) < 300_000 && !other.deleted_at && !m.deleted_at;
          const continued = sameRun(before);
          const lastInRun = !sameRun(after);
          const sender = profiles[m.sender_id] ?? {
            display_name: m.sender_name,
            email: m.sender_email,
          };
          const deleted = !!m.deleted_at;
          const modifiable = own && canModifyMessage(m) && !editingId;
          const isEditing = editingId === m.id;
          const senderLabel = m.sender_name || profileLabel(sender, currentUserId);

          return (
            <React.Fragment key={m.id || m.client_id}>
            {newDate && <div className="chat-date-divider">{created.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</div>}
            <div className={`chat-msg-row ${own ? 'own' : 'other'}`} data-continued={continued}>
              {!own && !continued && (
                <button
                  type="button"
                  className="chat-msg-avatar-btn"
                  aria-label={`View ${senderLabel}'s profile`}
                  onClick={() => onOpenProfile?.(m.sender_id)}
                >
                  <ChatAvatar profile={sender} size={28} />
                </button>
              )}
              <div className="chat-msg-bubble">
                {((!own && isGroup && !continued) || (modifiable && !isEditing && !deleted)) && <div className="chat-msg-header">
                  {!own && isGroup && !continued && (
                    <button type="button" className="chat-msg-sender chat-msg-sender-btn" onClick={() => onOpenProfile?.(m.sender_id)}>
                      {senderLabel}
                    </button>
                  )}
                  {modifiable && !isEditing && !deleted && (
                    <MessageMenu
                      onEdit={() => {
                        setEditingId(m.id);
                        setEditText(m.body);
                      }}
                      onDelete={() => handleDelete(m.id)}
                    />
                  )}
                </div>}
                {deleted ? (
                  <p className="chat-msg-deleted">Message deleted</p>
                ) : isEditing ? (
                  <div className="chat-msg-edit">
                    <textarea
                      className="chat-textarea text-sm"
                      rows={2}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          saveEdit();
                        }
                        if (e.key === 'Escape') {
                          setEditingId(null);
                          setEditText('');
                        }
                      }}
                    />
                    <div className="flex gap-1">
                      <button type="button" className="chat-btn chat-btn-sm chat-btn-primary" onClick={saveEdit}>
                        Save
                      </button>
                      <button type="button" className="chat-btn chat-btn-sm" onClick={() => setEditingId(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <MessageAttachments attachments={m.attachments} conversationId={conversation?.id} />
                    {m.body?.trim() ? <p className="chat-msg-body">{m.body}</p> : null}
                  </>
                )}
                {(lastInRun || m.edited_at) && <div className="chat-msg-meta">
                  <time className="chat-msg-time" dateTime={m.created_at} title={formatFullTime(m.created_at)}>{created.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time>
                  {m.edited_at && !deleted && <span className="chat-msg-edited">edited</span>}
                  {own && !isGroup && (
                    <MessageReceipt
                      message={m}
                      peerLastReadAt={peerLastReadAt}
                      deliveredAtByMessageId={deliveredAtByMessageId}
                    />
                  )}
                </div>}
              </div>
            </div>
            </React.Fragment>
          );
        })}
        <TypingBubble names={typingNames} isGroup={isGroup} />
        <div ref={bottomRef} />
      </div>

      {(sendError || actionError) && (
        <div className="chat-alert chat-alert-error mx-3 mb-1">{sendError || actionError}</div>
      )}

      {messagingBlocked ? (
        <div className="chat-compose chat-compose-blocked" aria-disabled="true">
          <div className="chat-compose-blocked-inner">
            {blockStatus === 'you_blocked' ? (
              <>
                <p>You blocked this user</p>
                {onUnblock && (
                  <button type="button" className="chat-btn chat-btn-sm" onClick={onUnblock}>
                    Unblock
                  </button>
                )}
              </>
            ) : (
              <p>You cannot message this user</p>
            )}
          </div>
        </div>
      ) : (
        <div className="chat-compose" onKeyDown={stopChatKeyBubble}>
          {pendingAttachments.length > 0 && (
            <div className="chat-pending-tray">
              {pendingAttachments.map((item) => (
                <PendingAttachmentChip
                  key={item.id}
                  item={item}
                  onRemove={removePendingAttachment}
                  onOpenPreview={setPendingPreviewSrc}
                />
              ))}
            </div>
          )}
          <ChatImagePreviewModal
            open={!!pendingPreviewSrc}
            src={pendingPreviewSrc}
            onClose={() => setPendingPreviewSrc(null)}
          />
          <div className="chat-compose-row">
            <>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                multiple
                accept="image/jpeg,image/png,image/webp,text/plain"
                onChange={handleFilePick}
              />
              <button
                type="button"
                className="chat-icon-btn chat-attach-btn"
                disabled={sending || preparingAttachment || messagingBlocked || pendingAttachments.length >= MAX_ATTACHMENTS_PER_MESSAGE}
                aria-label="Attach file"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip size={16} />
              </button>
            </>
            <textarea
              ref={composerRef}
              className="chat-textarea flex-1"
              aria-label="Message"
              rows={1}
              maxLength={MAX_LEN}
              value={text}
              placeholder="Message…"
              onChange={handleTextChange}
              onFocus={handleFocus}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              onKeyUp={stopChatKeyBubble}
              disabled={sending || preparingAttachment}
            />
            <button
              type="button"
              className="chat-btn chat-btn-primary"
              disabled={
                sending
                || preparingAttachment
                || (!text.trim() && !pendingAttachments.length)
              }
              onClick={handleSend}
            >
              {sending || preparingAttachment ? '…' : 'Send'}
            </button>
          </div>
          {text.length > MAX_LEN * .85 && <p className="chat-compose-meta">{text.length}/{MAX_LEN}</p>}
        </div>
      )}
    </div>
  );
}

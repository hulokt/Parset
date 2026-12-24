// The open conversation: message list, search, and composer.
import { useNavigate } from 'react-router-dom';
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, Ban, Check, Copy, FileText, Flag, LogOut, MoreHorizontal, PanelLeftOpen, Paperclip, Pencil, Phone, Search, Send, Smile, Trash2, Undo2, UsersThree, X } from '../../components/ui/icons';
import { routes } from '../../app/routes';
import { Button, IconButton, Skeleton } from '../../components/ui/controls';
import { Menu, MenuItem, Popover, Tooltip } from '../../components/ui/overlays';
import { formatFullTime, profileLabel } from '../../lib/chat/chatProfile';
import { canModifyMessage } from '../../lib/chat/messageUtils';
import { formatFileSize, getAttachmentSignedUrl, preparePendingAttachment, validatePendingBatch } from '../../lib/chat/chatAttachments';
import { MAX_ATTACHMENTS_PER_MESSAGE } from '../../lib/chat/convCacheUtils';
import { dayLabel, draftKey, drafts, isEmojiOnly, linkParts, MESSAGE_MAX, parseQuote, quotePrefix } from '../../lib/chat/messageFormat';
import { useCalls } from '../calls/CallProvider';
import { ChatCallStrip } from '../calls/CallStrip';
import ChatAvatar from './ChatAvatar';
import ChatImagePreviewModal from './ChatImagePreviewModal';

const EMOJI = '😀 😂 🥹 😊 😍 😎 🤔 😅 😭 😴 🤯 😤 🙃 😬 🥳 🤝 👍 👎 👏 🙌 🙏 💪 👀 🔥 💯 ✅ ❌ ❓ ❗ ⭐ 🎉 🎯 🧠 📚 ✏️ 📝 📐 ⏰ ☕ ❤️'.split(' ');
const RUN_MS = 300_000;
const clock = value => new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const smooth = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

export function AttachmentView({ attachment, conversationId, thumb }) {
  const [url, setUrl] = useState(attachment.preview_url ?? null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const { storage_path: path, preview_url: preview } = attachment;
  useEffect(() => {
    if (preview || !path || !conversationId) return undefined;
    let current = true;
    getAttachmentSignedUrl(conversationId, path).then(signed => current && setUrl(signed)).catch(() => current && setFailed(true));
    return () => { current = false; };
  }, [path, preview, conversationId]);
  const name = attachment.filename || 'File';
  if (attachment.type === 'image' || attachment.mime_type?.startsWith('image/')) {
    const { width, height } = attachment;
    return <><button type="button" className="chat-image" aria-label={`Open picture ${name}`} disabled={!url} style={thumb || !width ? undefined : { aspectRatio: `${width} / ${height}`, width: Math.min(300, width, 340 * width / height) }} onClick={() => setOpen(true)}>
      {url ? <img src={url} alt="" draggable={false} /> : <span>{failed ? 'Picture unavailable' : ''}</span>}</button>
      <ChatImagePreviewModal open={open} src={url} name={name} onClose={() => setOpen(false)} /></>;
  }
  return <a className="chat-file" href={url || undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!url}><i aria-hidden="true"><FileText /></i><span><b>{name}</b><small>{failed ? 'Unavailable' : formatFileSize(attachment.size_bytes)}</small></span></a>;
}

function Text({ children, find }) {
  const mark = part => {
    if (!find) return part;
    const at = part.toLocaleLowerCase().indexOf(find);
    return at < 0 ? part : <>{part.slice(0, at)}<mark>{part.slice(at, at + find.length)}</mark>{part.slice(at + find.length)}</>;
  };
  return linkParts(children).map((part, i) => <Fragment key={i}>{typeof part === 'string' ? mark(part) : <a href={part.href} target="_blank" rel="noopener noreferrer">{part.href}</a>}</Fragment>);
}

const Message = memo(function Message({ message, own, first, last, name, sender, conversationId, touched, flash, find, editing, on }) {
  const { text, quote, name: quoteName } = useMemo(() => parseQuote(message.body), [message.body]);
  const deleted = !!message.deleted_at, waiting = message.status, canChange = own && !waiting && canModifyMessage(message);
  const files = deleted ? [] : message.attachments ?? [], big = text && !quote && !files.length && isEmojiOnly(text);
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }).catch(() => {});
  const time = <time dateTime={message.created_at} title={formatFullTime(message.created_at)}>{clock(message.created_at)}</time>;
  return <div className="chat-msg" id={`chat-msg-${message.id}`} data-own={own || undefined} data-first={first || undefined} data-last={last || undefined} data-status={waiting || undefined} data-touched={touched || undefined} data-flash={flash || undefined} data-editing={editing || undefined}>
    <div className="chat-msg__side">{!first ? time : own ? <ChatAvatar profile={sender} size={38} /> : <button type="button" className="chat-msg__who" aria-label={`Details for ${name}`} onClick={() => on.profile(message.sender_id)}><ChatAvatar profile={sender} size={38} /></button>}</div>
    <div className="chat-msg__stack" onClick={event => { if (!event.target.closest('a, button')) on.touch(message.id); }}>
      {first && <p className="chat-msg__head"><strong className="chat-msg__name">{name}</strong>{time}</p>}
      {(deleted || text || quote) && <div className="chat-bubble" data-deleted={deleted || undefined} data-big={big || undefined}>
        {deleted ? 'Message deleted' : <>{quote && <button type="button" className="chat-quote" onClick={() => on.quote(message, quote)}><b>{quoteName}</b><span>{quote}</span></button>}
          <p dir="auto"><Text find={find}>{text}</Text>{message.edited_at && <small className="chat-msg__edited"> (edited)</small>}</p></>}
      </div>}
      {files.length > 0 && <div className="chat-msg__files">{files.map((a, i) => <AttachmentView key={a.storage_path || i} attachment={a} conversationId={conversationId} />)}</div>}
      {waiting === 'failed' && <p className="chat-msg__failed" role="alert"><AlertTriangle aria-hidden="true" />Not sent{message.problem && message.problem.length < 80 ? `: ${message.problem}` : ''}<button type="button" onClick={() => on.retry(message)}>Try again</button><button type="button" onClick={() => on.discard(message)}>Remove</button></p>}
    </div>
    {!deleted && !waiting && <div className="chat-msg__tools" role="group" aria-label="Message actions">
      <button type="button" title="Reply" aria-label="Reply" onClick={() => on.reply(message)}><Undo2 aria-hidden="true" /></button>
      {canChange && text && <button type="button" title="Edit" aria-label="Edit" onClick={() => on.edit(message)}><Pencil aria-hidden="true" /></button>}
      {text && <button type="button" title="Copy" aria-label={copied ? 'Copied' : 'Copy'} onClick={copy}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</button>}
      {canChange && <button type="button" title="Delete" aria-label="Delete" onClick={() => on.remove(message.id)}><Trash2 aria-hidden="true" /></button>}
      {!own && <button type="button" title="Report" aria-label="Report" onClick={() => on.report(message)}><Flag aria-hidden="true" /></button>}
    </div>}
  </div>;
});

export default function ChatConversation({
  conversation, title, messages, profiles, currentUserId, typingNames, onlineCount, peerId, peerOnline, isGroup, blockStatus, peerLastReadAt, deliveredAtByMessageId, readUpTo,
  loading, error, onReload, detailsOpen, onBack, onToggleDetails, onOpenProfile, onSend, onRetry, onDiscard, onEditMessage, onDeleteMessage, onTyping, onBlock, onUnblock, onReport, onDeleteChat, onLeave, busy, blockedIds,
}) {
  const key = draftKey(currentUserId, conversation?.id);
  const navigate = useNavigate(), calls = useCalls();
  const [text, setText] = useState(() => drafts.get(key) || '');
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [files, setFiles] = useState([]);
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState(null);
  const [dropping, setDropping] = useState(false);
  const [emoji, setEmoji] = useState(false);
  const [touched, setTouched] = useState(null);
  const [flash, setFlash] = useState(null);
  const [find, setFind] = useState(null); // null when search is closed
  const [hit, setHit] = useState(0);
  const [missed, setMissed] = useState(0);
  const [away, setAway] = useState(false);
  const [mark, setMark] = useState(null); // id of the first unread message, fixed when the thread opens
  const [narrow, setNarrow] = useState(false), root = useRef(null);
  useEffect(() => { if (typeof ResizeObserver === 'undefined') return undefined; const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 560)); observer.observe(root.current); return () => observer.disconnect(); }, []);
  const list = useRef(null), input = useRef(null), picker = useRef(null), atEnd = useRef(true), count = useRef(null), placed = useRef(false), dragDepth = useRef(0);
  const blocked = !isGroup && blockStatus !== 'none';

  // A group keeps going when two of its members have blocked each other, but neither has to read the other.
  const hidden = m => isGroup && blockedIds?.has(m.sender_id) && !m.deleted_at;
  const nameOf = m => m.sender_id === currentUserId ? 'You' : m.sender_name || profileLabel(profiles[m.sender_id]);
  // The quote is read by both sides, so it names the person rather than "You".
  const quoteNameOf = m => m.sender_name && m.sender_name !== 'You' ? m.sender_name : profileLabel(profiles[m.sender_id]);

  const change = value => {
    setText(value);
    if (editing) return;
    if (value) drafts.set(key, value); else drafts.delete(key);
    onTyping(value.trim() ? 'typing' : 'stop');
  };
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text, blocked]);
  useEffect(() => { if (window.matchMedia?.('(hover: hover)').matches) input.current?.focus({ preventScroll: true }); }, []);

  const toEnd = useCallback((behavior = 'auto') => { const el = list.current; el?.scrollTo?.({ top: el.scrollHeight, behavior }); setMissed(0); }, []);
  const show = (id, block = 'center') => {
    document.getElementById(`chat-msg-${id}`)?.scrollIntoView?.({ block, behavior: smooth() });
    setFlash(id);
  };
  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(timer);
  }, [flash]);

  // First paint: start at the first unread message, otherwise at the newest.
  useLayoutEffect(() => {
    if (placed.current || loading || !messages.length) return;
    placed.current = true;
    count.current = messages.length;
    const unread = readUpTo ? messages.find(m => m.sender_id !== currentUserId && !m.deleted_at && Date.parse(m.created_at) > Date.parse(readUpTo)) : null;
    toEnd();
    if (unread) { setMark(unread.id); requestAnimationFrame(() => document.getElementById(`chat-msg-${unread.id}`)?.scrollIntoView?.({ block: 'center' })); }
  }, [messages, loading, readUpTo, currentUserId, toEnd]);
  // Later messages: follow them when already at the end, otherwise count them.
  useEffect(() => {
    if (!placed.current || count.current === messages.length) return;
    const added = messages.slice(count.current);
    count.current = messages.length;
    if (atEnd.current || added.some(m => m.sender_id === currentUserId)) toEnd(smooth());
    else setMissed(n => n + added.filter(m => m.sender_id !== currentUserId).length);
  }, [messages, currentUserId, toEnd]);
  const typing = typingNames.length > 0;
  useEffect(() => { if (typing && atEnd.current) toEnd(smooth()); }, [typing, toEnd]);
  // Keep the newest message in view while pictures load or the composer grows.
  useEffect(() => {
    const el = list.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => { if (atEnd.current) el.scrollTop = el.scrollHeight; });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, []);
  const onScroll = () => {
    const el = list.current, gap = el.scrollHeight - el.scrollTop - el.clientHeight;
    atEnd.current = gap < 80;
    setAway(gap > 320);
    if (atEnd.current) setMissed(0);
  };

  const attach = async picked => {
    const chosen = [...picked];
    if (!chosen.length || blocked || editing) return;
    if (files.length + chosen.length > MAX_ATTACHMENTS_PER_MESSAGE) { setProblem(`You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} files to one message.`); return; }
    setPreparing(true); setProblem(null);
    try {
      const ready = await Promise.all(chosen.map(preparePendingAttachment)), next = [...files, ...ready], bad = validatePendingBatch(next);
      if (bad) setProblem(bad); else setFiles(next);
    } catch (e) { setProblem(e.message === 'File type not allowed' ? 'Only pictures and plain text files can be sent.' : e.message); } finally { setPreparing(false); }
  };

  const stopEditing = () => { setEditing(null); setText(drafts.get(key) || ''); };
  const limit = MESSAGE_MAX - (replyTo ? quotePrefix(quoteNameOf(replyTo), replyTo).length : editing ? editing.prefix.length : 0);
  const submit = async () => {
    const body = text.trim();
    setProblem(null);
    if (body.length > limit) { setProblem('That message is too long.'); return; }
    if (editing) {
      if (!body) return;
      if (editing.prefix + body === editing.message.body) { stopEditing(); return; }
      setPreparing(true);
      try { await onEditMessage(editing.message.id, editing.prefix + body); stopEditing(); } catch (e) { setProblem(e.message); } finally { setPreparing(false); }
      return;
    }
    if ((!body && !files.length) || preparing || loading) return;
    onSend((replyTo ? quotePrefix(quoteNameOf(replyTo), replyTo) : '') + body, files);
    setText(''); drafts.delete(key); setFiles([]); setReplyTo(null); setMark(null);
    input.current?.focus();
  };

  // Stable handlers, so typing does not re-render every message.
  const latest = useRef({});
  latest.current = {
    reply: m => { if (editing) stopEditing(); setReplyTo(m); setTouched(null); input.current?.focus(); },
    edit: m => { const { text: value } = parseQuote(m.body); setReplyTo(null); setTouched(null); setEditing({ message: m, prefix: m.body.slice(0, m.body.length - value.length) }); setText(value); input.current?.focus(); },
    remove: id => { setTouched(null); onDeleteMessage(id); },
    touch: id => setTouched(prev => prev === id ? null : id),
    report: m => onReport(m.sender_id, m.id), profile: onOpenProfile, retry: onRetry, discard: onDiscard,
    quote: (from, quote) => {
      const start = quote.replace(/…$/, ''), before = messages.slice(0, messages.indexOf(from)).reverse();
      const source = before.find(m => parseQuote(m.body).text.replace(/\s+/g, ' ').trim().startsWith(start));
      if (source) show(source.id);
    },
  };
  const on = useMemo(() => Object.fromEntries(['reply', 'edit', 'remove', 'touch', 'report', 'profile', 'retry', 'discard', 'quote'].map(name => [name, (...args) => latest.current[name](...args)])), []);

  const onKeyDown = event => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && (editing || replyTo)) { event.preventDefault(); if (editing) stopEditing(); setReplyTo(null); return; }
    if (event.key !== 'Escape') event.stopPropagation(); // page shortcuts must not react to typing
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); }
    if (event.key === 'ArrowUp' && !text && !editing) {
      const mine = messages.findLast(m => m.sender_id === currentUserId && !m.status && canModifyMessage(m) && parseQuote(m.body).text);
      if (mine) { event.preventDefault(); on.edit(mine); }
    }
  };

  const needle = (find ?? '').trim().toLocaleLowerCase();
  const hits = useMemo(() => needle ? messages.filter(m => !m.deleted_at && parseQuote(m.body).text.toLocaleLowerCase().includes(needle)).map(m => m.id).reverse() : [], [needle, messages]);
  const goTo = index => { if (!hits.length) return; const next = (index + hits.length) % hits.length; setHit(next); show(hits[next]); };
  useEffect(() => { setHit(0); if (hits[0]) show(hits[0]); }, [needle]); // eslint-disable-line react-hooks/exhaustive-deps

  const members = conversation?.member_count ?? conversation?.members?.length ?? 0;
  const status = typing ? `${isGroup ? typingNames.length > 1 ? `${typingNames.length} people are` : `${typingNames[0]} is` : ''} typing…`.trim()
    : isGroup ? `${members} ${members === 1 ? 'member' : 'members'}${onlineCount > 1 ? `, ${onlineCount} online` : ''}`
      : blocked ? (blockStatus === 'you_blocked' ? 'Blocked' : 'Unavailable') : peerOnline ? 'Online' : '';
  const lastOwn = !isGroup && messages.findLast(m => m.sender_id === currentUserId && !m.deleted_at && m.status !== 'failed');
  const receipt = !lastOwn || lastOwn !== messages.findLast(m => !m.deleted_at) ? null : lastOwn.status === 'sending' ? 'Sending…'
    : peerLastReadAt && Date.parse(lastOwn.created_at) <= Date.parse(peerLastReadAt) ? 'Seen' : deliveredAtByMessageId[lastOwn.id] ? 'Delivered' : 'Sent';
  const avatar = isGroup ? { display_name: conversation?.name, avatar_url: conversation?.avatar_url } : profiles[peerId];
  const canStudy = Boolean(conversation) && !blocked && (isGroup || peerId), study = () => navigate(routes.studyTogether, { state: { newRoom: { people: isGroup ? conversation.members.filter(m => m.status === 'active' && m.user_id !== currentUserId && !blockedIds?.has(m.user_id)).map(m => m.user_id).slice(0, 5) : [peerId] } } });
  const drag = event => [...(event.dataTransfer?.types ?? [])].includes('Files');

  return <div className="chat-thread" ref={root} data-narrow={narrow || undefined} onDragEnter={event => { if (drag(event) && !blocked) { dragDepth.current += 1; setDropping(true); } }} onDragLeave={event => { if (drag(event) && (dragDepth.current -= 1) <= 0) setDropping(false); }}
    onDragOver={event => { if (drag(event)) event.preventDefault(); }} onDrop={event => { if (!drag(event)) return; event.preventDefault(); dragDepth.current = 0; setDropping(false); attach(event.dataTransfer.files); }}>
    <header className="chat-thread__head">
      <IconButton label="Back to conversations" icon={ArrowLeft} className="chat-back" onClick={onBack} />
      <button type="button" className="chat-thread__who" aria-expanded={detailsOpen} disabled={!conversation} onClick={onToggleDetails}>
        <ChatAvatar profile={avatar} isGroup={isGroup} size={36} online={peerOnline || undefined} />
        <span><b>{conversation ? title : 'Loading…'}</b>{status && <small data-live={typing || (!blocked && peerOnline) || undefined}>{status}</small>}</span></button>
      {calls?.can && conversation && !blocked && (isGroup || peerId) && <Tooltip side="bottom" label={calls.call?.id === conversation.id ? 'Open the call' : calls.call ? `Call. This ends your call with ${calls.call.title}` : 'Call'}><IconButton className="chat-call" label="Call" icon={Phone} data-on={calls.call?.id === conversation.id || undefined} onClick={() => calls.call?.id === conversation.id ? calls.expand() : calls.start({ id: conversation.id, title, group: isGroup, people: isGroup
        ? conversation.members.filter(m => m.status === 'active' && !blockedIds?.has(m.user_id)).map(m => ({ user_id: m.user_id, name: profileLabel(profiles[m.user_id]) })) : [currentUserId, peerId].map(id => ({ user_id: id, name: profileLabel(profiles[id]) })) })} /></Tooltip>}
      {canStudy && <Tooltip side="bottom" label="Study together"><IconButton className="chat-wide" label="Study together" icon={UsersThree} onClick={study} /></Tooltip>}
      <Tooltip side="bottom" label="Search this chat"><IconButton label="Search this chat" icon={Search} aria-pressed={find !== null} onClick={() => setFind(find === null ? '' : null)} /></Tooltip>
      <Tooltip side="bottom" label={detailsOpen ? 'Hide details' : 'Show details'}><IconButton label={detailsOpen ? 'Hide details' : 'Show details'} icon={PanelLeftOpen} className="chat-details-toggle chat-wide" aria-pressed={detailsOpen} disabled={!conversation} onClick={onToggleDetails} /></Tooltip>
      {conversation && <Menu trigger={<IconButton label="Chat options" icon={MoreHorizontal} />}>
        {canStudy && narrow && <MenuItem icon={UsersThree} onSelect={study}>Study together</MenuItem>}
        {isGroup ? <MenuItem icon={LogOut} danger disabled={conversation.members?.find(m => m.user_id === currentUserId)?.role === 'owner'} onSelect={onLeave}>Leave group</MenuItem> : <>
          {peerId && <><MenuItem icon={Ban} onSelect={blockStatus === 'you_blocked' ? onUnblock : onBlock}>{blockStatus === 'you_blocked' ? 'Unblock' : 'Block'}</MenuItem>
            <MenuItem icon={Flag} onSelect={() => onReport(peerId)}>Report</MenuItem></>}
          <MenuItem icon={Trash2} danger onSelect={onDeleteChat}>Remove connection</MenuItem></>}
      </Menu>}
    </header>
    {calls && conversation && <ChatCallStrip conversationId={conversation.id} />}

    {find !== null && <div className="chat-search" role="search"><Search aria-hidden="true" />
      <input autoFocus aria-label="Search this chat" placeholder="Search this chat" value={find} onChange={event => setFind(event.target.value)} onKeyDown={event => { event.stopPropagation(); if (event.key === 'Enter') goTo(hit + (event.shiftKey ? -1 : 1)); if (event.key === 'Escape') setFind(null); }} />
      <span role="status">{needle && (hits.length ? `${hit + 1} of ${hits.length}` : 'No matches')}</span>
      <IconButton label="Earlier match" icon={ArrowUp} disabled={hits.length < 2} onClick={() => goTo(hit + 1)} /><IconButton label="Later match" icon={ArrowDown} disabled={hits.length < 2} onClick={() => goTo(hit - 1)} />
      <IconButton label="Close search" icon={X} onClick={() => setFind(null)} /></div>}

    <div className="chat-log" ref={list} onScroll={onScroll} role="log" aria-label={`Messages with ${title}`} tabIndex={0}><div>
      {loading && !messages.length && <div className="chat-log__loading" role="status" aria-label="Loading messages">{[56, 34, 62, 28, 46].map((w, i) => <Skeleton key={w} width={`${w}%`} height={i % 2 ? 40 : 58} radius={20} />)}</div>}
      {error && <div className="chat-log__none"><h3>This chat didn't load</h3><p>{error}</p><Button onClick={onReload}>Try again</Button></div>}
      {!loading && !error && !messages.length && <div className="chat-log__none"><ChatAvatar profile={avatar} isGroup={isGroup} size={88} /><h3>{title}</h3><p>{isGroup ? 'This is the start of the group.' : `This is the start of your chat with ${title}.`}</p>
        {!blocked && <Button onClick={() => { change('Hey! Want to study together this week?'); input.current?.focus(); }}>Hey! Want to study together this week?</Button>}</div>}
      {messages.map((m, i) => {
        const at = Date.parse(m.created_at), day = new Date(at).toDateString(), prev = messages[i - 1], next = messages[i + 1];
        const joins = other => other && other.sender_id === m.sender_id && new Date(other.created_at).toDateString() === day && Math.abs(at - Date.parse(other.created_at)) < RUN_MS;
        const newDay = !prev || new Date(prev.created_at).toDateString() !== day, own = m.sender_id === currentUserId;
        return <Fragment key={m.client_id || m.id}>
          {newDay && <p className="chat-day">{dayLabel(new Date(at))}</p>}
          {mark === m.id && <p className="chat-new"><span>New messages</span></p>}
          <Message message={hidden(m) ? { ...m, body: 'Message from someone you blocked', attachments: [] } : m} own={own} first={!joins(prev) || mark === m.id} last={!joins(next) || next.id === mark} name={nameOf(m)} sender={(own && calls?.myself) || profiles[m.sender_id] || { label: nameOf(m), user_id: m.sender_id }} conversationId={conversation?.id}
            touched={touched === m.id} flash={flash === m.id} find={needle && hits.includes(m.id) ? needle : ''} editing={editing?.message.id === m.id} on={on} />
        </Fragment>;
      })}
      {receipt && <p className="chat-receipt" data-seen={receipt === 'Seen' || undefined}>{receipt}</p>}
      {typing && <div className="chat-typing"><span role="status" aria-label={`${isGroup ? typingNames.join(', ') : title} typing`}><i /><i /><i /></span><small aria-hidden="true">{isGroup ? typingNames.length > 1 ? `${typingNames.length} people are` : `${typingNames[0]} is` : `${title} is`} typing</small></div>}
    </div></div>
    {(away || missed > 0) && <button type="button" className="chat-latest" aria-label={missed ? `${missed} new, go to the latest message` : 'Go to the latest message'} onClick={() => toEnd(smooth())}>{missed > 0 && <span>{missed} new</span>}<ArrowDown aria-hidden="true" /></button>}

    {blocked ? <div className="chat-closed"><p>{blockStatus === 'you_blocked' ? `You blocked ${title}.` : `You can't message ${title}.`}</p>{blockStatus === 'you_blocked' && <Button size="sm" disabled={busy} onClick={onUnblock}>Unblock</Button>}</div>
      : <div className="chat-write">
        {problem && <p className="chat-error" role="alert">{problem}<button type="button" aria-label="Dismiss" onClick={() => setProblem(null)}><X aria-hidden="true" /></button></p>}
        <form onSubmit={event => { event.preventDefault(); submit(); }}>
          {(replyTo || editing) && <div className="chat-write__about"><span><b>{editing ? 'Editing' : `Replying to ${nameOf(replyTo) === 'You' ? 'yourself' : nameOf(replyTo)}`}</b>{parseQuote((replyTo ?? editing.message).body).text || 'Attachment'}</span>
            <IconButton label={editing ? 'Stop editing' : 'Cancel reply'} icon={X} onClick={() => { if (editing) stopEditing(); setReplyTo(null); }} /></div>}
          {files.length > 0 && <ul className="chat-write__files">{files.map(file => <li key={file.id}>{file.previewUrl ? <img src={file.previewUrl} alt={file.filename} /> : <span><FileText aria-hidden="true" />{file.filename}</span>}
            <button type="button" aria-label={`Remove ${file.filename}`} onClick={() => setFiles(files.filter(f => f.id !== file.id))}><X aria-hidden="true" /></button></li>)}</ul>}
          <div className="chat-write__row">
            <input ref={picker} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,text/plain" onChange={event => { attach(event.target.files); event.target.value = ''; }} />
            <IconButton label="Attach pictures or text files" icon={Paperclip} disabled={!!editing || preparing} onClick={() => picker.current?.click()} />
            <textarea ref={input} rows={1} aria-label="Message" dir="auto" placeholder={conversation ? `Message ${title}` : 'Message'} maxLength={limit} value={text} onChange={event => change(event.target.value)} onKeyDown={onKeyDown}
              onFocus={() => text.trim() && !editing && onTyping('typing')} onBlur={() => onTyping('blur')}
              onPaste={event => { const pasted = [...(event.clipboardData?.files ?? [])]; if (pasted.length) { event.preventDefault(); attach(pasted); } }} />
            <Popover label="Emoji" className="chat-emoji" open={emoji} onOpenChange={setEmoji} trigger={<IconButton label="Add an emoji" icon={Smile} />}>
              {EMOJI.map(e => <button key={e} type="button" aria-label={e} onClick={() => { const el = input.current, start = el.selectionStart, end = el.selectionEnd; if (text.length + e.length > limit) return; change(text.slice(0, start) + e + text.slice(end)); setEmoji(false); requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + e.length, start + e.length); }); }}>{e}</button>)}
            </Popover>
            <button type="submit" className="chat-send" aria-label={editing ? 'Save' : 'Send'} disabled={preparing || loading || (!text.trim() && !files.length)}>{editing ? <Check aria-hidden="true" /> : <Send aria-hidden="true" />}</button>
          </div>
        </form>
        {text.length > limit * .9 && <small>{limit - text.length} characters left</small>}
      </div>}
    {dropping && <div className="chat-drop" aria-hidden="true"><span><Paperclip />Drop to attach</span></div>}
  </div>;
}

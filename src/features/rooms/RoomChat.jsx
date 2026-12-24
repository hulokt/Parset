// The room's chat. It reads and works like Messages: grouped by person, one box to write in.
import { useEffect, useRef, useState } from 'react';
import ReportDialog from '../../components/account/ReportDialog';
import { Check, Copy, Flag, Send } from '../../components/ui/icons';
import ChatAvatar from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import { colorOf } from './live';
import { nameOf } from './RoomPeople';

const RUN_MS = 300_000, clock = value => new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export default function RoomChat({ room, run, busy, live, onTyping }) {
  const { connections } = useChat(), [text, setText] = useState(''), [reporting, setReporting] = useState(null), [copied, setCopied] = useState(null), list = useRef(null), quiet = useRef(null), box = useRef(null), atEnd = useRef(true);
  const closed = room.mode === 'independent' && room.status === 'active', typing = Object.entries(live?.peers ?? {}).filter(([, peer]) => peer.typing).map(([id]) => nameOf(room.members.find(person => person.user_id === id) ?? {}));
  useEffect(() => () => clearTimeout(quiet.current), []);
  useEffect(() => { if (atEnd.current) list.current?.scrollTo({ top: list.current.scrollHeight }); }, [room.notes.length, typing.length]);
  const write = value => { setText(value); if (!onTyping) return; clearTimeout(quiet.current); onTyping(Boolean(value.trim())); quiet.current = setTimeout(() => onTyping(false), 2500); };
  const send = async event => { event.preventDefault(); const body = text.trim(); if (!body || busy === 'note') return; atEnd.current = true; if (await run('note', { id: crypto.randomUUID(), body })) { write(''); box.current?.focus(); } };
  const profile = note => ({ label: note.handle, ...connections.find(item => item.user_id === note.user_id), user_id: note.user_id });
  return <section className="chat-root room-chat" aria-label="Chat">
    <div className="chat-log" ref={list} role="log" aria-live="polite" tabIndex={0} onScroll={event => { const el = event.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}><div>
      {!room.notes.length && <p className="room-chat__none">{closed ? 'Chat opens when everyone has finished.' : 'No messages yet.'}</p>}
      {room.notes.map((note, index) => { const before = room.notes[index - 1], own = note.user_id === room.me, first = !before || before.user_id !== note.user_id || Date.parse(note.created_at) - Date.parse(before.created_at) > RUN_MS;
        return <div className="chat-msg" key={note.id} data-first={first || undefined}><div className="chat-msg__side">{first ? <ChatAvatar size={30} profile={profile(note)} /> : <time>{clock(note.created_at)}</time>}</div>
          <div className="chat-msg__stack">{first && <p className="chat-msg__head"><strong className="chat-msg__name" style={{ '--who': colorOf(room.members, note.user_id) }}>{own ? 'You' : nameOf(note)}</strong><time>{clock(note.created_at)}</time></p>}<div className="chat-bubble"><p dir="auto">{note.body}</p></div></div>
          <div className="chat-msg__tools" role="group" aria-label="Message actions"><button type="button" aria-label="Copy" title="Copy" onClick={() => navigator.clipboard?.writeText(note.body).then(() => { setCopied(note.id); setTimeout(() => setCopied(null), 1200); }).catch(() => {})}>{copied === note.id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</button>
            {!own && <button type="button" aria-label={`Report this message from ${nameOf(note)}`} title="Report" onClick={() => setReporting({ name: nameOf(note), context: 'room', contextId: room.id, subjectId: note.user_id, itemId: note.id })}><Flag aria-hidden="true" /></button>}</div></div>; })}
      {typing.length > 0 && <div className="chat-typing"><span role="status" aria-label={`${typing.join(', ')} typing`}><i /><i /><i /></span><small aria-hidden="true">{typing.length === 1 ? `${typing[0]} is typing` : `${typing.length} people are typing`}</small></div>}
    </div></div>
    {!closed && <div className="chat-write"><form onSubmit={send}><div className="chat-write__row"><textarea ref={box} aria-label="Write a message" placeholder="Message everyone here" rows={1} maxLength={500} value={text} onChange={event => { write(event.target.value); event.target.style.height = 'auto'; event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`; }} onKeyDown={event => { event.stopPropagation(); if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) void send(event); }} />
      <button type="submit" className="chat-send" aria-label="Send" disabled={!text.trim() || busy === 'note'}><Send aria-hidden="true" /></button></div></form></div>}
    <ReportDialog target={reporting} onClose={() => setReporting(null)} /></section>;
}

// Starting a chat with a connection, or asking someone new by their exact username or email.
import { useEffect, useRef, useState } from 'react';
import UsernameForm from '../../components/account/UsernameForm';
import CopyUsername from '../../components/account/CopyUsername';
import { ArrowRight, Check, Users } from '../../components/ui/icons';
import { Button, Field, Input, SearchInput, Textarea } from '../../components/ui/controls';
import { useHandle } from '../../lib/identity';
import { profileLabel } from '../../lib/chat/chatProfile';
import ChatAvatar from './ChatAvatar';

const NOTE_MAX = 300;
const STATUS = { you_blocked: 'You blocked them', unavailable: 'Not available', already_member: 'In this group', invite_pending: 'Invited' };
const byName = person => person?.handle ? `@${person.handle}` : null;

function AddSomeone({ target: given = '', onRequest }) {
  const { handle, status } = useHandle();
  const [target, setTarget] = useState(given);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState(null);
  const [state, setState] = useState('idle');
  if (status === 'loading') return null;
  if (status === 'unavailable') return <p className="chat-add chat-find__note">Adding new people isn't available yet. Your existing chats keep working.</p>;
  if (!handle) return <section className="chat-add"><h3>Choose your username</h3><p>People see it when you ask to connect, and can use it to find you.</p><UsernameForm action="Continue" /></section>;
  if (state === 'sent') return <section className="chat-add" role="status"><h3><Check aria-hidden="true" />Request sent</h3><p>If that account exists and takes requests, they'll see it. You can chat once they accept.</p><Button onClick={() => { setState('idle'); setTarget(''); setNote(''); }}>Add someone else</Button></section>;
  return <form className="chat-add" noValidate onSubmit={async event => {
    event.preventDefault(); setProblem(null); setState('busy');
    try { await onRequest(target.trim(), note.trim()); setState('sent'); } catch (error) { setProblem(error.message); setState('idle'); }
  }}>
    <div className="chat-add__me"><p>Your username. Send it to a friend so they can add you.</p><CopyUsername handle={handle} /></div>
    <h3>Add someone new</h3>
    <Field label="Exact username or email" error={problem}><Input value={target} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="@username" onChange={event => { setTarget(event.target.value); setProblem(null); }} /></Field>
    <Field label="Note (optional)" hint={note.length > NOTE_MAX * .8 ? `${NOTE_MAX - note.length} characters left` : null}><Textarea rows={2} maxLength={NOTE_MAX} placeholder="Say who you are" value={note} onChange={event => setNote(event.target.value)} /></Field>
    <Button type="submit" variant="primary" busy={state === 'busy'} disabled={!target.trim()}>Send request</Button>
    <p>Your email is never shown to them.</p>
  </form>;
}

export default function ChatPeople({ target, contacts: given = [], loadContacts, groupId, profiles, onRequest, onOpenChat, onNewGroup }) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState(() => new Set());
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(null);
  const load = useRef(loadContacts);
  useEffect(() => { load.current?.().then(data => setLoaded(data.contacts ?? [])).catch(problem => { setLoaded([]); setError(problem.message); }); }, []);

  const contacts = loadContacts ? loaded ?? [] : given;
  const needle = query.trim().toLocaleLowerCase().replace(/^@/, '');
  const rows = contacts.filter(c => !needle || `${c.label ?? ''} ${c.handle ?? ''}`.toLocaleLowerCase().includes(needle));
  const choose = async row => {
    if (!groupId) { onOpenChat(row.conversation_id); return; }
    setBusy(row.user_id); setError(null);
    try { await onRequest(row.user_id); setDone(prev => new Set(prev).add(row.user_id)); } catch (problem) { setError(problem.message); } finally { setBusy(null); }
  };

  return <div className="chat-find">
    {contacts.length > 6 && <SearchInput label="Search your connections" value={query} onChange={event => setQuery(event.target.value)} />}
    {onNewGroup && !needle && contacts.length > 0 && <button type="button" className="chat-find__group" onClick={onNewGroup}><span aria-hidden="true"><Users /></span><b>New group</b><ArrowRight aria-hidden="true" /></button>}
    {error && <p className="chat-error" role="alert">{error}</p>}
    {rows.length > 0 && <ul aria-label="Your connections">{rows.map(row => {
      const sent = done.has(row.user_id), closed = !sent && groupId && row.status !== 'can_invite';
      return <li key={row.user_id}><button type="button" disabled={sent || closed || busy === row.user_id} onClick={() => choose(row)}>
        <ChatAvatar profile={profiles[row.user_id] ?? row} size={44} /><span><b>{row.label || profileLabel(row)}</b><small>{byName(profiles[row.user_id] ?? row)}</small></span>
        <em data-done={sent || undefined}>{sent ? <><Check aria-hidden="true" />Invited</> : closed ? STATUS[row.status] ?? 'Not available' : busy === row.user_id ? 'Sending…' : groupId ? 'Invite' : 'Message'}</em>
      </button></li>;
    })}</ul>}
    {!rows.length && (groupId || needle) && <p className="chat-find__note">{loadContacts && !loaded ? 'Loading your connections…' : needle ? 'No connection matches.' : 'You can invite people once you are connected with them.'}</p>}
    {!groupId && !needle && <AddSomeone target={target} onRequest={onRequest} />}
  </div>;
}

export function BlockedPeople({ blocked, profiles, onUnblock, busy }) {
  if (!blocked.length) return <p className="chat-find__note">You haven't blocked anyone.</p>;
  return <div className="chat-find"><ul>{blocked.map(({ blocked_id: id }) => <li key={id}><div><ChatAvatar profile={profiles[id]} size={44} /><span><b>{profileLabel(profiles[id])}</b><small>{byName(profiles[id])}</small></span>
    <Button size="sm" disabled={busy} onClick={() => onUnblock(id)}>Unblock</Button></div></li>)}</ul></div>;
}

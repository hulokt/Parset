// One page of notes that everyone in the room writes together. Every line carries the color of whoever wrote it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '../../components/ui/controls';
import { Check, Copy, Heading, List, Type } from '../../components/ui/icons';
import { Tooltip } from '../../components/ui/overlays';
import { colorOf } from './live';
import { asText, between, linesOf } from './notes';
import { nameOf } from './RoomPeople';

function Line({ line, who, mine, held, focused, onFocus, onBlur, onText, onKey, bind }) {
  const box = useRef(null);
  useLayoutEffect(() => { const el = box.current; el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; }, [line.text, line.kind]);
  return <li data-kind={line.kind} data-held={held || undefined} style={{ '--who': who.color }}><i title={mine ? 'You wrote this' : `${who.name} wrote this`} /><textarea ref={node => { box.current = node; bind(line.id, node); }} rows={1} maxLength={1200} value={line.text} readOnly={Boolean(held)} aria-label={`Line by ${mine ? 'you' : who.name}`} placeholder={focused ? line.kind === 'head' ? 'Heading' : 'Write here' : ''} onFocus={() => onFocus(line)} onBlur={onBlur} onChange={event => onText(line, event.target.value)} onKeyDown={event => onKey(event, line)} />
    {held && <b>{held} is writing</b>}</li>;
}

export default function RoomNotesPage({ room, live, at, onLine }) {
  const { page, write, peers } = live, me = room.me, lines = useMemo(() => linesOf(page), [page]), nodes = useRef(new Map()), jump = useRef(null), [focus, setFocus] = useState(null), [copied, setCopied] = useState(false);
  const person = id => room.members.find(item => item.user_id === id) ?? {}, current = lines.find(line => line.id === focus), busy = new Map(Object.entries(peers).filter(([, peer]) => peer.line).map(([id, peer]) => [peer.line, nameOf(person(id))]));
  useEffect(() => { const node = nodes.current.get(jump.current); if (node) { node.focus(); node.setSelectionRange(node.value.length, node.value.length); jump.current = null; } });
  useEffect(() => { onLine(focus); }, [focus, onLine]);
  useEffect(() => () => onLine(null), [onLine]);
  const add = (after, kind = 'text', text = '') => { const index = after ? lines.findIndex(line => line.id === after.id) : lines.length - 1, id = crypto.randomUUID(); write({ id, pos: between(lines[index]?.pos, lines[index + 1]?.pos), kind, text }, true); jump.current = id; return id; };
  const setKind = kind => { if (current) { write({ id: current.id, kind: current.kind === kind ? 'text' : kind }, true); jump.current = current.id; } else add(null, kind); };
  const key = (event, line) => {
    event.stopPropagation();
    const index = lines.findIndex(item => item.id === line.id), node = event.currentTarget;
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (line.kind === 'item' && !line.text.trim()) { write({ id: line.id, kind: 'text' }, true); return; }
      const cut = node.selectionStart, rest = line.text.slice(cut);
      if (rest) write({ id: line.id, text: line.text.slice(0, cut) }, true);
      add(line, line.kind === 'item' ? 'item' : 'text', rest);
    }
    if (event.key === 'Backspace' && !line.text) { event.preventDefault(); if (line.kind !== 'text') { write({ id: line.id, kind: 'text' }, true); return; } write({ id: line.id, gone: true }, true); jump.current = lines[index - 1]?.id ?? null; }
    if (event.key === 'ArrowUp' && node.selectionStart === 0 && lines[index - 1]) { event.preventDefault(); nodes.current.get(lines[index - 1].id)?.focus(); }
    if (event.key === 'ArrowDown' && node.selectionEnd === node.value.length && lines[index + 1]) { event.preventDefault(); nodes.current.get(lines[index + 1].id)?.focus(); }
  };
  const text = (line, value) => { // typing "- " or "# " at the start works as it does in other editors
    if (line.kind === 'text' && value === '- ') write({ id: line.id, kind: 'item', text: '' }, true); else if (line.kind === 'text' && value === '# ') write({ id: line.id, kind: 'head', text: '' }, true);
    else if (value.includes('\n')) { const [first, ...rest] = value.split('\n'); write({ id: line.id, text: first }, true); let place = line.pos, next = lines[lines.findIndex(item => item.id === line.id) + 1]?.pos; for (const part of rest.slice(0, 60)) { const id = crypto.randomUUID(); place = between(place, next); write({ id, pos: place, kind: line.kind === 'item' ? 'item' : 'text', text: part }, true); jump.current = id; } }
    else write({ id: line.id, text: value });
  };
  const hold = event => event.preventDefault(), title = `Question ${at + 1}`; // keeps the line in focus while a tool is pressed
  return <section className="room-notepad" aria-label="Shared notes">
    <div className="room-notepad__tools" onMouseDown={hold}><Tooltip label="Heading"><IconButton label="Heading" icon={Heading} aria-pressed={current?.kind === 'head'} onClick={() => setKind('head')} /></Tooltip><Tooltip label="List"><IconButton label="List" icon={List} aria-pressed={current?.kind === 'item'} onClick={() => setKind('item')} /></Tooltip>
      <Button size="sm" icon={Type} onClick={() => { const known = lines.find(line => line.kind === 'head' && line.text === title); if (known) nodes.current.get(known.id)?.focus(); else { const id = crypto.randomUUID(), last = lines.at(-1)?.pos; write({ id, pos: between(last), kind: 'head', text: title }, true); const under = crypto.randomUUID(); write({ id: under, pos: between(between(last)), text: '' }, true); jump.current = under; } }}>{title}</Button>
      <Tooltip label="Copy all"><IconButton className="room-notepad__copy" label="Copy all" icon={copied ? Check : Copy} disabled={!lines.some(line => line.text.trim())} onClick={() => navigator.clipboard?.writeText(asText(page)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }).catch(() => {})} /></Tooltip></div>
    <p className="room-notepad__shared">Everyone here can read and edit this page.</p>
    <div className="room-notepad__page" onClick={event => { if (event.target === event.currentTarget) { const last = lines.at(-1); if (last && !last.text) nodes.current.get(last.id)?.focus(); else add(null); } }}>
      <ol>{lines.map(line => { const id = line.from; return <Line key={line.id} line={line} mine={id === me} who={{ color: colorOf(room.members, id), name: nameOf(person(id)) }} held={focus !== line.id && busy.get(line.id)} focused={focus === line.id} bind={(key_, node) => node ? nodes.current.set(key_, node) : nodes.current.delete(key_)} onFocus={item => setFocus(item.id)} onBlur={() => setFocus(old => old === line.id ? null : old)} onText={text} onKey={key} />; })}</ol>
      {!lines.length && <button type="button" className="room-notepad__start" onClick={() => add(null)}>Start writing</button>}</div>
  </section>;
}

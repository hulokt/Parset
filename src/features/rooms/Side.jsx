// The tools beside a session. One is open at a time, in its own column, and the question keeps the rest of the width.
import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Notebook, ScreenShare, Users, Whiteboard, X } from '../../components/ui/icons';
import { Tooltip } from '../../components/ui/overlays';
import Board from './Board';
import RoomChat from './RoomChat';
import RoomNotesPage from './RoomNotesPage';
import { RoomPeople } from './RoomPeople';
import RoomScreenPanel from './RoomScreenPanel';

const TOOLS = { chat: ['Chat', MessageCircle], people: ['People', Users], board: ['Board', Whiteboard], notes: ['Notes', Notebook], screen: ['Screen', ScreenShare] };
export const toolsOf = (room, settings) => room.mode === 'together' ? ['chat', 'people', ...(settings.board ? ['board', 'notes'] : []), 'screen'] : ['people'];

const KEY = 'parset:room:side', saved = () => { try { return Number(localStorage.getItem(KEY)) || 360; } catch { return 360; } };
/** Room for the question comes first: the column can take at most 60 percent. */
export function useSideWidth(body) {
  const [width, setWidth] = useState(saved), limit = useCallback(value => Math.round(Math.min(Math.max(280, value), (body.current?.clientWidth ?? 1200) * .6)), [body]);
  const resize = useCallback((value, done) => { const next = limit(value); setWidth(next); if (done) try { localStorage.setItem(KEY, String(next)); } catch { /* storage may be blocked */ } }, [limit]);
  return [width, resize];
}

export function Dock({ tools, tab, onTab, badges }) {
  return <nav className="room-dock room-tools" aria-label="Session tools">{tools.map(key => { const [label, Icon] = TOOLS[key], badge = badges[key];
    return <button type="button" key={key} aria-pressed={tab === key} aria-label={badge ? `${label}, ${badge.words}` : label} onClick={() => onTab(tab === key ? null : key)}><span><Icon weight={tab === key ? 'fill' : 'regular'} aria-hidden="true" />{badge && <i data-dot={!badge.count || undefined}>{badge.count || ''}</i>}</span>{label}</button>; })}</nav>;
}

export default function Side({ room, run, busy, session, at, tab, tools, onTab, width, onWidth, wideBoard, onWideBoard, docked, onLine, onTyping, onClose, onError }) {
  const { live, calls } = session, [label] = TOOLS[tab], root = useRef(null), pull = useRef(null), board = tab === 'board';
  useEffect(() => { if (docked) return undefined; const key = event => { if (event.key === 'Escape' && !event.defaultPrevented) onClose(); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [docked, onClose]);
  const start = event => { event.currentTarget.setPointerCapture(event.pointerId); pull.current = { x: event.clientX, width: root.current.offsetWidth }; }, move = event => { if (pull.current) onWidth(pull.current.width + pull.current.x - event.clientX); }, stop = () => { if (pull.current) onWidth(root.current.offsetWidth, true); pull.current = null; };
  return <aside ref={root} className="room-side" data-tab={tab} data-wide={(board && wideBoard) || undefined} data-docked={docked || undefined} aria-label={label} style={docked ? { '--side': `${width}px` } : undefined}>
    {docked && !(board && wideBoard) && <div className="room-side__grip" role="separator" tabIndex={0} aria-label="Resize this panel" aria-orientation="vertical" aria-valuenow={width} aria-valuemin={280} aria-valuemax={900} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
      onKeyDown={event => { const by = { ArrowLeft: 24, ArrowRight: -24 }[event.key]; if (by) { event.preventDefault(); onWidth(width + by, true); } }} />}
    <header className="room-side__head">{docked || tools.length < 2 ? <h2>{board ? 'Whiteboard' : label}</h2> : <div role="tablist" aria-label="Session tools">{tools.map(key => { const [name, Icon] = TOOLS[key]; return <button type="button" role="tab" key={key} aria-selected={tab === key} onClick={() => onTab(key)}><Icon weight={tab === key ? 'fill' : 'regular'} aria-hidden="true" /><span>{name}</span></button>; })}</div>}
      <Tooltip label="Close" side="bottom"><button type="button" className="room-side__close" aria-label="Close panel" onClick={onClose}><X aria-hidden="true" /></button></Tooltip></header>
    {room.mode === 'together' && live.status === 'unavailable' && <p className="room-side__off" role="status">Reconnecting the live tools. Chat and answers still work.</p>}
    {tab === 'chat' && <RoomChat room={room} run={run} busy={busy} live={live} onTyping={onTyping} />}
    {tab === 'people' && <div className="room-side__scroll"><RoomPeople room={room} run={run} session={session} onError={onError} /></div>}
    {board && <Board live={live} at={at} me={room.me} members={room.members} disabled={Boolean(room.paused_at)} wide={wideBoard} onWide={docked ? onWideBoard : null} />}
    {tab === 'notes' && <RoomNotesPage room={room} live={live} at={at} onLine={onLine} />}
    {tab === 'screen' && <RoomScreenPanel room={room} calls={calls} />}
  </aside>;
}

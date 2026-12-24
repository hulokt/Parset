// The shared whiteboard. Everyone draws in their own color on the same large sheet, with their own zoom. You can only undo, erase and
// clear what you drew yourself.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLine, Axes, CircleShape, Eraser, Grid, Hand, Highlighter, LineSegment, Maximize2, Minimize2, Pencil, Rectangle, Redo2, Trash2, Type, Undo2, ZoomIn, ZoomOut } from '../../components/ui/icons';
import { Popover, Tooltip } from '../../components/ui/overlays';
import { colorOf } from './live';
import { arrowHead, BOARD, INKS, pathOf, textSize, touches, WIDTHS } from './shapes';
import { nameOf } from './RoomPeople';

const DRAW = [['pen', 'Pen', Pencil], ['highlighter', 'Highlighter', Highlighter]], SHAPES = [['line', 'Line', LineSegment], ['arrow', 'Arrow', ArrowLine], ['rect', 'Rectangle', Rectangle], ['ellipse', 'Circle', CircleShape], ['axes', 'Axes', Axes]];
const INK_NAMES = ['Your color', 'Black', 'Blue', 'Orange', 'Green'], WIDTH_NAMES = ['Thin', 'Medium', 'Thick'], clamp = (value, low, high) => Math.min(high, Math.max(low, value));

const Shape = memo(function Shape({ shape, color, name, least }) {
  const { t, p, s } = shape, w = Math.max(shape.w, least), [x1, y1, x2, y2] = p, ink = shape.c ? shape.c === INKS[1] ? 'var(--ps-ink)' : shape.c : color, line = { fill: 'none', stroke: ink, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' };
  return <g><title>{name}</title>{t === 'pen' ? <path d={pathOf(p)} {...line} /> : t === 'highlighter' ? <path d={pathOf(p)} {...line} strokeWidth={w * 5} opacity=".32" />
    : t === 'line' ? <path d={pathOf(p)} {...line} /> : t === 'arrow' ? <path d={`${pathOf(p)}${arrowHead(p, w)}`} {...line} />
      : t === 'rect' ? <rect x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} rx="3" {...line} /> : t === 'ellipse' ? <ellipse cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} rx={Math.abs(x2 - x1) / 2} ry={Math.abs(y2 - y1) / 2} {...line} />
        : t === 'axes' ? <path d={`M${Math.min(x1, x2)} ${(y1 + y2) / 2}H${Math.max(x1, x2)}M${(x1 + x2) / 2} ${Math.max(y1, y2)}V${Math.min(y1, y2)}${arrowHead([0, (y1 + y2) / 2, Math.max(x1, x2), (y1 + y2) / 2], w)}${arrowHead([(x1 + x2) / 2, 9999, (x1 + x2) / 2, Math.min(y1, y2)], w)}`} {...line} />
          : <text x={x1} y={y1} fill={ink} fontSize={textSize(shape.w)} fontFamily="var(--ps-font)" fontWeight="500">{s}</text>}</g>;
});

export default function Board({ live, at, me, members, disabled, wide, onWide }) {
  const svg = useRef(null), drawing = useRef(null), fingers = useRef(new Map()), pinch = useRef(null), [tool, setTool] = useState('pen'), [ink, setInk] = useState(''), [width, setWidth] = useState(WIDTHS[0]), [grid, setGrid] = useState(true), [open, setOpen] = useState(null), [typing, setTyping] = useState(null);
  const [view, setView] = useState(null), [size, setSize] = useState({ width: 1, height: 1 }), steps = useRef({ done: [], undone: [] }), [, redraw] = useState(0), { shapes, draw, put, rub } = live;
  const mine = useMemo(() => (shapes[me] ?? []).filter(shape => shape.q === at), [shapes, me, at]), color = colorOf(members, me);
  useEffect(() => { const watch = new ResizeObserver(([entry]) => setSize({ width: Math.max(1, entry.contentRect.width), height: Math.max(1, entry.contentRect.height) })); watch.observe(svg.current); return () => watch.disconnect(); }, []);
  useEffect(() => { steps.current = { done: [], undone: [] }; setView(null); setTyping(null); }, [at]);

  // `scale` is how many screen pixels one board unit takes. Until someone zooms, everything drawn fits.
  const low = useMemo(() => Math.max(BOARD.height, ...Object.values(shapes).flat().filter(shape => shape.q === at).map(shape => Math.max(shape.p[1], shape.p.at(-1)) + 20)), [shapes, at]);
  const fit = Math.min(size.width / BOARD.width, size.height / low), now = view ?? { scale: fit, x: (size.width - BOARD.width * fit) / 2, y: 0 };
  const latest = useRef(now), least = Math.round(15 / now.scale) / 10; latest.current = now;
  const zoom = useCallback((by, at_ = null) => setView(() => { const old = latest.current, point = at_ ?? { x: size.width / 2, y: size.height / 2 }, scale = clamp(old.scale * by, fit * .8, fit * 8); return { scale, x: point.x - (point.x - old.x) * scale / old.scale, y: point.y - (point.y - old.y) * scale / old.scale }; }), [size, fit]);
  const spot = event => { const box = svg.current.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  const place = event => { const { x, y } = spot(event), { scale, x: left, y: top } = latest.current; return [Math.round((x - left) / scale), Math.round((y - top) / scale)]; };
  useEffect(() => { // The page must not zoom or scroll while the board does, and React's own wheel listener cannot stop that.
    const node = svg.current, wheel = event => { event.preventDefault(); const box = node.getBoundingClientRect(); if (event.ctrlKey || event.metaKey) zoom(Math.exp(-event.deltaY / 240), { x: event.clientX - box.left, y: event.clientY - box.top }); else setView(() => ({ ...latest.current, x: latest.current.x - event.deltaX, y: latest.current.y - event.deltaY })); };
    node.addEventListener('wheel', wheel, { passive: false }); return () => node.removeEventListener('wheel', wheel);
  }, [zoom]);

  /** Every change is one step: shapes added and shapes taken away. */
  const step = useCallback(change => { steps.current.done.push(change); steps.current.undone = []; redraw(value => value + 1); }, []);
  const apply = useCallback((add, remove) => { rub(remove.map(shape => shape.id)); if (add.length) put(add); }, [rub, put]);
  const undo = useCallback(() => { const last = steps.current.done.pop(); if (!last) return; apply(last.gone, last.added); steps.current.undone.push(last); redraw(value => value + 1); }, [apply]);
  const redo = useCallback(() => { const last = steps.current.undone.pop(); if (!last) return; apply(last.added, last.gone); steps.current.done.push(last); redraw(value => value + 1); }, [apply]);
  useEffect(() => {
    const key = event => { if (!(event.ctrlKey || event.metaKey) || event.target.closest?.('input, textarea, [contenteditable]')) return; const letter = event.key.toLowerCase(); if (letter === 'z' || letter === 'y') { event.preventDefault(); if (letter === 'y' || event.shiftKey) redo(); else undo(); } };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [undo, redo]);

  const wipe = event => { const [x, y] = place(event), hit = mine.filter(shape => !drawing.current.gone.some(item => item.id === shape.id) && touches(shape, x, y, 12 / latest.current.scale)); if (hit.length) { drawing.current.gone.push(...hit); rub(hit.map(shape => shape.id)); } };
  const down = event => {
    if (event.button === 1 || (event.button === 0 && tool === 'hand')) { event.currentTarget.setPointerCapture(event.pointerId); drawing.current = { pan: spot(event), from: latest.current }; return; }
    if (event.button > 0) return;
    event.currentTarget.setPointerCapture(event.pointerId); fingers.current.set(event.pointerId, spot(event));
    if (fingers.current.size === 2) { if (drawing.current?.shape) rub([drawing.current.shape.id]); drawing.current = null; const [a, b] = [...fingers.current.values()]; pinch.current = { far: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; }
    if (disabled || fingers.current.size > 2) return;
    if (tool === 'eraser') { drawing.current = { gone: [] }; wipe(event); return; }
    const [x, y] = place(event);
    if (tool === 'text') { event.preventDefault(); setTyping({ x, y, s: '' }); return; }
    drawing.current = { shape: { id: crypto.randomUUID(), q: at, t: tool, w: width, c: ink, p: [x, y, x, y] } };
  };
  const move = event => {
    if (fingers.current.has(event.pointerId)) fingers.current.set(event.pointerId, spot(event));
    if (pinch.current && fingers.current.size >= 2) { const [a, b] = [...fingers.current.values()], far = Math.hypot(a.x - b.x, a.y - b.y) || 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, last = pinch.current; zoom(far / last.far, { x, y }); setView(old => ({ ...old, x: old.x + x - last.x, y: old.y + y - last.y })); pinch.current = { far, x, y }; return; }
    const act = drawing.current;
    if (!act) return;
    if (act.pan) { const point = spot(event); setView({ ...act.from, x: act.from.x + point.x - act.pan.x, y: act.from.y + point.y - act.pan.y }); return; }
    if (act.gone) { wipe(event); return; }
    const [x, y] = place(event), { shape } = act, free = shape.t === 'pen' || shape.t === 'highlighter';
    if (free && (Math.hypot(x - shape.p.at(-2), y - shape.p.at(-1)) < 2.5 / latest.current.scale || shape.p.length >= 1200)) return;
    let end = [x, y]; if (event.shiftKey && !free) { const [x1, y1] = shape.p, dx = x - x1, dy = y - y1; if (shape.t === 'line' || shape.t === 'arrow') { const turn = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI / 12, far = Math.hypot(dx, dy); end = [Math.round(x1 + far * Math.cos(turn)), Math.round(y1 + far * Math.sin(turn))]; } else { const side = Math.max(Math.abs(dx), Math.abs(dy)); end = [x1 + side * Math.sign(dx || 1), y1 + side * Math.sign(dy || 1)]; } }
    act.shape = { ...shape, p: free ? [...shape.p, x, y] : [...shape.p.slice(0, 2), ...end] }; draw(act.shape);
  };
  const up = event => {
    fingers.current.delete(event.pointerId); if (fingers.current.size < 2) pinch.current = null;
    const act = drawing.current; drawing.current = null;
    if (act?.gone?.length) step({ added: [], gone: act.gone });
    if (!act?.shape) return;
    const { shape } = act, dot = shape.t === 'pen' && shape.p.length <= 4, tiny = !dot && Math.hypot(shape.p.at(-2) - shape.p[0], shape.p.at(-1) - shape.p[1]) * latest.current.scale < 4 && shape.p.length <= 4;
    if (tiny) { rub([shape.id]); return; }
    const last = dot ? { ...shape, p: [shape.p[0], shape.p[1], shape.p[0] + 1, shape.p[1]] } : shape; draw(last, true); step({ added: [last], gone: [] });
  };
  const finish = () => { if (typing?.s.trim()) { const shape = { id: crypto.randomUUID(), q: at, t: 'text', w: width, c: ink, p: [typing.x, typing.y], s: typing.s.trim().slice(0, 200) }; draw(shape, true); step({ added: [shape], gone: [] }); } setTyping(null); };
  const clear = () => { if (!mine.length) return; rub(mine.map(shape => shape.id)); step({ added: [], gone: mine }); };

  const swatch = value => value ? value === INKS[1] ? 'var(--ps-ink)' : value : color, tip = (label, node) => <Tooltip label={label} side="bottom">{node}</Tooltip>;
  const press = (value, label, Icon) => <Tooltip key={value} label={label} side="bottom"><button type="button" aria-label={label} aria-pressed={tool === value} onClick={() => { finish(); setTool(value); setOpen(null); }}><Icon aria-hidden="true" /></button></Tooltip>, chosen = SHAPES.find(([value]) => value === tool) ?? SHAPES[0], ShapeIcon = chosen[2];
  return <section className="board" aria-label="Whiteboard">
    <div className="board__tools room-tools" role="toolbar" aria-label="Whiteboard tools">
      {DRAW.map(item => press(...item))}{press('eraser', 'Eraser. Removes only what you drew', Eraser)}
      <Popover label="Shapes" align="start" className="board-pop" open={open === 'shapes'} onOpenChange={next => setOpen(next ? 'shapes' : null)} trigger={<button type="button" aria-label="Shapes" title="Shapes" aria-pressed={SHAPES.some(([value]) => value === tool)}><ShapeIcon aria-hidden="true" /></button>}>{SHAPES.map(item => press(...item))}</Popover>
      {press('text', 'Text', Type)}{press('hand', 'Move around', Hand)}
      <Popover label="Color and thickness" align="start" className="board-pop board-pop--ink" open={open === 'ink'} onOpenChange={next => setOpen(next ? 'ink' : null)} trigger={<button type="button" aria-label="Color and thickness" title="Color and thickness"><i className="board__ink" style={{ background: swatch(ink), width: 8 + width, height: 8 + width }} /></button>}>
        <div role="group" aria-label="Color">{INKS.map((value, index) => <button type="button" key={value} aria-label={INK_NAMES[index]} title={INK_NAMES[index]} aria-pressed={ink === value} onClick={() => setInk(value)}><i style={{ background: swatch(value) }} /></button>)}</div>
        <div role="group" aria-label="Thickness">{WIDTHS.map((value, index) => <button type="button" key={value} aria-label={WIDTH_NAMES[index]} title={WIDTH_NAMES[index]} aria-pressed={width === value} onClick={() => setWidth(value)}><i style={{ background: 'currentColor', width: 4 + value, height: 4 + value }} /></button>)}</div></Popover>
      <span className="board__steps">{tip('Undo', <button type="button" aria-label="Undo" disabled={!steps.current.done.length} onClick={undo}><Undo2 aria-hidden="true" /></button>)}{tip('Redo', <button type="button" aria-label="Redo" disabled={!steps.current.undone.length} onClick={redo}><Redo2 aria-hidden="true" /></button>)}
      {tip('Clear what I drew', <button type="button" aria-label="Clear what I drew" disabled={!mine.length} onClick={clear}><Trash2 aria-hidden="true" /></button>)}
      {onWide && tip(wide ? 'Smaller board' : 'Larger board', <button type="button" className="board__wide" aria-label={wide ? 'Smaller board' : 'Larger board'} onClick={onWide}>{wide ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}</button>)}</span>
    </div>
    <div className="board__sheet" data-tool={tool} data-off={disabled || undefined}>
      <svg ref={svg} role="img" aria-label="Shared whiteboard" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <defs><pattern id="board-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="var(--ps-line)" strokeWidth="1.5" /></pattern></defs>
        <g transform={`translate(${now.x} ${now.y}) scale(${now.scale})`}>{grid && <rect x={-4000} y={-4000} width="9600" height="9000" fill="url(#board-grid)" />}
          {Object.entries(shapes).flatMap(([id, list]) => list.filter(shape => shape.q === at).map(shape => <Shape key={shape.id} least={least} shape={shape} color={colorOf(members, id)} name={id === me ? 'You' : nameOf(members.find(item => item.user_id === id) ?? {})} />))}</g></svg>
      {typing && <input autoFocus className="board__text" aria-label="Text on the board" maxLength={200} value={typing.s} style={{ left: now.x + typing.x * now.scale, top: now.y + (typing.y - textSize(width)) * now.scale, fontSize: Math.max(12, textSize(width) * now.scale), color: swatch(ink) }} onChange={event => setTyping({ ...typing, s: event.target.value })} onBlur={finish} onKeyDown={event => { event.stopPropagation(); if (event.key === 'Enter') finish(); if (event.key === 'Escape') setTyping(null); }} />}
      <div className="board__view room-tools"><button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => zoom(.8)}><ZoomOut aria-hidden="true" /></button><button type="button" className="board__percent" title="Fit the whole board" aria-label="Fit the whole board" onClick={() => setView(null)}>{Math.round(100 * now.scale / fit)}%</button><button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1.25)}><ZoomIn aria-hidden="true" /></button><button type="button" aria-label="Grid" title="Grid" aria-pressed={grid} onClick={() => setGrid(!grid)}><Grid aria-hidden="true" /></button></div>
    </div></section>;
}

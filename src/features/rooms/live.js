// The live side of a room: who is pointing where, what they picked, what they drew, and the voice call's handshakes.
// Everything here is passing. Nothing is stored, and the server still decides every answer and score.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { cleanCall } from './callLink';
import { cleanLine, merge, mineToSend } from './notes';
import { cleanShape, inParts } from './shapes';

export const DEFAULT_SETTINGS = { picks: 'live', cursors: true, marking: true, board: true, auto: false, seconds: 0, call: null };
export const REACTIONS = { yes: ['👍', 'Agree'], clap: ['👏', 'Well done'], think: ['🤔', 'Thinking'], wow: ['😮', 'Surprised'], laugh: ['😂', 'Funny'], party: ['🎉', 'Celebrate'] };
export { COLORS, colorOf } from './colors';

const LETTERS = ['A', 'B', 'C', 'D'], PICKS = ['live', 'after', 'reveal'], HIGHLIGHTS = ['yellow', 'pink', 'blue'];
const unit = value => Math.min(1, Math.max(0, Number(value) || 0));
const list = value => Array.isArray(value) ? value : [];
const SPOT = /^(passage|stem|board|typed|choice-[A-D])$/;
export const cleanSettings = raw => ({
  picks: PICKS.includes(raw?.picks) ? raw.picks : 'live', cursors: raw?.cursors !== false, marking: raw?.marking !== false, board: raw?.board !== false,
  auto: Boolean(raw?.auto), seconds: [30, 60, 90, 120].includes(raw?.seconds) ? raw.seconds : 0, call: cleanCall(raw?.call),
});
/* What arrives is another person's browser talking, so every field is checked before it is used. */
export const cleanState = raw => ({
  q: Number.isInteger(raw?.q) ? raw.q : -1,
  line: /^[\w-]{4,40}$/.test(raw?.line ?? '') ? raw.line : null,
  colors: Array.isArray(raw?.colors) ? raw.colors.slice(0, 12).map(id => typeof id === 'string' ? id.slice(0, 40) : null) : null,
  typing: Boolean(raw?.typing), hand: Boolean(raw?.hand),
  pick: raw?.pick ? String(raw.pick).slice(0, 24) : null,
  crossed: list(raw?.crossed).filter(letter => LETTERS.includes(letter)),
  marks: list(raw?.marks).filter(mark => Array.isArray(mark) && ['passage', 'stem'].includes(mark[0]) && Number.isInteger(mark[1]) && Number.isInteger(mark[2]) && mark[1] >= 0 && mark[2] > mark[1] && HIGHLIGHTS.includes(mark[3])).slice(0, 60),
  voice: raw?.voice && /^[\w-]{4,40}$/.test(raw.voice.id) ? { id: raw.voice.id, muted: Boolean(raw.voice.muted), screen: Boolean(raw.voice.screen) } : null,
  endsAt: Number.isFinite(raw?.endsAt) ? raw.endsAt : null,
  settings: raw?.settings ? cleanSettings(raw.settings) : null,
});
/** Sends at once, then at most every so often, and always sends the last value. */
export function paced(send) {
  let at = 0, timer = null, next;
  const run = () => { timer = null; at = Date.now(); send(next); };
  const push = (value, every) => { next = value; if (timer) return; const wait = every - (Date.now() - at); if (wait <= 0) run(); else timer = setTimeout(run, wait); };
  push.stop = () => { const waiting = timer != null; clearTimeout(timer); timer = null; return waiting; };
  return push;
}
/** Every message is copied to everyone, so a fuller room sends less often to stay inside the free plan's limit. */
export const pace = people => Math.max(70, people * people * 10);

/* My drawings and the notes stay with this tab, so a reload does not lose them. */
const paperKey = id => `parset:room:paper:${id}`;
const readPaper = id => { try { const saved = JSON.parse(sessionStorage.getItem(paperKey(id))) ?? {}; return { shapes: list(saved.shapes).map(cleanShape).filter(Boolean), page: merge({}, list(saved.page).map(cleanLine)) }; } catch { return { shapes: [], page: {} }; } };
const MAX_SHAPES = 300;

const settingsKey = id => `parset:room:settings:${id}`;
/** Settings chosen before the room exists. */
export const storeSettings = (roomId, patch) => { try { sessionStorage.setItem(settingsKey(roomId), JSON.stringify({ ...DEFAULT_SETTINGS, ...patch })); } catch { /* storage may be blocked */ } };
export function useHostSettings(roomId) {
  const [settings, setSettings] = useState(() => { try { return cleanSettings(JSON.parse(sessionStorage.getItem(settingsKey(roomId))) ?? DEFAULT_SETTINGS); } catch { return DEFAULT_SETTINGS; } });
  const change = useCallback(patch => setSettings(old => { const next = { ...old, ...patch }; try { sessionStorage.setItem(settingsKey(roomId), JSON.stringify(next)); } catch { /* storage may be blocked */ } return next; }), [roomId]);
  return [settings, change];
}

/**
 * One private channel per room, or per call in Messages. State travels as broadcasts. Presence only says who is here, because Supabase closes
 * a channel that updates presence often. Nothing is sent unless the channel is really open.
 */
export function useLiveRoom({ roomId, topic = `room:${roomId}`, me, ids, enabled }) {
  const [status, setStatus] = useState('off'), [peers, setPeers] = useState({}), [cursors, setCursors] = useState({}), [reactions, setReactions] = useState([]), [shapes, setShapes] = useState({}), [page, setPage] = useState({});
  const channel = useRef(null), mine = useRef({}), drawn = useRef([]), notes = useRef({}), saving = useRef(null), allowed = useRef(new Set()), size = useRef(1), serial = useRef(0), signals = useRef(null), nudged = useRef(null);
  allowed.current = new Set(ids.filter(id => id !== me)); size.current = Math.max(2, ids.length);

  const cast = useCallback((event, payload) => {
    const open = channel.current;
    if (!open || open.state !== 'joined' || !supabase.realtime.isConnected()) return false;
    void open.send({ type: 'broadcast', event, payload: { u: me, ...payload } });
    return true;
  }, [me]);
  const senders = useMemo(() => ({ state: paced(() => cast('state', { s: mine.current })), cursor: paced(value => cast('cursor', value)), shape: paced(value => cast('shape', { k: value })), line: paced(value => cast('line', { l: value })) }), [cast]);
  const keep = useCallback(() => { if (!roomId) return; clearTimeout(saving.current); saving.current = setTimeout(() => { try { sessionStorage.setItem(paperKey(roomId), JSON.stringify({ shapes: drawn.current, page: Object.values(notes.current) })); } catch { /* storage may be blocked or full */ } }, 500); }, [roomId]);
  const setLines = useCallback(lines => { const next = merge(notes.current, lines); if (next !== notes.current) { notes.current = next; setPage(next); keep(); } }, [keep]);
  useEffect(() => { // A different room brings its own paper.
    if (!roomId) return undefined;
    const saved = readPaper(roomId); drawn.current = saved.shapes; notes.current = saved.page; setShapes({ [me]: saved.shapes }); setPage(saved.page);
    return () => { drawn.current = []; notes.current = {}; setShapes({}); setPage({}); };
  }, [roomId, me]);

  const react = useCallback((from, kind) => {
    if (!REACTIONS[kind]) return;
    const id = ++serial.current;
    setReactions(old => [...old.slice(-7), { id, from, kind }]);
    setTimeout(() => setReactions(old => old.filter(item => item.id !== id)), 3400);
  }, []);

  useEffect(() => {
    if (!enabled || !me) { setStatus('off'); return undefined; }
    let closed = false, failures = 0, timer;
    const from = handler => ({ payload }) => { if (allowed.current.has(payload?.u)) handler(payload); };
    const everything = here => {
      cast('state', { s: mine.current });
      inParts(drawn.current).forEach((part, index) => { if (part.length || index === 0) cast('shapes', { k: part, more: index > 0 }); });
      const others = new Set(here ?? [me]), first = [...others].sort()[0] === me;
      inParts(mineToSend(notes.current, me, others, first)).forEach(part => { if (part.length) cast('lines', { l: part }); });
    };
    // Someone who reloads quickly never leaves the list of who is here, so a newcomer also says hello and everyone answers once.
    let answer; const greet = here => { clearTimeout(answer); answer = setTimeout(() => { if (!closed) everything(here); }, 60); };
    const open = async () => {
      if (closed) return;
      setStatus(old => old === 'unavailable' ? old : 'connecting');
      let known = new Set();
      try { await supabase.realtime.setAuth(); } catch { /* the join below reports it */ }
      if (closed) return;
      const next = supabase.channel(topic, { config: { private: true, broadcast: { self: false }, presence: { key: me } } });
      const lost = () => {
        if (closed || channel.current !== next) return;
        channel.current = null; failures++;
        setStatus(failures > 2 ? 'unavailable' : 'connecting'); setCursors({});
        void supabase.removeChannel(next);
        timer = setTimeout(open, Math.min(30_000, 800 * 2 ** failures));
      };
      channel.current = next;
      next.on('presence', { event: 'sync' }, () => {
        if (channel.current !== next) return;
        const here = new Set(Object.keys(next.presenceState())), arrived = [...here].some(id => id !== me && !known.has(id));
        known = here;
        setPeers(old => Object.fromEntries(Object.entries(old).filter(([id]) => here.has(id) && allowed.current.has(id))));
        setCursors(old => Object.fromEntries(Object.entries(old).filter(([id]) => here.has(id))));
        if (arrived) greet(here);
      })
        .on('broadcast', { event: 'state' }, from(({ u, s }) => setPeers(old => ({ ...old, [u]: cleanState(s) }))))
        .on('broadcast', { event: 'hello' }, from(() => greet(new Set(Object.keys(next.presenceState())))))
        .on('broadcast', { event: 'cursor' }, from(({ u, q, spot, x, y }) => setCursors(old => { const value = { ...old }; if (SPOT.test(spot)) value[u] = { q, spot, x: unit(x), y: unit(y) }; else delete value[u]; return value; })))
        .on('broadcast', { event: 'react' }, from(({ u, kind }) => react(u, kind)))
        .on('broadcast', { event: 'shape' }, from(({ u, k }) => { const shape = cleanShape(k); if (shape) setShapes(old => ({ ...old, [u]: [...(old[u] ?? []).filter(item => item.id !== shape.id), shape].slice(-MAX_SHAPES) })); }))
        .on('broadcast', { event: 'shapes' }, from(({ u, k, more }) => { const sent = list(k).slice(0, MAX_SHAPES).map(cleanShape).filter(Boolean); setShapes(old => ({ ...old, [u]: more ? [...(old[u] ?? []), ...sent].slice(-MAX_SHAPES) : sent })); }))
        .on('broadcast', { event: 'rub' }, from(({ u, ids: gone }) => { const out = new Set(list(gone)); setShapes(old => ({ ...old, [u]: (old[u] ?? []).filter(item => !out.has(item.id)) })); })) // only ever the sender's own
        .on('broadcast', { event: 'line' }, from(({ l }) => setLines([cleanLine(l)])))
        .on('broadcast', { event: 'lines' }, from(({ l }) => setLines(list(l).slice(0, 300).map(cleanLine))))
        .on('broadcast', { event: 'nudge' }, from(({ u, to }) => { if (to === me) nudged.current?.(u); }))
        .on('broadcast', { event: 'signal' }, from(({ u, to, m }) => { if (to === me) signals.current?.(u, m); }))
        .subscribe(state => {
          if (closed || channel.current !== next) return;
          if (state === 'SUBSCRIBED') { failures = 0; setStatus('on'); void next.track({ here: true }); cast('hello', {}); everything(); }
          else lost(); // closed, refused or timed out: start again with a fresh channel
        });
    };
    void open();
    return () => {
      closed = true; clearTimeout(timer); clearTimeout(answer);
      Object.values(senders).forEach(sender => sender.stop());
      const last = channel.current; channel.current = null;
      if (last) void supabase.removeChannel(last);
      setPeers({}); setCursors({}); setReactions([]); setShapes(old => old[me] ? { [me]: old[me] } : {});
    };
  }, [enabled, topic, me, react, cast, senders, setLines]);

  const share = useCallback(patch => { mine.current = { ...mine.current, ...patch }; senders.state(null, pace(size.current)); }, [senders]);
  /** Forgets everything of mine, before the same line is used for another room. */
  const reset = useCallback(() => { mine.current = {}; }, []);
  const point = useCallback(value => senders.cursor(value, pace(size.current)), [senders]);
  /** Adds one of my shapes, or a newer version of the one being drawn. */
  const draw = useCallback((shape, done) => {
    drawn.current = [...drawn.current.filter(item => item.id !== shape.id), shape].slice(-MAX_SHAPES);
    setShapes(old => ({ ...old, [me]: drawn.current }));
    if (done) { senders.shape.stop(); cast('shape', { k: shape }); keep(); } else senders.shape(shape, pace(size.current) * 1.5);
  }, [cast, me, senders, keep]);
  /** Takes away shapes of mine. Nobody can take away someone else's. */
  const put = useCallback(added => { const ids = new Set(added.map(item => item.id)); drawn.current = [...drawn.current.filter(item => !ids.has(item.id)), ...added].slice(-MAX_SHAPES); setShapes(old => ({ ...old, [me]: drawn.current })); inParts(added).forEach(part => { if (part.length) cast('shapes', { k: part, more: true }); }); keep(); }, [cast, me, keep]);
  const rub = useCallback(gone => { const out = new Set(gone); if (!out.size) return; drawn.current = drawn.current.filter(item => !out.has(item.id)); setShapes(old => ({ ...old, [me]: drawn.current })); cast('rub', { ids: [...out] }); keep(); }, [cast, me, keep]);
  /** Writes a line of the shared notes. Goes out at a steady pace while typing, and at once when it matters. */
  const write = useCallback((change, now) => {
    const old = notes.current[change.id], line = cleanLine({ kind: 'text', text: '', from: me, ...old, ...change, by: me, v: (old?.v ?? 0) + 1 });
    if (!line) return;
    setLines([line]);
    if (now || senders.line.last !== line.id) { const waiting = notes.current[senders.line.last]; if (waiting && senders.line.stop() && waiting.id !== line.id) cast('line', { l: waiting }); }
    senders.line.last = line.id;
    if (now) cast('line', { l: line }); else senders.line(line, pace(size.current) * 2);
  }, [cast, me, senders, setLines]);
  const send = useCallback(kind => { react(me, kind); cast('react', { kind }); }, [cast, me, react]);
  const nudge = useCallback(to => cast('nudge', { to }), [cast]);
  const signal = useCallback((to, message) => cast('signal', { to, m: message }), [cast]);
  return useMemo(() => ({ status, peers, cursors, reactions, shapes, page, share, reset, point, draw, put, rub, write, react: send, nudge, signal, signals, nudged }), [status, peers, cursors, reactions, shapes, page, share, reset, point, draw, put, rub, write, send, nudge, signal]);
}

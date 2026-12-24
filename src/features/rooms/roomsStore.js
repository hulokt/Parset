// The browser's side of study rooms. The server owns every rule; this file asks, listens, and keeps the newest answer.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isMissingFeature } from '../../lib/identity';
import { supabase } from '../../lib/supabaseClient';

export class RoomError extends Error { constructor(message, kind) { super(message); this.kind = kind; } }
async function rpc(name, args) {
  let result;
  try { result = await supabase.rpc(name, args); } catch { result = { error: { message: 'offline' } }; }
  const { data, error } = result;
  if (!error) return data;
  if (isMissingFeature(error)) throw new RoomError('Study rooms are not switched on yet.', 'unavailable');
  if (error.code === '22023') throw new RoomError(error.message.endsWith('.') ? error.message : `${error.message}.`, 'refused');
  if (error.code === '42501') throw new RoomError('This room is not open to you.', 'gone');
  throw new RoomError('We could not reach the room. Check your connection.', 'offline');
}
export const roomState = id => rpc('study_room_state', { p_room: id });
export const roomCommand = (id, command, args = {}) => rpc('study_room_command', { p_room: id, p_command: command, p_args: args });
export async function createRoom({ id, name, topic, mode, questions, seconds, invite, scheduledFor }) {
  const room = await rpc('create_study_room', { p_id: id, p_name: name, p_topic: topic, p_mode: mode, p_questions: questions, p_seconds: seconds ?? null, p_invite: invite, p_scheduled_for: scheduledFor ?? null });
  void refreshRooms();
  return room;
}

/** Changes what a lobby will study. */
export async function configureRoom(id, { mode, topic, questions, seconds }) {
  try { return await rpc('configure_study_room', { p_room: id, p_mode: mode, p_topic: topic, p_questions: questions, p_seconds: seconds ?? null }); }
  catch (error) { throw error.kind === 'unavailable' ? new RoomError('Changing an open lobby is not switched on yet. Open a new lobby with the setup you want.', 'refused') : error; }
}

/* One list and one private channel for the signed-in account, shared by the sidebar and every page. */
let state = { userId: null, status: 'loading', rooms: [], live: false };
const listeners = new Set(), watchers = new Set(), callers = new Set();
/** Hears a call ring on this account's private channel. */
export const onCallSignal = hear => { callers.add(hear); return () => callers.delete(hear); };
const set = next => { state = { ...state, ...next }; listeners.forEach(notify => notify()); };
const subscribe = notify => { listeners.add(notify); return () => listeners.delete(notify); };

let request = 0;
export async function refreshRooms() {
  const { userId } = state, mine = ++request;
  if (!userId) return;
  try { const rooms = await rpc('my_study_rooms'); if (mine === request && state.userId === userId) set({ status: 'ready', rooms }); }
  catch (error) { if (mine === request && state.userId === userId) set(error.kind === 'unavailable' ? { status: 'unavailable', rooms: [] } : state.status === 'ready' ? {} : { status: 'error' }); }
}

function connect(userId) {
  set({ userId, status: 'loading', rooms: [], live: false });
  let channel = null, closed = false, timer, soon;
  const listen = async () => {
    if (closed || channel || state.status === 'unavailable') return;
    try {
      await supabase.realtime.setAuth();
      if (closed || channel) return;
      channel = supabase.channel(`user:${userId}`, { config: { private: true } })
        .on('broadcast', { event: 'room' }, ({ payload }) => { watchers.forEach(watch => watch(payload)); clearTimeout(soon); soon = setTimeout(refreshRooms, 300); })
        .on('broadcast', { event: 'call' }, ({ payload }) => callers.forEach(hear => hear(payload)))
        .subscribe(status => { if (!closed) set({ live: status === 'SUBSCRIBED' }); });
    } catch { /* Checking on a timer covers this. */ }
  };
  const tick = async () => {
    clearTimeout(timer);
    if (!document.hidden) await refreshRooms();
    if (closed) return;
    void listen();
    clearTimeout(timer);
    timer = setTimeout(tick, state.status === 'unavailable' ? 30 * 60_000 : state.live ? 120_000 : 45_000);
  };
  const wake = () => { if (!document.hidden) void tick(); };
  void tick();
  document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake);
  return () => { closed = true; clearTimeout(timer); clearTimeout(soon); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); if (channel) void supabase.removeChannel(channel); set({ userId: null, status: 'loading', rooms: [], live: false }); };
}

/** Used by the sidebar. Every page brings its own sidebar, so the connection outlives a page change. */
let connection = null, goodbye;
export function useRoomConnection(userId) {
  useEffect(() => {
    if (!userId) return undefined;
    clearTimeout(goodbye);
    if (connection?.userId !== userId) { connection?.stop(); connection = { userId, stop: connect(userId) }; }
    return () => { goodbye = setTimeout(() => { connection?.stop(); connection = null; }, 2000); };
  }, [userId]);
}
export const useRooms = () => useSyncExternalStore(subscribe, () => state);
/** Rooms that want something from this person: an invitation, or a session under way. */
export const waitingRooms = rooms => rooms.filter(room => room.my_status === 'invited' || (room.my_status === 'joined' && room.status === 'active')).length;

const draftKey = id => `parset:room:${id}`;
const readDrafts = id => { try { return new Map(Object.entries(JSON.parse(sessionStorage.getItem(draftKey(id))) ?? {}).map(([at, answer]) => [Number(at), answer])); } catch { return new Map(); } };
const writeDrafts = (id, drafts) => { try { if (drafts.size) sessionStorage.setItem(draftKey(id), JSON.stringify(Object.fromEntries(drafts))); else sessionStorage.removeItem(draftKey(id)); } catch { /* storage may be blocked */ } };

/**
 * One open room. `room` is always the newest version the server sent, whatever order replies arrive in.
 * Answers wait in `unsent` until the server has them, so a lost connection or a reload loses nothing.
 */
export function useRoom(id) {
  const [room, setRoom] = useState(null), [problem, setProblem] = useState(null), [notice, setNotice] = useState(''), [busy, setBusy] = useState(null);
  const [unsent, setUnsent] = useState(() => readDrafts(id)), newest = useRef(null), waiting = useRef(unsent), sending = useRef(null), clock = useRef(0), open = useRef(true);
  const { live } = useRooms();

  const accept = useCallback(next => {
    if (!next || !open.current) return;
    if (newest.current && next.version < newest.current.version) return;
    if (next.now) clock.current = new Date(next.now).getTime() - Date.now();
    newest.current = next; setRoom(next); setProblem(null);
  }, []);
  const load = useCallback(async () => {
    try { accept(await roomState(id)); } catch (error) { if (open.current) setProblem(error.kind); }
  }, [id, accept]);
  const setWaiting = useCallback(() => { writeDrafts(id, waiting.current); if (open.current) setUnsent(new Map(waiting.current)); }, [id]);

  /** Sends waiting answers one at a time, so two quick changes cannot arrive in the wrong order. */
  const flush = useCallback(() => {
    if (sending.current) return sending.current;
    const work = async () => {
      while (waiting.current.size) {
        const [position, answer] = waiting.current.entries().next().value;
        try {
          const next = await roomCommand(id, 'submit', { position, answer });
          if (waiting.current.get(position) === answer) waiting.current.delete(position);
          accept(next); setWaiting();
        } catch (error) {
          if (error.kind === 'offline') { if (open.current) setProblem('offline'); return false; }
          waiting.current.delete(position); setWaiting();
          if (open.current) setNotice(error.message);
          void load();
        }
      }
      return true;
    };
    sending.current = work().finally(() => { sending.current = null; });
    return sending.current;
  }, [id, accept, load, setWaiting]);

  const answer = useCallback((position, value) => {
    const text = String(value ?? '').trim();
    if (!text) return Promise.resolve(true);
    setNotice(''); waiting.current.delete(position); waiting.current.set(position, text); setWaiting();
    return flush();
  }, [flush, setWaiting]);

  const run = useCallback(async (command, args) => {
    setBusy(command); setNotice('');
    try {
      if (['finish', 'reveal', 'leave', 'end'].includes(command) && waiting.current.size && !(await flush())) throw new RoomError('Your last answer has not been saved yet. Check your connection.', 'offline');
      const next = await roomCommand(id, command, args);
      accept(next); void refreshRooms();
      return true;
    } catch (error) { if (open.current) { if (error.kind === 'gone') setProblem('gone'); else setNotice(error.message); } return false; } finally { if (open.current) setBusy(null); }
  }, [id, accept, flush]);

  useEffect(() => { open.current = true; void load(); return () => { open.current = false; }; }, [load]);
  useEffect(() => {
    const watch = payload => { if (payload?.room_id === id && (!payload.version || payload.version > (newest.current?.version ?? 0))) void load(); };
    watchers.add(watch); return () => { watchers.delete(watch); };
  }, [id, load]);
  const status = room?.status, joined = room?.my_status === 'joined', current = ['lobby', 'active'].includes(status);
  useEffect(() => {
    if (problem === 'gone' || problem === 'unavailable') return undefined;
    const every = problem === 'offline' ? 4000 : !current ? 60_000 : live ? 15_000 : 3500;
    const check = () => { if (!document.hidden) { void load(); if (waiting.current.size) void flush(); } };
    const timer = setInterval(check, every);
    document.addEventListener('visibilitychange', check); window.addEventListener('online', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); window.removeEventListener('online', check); };
  }, [problem, current, live, load, flush]);
  // Tells the others this person is here. The server decides who counts as away.
  useEffect(() => {
    if (!joined || !current) return undefined;
    const beat = () => { if (!document.hidden) roomCommand(id, 'seen').catch(() => {}); };
    beat(); const timer = setInterval(beat, 25_000);
    document.addEventListener('visibilitychange', beat);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', beat); };
  }, [id, joined, current]);

  /** Applies a change that returns the room, such as a new setup. */
  const apply = useCallback(async work => { setBusy('setup'); setNotice(''); try { accept(await work()); return true; } catch (error) { if (open.current) setNotice(error.message); return false; } finally { if (open.current) setBusy(null); } }, [accept]);
  const serverNow = useCallback(() => Date.now() + clock.current, []);
  return { room, problem, notice, setNotice, busy, run, answer, unsent, load, serverNow, apply };
}

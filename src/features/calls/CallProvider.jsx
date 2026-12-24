// The one call this browser is in, whether it began in Messages or in a study room. It lives above the pages, so it carries on
// while you move around, and every button that shows or changes a call reads this and nothing else.
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { displayNameOf } from '../../lib/displayName';
import { isMissingFeature } from '../../lib/identity';
import { supabase } from '../../lib/supabaseClient';
import { useLiveRoom } from '../rooms/live';
import { onCallSignal, useRooms } from '../rooms/roomsStore';
import { canTalk, useVoice } from '../rooms/voice';
import { phaseOf } from './callState';

const CallPill = lazy(() => import('./CallPill'));
const CallContext = createContext(null), RoomLineContext = createContext(null);
export const useCalls = () => useContext(CallContext);
/** The live line of the room that is open. Separate from the call, because pointers move many times a second. */
export const useRoomLine = () => useContext(RoomLineContext);

const NOBODY = [], RING_MS = 35_000, MAX = 6, UUID = /^[0-9a-f-]{36}$/;
/** What the others stop seeing when I leave the room's page but stay in its call. */
const AWAY = { q: -1, line: null, typing: false, hand: false, pick: null, crossed: [], marks: [] };
async function signal(id, kind) {
  let result;
  try { result = await supabase.rpc('signal_chat_call', { p_conversation: id, p_kind: kind }); } catch { result = { error: {} }; }
  const { data, error } = result;
  if (!error) return data;
  throw new Error(isMissingFeature(error) ? 'Calls are not switched on yet.' : error.code === '22023' ? `${error.message}.` : error.code === '42501' ? 'You are no longer in this chat.' : 'We could not place the call. Check your connection.');
}
const quietly = (id, kind) => { void signal(id, kind).catch(() => {}); };

export function CallProvider({ children }) {
  const { user, profile } = useAuth(), me = user?.id, { rooms, status: roomsStatus } = useRooms();
  const [call, setCall] = useState(null), [incoming, setIncoming] = useState(null), [notice, setNotice] = useState(null);
  const [view, setView] = useState('mini'), [slots, setSlots] = useState(NOBODY), [stages, setStages] = useState(0);

  // A room keeps its place here while its page is open, and for as long as I am in its call.
  const [seat, setSeat] = useState(null), [page, setPage] = useState(null);
  const inRoom = Boolean(call?.room), chatIds = useMemo(() => call && !call.room ? call.people.map(person => person.user_id) : NOBODY, [call?.people, inRoom]); // eslint-disable-line react-hooks/exhaustive-deps
  const roomLine = useLiveRoom({ roomId: seat?.id, me, ids: seat?.ids ?? NOBODY, enabled: Boolean(me && seat?.enabled) });
  const chatLine = useLiveRoom({ topic: `call:${call?.id}`, me, ids: chatIds, enabled: Boolean(me && call && !call.room) });
  const line = inRoom ? roomLine : chatLine, ids = inRoom ? seat?.ids ?? NOBODY : chatIds, voice = useVoice({ live: line, me, ids });
  const now = useRef({}); now.current = { call, voice, incoming, seat, page };

  // Only the part of the live line that is about talking. Everything that shows a call depends on this, not on every pointer.
  const heardFrom = peers => JSON.stringify(Object.fromEntries(Object.entries(peers).filter(([, peer]) => peer.voice).map(([id, peer]) => [id, peer.voice]).sort(([a], [b]) => a.localeCompare(b))));
  const talkKey = heardFrom(line.peers), roomKey = heardFrom(roomLine.peers), talk = useMemo(() => JSON.parse(talkKey), [talkKey]), roomTalk = useMemo(() => JSON.parse(roomKey), [roomKey]);
  const others = useMemo(() => voice.on ? ids.filter(id => id !== me && (talk[id] || voice.links[id] === 'on')) : NOBODY, [voice.on, voice.links, ids, me, talk]), together = others.length > 0;

  /** Ends my side. `say` is a short line that stays on screen for a moment. */
  const end = useCallback(say => {
    const { call: current, voice: talking } = now.current;
    if (!current) return;
    if (current.ringing === 'on') quietly(current.id, 'cancel');
    talking.leave(); now.current.call = null; setCall(null); setView('mini');
    setNotice(typeof say === 'string' ? { id: current.id, text: say } : null);
  }, []);

  const begin = useCallback(async (next, ringing) => {
    end(); setIncoming(null); setNotice(null);
    const mine = { ...next, key: crypto.randomUUID(), ringing, since: null, heard: false };
    setCall(mine); now.current.call = mine; setView(next.room ? 'mini' : 'full');
    const why = await now.current.voice.join();
    if (now.current.call?.key !== mine.key) return;
    if (why) end(why); else if (next.room) setCall(old => old?.key === mine.key ? { ...old, since: Date.now() } : old);
  }, [end]);

  /** Answers a ring, or calls back someone who rang earlier. */
  const answer = useCallback(async again => {
    const ring = now.current.incoming;
    if (!ring) return;
    setIncoming({ ...ring, busy: true });
    try {
      const { type, title, people } = await signal(ring.id, 'handled');
      void begin({ id: ring.id, group: type === 'group', title: type === 'group' ? title || 'Group' : people.find(person => person.user_id !== me)?.name ?? ring.name, people }, again ? 'soon' : null);
    } catch (error) { setIncoming(null); setNotice({ id: ring.id, text: error.message }); }
  }, [begin, me]);
  const decline = useCallback(() => { const ring = now.current.incoming; if (!ring) return; if (!ring.missed) quietly(ring.id, 'decline'); setIncoming(null); }, []);
  /** Calls the people in a chat, or joins them if they are already talking. */
  const start = useCallback(({ id: chat, title, group, people }) => begin({ id: chat, title, group, people }, 'soon'), [begin]);
  /** Joins the call of the room that is open. The only way into it. */
  const joinRoom = useCallback(() => { const { seat: room, call: current } = now.current; if (room?.enabled && !(current?.room && current.id === room.id)) void begin({ room: true, id: room.id, title: room.title, group: true, people: room.people }, null); }, [begin]);

  /** Called by a room's page: who is in the room and whether its line is open. */
  const seatRoom = useCallback(next => {
    const { seat: old, call: current } = now.current;
    if (old?.id !== next.id) { if (current?.room) end(`You left the call in ${current.title}.`); roomLine.reset(); }
    now.current.seat = next; setSeat(next); setPage(next.id);
  }, [end, roomLine.reset]); // eslint-disable-line react-hooks/exhaustive-deps
  const { share: shareRoom, reset: resetRoom } = roomLine;
  const leavePage = useCallback(id => { setPage(old => old === id ? null : old); shareRoom(AWAY); }, [shareRoom]);
  const roomCallId = inRoom ? call.id : null;
  useEffect(() => { if (seat && page !== seat.id && roomCallId !== seat.id) { setSeat(null); resetRoom(); } }, [seat, page, roomCallId, resetRoom]);
  useEffect(() => { // Away from the page, the list of rooms says who is still in it.
    if (!seat || page === seat.id || roomCallId !== seat.id || roomsStatus !== 'ready') return;
    const room = rooms.find(item => item.id === seat.id);
    if (!room || room.my_status !== 'joined' || ['closed', 'ended'].includes(room.status)) { end('That study session is over.'); return; }
    const inside = new Set(room.members.map(person => person.user_id)), stay = seat.ids.filter(id => id === me || inside.has(id)), enabled = !(room.mode === 'independent' && room.status === 'active');
    if (stay.length !== seat.ids.length || enabled !== seat.enabled) setSeat({ ...seat, ids: stay, enabled });
  }, [seat, page, roomCallId, rooms, roomsStatus, me, end]);
  useEffect(() => { if (roomCallId && seat?.id === roomCallId && !seat.enabled) end('Calls pause while everyone works alone.'); }, [roomCallId, seat, end]);

  useEffect(() => onCallSignal(ping => {
    if (!UUID.test(ping?.conversation_id ?? '')) return;
    const { conversation_id: id, kind, from } = ping, { call: current, incoming: ring } = now.current;
    if (kind === 'ring' && current?.id !== id) setIncoming({ id, from, name: String(ping.name ?? 'Someone').slice(0, 60), group: ping.group ? String(ping.group).slice(0, 80) : null, at: Date.now() });
    if (kind === 'cancel' && ring?.id === id && ring.from === from) setIncoming({ ...ring, missed: true });
    if ((kind === 'handled' || (kind === 'decline' && from === me)) && ring?.id === id && !ring.busy) setIncoming(null);
    if (kind === 'decline' && from !== me && current?.id === id && !current.group && current.ringing) end(`${current.title} can’t talk right now.`);
  }), [me, end]);
  useEffect(() => { // Nobody picked up here. It stays as a missed call until it is dismissed.
    if (!incoming || incoming.missed || incoming.busy) return undefined;
    const timer = setTimeout(() => setIncoming({ ...incoming, missed: true }), Math.max(0, incoming.at + RING_MS + 5000 - Date.now()));
    return () => clearTimeout(timer);
  }, [incoming]);

  // Someone may already be talking in here. Only ring when nobody is.
  const connected = voice.on && line.status === 'on', ringing = call?.ringing, id = call?.id, timed = Boolean(call && !call.room);
  useEffect(() => {
    if (ringing !== 'soon' || !voice.on || together) return undefined;
    const ring = async () => {
      try { await signal(id, 'ring'); if (now.current.call?.id === id) setCall(old => old && { ...old, ringing: 'on' }); }
      catch (error) { if (now.current.call?.id === id) end(error.message); }
    };
    if (line.status === 'unavailable') { void ring(); return undefined; }
    if (!connected) return undefined;
    const timer = setTimeout(ring, 900);
    return () => clearTimeout(timer);
  }, [ringing, voice.on, line.status, connected, together, id, end]);
  useEffect(() => { if (ringing !== 'on' || together) return undefined; const timer = setTimeout(() => end('No answer.'), RING_MS); return () => clearTimeout(timer); }, [ringing, together, end]);
  useEffect(() => { if (together) setCall(old => old && (old.ringing || !old.since) ? { ...old, ringing: null, since: old.since ?? Date.now() } : old); }, [together]);
  const heard = Object.values(voice.links).includes('on');
  useEffect(() => { if (heard) setCall(old => old && !old.heard ? { ...old, heard: true } : old); }, [heard]);
  useEffect(() => { // Left alone: the call is over. A group waits longer for someone to come back. A room's call stays open.
    if (!timed || !connected || ringing || together) return undefined;
    const timer = setTimeout(() => end(call?.since ? 'Call ended.' : 'The call is already over.'), call?.since ? call.group ? 60_000 : 4000 : 12_000);
    return () => clearTimeout(timer);
  }, [timed, connected, ringing, together, call?.since, call?.group, end]);
  useEffect(() => { // Seven browsers all sending to each other is where a direct call stops working well.
    if (others.length >= MAX && call?.since && Date.now() - call.since < 5000) end('This call is full. A call holds six people.');
  }, [others.length, call?.since, end]);
  useEffect(() => { if (!notice) return undefined; const timer = setTimeout(() => setNotice(null), 6000); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => { if (!me) { end(); setIncoming(null); setSeat(null); } }, [me, end]);

  const status = line.status, phase = phaseOf({ call, voice, status, others, incoming, notice }), known = inRoom ? seat?.people ?? call.people : call?.people ?? NOBODY;
  const myName = user ? displayNameOf(user, profile) : '', myPicture = profile?.avatarPreviewUrl || profile?.avatar_url, myself = useMemo(() => ({ label: myName, user_id: me, avatar_url: myPicture }), [myName, me, myPicture]);
  /** Everyone in the call, me first, with what their tile should show. */
  const people = useMemo(() => {
    if (!call) return NOBODY;
    const about = id => { const person = known.find(item => item.user_id === id); return id === me ? { id, name: 'You', profile: myself } : { id, name: person?.name ?? 'Someone', profile: person?.profile ?? { label: person?.name?.replace(/^@/, ''), user_id: id } }; };
    const mine = { ...about(me), me: true, muted: voice.muted, screen: voice.sharing, link: 'on', speaking: voice.speaking.includes(me) };
    const rest = others.map(id => ({ ...about(id), muted: Boolean(talk[id]?.muted), screen: Boolean(talk[id]?.screen), link: voice.links[id] ?? 'connecting', speaking: voice.speaking.includes(id), hushed: voice.hushed.includes(id) }));
    // While it rings, the person being called has a tile too.
    const wanted = !call.room && !rest.length ? call.people.filter(person => person.user_id !== me).map(person => ({ ...about(person.user_id), link: 'ringing' })) : NOBODY;
    return [mine, ...rest, ...wanted];
  }, [call, known, me, myself, others, talk, voice.muted, voice.sharing, voice.speaking, voice.links, voice.hushed]);
  /** The call of the open room, seen from outside it: who is talking, and who shares a screen. */
  const roomTalking = useMemo(() => seat ? seat.ids.filter(id => id === me ? roomCallId === seat.id && voice.on : roomTalk[id]) : NOBODY, [seat, me, roomCallId, voice.on, roomTalk]);
  const room = useMemo(() => seat && { id: seat.id, open: seat.enabled && roomLine.status === 'on', mine: roomCallId === seat.id, talking: roomTalking, sharer: seat.ids.find(id => id !== me && roomTalk[id]?.screen) ?? null }, [seat, roomLine.status, roomCallId, roomTalking, roomTalk, me]);

  const takeSlot = useCallback(slot => { setSlots(old => [...old, slot]); return () => setSlots(old => { const at = old.lastIndexOf(slot); return old.filter((_, index) => index !== at); }); }, []);
  const takeStage = useCallback(() => { setStages(old => old + 1); return () => setStages(old => old - 1); }, []);
  const expand = useCallback(() => setView('full'), []), minimize = useCallback(() => setView('mini'), []), dismiss = useCallback(() => setNotice(null), []);
  const shown = view === 'full' && stages > 0 && call ? 'full' : 'mini', slotted = slots.includes(call?.id ?? notice?.id);
  const value = useMemo(() => ({ me, myself, call, phase, people, voice, incoming, notice, room, view: shown, stages, slotted, can: canTalk(), start, joinRoom, answer, decline, end, expand, minimize, dismiss, takeSlot, takeStage, seatRoom, leavePage }),
    [me, myself, call, phase, people, voice, incoming, notice, room, shown, stages, slotted, start, joinRoom, answer, decline, end, expand, minimize, dismiss, takeSlot, takeStage, seatRoom, leavePage]);
  return <CallContext.Provider value={value}><RoomLineContext.Provider value={roomLine}>{children}</RoomLineContext.Provider>
    {(call ? shown === 'mini' : notice) && !slotted && <Suspense fallback={null}><CallPill /></Suspense>}
  </CallContext.Provider>;
}

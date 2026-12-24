// Everything live about the room on screen. The line itself, and the call, live above the pages so a call survives leaving this one.
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useCalls, useRoomLine } from '../calls/CallProvider';
import { useChat } from '../chat/ChatProvider';
import { colorOrder, rememberColors } from './colors';
import { DEFAULT_SETTINGS, useHostSettings } from './live';

const NOBODY = [];
export function useRoomSession(roomId, room) {
  const { blockedIds, connections } = useChat(), calls = useCalls(), live = useRoomLine(), joined = room?.my_status === 'joined', members = joined ? room.members : NOBODY;
  const host = members.find(person => person.role === 'host')?.user_id, isHost = Boolean(room?.is_host);
  rememberColors(roomId, members, isHost ? null : live.peers[host]?.colors);
  const key = members.filter(person => person.status === 'joined' && !blockedIds?.has(person.user_id)).map(person => person.user_id).sort().join(' ');
  const ids = useMemo(() => key ? key.split(' ') : NOBODY, [key]);
  // A race is silent while it runs, so no answer can be passed along. The server enforces the same rule.
  const enabled = joined && room.status !== 'closed' && !(room.mode === 'independent' && room.status === 'active');
  const names = JSON.stringify(members.map(person => ({ user_id: person.user_id, name: person.handle ? `@${person.handle}` : 'Someone' })));
  const people = useMemo(() => JSON.parse(names).map(person => ({ ...person, profile: { label: person.name.replace('@', ''), ...connections.find(item => item.user_id === person.user_id), user_id: person.user_id } })), [names, connections]);
  const { seatRoom, leavePage } = calls, title = room?.name;
  // Before the parts of the page share anything, because taking a new seat clears what was shared in the last one.
  useLayoutEffect(() => { if (joined) seatRoom({ id: roomId, title, ids, people, enabled }); }, [seatRoom, joined, roomId, title, ids, people, enabled]);
  useEffect(() => () => leavePage(roomId), [leavePage, roomId]);
  const [own, changeSettings] = useHostSettings(roomId), { share } = live;
  useEffect(() => { if (joined) share({ settings: isHost ? own : null, colors: isHost ? colorOrder(roomId) : null }); }, [share, joined, isHost, own, roomId, key, members.length]);
  const settings = isHost ? own : live.peers[host]?.settings ?? DEFAULT_SETTINGS;
  return { live, calls, settings, changeSettings, host, ids };
}

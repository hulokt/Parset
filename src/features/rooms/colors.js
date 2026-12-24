// One color per person for a whole session. None of them is the blue of your own choice, or the green and red of right and wrong.
export const COLORS = ['#7c3aed', '#b45309', '#0e7490', '#b0228c', '#4b5a75', '#6b6a12'];

let latest = new Map();
const given = new Map(); // room id -> Map(user id -> place in COLORS)
/**
 * Hands out colors in the order people join the list. Someone who leaves keeps theirs, so nobody changes color halfway through. Guests
 * do not see who is still invited, so the host's order (`agreed`, a list of user ids) is the one everyone follows.
 */
export function rememberColors(roomId, members, agreed) {
  if (!roomId || !members.length) return;
  const room = given.get(roomId) ?? given.set(roomId, new Map()).get(roomId);
  if (agreed?.length) { for (const [id, place] of [...room]) if (!agreed.includes(id) && place < agreed.length) room.delete(id); agreed.forEach((id, place) => { if (id) room.set(id, place); }); }
  const taken = new Set(room.values());
  for (const { user_id: id } of members) {
    if (room.has(id)) continue;
    let place = COLORS.findIndex((_, index) => !taken.has(index)); if (place < 0) place = room.size % COLORS.length;
    room.set(id, place); taken.add(place);
  }
  latest = room;
}
/** The host's order, to share with the others. */
export const colorOrder = roomId => { const order = []; for (const [id, place] of given.get(roomId) ?? []) order[place] = id; return Array.from(order, id => id ?? null); };
export const colorOf = (members, id) => COLORS[latest.get(id) ?? Math.max(0, members.findIndex(person => person.user_id === id)) % COLORS.length];

// The shared notes page: a list of lines that anyone in the room can write. Each line is its own small document, so two people can
// write at the same time, and the newest version of a line wins on every screen.
export const KINDS = ['text', 'head', 'item'];
const MAX_LINES = 300, MAX_TEXT = 1200, UUID = /^[\w-]{4,40}$/;

export function cleanLine(raw) {
  if (!raw || typeof raw.id !== 'string' || !UUID.test(raw.id) || !Number.isFinite(raw.pos) || !Number.isInteger(raw.v) || raw.v < 1 || typeof raw.by !== 'string' || !UUID.test(raw.by)) return null;
  return { id: raw.id, pos: raw.pos, v: raw.v, by: raw.by, from: UUID.test(raw.from ?? '') ? raw.from : raw.by, kind: KINDS.includes(raw.kind) ? raw.kind : 'text', text: raw.gone ? '' : String(raw.text ?? '').slice(0, MAX_TEXT), ...(raw.gone ? { gone: true } : {}) };
}
const newer = (a, b) => a.v !== b.v ? a.v > b.v : a.by > b.by;
/** Puts lines into a page. Every browser ends with the same page, whatever order the lines arrive in. */
export function merge(page, lines) {
  let next = page;
  for (const line of lines) {
    if (!line || (next[line.id] && !newer(line, next[line.id])) || (!next[line.id] && Object.keys(next).length >= MAX_LINES)) continue;
    if (next === page) next = { ...page };
    next[line.id] = line;
  }
  return next;
}
export const linesOf = page => Object.values(page).filter(line => !line.gone).sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1));
/** A place between two lines. */
export const between = (before, after) => before == null ? (after == null ? 1 : after - 1) : after == null ? before + 1 : (before + after) / 2;
export const asText = page => linesOf(page).filter(line => line.text.trim()).map(line => line.kind === 'head' ? `\n${line.text}` : line.kind === 'item' ? `- ${line.text}` : line.text).join('\n').trim();
/** Which lines I should send to someone who just arrived: mine, and those of people who have left. */
export const mineToSend = (page, me, here, first) => Object.values(page).filter(line => line.by === me || (first && !here.has(line.by)));

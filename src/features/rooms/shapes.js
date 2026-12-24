// What can be on the whiteboard. The board is 1000 by 700 units on every screen, and each person looks at it with their own zoom.
export const BOARD = { width: 1000, height: 700 };
export const WIDTHS = [3, 6, 12];
/** t: tool, p: points as [x, y, x, y], w: width, c: color (null means "my color"), s: text, q: question. */
export const TOOLS = ['pen', 'highlighter', 'line', 'arrow', 'rect', 'ellipse', 'axes', 'text'];
export const INKS = ['', '#14171f', '#2f5bea', '#c2410c', '#0a7d5b'];
const MAX_POINTS = 1200, MAX_TEXT = 200, SPARE = 4000;

const number = value => Math.min(SPARE, Math.max(-SPARE, Math.round(Number(value) || 0)));
/* A shape arrives from another person's browser, so every field is checked before it is drawn. */
export function cleanShape(raw) {
  if (!raw || typeof raw.id !== 'string' || !/^[\w-]{4,40}$/.test(raw.id) || !Number.isInteger(raw.q) || !TOOLS.includes(raw.t) || !Array.isArray(raw.p)) return null;
  const p = raw.p.slice(0, MAX_POINTS).map(number), need = raw.t === 'text' ? 2 : 4;
  if (p.length < need || p.length % 2) return null;
  const s = raw.t === 'text' ? String(raw.s ?? '').slice(0, MAX_TEXT) : undefined;
  if (raw.t === 'text' && !s.trim()) return null;
  return { id: raw.id, q: raw.q, t: raw.t, w: WIDTHS.includes(raw.w) ? raw.w : WIDTHS[0], c: INKS.includes(raw.c) ? raw.c : '', p: ['pen', 'highlighter'].includes(raw.t) ? p : p.slice(0, need), ...(s ? { s } : {}) };
}

/** A smooth line through the points, so quick strokes do not look like corners. */
export function pathOf(p) {
  if (p.length < 6) return `M${p[0]} ${p[1]}L${p.at(-2)} ${p.at(-1)}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
  return `${d}L${p.at(-2)} ${p.at(-1)}`;
}
export function arrowHead([x1, y1, x2, y2], w) {
  const angle = Math.atan2(y2 - y1, x2 - x1), size = 14 + w * 2.4, at = turn => `${Math.round(x2 - size * Math.cos(angle + turn))} ${Math.round(y2 - size * Math.sin(angle + turn))}`;
  return `M${at(.5)}L${x2} ${y2}L${at(-.5)}`;
}
export const textSize = w => 26 + w * 4;

const toSegment = (x, y, x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, along = dx || dy ? Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy))) : 0; return Math.hypot(x - x1 - along * dx, y - y1 - along * dy); };
/** Whether a point touches a shape, for the eraser. */
export function touches(shape, x, y, reach) {
  const { t, p, w } = shape, near = reach + w / 2;
  if (t === 'text') { const size = textSize(w); return x >= p[0] - reach && x <= p[0] + shape.s.length * size * .56 + reach && y >= p[1] - size - reach && y <= p[1] + size * .3 + reach; }
  if (['pen', 'highlighter'].includes(t)) { for (let i = 0; i < p.length - 2; i += 2) if (toSegment(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= near) return true; return false; }
  const [x1, y1, x2, y2] = p;
  if (t === 'line' || t === 'arrow') return toSegment(x, y, x1, y1, x2, y2) <= near;
  if (t === 'axes') return toSegment(x, y, x1, (y1 + y2) / 2, x2, (y1 + y2) / 2) <= near || toSegment(x, y, (x1 + x2) / 2, y1, (x1 + x2) / 2, y2) <= near;
  if (t === 'rect') return [[x1, y1, x2, y1], [x2, y1, x2, y2], [x2, y2, x1, y2], [x1, y2, x1, y1]].some(side => toSegment(x, y, ...side) <= near);
  const rx = Math.abs(x2 - x1) / 2 || 1, ry = Math.abs(y2 - y1) / 2 || 1, far = Math.hypot((x - (x1 + x2) / 2) / rx, (y - (y1 + y2) / 2) / ry);
  return Math.abs(far - 1) * Math.min(rx, ry) <= near;
}

/** Splits a list so no single message is too big for the live channel. */
export function inParts(items, limit = 90_000) {
  const parts = [[]]; let size = 0;
  for (const item of items) { const length = JSON.stringify(item).length; if (size + length > limit && parts.at(-1).length) { parts.push([]); size = 0; } parts.at(-1).push(item); size += length; }
  return parts;
}

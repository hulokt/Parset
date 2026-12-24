import { Easing } from 'remotion';
export const FPS = 30, LEAD = 1.9; // LEAD is the title at the start, and matches scripts/record.mjs
export const glide = Easing.bezier(.45, 0, .15, 1);
/** The painted frame that was on screen at this moment. */
export function frameAt(frames, seconds) { let low = 0, high = frames.length - 1; while (low < high) { const middle = (low + high + 1) >> 1; if (frames[middle].t <= seconds) low = middle; else high = middle - 1; } return frames[low]; }

const TRAVEL = 1;
/** Where the camera looks. Each move starts from wherever the last one had got to. */
export function cameraAt(moves, seconds, view) {
  let now = { scale: 1, x: view.width / 2, y: view.height / 2 };
  const mix = (a, b, k) => ({ scale: Math.exp(Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * k), x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  moves.forEach((move, index) => { if (move.at > seconds) return; const until = Math.min(seconds, moves[index + 1]?.at ?? Infinity); now = mix(now, move, glide(Math.min(1, (until - move.at) / TRAVEL))); });
  return now;
}
/** The pointer, on the same path the real one took. */
export function pointerAt(moves, seconds, start) {
  let now = start;
  for (const { from, to, a, b } of moves) { if (seconds < from) break; const part = Math.min(1, (seconds - from) / (to - from)), k = part < .5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2; now = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
  return now;
}

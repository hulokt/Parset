// What a call is doing, in one word. Every place that shows a call reads this, so two places can never disagree.

export const PHASES = ['idle', 'incoming', 'outgoing', 'microphone', 'connecting', 'alone', 'connected', 'reconnecting', 'failed', 'ended'];

/**
 * `call` is the call this browser is in, `voice` its microphone and links, `status` its private channel,
 * `others` the people who can be heard, and `incoming` / `notice` what is left when there is no call.
 */
export function phaseOf({ call, voice, status, others = [], incoming, notice }) {
  if (!call) return incoming && !incoming.missed ? 'incoming' : notice ? 'ended' : 'idle';
  if (!voice.on) return 'microphone';
  if (call.ringing) return others.length ? 'connecting' : call.ringing === 'on' ? 'outgoing' : 'connecting';
  const links = others.map(id => voice.links[id]), heard = links.includes('on');
  if (!others.length) return status !== 'on' ? call.since ? 'reconnecting' : 'connecting' : call.since || call.room ? 'alone' : 'connecting';
  if (!heard) return links.every(link => link === 'failed') ? 'failed' : call.since && call.heard ? 'reconnecting' : 'connecting';
  return 'connected';
}

/** The line under a call's name. A running call shows its clock instead, so this is null then. */
export const phaseText = (phase, { room } = {}) => ({
  incoming: 'Incoming call', outgoing: 'Calling…', microphone: 'Waiting for your microphone', connecting: 'Connecting…', reconnecting: 'Reconnecting…',
  alone: room ? 'You are the only one here' : 'Nobody else is here', failed: 'Could not connect',
}[phase] ?? null);

export const clock = ms => {
  const all = Math.max(0, Math.floor(ms / 1000)), hours = Math.floor(all / 3600), two = value => String(value).padStart(2, '0');
  return `${hours ? `${hours}:${two(Math.floor(all / 60) % 60)}` : Math.floor(all / 60)}:${two(all % 60)}`;
};

/* Where the small call window may sit. It never covers anything a person is answering, writing in or steering with. */
export const KEEP_CLEAR = '.exam-answer-row, .study-answer, .exam-spr, .exam-footer, .quiz-main-header, .study-question-grid, .chat-write, .chat-closed, .chat-thread__head, .room-tools, .room-side, .lobby__bar, .ps-dialog, .shell-bar, .rail, .ps-header__actions, .invite-toast, .call-stage';
const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
/**
 * The best spot for a `width` by `height` box. `taken` are rectangles to stay off. The spot nearest `wanted` (a point) wins among
 * those that cover nothing. When every spot covers something, the one that covers least is returned with `clear: false`.
 */
export function placeMini({ width, height, view, taken, wanted, gap = 16 }) {
  const xs = new Set(), ys = new Set(), right = view.width - width - gap, bottom = view.height - height - gap;
  for (let i = 0; i <= 12; i++) { xs.add(gap + (right - gap) * i / 12); ys.add(gap + (bottom - gap) * i / 12); }
  for (const box of taken) { xs.add(box.left - width - 8).add(box.right + 8); ys.add(box.top - height - 8).add(box.bottom + 8); }
  const aim = wanted ?? { x: right, y: bottom };
  let best = null;
  for (const left of xs) for (const top of ys) {
    if (left < gap - 1 || top < gap - 1 || left > right + 1 || top > bottom + 1) continue;
    const box = { left, top, right: left + width, bottom: top + height };
    const covered = taken.reduce((sum, item) => sum + overlap(box, item), 0), far = Math.hypot(left - aim.x, top - aim.y);
    if (!best || covered < best.covered || (covered === best.covered && far < best.far)) best = { left, top, covered, far };
  }
  return best ? { left: Math.round(best.left), top: Math.round(best.top), clear: best.covered === 0 } : { left: gap, top: gap, clear: false };
}

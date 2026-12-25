// Records one tutorial: drives the real app in a real browser, keeps every painted frame with its time, and writes down where the
// pointer went, what was clicked and where the camera should look.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { writeFile } from "node:fs/promises";
import { VIEW } from "./screen.mjs";
export { VIEW };
const ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, sleep = ms => new Promise(done => setTimeout(done, ms));

export async function stage(page, folder) {
  rmSync(`${folder}/frames`, { recursive: true, force: true }); mkdirSync(`${folder}/frames`, { recursive: true });
  const cdp = await page.context().newCDPSession(page), raw = [], pending = [], cuts = [], log = { moves: [], clicks: [], camera: [] };
  let mouse = { x: 760, y: 420 }, number = 0, began = 0, lost = 0, hiddenFrom = null, beat = null;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { const name = `${String(number++).padStart(5, '0')}.jpg`; raw.push({ at: metadata.timestamp * 1000, name }); pending.push(writeFile(`${folder}/frames/${name}`, Buffer.from(data, 'base64'))); void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
  const now = () => ((hiddenFrom ?? Date.now()) - began - lost) / 1000;
  const boxOf = async target => { if (!target) return null; if (Array.isArray(target)) { const [x, y, width, height] = target; return { x, y, width, height }; } const box = await target.boundingBox(); if (!box) throw new Error(`Nothing on screen for ${target}`); return box; };
  const seen = async target => { await target.waitFor({ timeout: 20000 }); await target.evaluate(node => { const box = node.getBoundingClientRect(); if (box.top < 60 || box.bottom > innerHeight - 40) node.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); await sleep(90); let last; for (let i = 0; i < 40; i++) { const box = await target.boundingBox(); if (last && box && Math.abs(box.y - last.y) < .5 && Math.abs(box.x - last.x) < .5) break; last = box; await sleep(50); } };

  const quick = process.env.QUICK === '1'; // steps only: no waiting for the narrator
  const tools = {
    page, sleep, log,
    rail: name => page.locator('.rail-link', { hasText: name }).first(),
    btn: (name, exact = typeof name === 'string') => page.getByRole('button', { name, exact }).first(),
    item: name => page.getByRole('menuitem', { name }).first(),
    /** A chart with its title. */
    card: name => page.locator('.pc-card', { has: page.getByRole('heading', { name, exact: true }) }).first(),
    heading: name => page.getByRole('heading', { name }).first(),
    /** Opens a drop-down and picks from it. */
    async choose(label, option) { await tools.click(page.getByRole('combobox', { name: label, exact: true })); await sleep(350); await tools.click(page.getByRole('option', { name: option, exact: true }).first()); },
    /** The pointer glides there. `spot` is a share of the box, the middle by default. */
    async move(target, spot = [.5, .5]) {
      if (!Array.isArray(target)) target = target.first(); // hidden copies for screen readers share the same words
      if (!Array.isArray(target)) await seen(target);
      const box = Array.isArray(target) && target.length === 2 ? { x: target[0], y: target[1], width: 0, height: 0 } : await boxOf(target), to = { x: box.x + box.width * spot[0], y: box.y + box.height * spot[1] }, from = mouse, far = Math.hypot(to.x - from.x, to.y - from.y), ms = Math.min(780, 260 + far * .6), start = Date.now(), at = now();
      log.moves.push({ from: at, to: at + ms / 1000, a: from, b: to });
      for (;;) { const part = Math.min(1, (Date.now() - start) / ms), k = ease(part); await page.mouse.move(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k); if (part >= 1) break; await sleep(14); }
      mouse = to;
    },
    async press() { log.clicks.push({ at: now(), ...mouse }); await page.mouse.down(); await sleep(70); await page.mouse.up(); },
    async click(target, spot) { await tools.move(target, spot); await sleep(70); await tools.press(); await sleep(120); },
    async drag(from, to) { await tools.move(from); log.clicks.push({ at: now(), ...mouse, hold: true }); await page.mouse.down(); await tools.move(to); await page.mouse.up(); },
    /** Marks words by dragging over them, the way a student highlights. */
    async mark(target, words) {
      const [a, b] = await target.evaluate((root, words) => { const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let node; (node = walk.nextNode());) { const at = node.data.indexOf(words); if (at < 0) continue; const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + words.length); const boxes = [...range.getClientRects()], first = boxes[0], last = boxes.at(-1); return [[first.left + 1, first.top + first.height / 2], [last.right - 1, last.top + last.height / 2]]; } return []; }, words);
      if (!a) throw new Error(`No text "${words}"`); await tools.drag(a, b); await sleep(80);
    },
    async type(text, pace = 46) { for (const letter of text) { await page.keyboard.type(letter); await sleep(pace * (.6 + Math.abs(Math.sin(text.length * 7 + letter.charCodeAt(0))) * .8)); } },
    async key(name) { await page.keyboard.press(name); await sleep(120); },
    /** Scrolls whatever is under the pointer, or a given element into the middle, at a pace the eye can follow. */
    async scroll(target, ms = 900) {
      const distance = typeof target === 'number' ? target : null, node = distance == null ? await target.elementHandle() : null;
      await page.evaluate(async ([element, by, time, point]) => {
        let box = (element ?? document.elementFromPoint(point.x, point.y)); while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement; box ??= document.scrollingElement;
        const from = box.scrollTop, spot = element?.getBoundingClientRect(), frame = box === document.scrollingElement ? { top: 0, height: innerHeight } : box.getBoundingClientRect(), to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, by ?? from + spot.top - frame.top - Math.max(24, (frame.height - spot.height) / 2))), start = performance.now() ; const goal = by != null ? Math.max(0, Math.min(box.scrollHeight - box.clientHeight, from + by)) : to;
        await new Promise(done => { const step = time_ => { const part = Math.min(1, (time_ - start) / time), k = part < .5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2; box.scrollTop = from + (goal - from) * k; if (part < 1) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
      }, [node, distance, ms, mouse]);
    },
    /** The camera moves in on something, or back out with `null`. */
    async look(target, { most = 1.7, room = 1.25 } = {}) {
      const box = await boxOf(target), scale = box ? Math.max(1, Math.min(most, VIEW.width / (box.width * room), VIEW.height / (box.height * room))) : 1;
      log.camera.push({ at: now(), scale, x: box ? box.x + box.width / 2 : VIEW.width / 2, y: box ? box.y + box.height / 2 : VIEW.height / 2 });
    },
    /** Waits until the narrator says a word of this beat. */
    async word(text, nth = 0, early = .15) {
      const all = beat.sentences.flatMap(item => item.words), found = all.filter(item => item.word.toLowerCase().replace(/[^\w’'-]/g, '').startsWith(text.toLowerCase()))[nth];
      if (!found) throw new Error(`The narrator never says "${text}"`);
      const left = beat.at + found.from - early - now(); if (left > 0 && !quick) await sleep(left * 1000);
    },
    /** Whatever happens inside is left out of the video: waiting, loading, setting up. */
    async cut(act) {
      const from = Date.now(); hiddenFrom = from;
      try { await act(); await sleep(250); } finally { await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))); const to = Date.now(); cuts.push([from, to]); lost += to - from; hiddenFrom = null; }
    },
    async go(path, ready) { await tools.cut(async () => { await page.goto(new URL(path, page.url()).href); await (typeof ready === 'string' ? page.locator(ready).first() : ready).waitFor({ timeout: 30000 }); await sleep(900); await page.mouse.move(mouse.x, mouse.y); }); },
  };

  return {
    tools, now,
    async begin() { await page.mouse.move(mouse.x, mouse.y); if (!quick) await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: VIEW.width * VIEW.scale, maxHeight: VIEW.height * VIEW.scale }); await sleep(500); began = Date.now(); },
    setBeat(next) { beat = next; },
    async end() {
      const seconds = now(), stop = Date.now(); await sleep(150); await cdp.send('Page.stopScreencast'); await Promise.all(pending);
      // Real time becomes video time: everything inside a cut happens at the moment the cut ends.
      const clock = at => { let out = at - began; for (const [from, to] of cuts) { if (at >= to) out -= to - from; else if (at > from) out -= at - from; } return Math.max(0, out) / 1000; };
      const frames = []; for (const { at, name } of raw) { if (at > stop) break; const time = clock(at); if (frames.length && frames.at(-1).t >= time - .001) frames.pop(); frames.push({ t: time, name }); }
      return { seconds, frames, ...log, mouse: log.moves[0]?.a ?? mouse, cuts: cuts.map(([from]) => clock(from)) };
    },
  };
}
export const save = (file, value) => writeFileSync(file, typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value));

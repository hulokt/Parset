// Records the scenes from the running app.  node tour/record.mjs [scene ids]   QUICK=1 only checks the steps.
// A scene is recorded again only when its code, its narration or the built app has changed.
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { APP, WORK, host, start } from './common.mjs';
import { cues } from '../../scripts/lib/captions.mjs';
import { save, stage } from './stage.mjs';
import { assertDark, openPage, VIEW } from './screen.mjs';
import { chats, demoPlan, everyone, seedDemo } from './demo.mjs';
import { SCRIPT, spoken } from './narration.mjs';
import { written } from './captions.mjs';

const report = await import('./report.mjs'), scenes = (await import('./scenes.mjs')).default;
const work = WORK, QUICK = process.env.QUICK === '1', LEAD = .15, GAP = .35, TAIL = .1;
const lines = Object.fromEntries(SCRIPT.map(([id, text]) => [id, spoken(text)])), titles = Object.fromEntries(SCRIPT.map(([id, , title]) => [id, title]));
const keys = !QUICK && JSON.parse(readFileSync(`${work}narration.json`, 'utf8'));
const voice = id => {
  if (QUICK) { const words = lines[id].split(/\s+/).map((word, i) => ({ word, from: i * .2, to: i * .2 + .18 })); return { key: 'quick', words, seconds: words.at(-1).to }; }
  return { key: keys[id], ...JSON.parse(readFileSync(`${work}voice/${keys[id]}.json`, 'utf8')) };
};
const build = statSync(`${APP}index.html`).mtimeMs, chosen = scenes.filter(scene => process.argv.length < 3 || process.argv.includes(scene.id));
const site = await host(APP), base = site.url.replace('127.0.0.1', 'localhost');
const watched = Object.fromEntries((await (await import('../../scripts/lib/list.mjs')).pick([])).map(item => [item.id, -1]));
let failed = 0;
for (const scene of chosen) {
  const folder = `${work}scenes/${scene.id}`; mkdirSync(folder, { recursive: true });
  const beats = scene.beats.map(beat => ({ ...beat, voice: voice(beat.id) }));
  const hash = createHash('sha1').update(JSON.stringify([build, ...['demo.mjs', 'screen.mjs', 'stage.mjs', 'report.mjs'].map(name => readFileSync(new URL(name, import.meta.url), 'utf8')), scene.path, scene.seed, scene.end, String(scene.before), String(scene.prepare), beats.map(beat => [beat.id, beat.voice.key, beat.note, beat.pdf, beat.gap, String(beat.do)])])).digest('hex').slice(0, 16);
  if (!QUICK && existsSync(`${folder}/data.json`) && JSON.parse(readFileSync(`${folder}/data.json`, 'utf8')).hash === hash) { console.log(`keep ${scene.id}`); continue; }
  const world = await start({ base, people: everyone, watched, connected: [['maya', 'leo'], ['maya', 'nour'], ['maya', 'sam']], share: scene.share });
  try {
    const kind = scene.seed ?? 'demo';
    if (kind === 'demo') { await seedDemo(world); await demoPlan(world, openPage); }
    if (kind !== 'report') await chats(world);
    const extra = (await scene.before?.(world)) ?? {}, page = await openPage(world, extra.path ?? scene.path);
    await page.addStyleTag({ content: '*{caret-color:auto}::-webkit-scrollbar{width:0;height:0}' }); await page.locator(scene.ready).first().waitFor({ timeout: 40000 }); await page.waitForTimeout(QUICK ? 1200 : 2500); await scene.prepare?.({ page, world, ...extra }); await assertDark(page);
    const film = await stage(page, folder), timeline = []; await film.begin(); const tools = { ...film.tools, world, report, ...extra };
    await page.waitForTimeout(QUICK ? 100 : LEAD * 1000);
    for (const [index, beat] of beats.entries()) {
      const at = film.now(); film.setBeat({ at, sentences: [{ words: beat.voice.words }] });
      const entry = { id: beat.id, at, seconds: beat.voice.seconds, key: beat.voice.key, note: beat.note, pdf: beat.pdf, chapter: titles[beat.id], text: lines[beat.id], words: beat.voice.words };
      timeline.push(entry);
      await beat.do(tools); await assertDark(page);
      const left = at + beat.voice.seconds + (beat.gap ?? GAP) - film.now();
      if (QUICK) { await page.waitForTimeout(600); await page.screenshot({ path: `${folder}/step-${index + 1}.png` }); }
      else { if (left > 0) await page.waitForTimeout(left * 1000); else if (-left > .8) console.log(`     ${beat.id}: ${(-left).toFixed(1)} s past the narration`); }
      entry.end = film.now();
    }
    if (world.errors.length) console.log('     page errors:', [...new Set(world.errors)].join(' ').slice(0, 300));
    if (QUICK) { console.log(`ok   ${scene.id}`); await world.close(); continue; }
    await page.waitForTimeout((scene.end ?? TAIL) * 1000);
    const made = await film.end();
    const spoken = timeline.flatMap(({ at, words }) => { const list = written(words.map(w => ({ word: w.word, from: w.from + at, to: w.to + at }))), out = []; let line = []; list.forEach((word, i) => { line.push(word); if (/[.?!]$/.test(word.word) || i === list.length - 1) { out.push({ words: line }); line = []; } }); return out; });
    save(`${folder}/data.json`, { id: scene.id, hash, view: VIEW, end: scene.end ?? 0, ...made, beats: timeline, cues: cues(spoken) });
    console.log(`ok   ${scene.id}: ${made.seconds.toFixed(1)} s, ${made.frames.length} frames`);
  } catch (error) { failed++; console.log(`FAIL ${scene.id}: ${error.message.slice(0, 700)}`, [...new Set(world.errors)].join(' ').slice(0, 1500)); let n = 0; for (const context of world.browser.contexts()) for (const page of context.pages()) await page.screenshot({ path: `${folder}/stopped-${n++}.png` }).catch(() => {}); }
  await world.close();
}
await site.close(); process.exit(failed ? 1 : 0);

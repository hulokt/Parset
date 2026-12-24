// Records tutorials from the real app with invented people.   npm run record -- getting-started [more ids]
// QUICK=1 only walks through the steps and saves a picture after each one, which is the fast way to check a new tutorial.
import { existsSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { host } from '../../docs/redesign/static-host.mjs';
import { start } from '../../docs/redesign/harness.mjs';
import { people, seed } from './lib/world.mjs';
import { cues } from './lib/captions.mjs';
import { save, stage, VIEW } from './lib/stage.mjs';
import { prepare, speak, wav } from './lib/voice.mjs';
import { pick } from './lib/list.mjs';

process.chdir(new URL('../../', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')); // the test database reads its SQL from the project folder
const report = await import('./lib/report.mjs'), work = new URL('../work/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), QUICK = process.env.QUICK === '1', LEAD = QUICK ? .1 : 1.9, GAP = .45, TAIL = 1.6;
if (!process.env.APP_URL && !existsSync(`${work}app/index.html`)) { console.log('Build the app for recording first:  npm run app'); process.exit(1); }
const site = process.env.APP_URL ? { url: process.env.APP_URL, close: async () => {} } : await host(`${work}app`), base = site.url.replace('127.0.0.1', 'localhost');
// The invitation on Home goes away once the first tutorial is watched, so the videos do not advertise themselves.
const watched = Object.fromEntries((await pick([])).map(item => [item.id, -1]));
let failed = 0;
const chosen = await pick(process.argv.slice(2));
if (!QUICK) prepare(chosen.flatMap(item => item.beats.map(beat => beat.say)));
for (const tutorial of chosen) {
  const folder = `${work}${tutorial.id}`, started = performance.now(); mkdirSync(folder, { recursive: true });
  const beats = []; for (const beat of tutorial.beats) beats.push({ ...beat, voice: await speak(beat.say) });
  const world = await start({ base, people, watched,  connected: [['maya', 'leo'], ['maya', 'nour']], ...tutorial.world });
  try {
    await seed(world, tutorial.seed ?? 'months');
    const extra = (await tutorial.before?.(world)) ?? {}, page = await world.open('maya', extra.path ?? tutorial.path, { ...VIEW, theme: tutorial.theme ?? 'light', ...tutorial.view });
    await page.addStyleTag({ content: '*{caret-color:auto}::-webkit-scrollbar{width:0;height:0}' }); const ready = tutorial.ready ?? 'h1'; await page.locator(ready).first().waitFor({ timeout: 40000 }); await page.waitForTimeout(2200);
    const film = await stage(page, folder), timeline = []; await film.begin(); const tools = { ...film.tools, world, report, ...extra, person: (name, path, options) => world.open(name, path, { width: 1280, height: 720, ...options }) };
    await page.waitForTimeout(LEAD * 1000);
    for (const beat of beats) {
      const at = film.now(); film.setBeat({ ...beat.voice, at }); timeline.push({ at, chapter: beat.chapter, voice: beat.voice });
      await beat.do?.(tools);
      const left = at + beat.voice.seconds + (beat.gap ?? GAP) - film.now(); if (QUICK) { await page.waitForTimeout(500); await page.screenshot({ path: `${folder}/step-${timeline.length}.png` }); } else if (left > 0) await page.waitForTimeout(left * 1000);
      else if (left < -1.2) console.log(`     ${tutorial.id}: ${(-left).toFixed(1)} s of silence after "${beat.say.slice(0, 50)}"`);
    }
    if (QUICK) { console.log(`ok   ${tutorial.id}: all ${beats.length} steps work`); await world.close(); continue; }
    await page.waitForTimeout(TAIL * 1000);
    const film_ = await film.end(), spoken = timeline.flatMap(({ at, voice }) => voice.sentences.map(item => ({ text: item.text, words: item.words.map(word => ({ word: word.word, from: word.from + at, to: word.to + at })) })));
    save(`${folder}/voice.wav`, wav(timeline.flatMap(({ at, voice }) => voice.pieces.map(([from, samples]) => [from + at, samples])), film_.seconds));
    const chapters = timeline.filter(item => item.chapter).map(({ at, chapter }) => ({ at: Math.max(0, at - .2), title: chapter })); if (chapters.length) chapters[0].at = 0;
    save(`${folder}/data.json`, { id: tutorial.id, title: tutorial.title, category: tutorial.category, view: VIEW, ...film_, cues: cues(spoken), chapters, transcript: timeline.map(({ at, voice, chapter }) => ({ at, chapter, text: voice.sentences.map(item => item.text).join(' ') })) });
    if (world.errors.length) console.log('     page errors:', [...new Set(world.errors)].join(' ').slice(0, 300));
    console.log(`ok   ${tutorial.id}: ${film_.seconds.toFixed(1)} s, ${film_.frames.length} frames, made in ${Math.round((performance.now() - started) / 1000)} s`);
  } catch (error) { failed++; console.log(`FAIL ${tutorial.id}: ${error.message.slice(0, 700)}`); let n = 0; for (const context of world.browser.contexts()) for (const page of context.pages()) await page.screenshot({ path: `${folder}/stopped-${n++}.png` }).catch(() => {}); }
  await world.close();
}
await site.close(); process.exit(failed ? 1 : 0);

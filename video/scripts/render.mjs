// Turns recordings into the files the Learning Center plays.   npm run render -- getting-started [more ids] [--captions]
// For each: public/tutorials/<id>.mp4, .vtt (captions), .jpg (thumbnail), and its entry in src/features/tutorials/library.js and transcripts.js.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { spelled, vtt } from './lib/captions.mjs';
import { pick } from './lib/list.mjs';
import { poster } from './lib/poster.mjs';
// --stage puts everything in work/staged instead of the app, so a new set can be checked before it replaces the published one.
const here = file => new URL(file, import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), args = process.argv.slice(2), burned = args.includes('--captions'), staged = args.includes('--stage'), out = here(staged ? '../work/staged/tutorials/' : '../../public/tutorials/'), folder = here(staged ? '../work/staged/data/' : '../../src/features/tutorials/'), order = (await pick([])).map(item => item.id);
/** One generated file for the app, in the order of the tutorials. Ids that are gone leave it. */
function keep(name, id, value) {
  const file = `${folder}${name}.js`, list = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, '')) : {}; list[id] = value;
  writeFileSync(file, `// Written by video/scripts/render.mjs. Change the tutorial and render it again instead of editing this.\nexport default ${JSON.stringify(Object.fromEntries(order.filter(key => list[key]).map(key => [key, list[key]])), null, 1)};\n`);
}
mkdirSync(out, { recursive: true }); mkdirSync(folder, { recursive: true });
let failed = 0;
// The video project is built once. Each tutorial's recording is then put in the build's public folder before its render.
const empty = here('../work/empty/'); mkdirSync(empty, { recursive: true });
const serveUrl = await bundle({ entryPoint: here('../src/index.jsx'), publicDir: empty }), assets = `${serveUrl}/public`;
for (const tutorial of await pick(args.filter(value => !value.startsWith('--')))) {
  const publicDir = here(`../work/${tutorial.id}`), begun = Date.now();
  if (!existsSync(`${publicDir}/data.json`)) { console.log(`skip ${tutorial.id}: record it first`); failed++; continue; }
  try {
    rmSync(assets, { recursive: true, force: true }); mkdirSync(assets, { recursive: true });
    for (const item of ['frames', 'data.json', 'voice.wav']) cpSync(`${publicDir}/${item}`, `${assets}/${item}`, { recursive: true });
    const inputProps = { captions: burned }, name = burned ? here(`../work/${tutorial.id}-captions.mp4`) : here(`../work/${tutorial.id}/video.mp4`);
    await renderMedia({ composition: await selectComposition({ serveUrl, id: 'Tutorial', inputProps }), serveUrl, inputProps, codec: 'h264', crf: 28, x264Preset: 'slow', audioBitrate: '96k', pixelFormat: 'yuv420p', colorSpace: 'bt709', imageFormat: 'jpeg', jpegQuality: 92, concurrency: Number(process.env.WORKERS) || 5, outputLocation: name });
    if (burned) { console.log(`ok   ${name}`); continue; }
    // Another program, such as a sync client or a dev server, may be reading the old file.
    for (let tries = 0; ; tries++) { try { copyFileSync(name, `${out}${tutorial.id}.mp4`); break; } catch (error) { if (tries > 20) throw error; await new Promise(done => setTimeout(done, 500)); } }
    const data = JSON.parse(readFileSync(`${publicDir}/data.json`, 'utf8')); poster(tutorial, data.transcript.map(line => line.at), data.seconds, name, `${out}${tutorial.id}.jpg`); writeFileSync(`${out}${tutorial.id}.vtt`, vtt(data.cues));
    keep('library', tutorial.id, { title: tutorial.title, category: tutorial.category, description: tutorial.description, page: tutorial.page, open: tutorial.open, seconds: Math.round(data.seconds), version: Math.round(begun / 1000).toString(36), chapters: data.chapters.map(item => ({ at: Math.round(item.at * 10) / 10, title: item.title })) });
    keep('transcripts', tutorial.id, data.transcript.map(item => [Math.round(item.at * 10) / 10, spelled(item.text)]));
    console.log(`ok   ${tutorial.id}: ${(statSync(name).size / 1e6).toFixed(1)} MB in ${Math.round((Date.now() - begun) / 1000)} s`);
  } catch (error) { failed++; console.log(`FAIL ${tutorial.id}: ${error.message.slice(0, 900)}`); }
}
process.exit(failed ? 1 : 0);

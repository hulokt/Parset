// A quick look at what was recorded: one picture every few seconds, named by scene and time.  node tour/look.mjs name.jpg every scene...
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { WORK } from './common.mjs';
const [name, every, ...ids] = process.argv.slice(2), out = `${WORK}${name}`, dir = `${WORK}look-${ids[0]}/`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); const files = [];
for (const id of ids) { const data = JSON.parse(readFileSync(`${WORK}scenes/${id}/data.json`, 'utf8')); for (let t = .8; t < data.seconds; t += +every) { const frame = data.frames.findLast(f => f.t <= t) ?? data.frames[0], beat = data.beats.findLast(b => b.at <= t) ?? data.beats[0], file = `${dir}${beat.id}-${t.toFixed(0)}.jpg`; copyFileSync(`${WORK}scenes/${id}/frames/${frame.name}`, file); files.push(file); } }
execFileSync(process.execPath, [new URL('./sheet.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), out, '5', '2000', ...files], { stdio: 'inherit' });

// One picture with a frame every few seconds of a finished video, to check it at a glance.   npm run look -- getting-started [seconds between frames]
import { readFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp');
const here = file => new URL(file, import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), [id, every = '3', from = '0', wide = '480'] = process.argv.slice(2), folder = here(`../work/${id}/look`);
rmSync(folder, { recursive: true, force: true }); mkdirSync(folder, { recursive: true });
const cli = here('../node_modules/@remotion/cli/remotion-cli.js'), { seconds } = JSON.parse(readFileSync(here(`../work/${id}/data.json`), 'utf8')), times = Array.from({ length: 24 }, (_, index) => Number(from) + (index + .5) * Number(every)).filter(at => at < seconds), run = promisify(execFile);
for (let start = 0; start < times.length; start += 6) await Promise.all(times.slice(start, start + 6).map((at, index) => run(process.execPath, [cli, 'ffmpeg', '-loglevel', 'error', '-ss', at.toFixed(2), '-i', here(`../../public/tutorials/${id}.mp4`), '-frames:v', '1', `${folder}/${String(start + index).padStart(2, '0')}.png`])));
const files = readdirSync(folder).sort(), W = Number(wide), H = Math.round(W * 9 / 16), across = 4, rows = Math.ceil(files.length / across);
await sharp({ create: { width: across * (W + 6), height: rows * (H + 6), channels: 3, background: '#f0f' } }).composite(await Promise.all(files.map(async (name, index) => ({ input: await sharp(`${folder}/${name}`).resize(W, H).toBuffer(), left: index % across * (W + 6), top: Math.floor(index / across) * (H + 6) })))).png().toFile(here(`../work/${id}/look.png`));
console.log(here(`../work/${id}/look.png`));

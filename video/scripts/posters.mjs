// Takes the thumbnails again from the finished videos, without rendering anything.   npm run posters -- [ids]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pick } from './lib/list.mjs';
import { poster } from './lib/poster.mjs';
const here = file => fileURLToPath(new URL(file, import.meta.url)), out = here('../../public/tutorials/'), file = here('../../src/features/tutorials/library.js');
const { default: transcripts } = await import('../../src/features/tutorials/transcripts.js'), { default: library } = await import('../../src/features/tutorials/library.js'), stamp = Math.round(Date.now() / 1000).toString(36);
for (const tutorial of await pick(process.argv.slice(2))) { const item = library[tutorial.id]; poster(tutorial, transcripts[tutorial.id].map(([at]) => at), item.seconds, `${out}${tutorial.id}.mp4`, `${out}${tutorial.id}.jpg`); item.version = stamp; }
writeFileSync(file, `${readFileSync(file, 'utf8').split('\n')[0]}\nexport default ${JSON.stringify(library, null, 1)};\n`); console.log('Thumbnails taken.');

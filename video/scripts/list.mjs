// Shows every tutorial and whether it has been recorded and rendered.   npm run list
import { existsSync, statSync } from 'node:fs';
import { pick } from './lib/list.mjs';
const here = file => new URL(file, import.meta.url), library = existsSync(here('../../src/features/tutorials/library.js')) ? (await import('../../src/features/tutorials/library.js')).default : {};
let total = 0;
for (const { id, title } of await pick([])) {
  const video = here(`../../public/tutorials/${id}.mp4`), size = existsSync(video) ? statSync(video).size / 1e6 : 0; total += size;
  console.log(id.padEnd(24), (size ? `${library[id]?.seconds} s, ${size.toFixed(1)} MB` : existsSync(here(`../work/${id}/data.json`)) ? 'recorded' : 'not made').padEnd(16), title);
}
console.log(`${total.toFixed(0)} MB in all`);

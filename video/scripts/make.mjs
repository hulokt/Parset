// Records and renders tutorials, one after the other. Without ids it makes all of them.   npm run make -- calls friends
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pick } from './lib/list.mjs';
const flags = process.argv.slice(2).filter(value => value.startsWith('--')), ids = process.argv.slice(2).filter(value => !value.startsWith('--'));
const run = (script, ...args) => spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { stdio: 'inherit' }).status === 0, failed = [];
for (const { id } of await pick(ids)) if (!run('record.mjs', id) || !run('render.mjs', id, ...flags)) failed.push(id);
if (failed.length) { console.log(`Not made: ${failed.join(', ')}`); process.exit(1); }

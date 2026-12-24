// Opens a recorded tutorial in Remotion Studio.   npm run preview -- calls
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pick } from './lib/list.mjs';
const [tutorial] = await pick(process.argv.slice(2, 3)), root = fileURLToPath(new URL('../', import.meta.url));
if (!existsSync(`${root}work/${tutorial.id}/data.json`)) { console.log(`Record it first:  npm run record -- ${tutorial.id}`); process.exit(1); }
spawn(process.execPath, [`${root}node_modules/@remotion/cli/remotion-cli.js`, 'studio', 'src/index.jsx', `--public-dir=work/${tutorial.id}`], { cwd: root, stdio: 'inherit' }).on('exit', code => process.exit(code ?? 0));

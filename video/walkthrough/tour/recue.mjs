// Works the captions out again from the recorded word times, without recording again.  node tour/recue.mjs
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { WORK } from './common.mjs';
import { cues } from '../../scripts/lib/captions.mjs';
import { written } from './captions.mjs';
for (const id of readdirSync(`${WORK}scenes`)) {
  const file = `${WORK}scenes/${id}/data.json`; if (!existsSync(file)) continue;
  const text = readFileSync(file, 'utf8'), data = JSON.parse(text);
  const sentences = data.beats.flatMap(({ at, words }) => { const list = written(words.map(w => ({ word: w.word, from: w.from + at, to: w.to + at }))), out = []; let line = []; list.forEach((word, i) => { line.push(word); if (/[.?!]$/.test(word.word) || i === list.length - 1) { out.push({ words: line }); line = []; } }); return out; });
  data.cues = cues(sentences); const next = JSON.stringify(data); if (next !== text) { writeFileSync(file, next); console.log('captions', id); }
}

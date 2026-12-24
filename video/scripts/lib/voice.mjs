// Narration, spoken on this computer by Qwen3-TTS (open model, Apache-2.0), preset voice "Aiden". No account, no key, nothing is sent anywhere.
// The model lives outside the project, in ~/parset-voice (or PARSET_VOICE). Takes are kept in work/voice and only missing lines are read.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ENGINE = 'qwen3-aiden-1', RATE = 24000, cache = fileURLToPath(new URL('../../work/voice/', import.meta.url));
const keyOf = text => createHash('sha1').update(`${ENGINE}|${text}`).digest('hex').slice(0, 16);
/** The written line, respelled where the voice would read it wrong. Captions always show the written line. */
const spelledOut = text => text.replaceAll('Parset', 'Par-set').replace(/\bSAT\b/g, 'S A T').replace(/\bID\b/g, 'I D');

/** Reads every line that has not been read yet, all in one go: loading the model is the slow part. */
export function prepare(texts) {
  mkdirSync(cache, { recursive: true });
  const jobs = [...new Set(texts)].filter(text => !existsSync(`${cache}${keyOf(text)}.json`)).map(text => ({ key: keyOf(text), text, say: spelledOut(text) }));
  if (!jobs.length) return;
  const home = process.env.PARSET_VOICE ?? `${homedir()}/parset-voice`, python = `${home}/.venv/${process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'}`;
  if (!existsSync(python)) throw new Error(`The narrator is not installed in ${home}. See video/README.md.`);
  writeFileSync(`${cache}jobs.json`, JSON.stringify(jobs));
  const run = spawnSync(python, [fileURLToPath(new URL('../narrate.py', import.meta.url)), `${cache}jobs.json`, cache], { stdio: 'inherit' });
  if (run.status !== 0) throw new Error('The narration could not be read.');
}

/** A whole beat: the samples, and when each written word of each sentence is said. */
export async function speak(text) {
  const file = `${cache}${keyOf(text)}`; let samples, words;
  if (existsSync(`${file}.json`)) { const buffer = readFileSync(`${file}.pcm`); samples = new Float32Array(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length)); ({ words } = JSON.parse(readFileSync(`${file}.json`, 'utf8'))); }
  else if (process.env.QUICK === '1') { words = text.split(/\s+/).map((word, i) => ({ word, from: i * .36, to: i * .36 + .3 })); samples = new Float32Array(Math.ceil(words.at(-1).to * RATE)); } // checking the steps needs no voice
  else { prepare([text]); return speak(text); }
  const sentences = []; let line = [];
  words.forEach((word, i) => { line.push(word); if (/[.!?]$/.test(word.word) || i === words.length - 1) { sentences.push({ text: line.map(item => item.word).join(' '), from: line[0].from, to: line.at(-1).to, words: line }); line = []; } });
  return { seconds: samples.length / RATE, pieces: [[0, samples]], sentences };
}

export function wav(tracks, seconds) {
  const out = new Float32Array(Math.ceil(seconds * RATE));
  for (const [start, samples] of tracks) { const offset = Math.round(start * RATE); for (let i = 0; i < samples.length && offset + i < out.length; i++) out[offset + i] += samples[i]; }
  // Every clip already has the same spoken level (see narrate.py), so the tracks are only protected from overlapping past full scale.
  let loud = 0; for (const value of out) loud = Math.max(loud, Math.abs(value)); const gain = loud > .97 ? .97 / loud : 1;
  const body = Buffer.alloc(44 + out.length * 2); body.write('RIFF', 0); body.writeUInt32LE(36 + out.length * 2, 4); body.write('WAVEfmt ', 8); body.writeUInt32LE(16, 16); body.writeUInt16LE(1, 20); body.writeUInt16LE(1, 22); body.writeUInt32LE(RATE, 24); body.writeUInt32LE(RATE * 2, 28); body.writeUInt16LE(2, 32); body.writeUInt16LE(16, 34); body.write('data', 36); body.writeUInt32LE(out.length * 2, 40);
  for (let i = 0; i < out.length; i++) body.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(out[i] * gain * 32767))), 44 + i * 2);
  return body;
}

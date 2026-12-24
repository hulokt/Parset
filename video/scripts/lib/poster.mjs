// The thumbnail: a close-up of one moment in the finished video. A tutorial says which line it is taken from, how far into it, and the part of the picture to show:
//   poster: { line: 3, into: .5, frame: [x, y, width] }      in the pixels of the 1920 by 1080 video; the height follows
// Counting in lines keeps the moment right when the narration, and with it the timing, changes.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../node_modules/@remotion/', import.meta.url)), folder = readdirSync(root).find(name => name.startsWith('compositor-')), ffmpeg = `${root}${folder}/ffmpeg${process.platform === 'win32' ? '.exe' : ''}`;
export function poster(tutorial, times, seconds, video, output) {
  const { line, into = .5, frame: [x, y, width] } = tutorial.poster, from = times[line], to = times[line + 1] ?? seconds, height = Math.round(width * 9 / 32) * 2;
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', (from + (to - from) * into).toFixed(2), '-i', video, '-frames:v', '1', '-vf', `crop=${width}:${height}:${x}:${y},scale=1280:720:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt601:out_range=full`, '-q:v', '3', output]);
}

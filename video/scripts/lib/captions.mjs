// Captions and transcripts from the timed words.
const stamp = seconds => { const ms = Math.max(0, Math.round(seconds * 1000)), two = value => String(value).padStart(2, '0'); return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, '0')}`; };
const LONGEST = 74;
/** Splits sentences into lines a person can read at once, at a comma when there is one. */
export function cues(sentences) {
  const out = [];
  for (const { words } of sentences) {
    const total = words.map(item => item.word).join(' ').length, lines = Math.ceil(total / LONGEST), goal = total / lines; let line = [];
    const flush = () => { if (line.length) out.push({ from: line[0].from, to: line.at(-1).to, text: line.map(item => item.word).join(' ') }); line = []; };
    words.forEach((item, index) => { line.push(item); const length = line.map(one => one.word).join(' ').length, left = words.slice(index + 1).map(one => one.word).join(' ').length; if (left > 14 && (length >= goal || (/[,:;]$/.test(item.word) && length > goal * .62))) flush(); });
    flush();
  }
  return out.map((cue, index) => ({ ...cue, to: Math.max(cue.to, Math.min(cue.to + .5, out[index + 1]?.from ?? Infinity)) }));
}
export const vtt = list => `WEBVTT\n\n${list.map((cue, index) => `${index + 1}\n${stamp(cue.from)} --> ${stamp(cue.to)}\n${spelled(cue.text)}\n`).join('\n')}`;
/** Letters the narrator says one by one are written the way people write them. */
export const spelled = text => text.replaceAll('S A T', 'SAT').replaceAll('I D', 'ID').replaceAll('P D F', 'PDF');

// The narration is spelled for the voice ("S A T", "twenty-nine"). Captions and the transcript show it the way it is written.
const PHRASES = [
  ['two thousand, nine hundred and eighty-five', '2,985'], ['forty-five', '45'], ['fourteen out of eighteen', '14 out of 18'], ['twenty-nine', '29'], ['twelve ten', '1210'], ['fourteen twenty', '1420'], ['fifteen fifty', '1550'],
  ['P D F J S', 'PDF.js'], ['P D F', 'PDF'], ['P S A T', 'PSAT'], ['S A T', 'SAT'], ['Web R T C', 'WebRTC'], ['Supa-base', 'Supabase'], ['parset dot org', 'parset.org'],
];
const bare = word => word.toLowerCase().replace(/[^a-z0-9-]/g, '');

export function writtenText(text) { return PHRASES.reduce((out, [said, shown]) => out.replaceAll(said, shown), text); }

/** The same for timed words: a run of spoken words becomes one written word covering their time. */
export function written(words) {
  const out = [];
  for (let i = 0; i < words.length;) {
    const hit = PHRASES.find(([said]) => said.split(' ').every((part, k) => words[i + k] && bare(words[i + k].word) === bare(part)));
    if (!hit) { out.push(words[i++]); continue; }
    const [said, shown] = hit, length = said.split(' ').length, last = words[i + length - 1];
    const tail = /[^A-Za-z0-9]*$/.exec(last.word)[0];
    out.push({ word: shown + tail, from: words[i].from, to: last.to }); i += length;
  }
  return out;
}

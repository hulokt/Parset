// Turns captures from fixture-shots.mjs into the homepage pictures.
//   SCALE=1.5 node docs/redesign/fixture-shots.mjs <desktopDir> <url> 1440 900 bank,drills,review,result,analytics,calendar,history,profile,fresh
//   SCALE=2   node docs/redesign/fixture-shots.mjs <phoneDir> <url> 390 780 (the same names)
//   node docs/redesign/home-images.mjs <desktopDir> <phoneDir>
import sharp from 'sharp';
const [wide, phone] = process.argv.slice(2), out = 'public/images/homepage/', size = {};
const screens = { bank: 'bank-selected', review: 'review', explain: 'result-explained', analytics: 'analytics', calendar: 'calendar', drills: 'drills', quiz: 'fresh1', result: 'result', history: 'history', rank: 'profile' };
const save = async (image, name) => { size[name] = (await image.webp({ quality: 76, smartSubsample: true }).toFile(out + name + '.webp')).size; };
for (const [name, file] of Object.entries(screens)) {
  await save(sharp(`${wide}/${file}.png`), 'screen-' + name);
  await save(sharp(`${phone}/${name === 'quiz' ? process.argv[5] ?? 'fresh2' : file}.png`), 'phone-' + name);
}
// The page without its sidebar, for the steps. Measurements are in CSS pixels at 1440 wide.
for (const [name, file, height] of [['choose', 'bank-selected', 1335], ['coach', 'result-letter', 1262], ['plan', 'calendar', 1335]])
  await save(sharp(`${wide}/${file}.png`).extract({ left: 390, top: 14, width: 1770, height }).extend({ bottom: 1335 - height, background: '#fff' }), 'step-' + name);
await save(sharp(`${wide}/${process.argv[4] ?? 'fresh3'}.png`), 'step-timed');
await save(sharp(`${phone}/result-letter.png`), 'phone-coach');
console.log(size);

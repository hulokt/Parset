// For the recorded build only: swaps every catalog question's text for original practice questions written here.
// Ids, sections, domains, skills, difficulty and answer keys stay as they are, so filtering, grading and analytics behave
// exactly as in the real app, and no College Board text appears in the video.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const hash = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0; seed = (seed ^ (seed >>> 13)) >>> 0; return seed / 4294967296; };

const NAMES = ['Priya', 'Marcus', 'Elena', 'Devon', 'Amara', 'Jonas', 'Keiko', 'Rafael', 'Nadia', 'Owen', 'Lucia', 'Samir', 'Hana', 'Theo', 'Ines', 'Caleb'];
const PLACES = ['a community garden', 'the town library', 'a neighborhood bakery', 'a bike repair shop', 'the school theater', 'a pottery studio', 'a weekend market', 'the rowing club'];
const ITEMS = ['notebooks', 'seed packets', 'tickets', 'lanterns', 'jars of honey', 'posters', 'saplings', 'bus passes'];

/* ---- Math ---------------------------------------------------------------- */
// Each returns { stem, answer, wrong: [3 numbers or strings], why }.
function math(skill, r) {
  const int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = list => list[int(0, list.length - 1)];
  const who = pick(NAMES), place = pick(PLACES), item = pick(ITEMS);
  const near = (v, ...more) => [v + int(1, 4), v - int(1, 3), v * 2 + 1, ...more];
  const k = skill.toLowerCase();
  if (k.startsWith('linear equations in one')) { const a = int(3, 9), x = int(4, 15), b = int(5, 30); return { stem: `If ${a}x + ${b} = ${a * x + b}, what is the value of x?`, answer: x, wrong: near(x), why: `Subtract ${b} from both sides, then divide by ${a}.` }; }
  if (k.startsWith('linear functions')) { const m = int(3, 12), b = int(10, 40), n = int(4, 11); return { stem: `${who} runs a stall at ${place}. The total cost, in dollars, of making n ${item} is f(n) = ${m}n + ${b}. What is f(${n})?`, answer: m * n + b, wrong: near(m * n + b), why: `Substitute ${n} for n: ${m} × ${n} + ${b}.` }; }
  if (k.startsWith('linear equations in two')) { const m = int(2, 7), b = int(2, 9), x = int(2, 8); return { stem: `The line y = ${m}x + ${b} passes through the point (${x}, k) in the xy-plane. What is the value of k?`, answer: m * x + b, wrong: near(m * x + b), why: `Put x = ${x} into the equation of the line.` }; }
  if (k.startsWith('systems')) { const x = int(3, 12), y = int(2, 9); return { stem: `x + y = ${x + y}\nx − y = ${x - y}\nThe solution to the system of equations is (x, y). What is the value of x?`, answer: x, wrong: [y, x + y, x - y + 11], why: 'Add the two equations to remove y, then divide by 2.' }; }
  if (k.startsWith('linear inequalities')) { const each = int(3, 9), have = int(40, 90), fee = int(5, 15); const most = Math.floor((have - fee) / each); return { stem: `${who} has $${have} to spend at ${place}. There is a $${fee} entry fee, and each of the ${item} costs $${each}. What is the greatest number of ${item} ${who} can buy?`, answer: most, wrong: [most + 1, most - 2, most + 4], why: `Solve ${fee} + ${each}n ≤ ${have} and round down.` }; }
  if (k.startsWith('nonlinear functions')) { const a = int(2, 5), c = int(3, 12), x = int(2, 6); return { stem: `The function g is defined by g(x) = ${a}x² + ${c}. What is the value of g(${x})?`, answer: a * x * x + c, wrong: near(a * x * x + c, a * x + c), why: `Square ${x} first, multiply by ${a}, then add ${c}.` }; }
  if (k.startsWith('nonlinear equations')) { const p = int(3, 11), q = int(2, 9); return { stem: `What is the positive solution to the equation (x − ${p})(x + ${q}) = 0?`, answer: p, wrong: [q, p + q, -q], why: 'A product is zero when one of its factors is zero.' }; }
  if (k.startsWith('equivalent')) { const a = int(2, 8), b = int(3, 9); return { stem: `Which expression is equivalent to ${a}(x + ${b}) − x?`, answer: `${a - 1}x + ${a * b}`, wrong: [`${a}x + ${b}`, `${a + 1}x + ${a * b}`, `${a - 1}x + ${b}`], why: `Distribute ${a}, then combine the x terms.` }; }
  if (k.startsWith('ratios')) { const per = int(4, 12), t = int(5, 15); return { stem: `A printer at ${place} produces ${per} ${item} per minute. At this rate, how many does it produce in ${t} minutes?`, answer: per * t, wrong: near(per * t), why: `Multiply the rate by the time: ${per} × ${t}.` }; }
  if (k.startsWith('percent')) { const base = int(4, 30) * 10, p = pick([10, 20, 30, 40, 50]); return { stem: `${who} counted ${base} visitors at ${place}. ${p}% of them came before noon. How many came before noon?`, answer: base * p / 100, wrong: near(base * p / 100), why: `Take ${p}% of ${base}.` }; }
  if (k.startsWith('probability')) { const red = int(3, 8), blue = int(4, 9); return { stem: `A box holds ${red} red and ${blue} blue ${item}. If one is chosen at random, what is the probability that it is red?`, answer: `${red}/${red + blue}`, wrong: [`${blue}/${red + blue}`, `${red}/${blue}`, `1/${red + blue}`], why: 'Divide the number of red ones by the total.' }; }
  if (k.startsWith('inference')) { const pct = int(20, 60), n = int(2, 9) * 500; return { stem: `In a random sample of members of ${place}, ${pct}% prefer evening hours. There are ${n} members. Which is the best estimate of how many prefer evening hours?`, answer: n * pct / 100, wrong: [n * pct / 100 + 50, n - n * pct / 100, pct * 10 + 5], why: `Apply the sample percentage to all ${n} members.` }; }
  if (k.startsWith('one-variable')) { const base = int(10, 30), list = [base, base + 2, base + 4, base + 6, base + 8]; return { stem: `${who} recorded these daily sales at ${place}: ${list.join(', ')}. What is the mean?`, answer: base + 4, wrong: [base + 2, base + 6, base + 5], why: 'Add the values and divide by 5.' }; }
  if (k.startsWith('two-variable')) { const m = int(2, 6), b = int(8, 25), x = int(5, 12); return { stem: `A line of best fit for data collected at ${place} is y = ${m}x + ${b}, where x is the number of weeks. What value of y does it predict for week ${x}?`, answer: m * x + b, wrong: near(m * x + b), why: `Evaluate the line at x = ${x}.` }; }
  if (k.startsWith('evaluating')) return { stem: `${who} surveys only people already waiting outside ${place} about whether it should open earlier. What is the main problem with applying the result to the whole town?`, answer: 'The sample is not randomly chosen from the town.', wrong: ['The sample must include every resident.', 'Surveys cannot measure opinions.', 'The question has only two answers.'], why: 'A sample has to represent the population it is used to describe.' };
  if (k.startsWith('lines')) { const a = int(35, 80), b = int(30, 70); return { stem: `Two angles of a triangle measure ${a}° and ${b}°. What is the measure, in degrees, of the third angle?`, answer: 180 - a - b, wrong: [a + b, 90 - Math.min(a, 80) + 3, 180 - a - b + 10], why: 'The angles of a triangle add to 180°.' }; }
  if (k.startsWith('area')) { const w = int(4, 12), h = int(5, 15); return { stem: `A rectangular panel at ${place} is ${w} feet wide and ${h} feet tall. What is its area, in square feet?`, answer: w * h, wrong: [2 * (w + h), w * h + w, w + h], why: 'Area is width times height.' }; }
  if (k.startsWith('right triangles')) { const s = int(1, 5); return { stem: `A right triangle has legs of length ${3 * s} and ${4 * s}. What is the length of its hypotenuse?`, answer: 5 * s, wrong: [7 * s, 6 * s + 1, 12 * s], why: 'Use the Pythagorean theorem.' }; }
  if (k.startsWith('circles')) { const rr = int(3, 12); return { stem: `A circle has a radius of ${rr}. What is its area?`, answer: `${rr * rr}π`, wrong: [`${2 * rr}π`, `${rr}π`, `${4 * rr * rr}π`], why: 'The area of a circle is π times the radius squared.' }; }
  throw new Error(`No template for ${skill}`);
}

/** A question whose answer is typed in: it has to equal the key, whatever that is. */
function typed(key, skill, r) {
  const value = String(key).split(',')[0].trim(), fraction = /^(-?\d+)\/(\d+)$/.exec(value), m = 3 + Math.floor(r() * 5), b = 4 + Math.floor(r() * 20);
  if (fraction) return { stem: `If ${fraction[2]}x = ${fraction[1]}, what is the value of x?`, why: `Divide both sides by ${fraction[2]}.` };
  const places = (value.split('.')[1] ?? '').length, total = (m * Number(value) + b).toFixed(places);
  if (/function/i.test(skill)) return { stem: `The function f is defined by f(x) = ${m}x + ${b}. For what value of x is f(x) = ${total}?`, why: `Set ${m}x + ${b} equal to ${total} and solve for x.` };
  return { stem: `If ${m}x + ${b} = ${total}, what is the value of x?`, why: `Subtract ${b} from both sides, then divide by ${m}.` };
}

/* ---- Reading and Writing --------------------------------------------------- */
// Original items. [passage, question, right answer, three wrong answers, why]. {N} is a name, {P} a place.
const RW = {
  'inferences': [
    ['{N} kept two trays of basil on the same windowsill. Only one tray sat on a heated mat, and its seeds sprouted four days earlier than the others. Since light and water were identical, the difference suggests that ______', 'Which choice most logically completes the text?', 'warmer soil sped up germination.', ['basil needs no light to sprout.', 'the two trays held different herbs.', 'watering less would have helped both trays.'], 'Temperature was the only thing that differed.'],
    ['Visits to {P} rose sharply in the month the bus route was extended to its door, although its hours and programs did not change. This pattern suggests that ______', 'Which choice most logically completes the text?', 'easier access brought in people who had found it hard to get there.', ['the programs had suddenly improved.', 'longer hours attracted new visitors.', 'most visitors had always walked.'], 'Access is the one change the text reports.'],
  ],
  'central ideas and details': [
    ['When {N} began volunteering at {P}, the schedule lived on a paper chart that only one person could read. {N} moved it to a shared sheet, and within weeks people were trading shifts on their own instead of calling the manager.', 'Which choice best states the main idea of the text?', 'A shared schedule let volunteers solve problems without help.', ['Paper charts are always inaccurate.', 'The manager disliked phone calls.', 'Volunteers preferred to work fewer shifts.'], 'The text follows one change and its effect.'],
  ],
  'command of evidence': [
    ['{N} claims that shoppers at {P} stay longer when music is played quietly. To test the claim, {N} compared visit lengths on days with and without music.', "Which finding, if true, would most directly support {N}'s claim?", 'Average visits were longer on days with quiet music, with similar crowds.', ['More people visited on rainy days.', 'Staff said they enjoyed the music.', 'Loud music was never played.'], 'It compares visit length with and without music while crowds stay similar.'],
  ],
  'words in context': [
    ['The first version of the map was ______: it showed every alley and drain, so that walkers could hardly find the trail they came for.', 'Which choice completes the text with the most logical and precise word or phrase?', 'cluttered', ['sparse', 'hidden', 'brief'], 'The map showed so much that the trail was hard to find.'],
    ['{N} is ______ about deadlines at {P}: drafts arrive two days early, and the calendar is checked every morning.', 'Which choice completes the text with the most logical and precise word or phrase?', 'meticulous', ['indifferent', 'uncertain', 'hasty'], 'The habits described show great care.'],
  ],
  'text structure and purpose': [
    ['Many visitors assume the mural at {P} was painted by one artist. In fact, the signature strip lists eleven names. Each person took one panel and matched its edges to the neighbors.', 'Which choice best describes the function of the second sentence?', 'It corrects the assumption introduced in the first sentence.', ['It gives an example of a panel.', 'It questions the value of the mural.', 'It summarizes how the edges were matched.'], '"In fact" signals a correction.'],
  ],
  'cross-text connections': [
    ['Text 1\n{N} argues that a town should plant fast-growing trees so that shade arrives soon.\n\nText 2\nAn arborist notes that many fast-growing trees have brittle limbs and short lives, so towns often pay to replace them.', 'Based on the texts, how would the arborist most likely respond to Text 1?', 'By warning that quick shade may come with higher costs later.', ['By agreeing that speed is the only concern.', 'By saying trees give little shade.', 'By proposing that no trees be planted.'], 'Text 2 raises the later cost of fast growth.'],
  ],
  'transitions': [
    ['The new shelves at {P} hold twice as many books. ______ they take up less floor space than the old ones.', 'Which choice completes the text with the most logical transition?', 'Moreover,', ['However,', 'For example,', 'Otherwise,'], 'The second sentence adds another advantage.'],
    ['{N} expected the workshop to fill slowly. ______ every seat was taken within an hour.', 'Which choice completes the text with the most logical transition?', 'Instead,', ['Similarly,', 'Therefore,', 'In other words,'], 'The result goes against the expectation.'],
  ],
  'rhetorical synthesis': [
    ['While researching, {N} took these notes:\n• {P} began lending tools in 2019.\n• Members can borrow up to three tools a week.\n• Drills are the most requested item.', '{N} wants to tell a new member about the borrowing limit. Which choice does this best?', 'As a member, you can borrow as many as three tools each week.', ['The lending program began in 2019.', 'Drills are requested more than any other tool.', 'Tool lending has become popular.'], 'Only this choice states the limit.'],
  ],
  'boundaries': [
    ['The doors of {P} open at ______ the first class starts twenty minutes later.', 'Which choice completes the text so that it conforms to the conventions of Standard English?', 'eight;', ['eight', 'eight,', 'eight and,'], 'A semicolon joins two complete sentences.'],
  ],
  'form, structure, and sense': [
    ['Each of the lanterns made at {P} ______ a slightly different pattern.', 'Which choice completes the text so that it conforms to the conventions of Standard English?', 'has', ['have', 'are having', 'were having'], '"Each" takes a singular verb.'],
    ['Last spring, {N} ______ the entire fence in a single weekend.', 'Which choice completes the text so that it conforms to the conventions of Standard English?', 'painted', ['paints', 'will paint', 'has painting'], '"Last spring" calls for the past tense.'],
  ],
};

const LETTERS = ['A', 'B', 'C', 'D'], p = text => `<p>${String(text).replace(/\n/g, '<br>')}</p>`;
function choices(correct, answer, wrong) {
  const others = []; for (const value of wrong.map(String)) if (value !== String(answer) && !others.includes(value)) others.push(value);
  for (let extra = 2; others.length < 3; extra++) others.push(String(Number.isFinite(+answer) ? +answer + extra * 7 : `${answer} + ${extra}`));
  const out = {}; let next = 0; for (const letter of LETTERS) out[letter] = p(letter === correct ? answer : others[next++]); return out;
}

/** Rewrites one full question in place, keeping what grading and filtering depend on. */
export function rewrite(q) {
  const r = rng(hash(q.id)), isChoice = q.answerChoices && Object.keys(q.answerChoices).length, correct = String(q.correctAnswer).trim();
  delete q.passageImage; delete q.explanationImage; delete q.passageImagePath; delete q.explanationImagePath; q.explanationVideoUrl = null;
  if (q.section === 'Math') {
    delete q.passageText;
    if (!isChoice) { const made = typed(correct, q.questionType, r); q.questionText = p(made.stem); q.explanation = p(`The answer is ${correct}. ${made.why}`); }
    else { const made = math(q.questionType, r); q.questionText = p(made.stem); q.answerChoices = choices(correct, made.answer, made.wrong); q.explanation = p(`Choice ${correct} is correct. ${made.why}`); }
  } else {
    const list = RW[q.questionType.trim().toLowerCase()]; if (!list) throw new Error(`No items for ${q.questionType}`);
    const [passage, question, right, wrong, why] = list[Math.floor(r() * list.length)], name = NAMES[Math.floor(r() * NAMES.length)], place = PLACES[Math.floor(r() * PLACES.length)];
    const fill = text => text.replace(/\{N\}/g, name).replace(/\{P\}/g, place).replace(/(^|[.?!] )([a-z])/g, (m, a, b) => a + b.toUpperCase());
    q.passageText = p(fill(passage)); q.questionText = p(fill(question)); q.answerChoices = choices(correct, right, wrong); q.explanation = p(`Choice ${correct} is correct. ${why}`);
  }
  q.previewText = [q.passageText, q.questionText].filter(Boolean).join(' ').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
  return q;
}

const read = file => readFileSync(resolve(root, 'src/data/catalog', file), 'utf8');
const parse = (text, open, close) => { const from = text.indexOf(open) + open.length - 1; return { head: text.slice(0, from), body: JSON.parse(text.slice(from, text.lastIndexOf(close) + 1)), tail: text.slice(text.lastIndexOf(close) + 1) }; };
let made;
function everything() {
  if (made) return made;
  const files = {}, byId = new Map();
  for (const file of ['questions/math.ts', 'questions/readingWriting.ts']) {
    const source = parse(read(file), '= {', '}');
    for (const q of Object.values(source.body)) byId.set(q.id, rewrite(q));
    files[file] = source.head + JSON.stringify(source.body) + source.tail;
  }
  const previews = parse(read('previewIndex.ts'), '= [', '] as');
  for (const row of previews.body) { const q = byId.get(row.id); if (!q) throw new Error(`No question for preview ${row.id}`); row.previewText = q.previewText; delete row.passageImage; }
  files['previewIndex.ts'] = previews.head + JSON.stringify(previews.body) + previews.tail;
  for (const file of ['studyPreviewsMath.json', 'studyPreviewsReadingWriting.json']) {
    const data = JSON.parse(read(file));
    for (const id of Object.keys(data)) data[id] = [byId.get(id)?.previewText ?? 'Practice question'];
    files[file] = JSON.stringify(data);
  }
  return (made = files);
}

export default function synthetic() {
  return { name: 'synthetic-questions', enforce: 'pre', load(id) {
    const clean = id.split('?')[0].replace(/\\/g, '/'), found = /src\/data\/catalog\/(.+)$/.exec(clean), files = found && everything();
    return files?.[found[1]] ?? null;
  } };
}

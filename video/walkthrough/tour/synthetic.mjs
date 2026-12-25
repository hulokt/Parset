// For the recorded build only: swaps every catalog question's text for original practice questions written here.
// Ids, sections, domains, skills, difficulty and answer keys stay as they are, so filtering, grading and analytics behave
// exactly as in the real app, and no College Board text appears in the video.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { reading } from './reading.mjs';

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

const LETTERS = ['A', 'B', 'C', 'D'], p = text => `<p>${String(text).replace(/\n/g, '<br>')}</p>`;
function choices(correct, answer, wrong) {
  const others = []; for (const value of wrong.map(String)) if (value !== String(answer) && !others.includes(value)) others.push(value);
  for (let extra = 2; others.length < 3; extra++) others.push(String(Number.isFinite(+answer) ? +answer + extra * 7 : `${answer} + ${extra}`));
  const out = {}; let next = 0; for (const letter of LETTERS) out[letter] = p(letter === correct ? answer : others[next++]); return out;
}

/** Rewrites one full question in place, keeping what grading and filtering depend on. */
export function rewrite(q) {
  const r = rng(hash(q.id)), isChoice = q.answerChoices && Object.keys(q.answerChoices).length, correct = String(q.correctAnswer).trim();
  delete q.passageImage; delete q.explanationImage; delete q.passageImagePath; delete q.explanationImagePath; if (q.section === 'Math') q.explanationVideoUrl = null; // Reading questions keep their link; the recorder answers it with a picture of its own
  if (q.section === 'Math') {
    delete q.passageText;
    if (!isChoice) { const made = typed(correct, q.questionType, r); q.questionText = p(made.stem); q.explanation = p(`The answer is ${correct}. ${made.why}`); }
    else { const made = math(q.questionType, r); q.questionText = p(made.stem); q.answerChoices = choices(correct, made.answer, made.wrong); q.explanation = p(`Choice ${correct} is correct. ${made.why}`); }
  } else {
    const [passage, question, right, wrong, why] = reading(q.questionType);
    q.passageText = p(passage); q.questionText = p(question); q.answerChoices = choices(correct, right, wrong); q.explanation = p(`Choice ${correct} is the best answer. ${why}`);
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

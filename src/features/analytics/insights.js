// Calculations behind the detailed Analytics charts. Every function takes performance rows and returns plain numbers.
import { DIFFICULTIES, groupRows, SAT_PACE, summarizeOutcomes, timingStats } from './studyPerformance';

export const DAY_PARTS = [
  { name: 'Morning', hours: '5 AM to noon', has: hour => hour >= 5 && hour < 12 }, { name: 'Afternoon', hours: 'noon to 5 PM', has: hour => hour >= 12 && hour < 17 },
  { name: 'Evening', hours: '5 to 10 PM', has: hour => hour >= 17 && hour < 22 }, { name: 'Night', hours: '10 PM to 5 AM', has: hour => hour >= 22 || hour < 5 },
];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Share of questions in each topic on the real digital SAT, as College Board publishes it (approximate). */
export const SAT_MIX = {
  'Reading & Writing': { 'Information and Ideas': 26, 'Craft and Structure': 28, 'Expression of Ideas': 20, 'Standard English Conventions': 26 },
  Math: { Algebra: 35, 'Advanced Math': 35, 'Problem Solving and Data Analysis': 15, 'Geometry and Trigonometry': 15 },
};

const answered = rows => rows.filter(row => row.outcome !== 'unanswered');
const isGraded = row => row.outcome === 'correct' || row.outcome === 'incorrect';
const summary = rows => { const stats = summarizeOutcomes(rows); return { count: stats.graded, correct: stats.correct, accuracy: stats.accuracy }; };

/** Weekday (0 is Monday) and hour of a moment in the student's own time zone. */
export function makeClock(timeZone) {
  const setup = zone => new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'long', hour: 'numeric', hourCycle: 'h23' });
  let format; try { format = setup(timeZone); } catch { format = setup(undefined); }
  return value => {
    if (!value || !Number.isFinite(Date.parse(value))) return null;
    const parts = Object.fromEntries(format.formatToParts(new Date(value)).map(part => [part.type, part.value]));
    return { weekday: WEEKDAYS.indexOf(parts.weekday), hour: Number(parts.hour) % 24 };
  };
}

/** Accuracy of each section in each period; null where nothing was graded. */
export const sectionTrend = (periods, sections) => sections.map(name => ({ name, points: periods.map(period => summary(period.rows.filter(row => row.section === name))) }));

/** Rows of day parts by columns of weekdays. */
export function studyRhythm(rows, clockOf) {
  const placed = answered(rows).map(row => ({ row, at: clockOf(row.activity_at) })).filter(item => item.at);
  return DAY_PARTS.map(part => {
    const inPart = placed.filter(item => part.has(item.at.hour));
    return { name: part.name, hours: part.hours, ...summary(inPart.map(item => item.row)), cells: WEEKDAYS.map((day, index) => ({ day, answered: inPart.filter(item => item.at.weekday === index).length, ...summary(inPart.filter(item => item.at.weekday === index).map(item => item.row)) })) };
  });
}

const SPEEDS = [['Under half', 0, .5], ['Half to on pace', .5, 1], ['Up to 1.5 times', 1, 1.5], ['1.5 to 2 times', 1.5, 2], ['Over double', 2, Infinity]];
/** Accuracy by how long an answer took, measured against SAT pace for its section. */
export function speedBuckets(rows) {
  const timed = rows.filter(row => isGraded(row) && Number(row.active_seconds) > 0 && SAT_PACE[row.section]);
  return SPEEDS.map(([label, low, high]) => ({ label, low, high, ...summary(timed.filter(row => { const ratio = row.active_seconds / SAT_PACE[row.section]; return ratio >= low && ratio < high; })) }));
}

/** Accuracy by place in the session, in groups of five. */
export function positionBuckets(rows, size = 5, groups = 5) {
  const graded = rows.filter(row => isGraded(row) && Number(row.position) > 0);
  return Array.from({ length: groups }, (_, index) => {
    const first = index * size + 1, last = index === groups - 1 ? Infinity : first + size - 1;
    return { label: last === Infinity ? `${first}+` : `${first} to ${last}`, ...summary(graded.filter(row => row.position >= first && row.position <= last)) };
  });
}

const bySkill = rows => [...groupRows(rows.filter(row => row.skill && isGraded(row)), row => `${row.section}|${row.skill}`).values()];

export function skillScatter(rows, minimum = 5) {
  return bySkill(rows).filter(list => list.length >= minimum).map(list => {
    const timing = timingStats(list), pace = SAT_PACE[list[0].section];
    return timing && pace ? { skill: list[0].skill, section: list[0].section, domain: list[0].domain, seconds: timing.median, ratio: timing.median / pace, ...summary(list) } : null;
  }).filter(Boolean);
}

/** The first half of a skill's answers against the second half. */
export function skillMovers(rows, minimum = 10) {
  return bySkill(rows).filter(list => list.length >= minimum).map(list => {
    const sorted = [...list].sort((a, b) => new Date(a.activity_at) - new Date(b.activity_at) || a.position - b.position), middle = Math.floor(sorted.length / 2);
    const before = summary(sorted.slice(0, middle)).accuracy, after = summary(sorted.slice(middle)).accuracy;
    return { skill: list[0].skill, section: list[0].section, domain: list[0].domain, count: list.length, before, after, change: after - before };
  }).sort((a, b) => b.change - a.change);
}

export function runningTotal(periods) {
  let total = 0;
  return periods.map(period => { const added = answered(period.rows).length; total += added; return { added, total }; });
}

/** Typical time on right and wrong answers at each difficulty. */
export const timeByOutcome = rows => DIFFICULTIES.map(difficulty => {
  const list = rows.filter(row => row.difficulty === difficulty), of = outcome => timingStats(list.filter(row => row.outcome === outcome));
  const right = of('correct'), wrong = of('incorrect');
  return { difficulty, right: right?.median ?? null, wrong: wrong?.median ?? null, rightCount: right?.count ?? 0, wrongCount: wrong?.count ?? 0 };
});

/** Share of a section's answers in each topic beside the share on the real test. */
export function practiceMix(rows, section) {
  const list = answered(rows).filter(row => row.section === section);
  return Object.entries(SAT_MIX[section]).map(([domain, test]) => { const count = list.filter(row => row.domain === domain).length; return { domain, test, count, share: list.length ? Math.round(100 * count / list.length) : null }; });
}

const partTitle = part => part.name === 'Night' ? 'Most accurate late at night' : `Your ${part.name.toLowerCase()}s are sharpest`;
/** Plain statements worth reading first. Each needs enough answers behind it, so a new student sees none. */
export function highlights(rows, clockOf) {
  const found = [], overall = summary(rows);
  if (overall.count < 30) return found;
  const movers = skillMovers(rows), up = movers[0], down = movers.at(-1);
  if (up?.change >= 10) found.push({ kind: 'up', title: up.skill, value: `+${up.change}`, unit: 'points', text: `From ${up.before}% on your earlier answers to ${up.after}% on your later ones.` });
  const skills = bySkill(rows).filter(list => list.length >= 8).map(list => ({ skill: list[0].skill, ...summary(list) })).sort((a, b) => b.accuracy - a.accuracy);
  if (skills[0]?.accuracy >= 75 && skills[0].skill !== up?.skill) found.push({ kind: 'best', title: skills[0].skill, value: `${skills[0].accuracy}%`, text: `Your strongest skill, over ${skills[0].count} answers.` });
  const parts = studyRhythm(rows, clockOf).filter(part => part.count >= 20).sort((a, b) => b.accuracy - a.accuracy);
  if (parts.length > 1 && parts[0].accuracy - parts.at(-1).accuracy >= 5) found.push({ kind: 'time', title: partTitle(parts[0]), value: `${parts[0].accuracy}%`, text: `Correct from ${parts[0].hours}, compared with ${parts.at(-1).accuracy}% from ${parts.at(-1).hours}.` });
  const [rushed, ...rest] = speedBuckets(rows), steady = rest.slice(0, 2).reduce((sum, item) => ({ count: sum.count + item.count, correct: sum.correct + item.correct }), { count: 0, correct: 0 }), steadyRate = steady.count ? Math.round(100 * steady.correct / steady.count) : null;
  if (rushed.count >= 10 && steady.count >= 10 && steadyRate - rushed.accuracy >= 5) found.push({ kind: 'fast', title: 'Quick answers cost you', value: `${rushed.accuracy}%`, text: `Correct when you answer in under half of SAT pace. With more time it is ${steadyRate}%.` });
  const places = positionBuckets(rows).filter(item => item.count >= 15);
  if (places.length > 2 && places[0].accuracy - places.at(-1).accuracy >= 8) found.push({ kind: 'tired', title: 'You fade late in a session', value: `${places.at(-1).accuracy}%`, text: `Correct on questions ${places.at(-1).label}, down from ${places[0].accuracy}% on the first five.` });
  if (down?.change <= -10) found.push({ kind: 'down', title: down.skill, value: `−${Math.abs(down.change)}`, unit: 'points', text: `Down from ${down.before}% to ${down.after}%. A short drill would help.` });
  return found.slice(0, 4);
}

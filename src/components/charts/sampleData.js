// Made-up study rows for product pictures on the homepage and sign-in page. Never shown as a student's own data.
import { aggregateActivity, outcomePeriods, shiftDay, timeByDifficulty } from '../../features/analytics/studyPerformance';

const TODAY = '2026-05-29', dayOf = value => value.slice(0, 10);

function sampleRows(count, days, seed) {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, index) => {
    const back = Math.floor(next() ** 1.25 * days), difficulty = ['Easy', 'Medium', 'Hard'][Math.floor(next() * 3)];
    const chance = { Easy: .9, Medium: .74, Hard: .54 }[difficulty] - back / days * .22, at = `${shiftDay(TODAY, -back)}T12:00:00Z`;
    return { quiz_id: index % 30, activity_at: at, completed_at: at, difficulty, outcome: next() < chance ? 'correct' : 'incorrect', active_seconds: Math.round({ Easy: 38, Medium: 66, Hard: 104 }[difficulty] * (.55 + next() * .9)) };
  });
}

const rows = sampleRows(420, 74, 11);
export const sample = {
  today: TODAY,
  periods: outcomePeriods(rows, dayOf, shiftDay(TODAY, -74), TODAY),
  days: aggregateActivity(rows, dayOf),
  time: timeByDifficulty(rows),
  reading: [{ name: 'Information and Ideas', value: 78, sub: '64 attempts' }, { name: 'Craft and Structure', value: 63, sub: '51 attempts' }, { name: 'Expression of Ideas', value: 86, sub: '47 attempts' }],
  math: [{ name: 'Algebra', value: 84, sub: '72 attempts' }, { name: 'Advanced Math', value: 57, sub: '58 attempts' }, { name: 'Geometry and Trigonometry', value: 69, sub: '35 attempts' }],
  timeline: rows.slice(0, 22).map((row, index) => ({ number: index + 1, seconds: row.active_seconds, outcome: row.outcome })),
};

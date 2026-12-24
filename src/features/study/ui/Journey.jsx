// The climb from the day a plan starts to test day. Every mark is a real date in the plan.
import { daysBetween, shiftDay, weekStart } from '../../analytics/studyPerformance';
import { shortDay } from './bits';

/* A climb with rests in it. Marks use the same line, so they always sit on the path. The scene runs past both ends. */
const LEFT = 5, RIGHT = 90;
export const across = at => LEFT + (RIGHT - LEFT) * at;
export const height = at => 72 - 46 * at - 6 * Math.sin(at * Math.PI * 3.2);
export const line = (from, to) => { const steps = Math.max(2, Math.ceil(60 * (to - from))); return Array.from({ length: steps + 1 }, (_, index) => { const at = from + (to - from) * index / steps; return `${across(at).toFixed(2)},${height(at).toFixed(2)}`; }).join(' '); };
export const EDGES = [(0 - LEFT) / (RIGHT - LEFT), (100 - LEFT) / (RIGHT - LEFT)];
/** Where a day falls on the path, from 0 to 1. */
export const placer = (start, end) => { const total = Math.max(1, daysBetween(start, end)); return day => Math.min(1, Math.max(0, daysBetween(start, day) / total)); };
export const spot = at => ({ left: `${across(at)}%`, top: `${height(at)}%` });

const wave = (base, size, turns, shift) => `0,100 ${Array.from({ length: 49 }, (_, index) => `${(index / 48 * 100).toFixed(1)},${(base + size * Math.sin(index / 48 * Math.PI * turns + shift)).toFixed(1)}`).join(' ')} 100,100`;
/** The sun comes up a little more every day until the test. Hills drift with the pointer. */
export function Sky({ progress = .35, front = false }) {
  return <div className="sky" aria-hidden="true" data-front={front || undefined} style={{ '--rise': progress }}><i className="sky__sun" />
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points={wave(46, 15, 2.3, 2.4)} /></svg><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points={wave(62, 11, 3.1, .5)} /></svg>
    {front && <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points={wave(82, 7, 2.6, 3.9)} /></svg>}</div>;
}
/** Hills behind a panel shift by a few pixels, so the scene has depth. */
export const drift = { onPointerMove: event => { if (event.pointerType !== 'mouse') return; const box = event.currentTarget.getBoundingClientRect(); event.currentTarget.style.setProperty('--drift', ((event.clientX - box.left) / box.width * 2 - 1).toFixed(2)); }, onPointerLeave: event => event.currentTarget.style.setProperty('--drift', 0) };

export default function Journey({ start, today, end, satDate = null, tests = [] }) {
  const place = placer(start, end), now = place(today), weeks = [];
  if (daysBetween(start, end) <= 210) for (let day = shiftDay(weekStart(start), 7); day < end; day = shiftDay(day, 7)) weeks.push(day);
  // A date is written only where it has room before the next mark.
  const roomy = index => (index + 1 < tests.length ? place(tests[index + 1].day) : 1) - place(tests[index].day) > (index + 1 < tests.length ? .072 : .1);
  const ahead = tests.filter(test => test.day >= today).length;
  const label = `Your path from ${shortDay(start)} to ${satDate ? `your SAT on ${shortDay(satDate)}` : shortDay(end)}. ${tests.length ? `Full practice tests on ${tests.map(test => shortDay(test.day)).join(', ')}.` : ''}`;
  return <div className="journey" data-crowded={tests.length > 4 || undefined} role="img" aria-label={label} style={{ '--now': `${across(now)}%`, '--left': `${100 - across(now)}%` }}>
    <div className="journey__map" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points={`0,100 ${line(...EDGES)} 100,100`} /></svg>
      <svg className="journey__line" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={line(0, 1)} />{now > 0 && <polyline data-done points={line(0, now)} />}</svg>
      <svg className="journey__glint" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={line(now, 1)} /></svg>
      {weeks.map(day => <i key={day} className="journey__week" data-past={day <= today || undefined} style={{ ...spot(place(day)), '--at': place(day) }} />)}
      {tests.map((test, index) => <span key={test.day} className="journey__test" data-done={test.done || undefined} style={{ ...spot(place(test.day)), '--at': place(test.day) }}>{roomy(index) && <b>{shortDay(test.day)}</b>}</span>)}
      <span className="journey__today" data-edge={now < .06 ? 'start' : now > .86 ? 'end' : undefined} style={spot(now)}><b>Today</b></span>
      <span className="journey__end" style={spot(1)}><i>{satDate && 'SAT'}</i><b>{satDate ? shortDay(satDate) : 'No date yet'}</b></span>
    </div>
    {ahead > 0 && <p className="journey__key" aria-hidden="true"><i />Full practice test</p>}
  </div>;
}

/** What the path needs, from saved tasks or from a plan that is only a preview. */
export function journeyOf({ summary, tasks, today, satDate }) {
  const start = summary?.started_on && summary.started_on <= today ? summary.started_on : today, last = tasks.reduce((latest, task) => task.day > latest ? task.day : latest, shiftDay(today, 7));
  return { start, today, satDate, end: satDate && satDate > today ? satDate : last, tests: tasks.filter(task => task.kind === 'practice_test' && ['planned', 'done', undefined].includes(task.status) && task.day >= start).map(task => ({ day: task.day, done: task.status === 'done' })) };
}

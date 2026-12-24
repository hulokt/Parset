// The whole plan as one climb. Point at any week to read it, and open it from there.
import { useState } from 'react';
import { Check } from '../../../components/ui/icons';
import { daysBetween, shiftDay, weekStart } from '../../analytics/studyPerformance';
import { PHASES, hours, plural, shortDay } from './bits';
import { across, drift, EDGES, height, journeyOf, line, placer, Sky, spot } from './Journey';

const topicsOf = tasks => [...new Set(tasks.filter(task => ['targeted', 'breadth'].includes(task.kind)).map(task => task.title))];
export function weekFacts(tasks) {
  const shown = tasks.filter(task => task.status !== 'skipped');
  return { shown, minutes: shown.reduce((sum, task) => sum + task.minutes, 0), done: shown.filter(task => task.status === 'done').length, exam: shown.find(task => task.kind === 'practice_test'), topics: topicsOf(shown) };
}

export default function PlanMap({ plan, tasks, today, satDate, daysLeft, onOpen, onPhase }) {
  const { start, end, tests } = journeyOf({ summary: plan.summary, tasks, today, satDate }), place = placer(start, end), now = place(today), thisWeek = weekStart(today);
  const byWeek = new Map(); for (const task of tasks) { const first = weekStart(task.day); if (first >= weekStart(start)) byWeek.set(first, [...(byWeek.get(first) ?? []), task]); }
  const weeks = []; for (let day = weekStart(start); day < end; day = shiftDay(day, 7)) weeks.push(day);
  const [picked, setPicked] = useState(thisWeek), index = Math.max(0, weeks.indexOf(picked)), first = weeks[index], facts = weekFacts(byWeek.get(first) ?? []), current = first === thisWeek;
  const middle = day => place(day === thisWeek ? today : shiftDay(day, 3)), at = middle(first);
  const phases = (plan.summary.phases ?? []).map(phase => ({ ...phase, a: phase.from <= start ? EDGES[0] : place(phase.from), b: shiftDay(phase.to, 1) >= end ? EDGES[1] : place(shiftDay(phase.to, 1)) })), slices = phases.length ? phases : [{ name: 'foundation', a: EDGES[0], b: EDGES[1] }];
  const hover = event => {
    if (event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect(), x = (event.clientX - box.left) / box.width;
    setPicked(weeks.reduce((best, week) => Math.abs(middle(week) - x) < Math.abs(middle(best) - x) ? week : best, weeks[0]));
  };
  const reachable = first >= thisWeek && byWeek.has(first), title = current ? 'This week' : `Week ${index + 1}`;
  const said = `${title}, ${shortDay(first)} to ${shortDay(shiftDay(first, 6))}. ${plural(facts.shown.length, 'session')}, ${hours(facts.minutes)}.${facts.exam ? ' Full practice test.' : ''}`;
  return <section className="plan-map" aria-label="Your plan at a glance" {...drift}>
    <Sky progress={now} />
    <div className="plan-map__top"><div className="plan-map__week"><h2>{title}</h2><p>{shortDay(first)} to {shortDay(shiftDay(first, 6))}</p>
        <p className="plan-map__facts"><span>{facts.shown.length ? plural(facts.shown.length, 'session') : 'Nothing planned'}</span>{facts.minutes > 0 && <span>{hours(facts.minutes)}</span>}{facts.done > 0 && <span>{facts.done} done</span>}{facts.exam && <span data-exam>Full practice test, {shortDay(facts.exam.day, { weekday: 'long' })}</span>}</p>
        <p className="plan-map__topics">{facts.topics.slice(0, 3).join(', ')}{facts.topics.length > 3 ? ` and ${facts.topics.length - 3} more` : ''}</p></div>
      {daysLeft > 0 && <p className="plan-map__count"><strong>{daysLeft}</strong>{daysLeft === 1 ? 'day to go' : 'days to go'}</p>}</div>
    <div className="plan-map__scene">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{slices.map(phase => <polygon key={phase.name} data-phase={phase.name} points={`${across(phase.a)},101 ${line(phase.a, phase.b)} ${across(phase.b)},101`} />)}</svg>
      <svg className="journey__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={line(0, 1)} />{now > 0 && <polyline data-done points={line(0, now)} />}</svg>
      <div aria-hidden="true">{weeks.map(week => <i key={week} className="journey__week" data-on={week === first || undefined} style={{ ...spot(middle(week)), '--at': place(week) }} />)}
        {tests.map((test, item) => <span key={test.day} className="journey__test" data-done={test.done || undefined} style={{ ...spot(place(test.day)), '--at': place(test.day) }}><em>{test.done ? <Check /> : item + 1}</em></span>)}
        <span className="journey__today" style={spot(now)} />
        <span className="plan-map__pin" style={{ left: `${across(at)}%`, top: `${height(at)}%` }} />
        <span className="journey__end" style={spot(1)}><i>{satDate && 'SAT'}</i><b>{satDate ? shortDay(satDate) : 'No date yet'}</b></span></div>
      <input type="range" min={0} max={weeks.length - 1} value={index} aria-label="Week" aria-valuetext={said} onChange={event => setPicked(weeks[event.target.value])} onPointerMove={hover} onPointerLeave={event => { if (event.pointerType === 'mouse') setPicked(thisWeek); }} onPointerUp={event => { if (event.pointerType === 'mouse' && reachable) onOpen(first); }} onKeyDown={event => { if (event.key === 'Enter' && reachable) onOpen(first); }} />
      <button type="button" className="plan-map__open" disabled={!reachable} onClick={() => onOpen(first)}>{reachable ? `Open ${current ? 'this week' : `week ${index + 1}`}` : first < thisWeek ? 'This week has passed' : 'No sessions to open'}</button>
    </div>
    {phases.length > 0 && <ol className="plan-map__parts">{phases.map(phase => { const mine = tasks.filter(task => task.status !== 'skipped' && task.day >= phase.from && task.day <= phase.to), on = today >= phase.from && today <= phase.to, weeksIn = Math.max(1, Math.round((daysBetween(phase.from, phase.to) + 1) / 7));
      return <li key={phase.name} data-phase={phase.name} data-on={on || undefined}><button type="button" disabled={phase.to < today} onClick={() => onPhase(phase.name)}><strong>{PHASES[phase.name].title}</strong><span>{phase.to < today ? 'Finished' : `${on ? 'Now, until' : 'From'} ${shortDay(on ? phase.to : phase.from)}`}</span><span>{plural(weeksIn, 'week')}, {hours(Math.round(mine.reduce((sum, task) => sum + task.minutes, 0) / 60) * 60 || mine.reduce((sum, task) => sum + task.minutes, 0))}</span></button></li>; })}</ol>}
  </section>;
}

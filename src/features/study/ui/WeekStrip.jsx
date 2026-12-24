// Seven days of sessions. A block's height is its length, so a heavy day looks heavy.
import { shiftDay, weekStart } from '../../analytics/studyPerformance';
import { Check, ChevronLeft, ChevronRight } from '../../../components/ui/icons';
import { IconButton } from '../../../components/ui/controls';
import { hours, longDay, plural, shortDay, toneOf } from './bits';

export default function WeekStrip({ tasks, today, day, onDay, satDate, start = weekStart(day), onMove, canBack, canNext }) {
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
  const shown = tasks.filter(task => task.status !== 'skipped'), week = shown.filter(task => days.includes(task.day)), done = week.filter(task => task.status === 'done').length;
  return <div className="week"><div className="week__head"><p>{week.length ? <><strong>{done} of {week.length}</strong> sessions done, {hours(week.reduce((sum, task) => sum + task.minutes, 0))} in all</> : 'No sessions in this week'}</p>
    <div><IconButton icon={ChevronLeft} label="Earlier week" disabled={!canBack} onClick={() => onMove(-7)} /><IconButton icon={ChevronRight} label="Later week" disabled={!canNext} onClick={() => onMove(7)} /></div></div>
    <ol className="week__days">{days.map(item => { const list = shown.filter(task => task.day === item), minutes = list.reduce((sum, task) => sum + task.minutes, 0); return <li key={item}>
      <button type="button" aria-pressed={item === day} data-today={item === today || undefined} data-past={item < today || undefined} onClick={() => onDay(item)} aria-label={`${longDay(item)}: ${item === satDate ? 'your SAT' : list.length ? `${plural(list.length, 'session')}, ${minutes} minutes` : 'nothing planned'}`}>
        <span className="week__name">{shortDay(item, { weekday: 'short' })}<b>{Number(item.slice(8))}</b></span>
        <span className="week__blocks">{item === satDate ? <em>SAT</em> : list.map(task => <i key={task.id} data-state={task.status} data-tone={toneOf(task.objective?.section)} style={{ height: Math.max(20, Math.min(96, task.minutes * 1.6)) }}>{task.status === 'done' && <Check aria-hidden="true" />}</i>)}</span>
        <small>{item === satDate ? 'Test day' : minutes ? `${minutes} min` : item < today ? '' : 'Rest'}</small></button></li>; })}</ol>
  </div>;
}

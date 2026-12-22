import { useState } from 'react';
import { IconButton } from './controls';
import { ChevronLeft, ChevronRight } from './icons';
import './miniCalendar.css';

export const dayKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const toDate = key => { const [year, month, day] = key.split('-').map(Number); return new Date(year, month - 1, day, 12); };

/** A month to pick a day from. Arrow keys move by day and week. */
export default function MiniCalendar({ value, onChange, min, label = 'Choose a day' }) {
  const chosen = toDate(value), [month, setMonth] = useState(() => new Date(chosen.getFullYear(), chosen.getMonth(), 1, 12));
  const today = dayKey(new Date()), first = new Date(month); first.setDate(1 - month.getDay());
  const days = Array.from({ length: 42 }, (_, index) => { const date = new Date(first); date.setDate(first.getDate() + index); return date; });
  const weeks = days[35].getMonth() === month.getMonth() ? 6 : 5;
  const turn = by => setMonth(old => new Date(old.getFullYear(), old.getMonth() + by, 1, 12));
  const move = event => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!by) return;
    event.preventDefault();
    const next = toDate(event.target.dataset.day || value); next.setDate(next.getDate() + by);
    const key = dayKey(next);
    if (min && key < min) return;
    const grid = event.currentTarget;
    onChange(key); setMonth(new Date(next.getFullYear(), next.getMonth(), 1, 12));
    requestAnimationFrame(() => grid.querySelector(`[data-day="${key}"]`)?.focus());
  };
  const visible = days.slice(0, weeks * 7), focusable = visible.some(date => dayKey(date) === value) ? value : dayKey(visible.find(date => date.getMonth() === month.getMonth() && (!min || dayKey(date) >= min)) ?? visible[0]);
  return <div className="mini-cal" role="group" aria-label={label}>
    <header><strong aria-live="polite">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong><IconButton icon={ChevronLeft} label="Previous month" disabled={Boolean(min) && dayKey(new Date(month.getFullYear(), month.getMonth(), 0)) < min} onClick={() => turn(-1)} /><IconButton icon={ChevronRight} label="Next month" onClick={() => turn(1)} /></header>
    <div className="mini-cal__week" aria-hidden="true">{visible.slice(0, 7).map(date => <span key={date.getDay()}>{date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span>)}</div>
    <div className="mini-cal__days" onKeyDown={move}>{visible.map(date => { const key = dayKey(date); return <button type="button" key={key} data-day={key} data-outside={date.getMonth() !== month.getMonth() || undefined} aria-current={key === today ? 'date' : undefined} aria-pressed={key === value} tabIndex={key === focusable ? 0 : -1}
      disabled={Boolean(min) && key < min} aria-label={date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} onClick={() => { onChange(key); setMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12)); }}>{date.getDate()}</button>; })}</div>
  </div>;
}

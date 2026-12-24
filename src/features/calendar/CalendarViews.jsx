import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, CircleDashed } from '../../components/ui/icons';
import { EmptyState } from '../../components/ui/controls';
import { addCalendarDays, localDay, overlapsEvent, timedLayout } from './calendarModel';

export const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const shortTime = date => new Intl.DateTimeFormat(undefined, date.getMinutes() ? { hour: 'numeric', minute: '2-digit' } : { hour: 'numeric' }).format(date);
export const dateLabel = date => date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const DAYS = Array.from({ length: 7 }, (_, index) => new Date(2023, 0, 1 + index).toLocaleDateString(undefined, { weekday: 'short' }));
const hourLabel = hour => new Date(2023, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' });
const HOUR = 48, PILL = 27, CELL_HEAD = 40;

/** completed, progress, google or planned: the four looks an event can have. */
export const eventKind = item => item.source === 'google' ? 'google' : item.status === 'test' || item.task?.kind === 'practice_test' && item.status !== 'completed' ? 'test' : item.status === 'completed' ? 'completed' : ['in-progress', 'in_progress'].includes(item.status) ? 'progress' : 'planned';

export function EventPill({ item, onOpen, timed }) {
  const kind = eventKind(item);
  return <button type="button" className="event-pill" data-kind={kind} title={timed ? `${item.title}, ${timeFormat.format(new Date(item.start))}–${timeFormat.format(new Date(item.end))}` : item.title} onClick={event => { event.stopPropagation(); onOpen(item); }}>
    {kind === 'completed' && item.score == null ? <Check aria-hidden="true" /> : kind === 'progress' ? <CircleDashed aria-hidden="true" /> : kind === 'google' ? <i aria-hidden="true" /> : null}
    <span>{item.title}</span>{kind === 'completed' && item.score != null ? <small>{item.score}%</small> : !item.allDay && <small>{shortTime(new Date(item.start))}</small>}
    <span className="ps-sr">{{ completed: 'completed', progress: 'in progress', google: 'Google Calendar', planned: 'planned', test: 'planned' }[kind]}</span>
  </button>;
}

export function MonthGrid({ dates, month, today, selected, events, onSelect, onOpen, onNew }) {
  const grid = useRef(null);
  const weeks = dates.length / 7;
  const [room, setRoom] = useState(3);
  useLayoutEffect(() => {
    if (!grid.current) return undefined;
    const measure = () => setRoom(Math.max(1, Math.floor((grid.current.clientHeight / weeks - CELL_HEAD) / PILL)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid.current);
    return () => observer.disconnect();
  }, [weeks]);
  return <div className="month">
    <div className="month__weekdays" aria-hidden="true">{DAYS.map(day => <span key={day}>{day}</span>)}</div>
    <div className="month__grid" ref={grid} style={{ '--weeks': weeks }}>{dates.map(date => {
      const key = localDay(date), list = events.filter(item => overlapsEvent(item, key)), shown = list.length > room ? room - 1 : list.length;
      return <div key={key} className="month__day" data-outside={date.getMonth() !== month || undefined} data-selected={selected === key || undefined} onClick={() => onSelect(key)} onDoubleClick={() => onNew(key)}>
        <button type="button" id={`calendar-day-${key}`} className="month__number" aria-label={`${dateLabel(date)}, ${list.length} ${list.length === 1 ? 'event' : 'events'}`} aria-pressed={selected === key} aria-current={today === key ? 'date' : undefined}
          onKeyDown={event => {
            const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
            if (!step) return;
            event.preventDefault();
            document.getElementById(`calendar-day-${localDay(addCalendarDays(date, step))}`)?.focus();
          }}>{date.getDate()}</button>
        <div className="month__events">{list.slice(0, shown).map(item => <EventPill key={item.key} item={item} onOpen={event => { onSelect(key); onOpen(event); }} />)}
          {list.length > shown && <button type="button" className="month__more" onClick={() => onSelect(key)}>{list.length - shown} more</button>}</div>
        {list.length > 0 && <span className="month__dots" aria-hidden="true">{list.slice(0, 3).map(item => <i key={item.key} data-kind={eventKind(item)} />)}</span>}
      </div>;
    })}</div>
  </div>;
}

export function TimedSchedule({ dates, events, today, selected, onSelect, onOpen, onNew }) {
  const scroller = useRef(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(timer); }, []);
  useEffect(() => { scroller.current?.scrollTo({ top: Math.max(0, Math.min(new Date().getHours() - 2, 15)) * HOUR }); }, []);
  return <div className="schedule" ref={scroller} tabIndex={0} aria-label="Hourly schedule"><div className="schedule__grid" style={{ '--days': dates.length, '--hour': `${HOUR}px` }}>
    <div className="schedule__corner" />
    {dates.map(date => {
      const day = localDay(date), allDay = events.filter(event => event.allDay && overlapsEvent(event, day));
      return <div className="schedule__head" key={day}><button type="button" aria-pressed={selected === day} aria-current={today === day ? 'date' : undefined} onClick={() => onSelect(day)}>{date.toLocaleDateString(undefined, { weekday: 'short' })} <b>{date.getDate()}</b></button>
        {allDay.map(event => <EventPill key={event.key} item={event} onOpen={onOpen} />)}</div>;
    })}
    <div className="schedule__hours" aria-hidden="true">{Array.from({ length: 24 }, (_, hour) => <span key={hour}>{hour ? hourLabel(hour) : ''}</span>)}</div>
    {dates.map(date => {
      const day = localDay(date);
      return <div className="schedule__track" key={day}>
        {Array.from({ length: 24 }, (_, hour) => <button key={hour} type="button" className="schedule__slot" aria-label={`New event, ${dateLabel(date)}, ${hourLabel(hour)}`} onClick={() => onNew(day, hour)} />)}
        {timedLayout(events, day).map(({ event, column, columns, from, to }) => <div className="schedule__event" key={event.key} style={{ top: `${from / 14.4}%`, height: `${(to - from) / 14.4}%`, left: `${column / columns * 100}%`, width: `${100 / columns}%` }}><EventPill item={event} timed onOpen={onOpen} /></div>)}
        {day === localDay(now) && <span className="schedule__now" style={{ top: `${(now.getHours() * 60 + now.getMinutes()) / 14.4}%` }} />}
      </div>;
    })}
  </div></div>;
}

export function AgendaList({ dates, events, onOpen }) {
  if (!events.length) return <EmptyState title="Nothing in the next two weeks">Add an event to see it here.</EmptyState>;
  return <div className="agenda">{dates.map(date => {
    const key = localDay(date), list = events.filter(item => overlapsEvent(item, key));
    return list.length > 0 && <section key={key}><h2 className="ps-h3">{dateLabel(date)}</h2><ul className="day-list">{list.map(item => <EventRow key={item.key} item={item} onOpen={onOpen} />)}</ul></section>;
  })}</div>;
}

export const statusText = item => {
  if (item.source === 'google') return item.calendarName || 'Google Calendar';
  if (item.plan) return { completed: item.score == null ? 'Done' : `Done, ${item.score}%`, 'in-progress': 'Started', test: 'Test day' }[item.status] ?? 'Study plan';
  if (!item.quiz) return 'Planned';
  const kind = eventKind(item);
  return kind === 'completed' ? item.score == null ? 'Completed' : `Completed, ${item.score}%` : kind === 'progress' ? 'In progress' : item.quizId ? 'Planned' : 'Quiz unavailable';
};

export function EventRow({ item, onOpen, date, action }) {
  return <li className="day-row"><button type="button" onClick={() => onOpen(item)}><i data-kind={eventKind(item)} aria-hidden="true" />
    <span><strong>{item.title}</strong><small>{[date, item.allDay ? null : `${timeFormat.format(new Date(item.start))}–${timeFormat.format(new Date(item.end))}`, statusText(item)].filter(Boolean).join(', ')}</small></span></button>{action}</li>;
}

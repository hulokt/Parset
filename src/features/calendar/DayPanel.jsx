import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus } from '../../components/ui/icons';
import { routes } from '../../app/routes';
import { Button } from '../../components/ui/controls';
import { calendarDate, localDay } from './calendarModel';
import { dateLabel, eventKind, EventRow, statusText, timeFormat } from './CalendarViews';

function QuizAction({ item, onStartQuiz, onStartTask, starting, size }) {
  if (item.task && item.status !== 'completed') return item.task.kind === 'practice_test' ? size ? null : <Button as={Link} variant="primary" to={`${routes.plan}?day=${item.task.day}`}>Open in my plan</Button>
    : <Button size={size} variant={size ? 'secondary' : 'primary'} busy={starting === item.task.id} disabled={Boolean(starting) && starting !== item.task.id} onClick={() => onStartTask(item.task)}>{item.status === 'in-progress' ? 'Resume' : 'Start'}</Button>;
  if (!item.quizId) return null;
  if (item.status === 'completed') return <Button as={Link} size={size} to={routes.historyById(item.quizId)}>Results</Button>;
  const active = eventKind(item) === 'progress';
  return <Button size={size} variant={size ? 'secondary' : 'primary'} onClick={() => onStartQuiz({ ...item, status: active ? 'in-progress' : item.status })}>{active ? 'Resume' : 'Start'}</Button>;
}

export function EventDetail({ item, busy, canEdit, hasGoogleCopy, onBack, onEdit, onRemove, ...actions }) {
  const [confirming, setConfirming] = useState(false);
  return <section className="event-detail">
    <button type="button" className="ps-link" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />{dateLabel(new Date(item.start))}</button>
    <h2 className="ps-h2">{item.title}</h2>
    <p className="ps-body">{item.allDay ? 'All day' : `${timeFormat.format(new Date(item.start))}–${timeFormat.format(new Date(item.end))}`}<br />{statusText(item)}{item.totalQuestions ? `, ${item.totalQuestions} questions` : ''}</p>
    {!item.quiz && item.content && <p className="event-detail__text">{item.content}</p>}
    <div className="event-detail__actions"><QuizAction item={item} {...actions} />{item.task && item.task.kind !== 'practice_test' && <Button as={Link} to={`${routes.plan}?day=${item.task.day}`}>Open in my plan</Button>}
      {canEdit && <><Button onClick={onEdit}>Edit</Button><Button variant="ghost" onClick={() => setConfirming(true)}>Remove</Button></>}</div>
    {confirming && <div className="event-detail__confirm" role="group" aria-label="Confirm removal"><p>{item.source === 'google' ? 'Remove this event from Google Calendar?' : hasGoogleCopy ? 'Remove it from Parset only, or from Google Calendar too?' : 'Remove this event?'}</p>
      <div><Button size="sm" onClick={() => setConfirming(false)}>Cancel</Button><Button size="sm" variant="danger" busy={busy} onClick={() => onRemove(false)}>{hasGoogleCopy ? 'Parset only' : 'Remove'}</Button>
        {hasGoogleCopy && <Button size="sm" variant="danger" busy={busy} onClick={() => onRemove(true)}>Both</Button>}</div></div>}
  </section>;
}

export function DayAgenda({ day, today, events, upcoming, suggestions, onOpen, onNew, ...actions }) {
  const past = day < today;
  return <>
    <section className="day-agenda"><header><h2 className="ps-h2">{day === today ? 'Today' : calendarDate(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
      {events.length > 0 && !past && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => onNew(day)}>Add</Button>}</header>
      {events.length > 0 ? <ul className="day-list">{events.map(item => <EventRow key={item.key} item={item} onOpen={onOpen} action={<QuizAction size="sm" item={item} {...actions} />} />)}</ul>
        : past ? <p className="ps-body">No study recorded.</p> : <div className="plan"><p className="ps-body">{suggestions.length ? 'Nothing planned. These skills need the most work:' : 'Nothing planned.'}</p>
          {suggestions.map(item => <button type="button" key={item.skill} className="plan__option" onClick={() => onNew(day, 17, `${item.skill} practice`)}><span>{item.skill}<small>{item.accuracy}% so far</small></span><Plus aria-hidden="true" /></button>)}
          <Button size="sm" onClick={() => onNew(day)}>Plan a session</Button></div>}
    </section>
    {upcoming.length > 0 && <section className="day-upcoming"><h3 className="ps-h3">Coming up</h3><ul className="day-list">{upcoming.map(item => <EventRow key={item.key} item={item} date={localDay(item.start) === today ? 'Today' : dateLabel(item.start)} onOpen={onOpen} />)}</ul></section>}
  </>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Pencil } from '../components/ui/icons';
import { Button, IconButton, SegmentedControl } from '../components/ui/controls';
import { useAuth } from '../contexts/AuthContext';
import { groupRows, weakestSkills } from '../features/analytics/studyPerformance';
import { usePerformanceRows } from '../features/analytics/usePerformanceRows';
import { EventEditor, GoogleDialog } from '../features/calendar/CalendarDialogs';
import CalendarNotes from '../features/calendar/CalendarNotes';
import { AgendaList, dateLabel, eventKind, MonthGrid, TimedSchedule } from '../features/calendar/CalendarViews';
import { DayAgenda, EventDetail } from '../features/calendar/DayPanel';
import { addCalendarDays, calendarDate, calendarRange, expandLocalEvent, localDay, overlapsEvent } from '../features/calendar/calendarModel';
import { finishGoogleCalendar, forgetGoogleCalendar, googleCalendar } from '../features/calendar/googleCalendar';
import { describeQuiz, getQuizTitle } from '../features/quiz/quizDisplay';
import useStudy from '../features/study/useStudy';
import { WatchLink } from '../features/tutorials/Watch';
import '../styles/pages/calendar.css';

const VIEWS = ['month', 'week', 'day', 'agenda'];
const VIEW_KEY = 'parset-calendar-view';
const pad = value => String(value).padStart(2, '0');
const inputTime = date => pad(date.getHours()) + ':' + pad(date.getMinutes());
const shortDate = date => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const spanLabel = (from, to) => shortDate(from) + ' to ' + (from.getMonth() === to.getMonth() ? to.getDate() : shortDate(to));
const isQuizEvent = event => ['planned', 'quiz'].includes(event.type);
const scoreOf = quiz => quiz?.status === 'completed' && quiz.score != null ? Math.round(Number(quiz.score)) : null;

export default function CalendarPage({ onStartQuiz, onStartSession, onResumeQuiz, calendarEvents = [], upsertCalendarEvent, deleteCalendarEvent, allQuizzes = [], completedQuizzes = [], inProgressQuizzes = [] }) {
  const [query, setQuery] = useSearchParams();
  const requestedDay = query.get('day');
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDay ?? '') && Number.isFinite(+calendarDate(requestedDay)) ? calendarDate(requestedDay) : new Date();
  const [anchor, setAnchor] = useState(initialDate);
  const [selected, setSelected] = useState(() => localDay(initialDate));
  const noteDrafts = useRef(new Map());
  const { user } = useAuth();
  const { rows: performanceRows } = usePerformanceRows(user?.id);
  const study = useStudy({ onStartQuiz: onStartSession, onResumeQuiz }), { plan, tasks, preferences } = study, planned = plan?.status === 'active' ? tasks : null;
  const suggestions = useMemo(() => weakestSkills(performanceRows), [performanceRows]);
  const rowsByQuiz = useMemo(() => groupRows(performanceRows, row => String(row.quiz_id)), [performanceRows]);
  const [showSources, setShowSources] = useState({ parset: true, google: true });
  const [view, setView] = useState(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY) ?? localStorage.getItem('pesco-calendar-view');
      return VIEWS.includes(saved) ? saved : 'month';
    } catch { return 'month'; }
  });
  const [detail, setDetail] = useState(null);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [googleOpen, setGoogleOpen] = useState(false);
  const [google, setGoogle] = useState(null);
  const [calendars, setCalendars] = useState([]);
  const [googleEvents, setGoogleEvents] = useState([]);
  const [lastSync, setLastSync] = useState(null);
  const [revision, setRevision] = useState(0);
  const [availability, setAvailability] = useState('');
  const visible = useMemo(() => calendarRange(anchor, view), [anchor, view]);
  const dates = useMemo(() => Array.from({ length: visible.days }, (_, index) => addCalendarDays(visible.start, index)), [visible]);
  const visibleEnd = useMemo(() => addCalendarDays(visible.start, visible.days), [visible]);
  const today = localDay(new Date());
  const loadedEvents = Array.isArray(calendarEvents) ? calendarEvents : [];

  useEffect(() => {
    let current = true;
    googleCalendar('status').then(value => { if (current) setGoogle(value); })
      .catch(() => { if (current) setGoogle({ configured: false, connected: false, unavailable: true }); });
    return () => { current = false; };
  }, [revision]);
  useEffect(() => {
    const finishing = finishGoogleCalendar();
    if (!finishing) return;
    setGoogleOpen(true); setMessage('Connecting Google Calendar');
    finishing.then(() => { setRevision(value => value + 1); setMessage('Google Calendar is connected.'); })
      .catch(error => setMessage(error.message));
  }, []);
  useEffect(() => {
    const result = query.get('googleCalendar');
    if (!result) return;
    setGoogleOpen(true);
    setMessage(result === 'denied' ? 'The connection was cancelled.' : 'Google Calendar could not be connected. Try again.');
    setQuery(prev => { prev.delete('googleCalendar'); return prev; }, { replace: true });
  }, [query, setQuery]);
  useEffect(() => {
    if (!google?.connected) { setCalendars([]); setGoogleEvents([]); return; }
    let current = true;
    Promise.allSettled([
      googleCalendar('list'),
      googleCalendar('events', { start: visible.start.toISOString(), end: visibleEnd.toISOString() }),
    ]).then(([list, events]) => {
      if (!current) return;
      if (list.status === 'fulfilled') setCalendars(list.value.calendars || []);
      if (events.status === 'fulfilled') {
        setGoogleEvents(events.value.events || []);
        setLastSync(new Date());
        if (events.value.incomplete) setMessage('Some Google calendars could not be loaded.');
      } else { setGoogleEvents([]); setMessage(events.reason.message); }
    });
    return () => { current = false; };
  }, [google, visible, visibleEnd]);

  const savedEvents = useMemo(() => {
    const titleOf = quiz => describeQuiz(quiz, rowsByQuiz.get(String(quiz.relationalId ?? quiz.id)) ?? []).title;
    const byId = new Map();
    for (const quiz of allQuizzes ?? []) {
      const legacy = String(quiz.id);
      byId.set(legacy, byId.has(legacy) ? null : quiz);
      if (quiz.relationalId && String(quiz.relationalId) !== legacy) byId.set(String(quiz.relationalId), quiz);
    }
    // The study plan is read straight from the plan, so it is always complete and up to date.
    const linked = new Set(), clock = {}, taskIds = new Set(tasks.map(task => String(task.id)));
    const sessions = (planned ?? []).filter(task => !['skipped', 'missed'].includes(task.status)).map(task => {
      const quiz = task.session_key ? byId.get(String(task.session_key)) : null, day = calendarDate(task.day), timed = Boolean(preferences?.start_time);
      if (task.session_key) linked.add(String(task.session_key));
      const start = timed ? clock[task.day] ?? new Date(`${task.day}T${preferences.start_time}`) : day, end = timed ? new Date(+start + task.minutes * 60000) : addCalendarDays(day, 1);
      clock[task.day] = end;
      return { key: `plan:${task.id}`, source: 'parset', synthetic: true, plan: true, task, title: task.title, content: task.reason, totalQuestions: task.questions, start, end, allDay: !timed,
        quizId: task.status === 'done' ? quiz?.id : undefined, score: task.status === 'done' ? scoreOf(quiz) : null, status: { done: 'completed', in_progress: 'in-progress' }[task.status] ?? 'planned' };
    });
    if (planned && preferences?.sat_date) { const day = calendarDate(preferences.sat_date); sessions.unshift({ key: 'plan:test-day', source: 'parset', synthetic: true, plan: true, title: 'SAT', content: 'Test day. Bring your device, charger, admission ticket and photo ID.', start: day, end: addCalendarDays(day, 1), allDay: true, status: 'test' }); }
    // Copies of sessions made before the calendar showed the plan itself.
    const saved = loadedEvents.filter(event => event.type !== 'notes' && !taskIds.has(String(event.id))).map(event => {
      const quiz = isQuizEvent(event);
      const allDay = event.allDay || (!event.endAt && (quiz || Boolean(event.date)));
      const start = allDay ? calendarDate(event.date || localDay(new Date(event.startAt))) : new Date(event.startAt || event.date);
      const end = event.endAt ? new Date(event.endAt) : allDay ? addCalendarDays(start, 1) : new Date(+start + 3600000);
      const linkedQuiz = quiz && (byId.get(String(event.linkedQuizId)) ?? byId.get(String(event.quizId)) ?? byId.get(String(event.legacyQuizId)));
      const identity = linkedQuiz?.id ?? event.quizId;
      if (identity != null) linked.add(String(identity));
      const metadata = linkedQuiz ?? event;
      const linkedTitle = getQuizTitle({ ...metadata, title: metadata.quizTitle }, 'Quiz');
      const title = quiz ? (linkedQuiz ? titleOf(linkedQuiz) : identity ? linkedTitle : getQuizTitle({ title: event.title }, 'Unavailable quiz')) : event.title;
      return { ...event, quizId: identity, linkedQuizId: event.linkedQuizId ?? linkedQuiz?.relationalId,
        totalQuestions: metadata.totalQuestions, status: metadata.status === 'in_progress' ? 'in-progress' : metadata.status, quizNumber: metadata.quizNumber,
        score: scoreOf(linkedQuiz), key: 'local:' + event.id, source: 'parset', title, start, end, allDay, quiz };
    });
    for (const quiz of [...(completedQuizzes ?? []), ...(inProgressQuizzes ?? [])]) {
      if (linked.has(String(quiz.id))) continue;
      const completed = quiz.status === 'completed';
      const timestamp = completed ? quiz.endTime ?? quiz.date : quiz.startTime ?? quiz.date;
      if (!timestamp || !Number.isFinite(new Date(timestamp).valueOf())) continue;
      const start = calendarDate(localDay(new Date(timestamp)));
      saved.push({ key: 'activity:' + quiz.id, source: 'parset', synthetic: true, title: titleOf(quiz), score: scoreOf(quiz),
        start, end: addCalendarDays(start, 1), allDay: true, quiz: true, quizId: quiz.id, quizNumber: quiz.quizNumber,
        status: completed ? 'completed' : 'in-progress', totalQuestions: quiz.totalQuestions });
    }
    return [...sessions, ...saved];
  }, [calendarEvents, allQuizzes, completedQuizzes, inProgressQuizzes, rowsByQuiz, tasks, planned, preferences]); // eslint-disable-line react-hooks/exhaustive-deps
  const events = useMemo(() => {
    const saved = savedEvents;
    const mirrored = new Set(saved.map(event => event.relationalId).filter(Boolean));
    const combined = saved.flatMap(event => expandLocalEvent(event, visible.start, visibleEnd));
    for (const event of googleEvents) {
      if (event.localId && mirrored.has(event.localId)) continue;
      if (!event.start || !event.end) continue;
      combined.push({ ...event, key: 'google:' + event.calendarId + ':' + event.id, source: 'google',
        start: event.allDay ? calendarDate(event.start) : new Date(event.start),
        end: event.allDay ? calendarDate(event.end) : new Date(event.end) });
    }
    return combined.sort((a, b) => +new Date(a.start) - +new Date(b.start));
  }, [savedEvents, googleEvents, visible, visibleEnd]);
  const visibleEvents = events.filter(event => showSources[event.source]);
  const dayEvents = visibleEvents.filter(event => overlapsEvent(event, selected));
  const upcoming = useMemo(() => {
    const now = new Date(), until = addCalendarDays(now, 60);
    return savedEvents.filter(event => ['planned', 'test'].includes(eventKind(event))).flatMap(event => expandLocalEvent(event, now, until)).sort((a, b) => a.start - b.start);
  }, [savedEvents]);
  const dateTitle = view === 'month' ? anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : view === 'day' ? dateLabel(anchor) : spanLabel(dates[0], dates.at(-1));
  const todayNow = () => { setAnchor(new Date()); setSelected(today); setDetail(null); };
  const selectDay = day => { setSelected(day); setDetail(null); if (view === 'day') setAnchor(calendarDate(day)); };
  const move = step => {
    if (view === 'month') {
      const next = new Date(anchor.getFullYear(), anchor.getMonth() + step, 1);
      setAnchor(next); setSelected(localDay(next));
    } else {
      const next = addCalendarDays(anchor, step * (view === 'week' ? 7 : view === 'agenda' ? 14 : 1));
      setAnchor(next); setSelected(localDay(next));
    }
    setDetail(null);
  };
  const openDetail = item => { setDetail(item); };
  const newEvent = (day = selected, hour = 17, title = '') => {
    setMessage(''); setAvailability('');
    setEditor({ id: crypto.randomUUID(), title, description: '', day, endDay: day,
      start: pad(hour) + ':00', end: pad((hour + 1) % 24) + ':00', allDay: false, recurrence: '', destination: 'parset',
      calendarId: google?.preferences?.destination || '', event: null, ...(hour === 23 ? { endDay: localDay(addCalendarDays(calendarDate(day), 1)) } : {}) });
  };
  const editEvent = event => {
    const day = localDay(new Date(event.start));
    const endDay = event.allDay ? localDay(addCalendarDays(new Date(event.end), -1)) : localDay(new Date(event.end));
    setMessage(''); setAvailability('');
    setEditor({ id: event.id, title: event.title, description: event.content || '', day, endDay, start: inputTime(new Date(event.start)),
      end: inputTime(new Date(event.end)), allDay: event.allDay, recurrence: event.recurrence ?? '',
      destination: event.source === 'google' ? 'google' : 'parset', calendarId: event.calendarId || google?.preferences?.destination || '', event });
  };
  const editorBounds = editor && {
    start: new Date(editor.day + 'T' + (editor.allDay ? '00:00' : editor.start)),
    end: editor.allDay ? addCalendarDays(calendarDate(editor.endDay), 1) : new Date(editor.endDay + 'T' + editor.end),
  };
  const conflicts = editorBounds ? events.filter(event => event.id !== editor.id && !((event.quiz || event.plan) && event.allDay) && new Date(event.start) < editorBounds.end && new Date(event.end) > editorBounds.start) : [];
  const patch = changes => { setEditor(old => ({ ...old, ...changes })); setAvailability(''); };
  const saveEvent = async event => {
    event.preventDefault();
    if (!editorBounds || !Number.isFinite(+editorBounds.start) || !Number.isFinite(+editorBounds.end) || editorBounds.end <= editorBounds.start) {
      setMessage('Choose an end time after the start.'); return;
    }
    if (editor.destination !== 'parset' && !editor.calendarId) { setMessage('Choose a Google calendar.'); return; }
    setBusy(true); setMessage('');
    const shared = { title: editor.title.trim(), description: editor.description, allDay: editor.allDay,
      start: editor.allDay ? editor.day : editorBounds.start.toISOString(), end: editor.allDay ? localDay(editorBounds.end) : editorBounds.end.toISOString(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, recurrence: editor.recurrence };
    try {
      let localId;
      const linkedGoogle = google?.links?.find(item => item.event_id === editor.event?.relationalId);
      if (linkedGoogle && editor.syncExisting) {
        await googleCalendar('update', { localId: linkedGoogle.event_id, calendarId: linkedGoogle.calendar_id, event: shared });
      }
      if (editor.destination !== 'google') {
        localId = await upsertCalendarEvent({
          ...editor.event, id: editor.id, type: editor.event?.type || 'custom', status: editor.event?.status,
          title: shared.title, content: editor.description, date: editor.day,
          startAt: editorBounds.start.toISOString(), endAt: editorBounds.end.toISOString(), allDay: editor.allDay, recurrence: editor.recurrence,
        });
      }
      if (editor.destination !== 'parset') {
        try {
          await googleCalendar(editor.event?.source === 'google' ? 'update' : 'create', {
            localId, calendarId: editor.calendarId, requestId: editor.id, eventId: editor.event?.id, etag: editor.event?.etag, event: shared,
          });
        } catch (cause) {
          if (localId) throw new Error('Saved in Parset. Google sync did not finish. ' + cause.message);
          throw cause;
        }
      }
      setSelected(editor.day); setEditor(null); setDetail(null); setRevision(value => value + 1);
      setMessage('Event saved.');
    } catch (cause) { setMessage(cause.message || 'The event could not be saved.'); }
    finally { setBusy(false); }
  };
  const askGoogle = async (action, data) => {
    setBusy(true); setMessage('');
    try {
      const result = await googleCalendar(action, data);
      if (result.authorizationUrl) window.location.assign(result.authorizationUrl);
      else setRevision(value => value + 1);
    } catch (cause) { setMessage(cause.message); }
    finally { setBusy(false); }
  };
  const removeEvent = async (removeGoogle = false) => {
    setBusy(true);
    try {
      if (detail.source === 'google') await googleCalendar('delete', { eventId: detail.id, calendarId: detail.calendarId, etag: detail.etag, confirm: true });
      else {
        if (removeGoogle) await googleCalendar('delete', { localId: detail.relationalId, confirm: true });
        await deleteCalendarEvent(detail.id);
      }
      setDetail(null); setRevision(value => value + 1); setMessage('Event removed.');
    } catch (cause) { setMessage(cause.message); }
    finally { setBusy(false); }
  };
  const canEdit = detail && (detail.source === 'google' ? detail.writable : !detail.synthetic && (!detail.quiz || detail.status === 'planned'));
  const googleWritable = calendars.filter(calendar => calendar.accessRole === 'owner');
  const findSlot = () => {
    const length = Math.max(30 * 60000, +editorBounds.end - +editorBounds.start);
    let next = new Date(editorBounds.start);
    for (let i = 0; i < 96; i++) {
      next = new Date(+next + 30 * 60000);
      const end = new Date(+next + length);
      if (next.getHours() < 8 || end.getHours() >= 22 || events.some(item => !((item.quiz || item.plan) && item.allDay) && new Date(item.start) < end && new Date(item.end) > next)) continue;
      patch({ day: localDay(next), endDay: localDay(end), start: inputTime(next), end: inputTime(end) });
      setAvailability('Moved to the next free time. Check it before you save.');
      return;
    }
    setAvailability('No free time was found in the next 48 hours.');
  };

  const chooseView = value => { setView(value); setAnchor(calendarDate(selected)); try { localStorage.setItem(VIEW_KEY, value); } catch { /* optional */ } };
  const startTask = task => { setMessage(''); study.start(task).catch(cause => setMessage(cause.message || 'This session could not start. Try again.')); };
  const googleState = !google ? 'checking' : google.connected ? 'on' : 'off';

  return <div className="ps-page calendar">
    <header className="calendar__bar">
      <div className="watch-title"><h1 className="ps-title"><span className="ps-sr">Calendar, </span>{dateTitle}</h1><WatchLink id="planning-sessions" /></div>
      <div className="calendar__move"><IconButton bordered icon={ChevronLeft} label="Previous" onClick={() => move(-1)} /><IconButton bordered icon={ChevronRight} label="Next" onClick={() => move(1)} /><Button onClick={todayNow}>Today</Button></div>
      <button type="button" className="calendar__google" data-state={googleState} onClick={() => { setGoogleOpen(true); setMessage(''); }}><i aria-hidden="true" />Google Calendar<span className="ps-sr">{{ checking: ', checking', on: ', connected', off: ', not connected' }[googleState]}</span></button>
      <SegmentedControl label="Calendar view" value={view} onChange={chooseView} options={VIEWS.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} />
      <Button variant="primary" icon={Pencil} onClick={() => newEvent()}>New event</Button>
    </header>
    {message && !editor && !googleOpen && <p className="ps-notice calendar__message" role="status">{message}</p>}
    <div className="calendar__body">
      <div className="calendar__main">
        {view === 'month' ? <MonthGrid dates={dates} month={anchor.getMonth()} today={today} selected={selected} events={visibleEvents} onSelect={selectDay} onOpen={openDetail} onNew={newEvent} />
          : view === 'agenda' ? <AgendaList dates={dates} events={visibleEvents} onOpen={openDetail} />
            : <TimedSchedule key={view} dates={dates} events={visibleEvents} today={today} selected={selected} onSelect={selectDay} onOpen={openDetail} onNew={newEvent} />}
      </div>
      <aside className="calendar__panel" aria-label="Selected day">
        <div className="calendar__day" key={`day-${detail ? detail.key : selected}`} tabIndex={-1}>{detail ? <EventDetail key={detail.key} item={detail} busy={busy} canEdit={canEdit} hasGoogleCopy={Boolean(google?.canWrite && google.links?.some(item => item.event_id === detail.relationalId))}
          onBack={() => setDetail(null)} onEdit={() => editEvent(detail)} onRemove={removeEvent} onStartQuiz={onStartQuiz} onStartTask={startTask} starting={study.starting} />
          : <DayAgenda day={selected} today={today} events={dayEvents} suggestions={suggestions} upcoming={upcoming.filter(event => !overlapsEvent(event, selected)).slice(0, 4)} onOpen={openDetail} onNew={newEvent} onStartQuiz={onStartQuiz} onStartTask={startTask} starting={study.starting} />}</div>
        <CalendarNotes key={selected} day={selected} events={loadedEvents} save={upsertCalendarEvent} drafts={noteDrafts} />
      </aside>
    </div>
    {editor && <EventEditor editor={editor} patch={patch} google={google} writable={googleWritable} conflicts={conflicts} availability={availability} message={message} busy={busy} onFindSlot={findSlot} onSave={saveEvent} onClose={() => { setEditor(null); setMessage(''); }} />}
    {googleOpen && <GoogleDialog google={google} calendars={calendars} writable={googleWritable} lastSync={lastSync} busy={busy} message={message} sources={showSources} onSources={value => { setShowSources(value); setDetail(null); }} onAsk={askGoogle} onRefresh={() => { forgetGoogleCalendar(); setRevision(value => value + 1); }} onClose={() => { setGoogleOpen(false); setMessage(''); }} />}
  </div>;
}

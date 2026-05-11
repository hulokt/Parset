import React, { useState, useEffect, useMemo, useRef } from 'react';
import { CheckCircle, Calendar as CalendarIcon, Trash2, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useUndo } from '../contexts/UndoContext';
import RichNotesEditor from '../components/ui/RichNotesEditor';
import ModernQuizCard from '../components/ui/ModernQuizCard';
import { motion, AnimatePresence } from 'framer-motion';
import { sanitizeHtml } from '../lib/sanitizeHtml';

// Suppress verbose calendar debug logging in production
const dbg = () => {};

/** Cheap dirty-check for calendar merge (avoids JSON.stringify on large payloads). */
function calendarEventsFingerprint(events) {
  if (!Array.isArray(events)) return '';
  return events
    .map((e) => {
      const id = e?.id != null ? String(e.id) : '';
      const t = `${e?.type ?? ''}`;
      const st = `${e?.status ?? ''}`;
      const qid = e?.quizId != null ? String(e.quizId) : '';
      const d = `${e?.date ?? ''}`;
      const lu = `${e?.lastUpdated ?? ''}`;
      if (t === 'notes') {
        const c = typeof e?.content === 'string' ? e.content : '';
        return `notes|${id}|${d}|${c.length}|${lu}`;
      }
      return `evt|${id}|${t}|${st}|${qid}|${d}|${lu}`;
    })
    .join('\n');
}

const CalendarPage = ({
  onStartQuiz,
  calendarEvents,
  upsertCalendarEvents,
  upsertCalendarEvent,
  quizManager,
  completedQuizzes,
  inProgressQuizzes,
  allQuizzesLoading,
}) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success');
  const [notes, setNotes] = useState('');
  const notesDirtyRef = useRef(false);
  const notesSaveTimeoutRef = useRef(null);
  const notesSaveTokenRef = useRef(0);
  const [hoveredDate, setHoveredDate] = useState(null);
  const { isDarkMode } = useDarkMode();
  
  // Data is provided by the app shell so switching pages doesn't refetch.

  // Helper functions for date handling
  const getTodayString = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const toLocalDateString = (date) => {
    if (typeof date === 'string') return date;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const today = getTodayString();

  // Notes handling functions
  const getNotesForDate = (dateStr) => {
    if (!calendarEvents || !Array.isArray(calendarEvents)) return '';
    const notesEvent = calendarEvents.find(event => 
      event.type === 'notes' && event.date === dateStr
    );
    return notesEvent ? notesEvent.content : '';
  };

  const saveNotesForDate = async (dateStr, content) => {
    const token = ++notesSaveTokenRef.current;
    try {
      const existingEvents = calendarEvents || [];
      const existingNotesIndex = existingEvents.findIndex(event => 
        event.type === 'notes' && event.date === dateStr
      );

      let notesEvent;
      if (existingNotesIndex >= 0) {
        notesEvent = {
          ...existingEvents[existingNotesIndex],
          content,
          lastUpdated: new Date().toISOString()
        };
      } else {
        notesEvent = {
          id: Date.now(),
          type: 'notes',
          date: dateStr,
          content,
          title: 'Daily Notes',
          status: 'notes',
          createdAt: new Date().toISOString(),
          lastUpdated: new Date().toISOString()
        };
      }

      // (debug logs removed)

      if (typeof upsertCalendarEvent === 'function') {
        await upsertCalendarEvent(notesEvent);
      } else {
        // Fallback to legacy full-array path (should be avoided if possible)
        await mergeAndSaveCalendarEvents(
          existingNotesIndex >= 0
            ? [...existingEvents.slice(0, existingNotesIndex), notesEvent, ...existingEvents.slice(existingNotesIndex + 1)]
            : [...existingEvents, notesEvent]
        );
      }
      if (token === notesSaveTokenRef.current) {
        notesDirtyRef.current = false;
      }
    } catch (error) {
      setToastMessage('Failed to save notes');
      setToastType('error');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 5000);
    }
  };

  // Load notes when date changes
  useEffect(() => {
    const dateStr = toLocalDateString(selectedDate);
    if (notesDirtyRef.current) return;
    const currentNotes = getNotesForDate(dateStr);
    setNotes(currentNotes);
  }, [selectedDate, calendarEvents]);

  useEffect(() => {
    return () => {
      if (notesSaveTimeoutRef.current) clearTimeout(notesSaveTimeoutRef.current);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() - 1);
        setSelectedDate(newDate);
        if (newDate.getMonth() !== currentMonth.getMonth()) {
          setCurrentMonth(new Date(newDate));
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() + 1);
        setSelectedDate(newDate);
        if (newDate.getMonth() !== currentMonth.getMonth()) {
          setCurrentMonth(new Date(newDate));
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() - 7);
        setSelectedDate(newDate);
        if (newDate.getMonth() !== currentMonth.getMonth()) {
          setCurrentMonth(new Date(newDate));
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() + 7);
        setSelectedDate(newDate);
        if (newDate.getMonth() !== currentMonth.getMonth()) {
          setCurrentMonth(new Date(newDate));
        }
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setSelectedDate(new Date());
        setCurrentMonth(new Date());
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [selectedDate, currentMonth]);

  // Combine calendar events with quiz manager data
  const getAllEventsForDate = (dateStr) => {
    const eventMap = new Map();
    
    const addEventToMap = (event, priority) => {
      const key = event.quizId ? `quiz-${event.quizId}` : `event-${event.id}`;
      if (!eventMap.has(key) || priority > eventMap.get(key).priority) {
        eventMap.set(key, { ...event, priority });
      }
    };
    
    if (Array.isArray(calendarEvents)) {
      const calendarEventsForDate = calendarEvents.filter(event => event.date === dateStr);
      calendarEventsForDate.forEach(event => addEventToMap(event, 1));
    }
    
    if (inProgressQuizzes && Array.isArray(inProgressQuizzes)) {
      const inProgressQuizzesForDate = inProgressQuizzes.filter(quiz => {
        const quizDate = quiz.date || quiz.lastUpdated;
        if (!quizDate) return false;
        const quizDateStr = toLocalDateString(new Date(quizDate));
        return quizDateStr === dateStr;
      });
      
      inProgressQuizzesForDate.forEach(quiz => {
        const event = {
          id: `inprogress-${quiz.id}`,
          title: `Quiz #${quiz.quizNumber || 'Unknown'}`,
          date: dateStr,
          type: 'quiz',
          status: 'in-progress',
          quizId: quiz.id,
          questions: quiz.questions || [],
          metadata: quiz
        };
        addEventToMap(event, 2);
      });
    }
    
    if (completedQuizzes && Array.isArray(completedQuizzes)) {
      const completedQuizzesForDate = completedQuizzes.filter(quiz => {
        const quizDate = quiz.date || quiz.lastUpdated;
        if (!quizDate) return false;
        const quizDateStr = toLocalDateString(new Date(quizDate));
        return quizDateStr === dateStr;
      });
      
      completedQuizzesForDate.forEach(quiz => {
        const event = {
          id: `completed-${quiz.id}`,
          title: `Quiz #${quiz.quizNumber || 'Unknown'}`,
          date: dateStr,
          type: 'quiz',
          status: 'completed',
          quizId: quiz.id,
          score: quiz.score,
          timeSpent: quiz.timeSpent,
          questions: quiz.questions || [],
          metadata: quiz
        };
        addEventToMap(event, 3);
      });
    }

    const uniqueEvents = Array.from(eventMap.values())
      .sort((a, b) => b.priority - a.priority)
      .map(({ priority, ...event }) => event)
      .filter(event => event.type !== 'notes');

    // Calendar DB rows omit `questions`; relational list rows often use `totalQuestions` only (lazy detail).
    return uniqueEvents.map((event) => {
      const isQuiz =
        event.type === 'quiz' || event.type === 'planned' || event.status === 'completed' || event.status === 'in-progress';
      if (!isQuiz || !quizManager || !event.quizId) return event;
      const quiz = quizManager.findQuizById(event.quizId);
      if (!quiz) return event;
      const fromEvent = Array.isArray(event.questions) ? event.questions.length : 0;
      const fromQuiz = Array.isArray(quiz.questions) ? quiz.questions.length : 0;
      const fromMeta =
        typeof event.metadata?.totalQuestions === 'number' && event.metadata.totalQuestions > 0
          ? event.metadata.totalQuestions
          : null;
      const resolvedTotal =
        (typeof quiz.totalQuestions === 'number' && quiz.totalQuestions > 0 ? quiz.totalQuestions : null) ??
        (fromEvent > 0 ? fromEvent : null) ??
        (fromQuiz > 0 ? fromQuiz : null) ??
        (typeof event.totalQuestions === 'number' && event.totalQuestions > 0 ? event.totalQuestions : null) ??
        fromMeta;
      return {
        ...event,
        questions: fromEvent > 0 ? event.questions : quiz.questions || [],
        ...(resolvedTotal != null ? { totalQuestions: resolvedTotal } : {}),
        score: event.score !== undefined && event.score !== null ? event.score : quiz.score,
        quizNumber: event.quizNumber ?? quiz.quizNumber,
      };
    });
  };

  // Calendar generation
  const calendarData = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDay = firstDay.getDay();
    
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    
    const days = [];
    
    // Previous month days
    for (let i = startingDay - 1; i >= 0; i--) {
      const day = prevMonthLastDay - i;
      const date = new Date(year, month - 1, day);
      days.push({ date, isCurrentMonth: false, isPrevMonth: true });
    }
    
    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      days.push({ date, isCurrentMonth: true });
    }
    
    // Next month days
    const remainingDays = 42 - days.length;
    for (let day = 1; day <= remainingDays; day++) {
      const date = new Date(year, month + 1, day);
      days.push({ date, isCurrentMonth: false, isNextMonth: true });
    }
    
    return days;
  }, [currentMonth]);

  const selectedDateEvents = getAllEventsForDate(toLocalDateString(selectedDate));

  const navigateMonth = (direction) => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + direction);
    setCurrentMonth(newMonth);
  };

  const goToToday = () => {
    setSelectedDate(new Date());
    setCurrentMonth(new Date());
  };

  const handleDayClick = (dayData) => {
    setSelectedDate(dayData.date);
    if (!dayData.isCurrentMonth) {
      setCurrentMonth(new Date(dayData.date));
    }
  };

  const { addUndoAction } = useUndo();

  const handleStartQuiz = async (quiz) => {
    if (!quiz) return;

    if (quiz.status === 'planned') {
      const updatedEvents = (calendarEvents || []).map(ev =>
        ev.id === quiz.id ? { ...ev, status: 'in-progress' } : ev
      );
      mergeAndSaveCalendarEvents(updatedEvents);
    }

    if (onStartQuiz) {
      onStartQuiz(quiz);
    }
  };

  const handleDeleteEvent = async (event) => {
    try {
      const eventId = String(event.id || '');
      
      if (eventId.startsWith('completed-') || eventId.startsWith('inprogress-')) {
        if (!quizManager || !event.quizId) {
          throw new Error('QuizManager or quizId not available');
        }
        
        const deleteResult = await quizManager.deleteQuiz(event.quizId);
        if (!deleteResult) {
          throw new Error('Failed to delete from QuizManager');
        }
        
        const updatedEvents = (calendarEvents || []).filter(e => e.quizId !== event.quizId);
        if (updatedEvents.length !== (calendarEvents || []).length) {
          await mergeAndSaveCalendarEvents(updatedEvents);
        }
        
        setToastMessage('Quiz deleted successfully');
      } else if (event.type === 'custom') {
        const updatedEvents = (calendarEvents || []).filter(e => e.id !== event.id);
        await mergeAndSaveCalendarEvents(updatedEvents);
        setToastMessage('Event deleted successfully');
      } else {
        if (quizManager && event.quizId) {
          await quizManager.deleteQuiz(event.quizId);
        }
        
        const updatedEvents = (calendarEvents || []).filter(e => e.id !== event.id);
        await mergeAndSaveCalendarEvents(updatedEvents);
        setToastMessage('Quiz deleted successfully');
      }
      
      setToastType('success');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (error) {
      setToastMessage(`Failed to delete: ${error.message}`);
      setToastType('error');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 5000);
    }
  };

  const getEventQuizNumber = (evt) => {
    if (evt.metadata && typeof evt.metadata.quizNumber === 'number') return evt.metadata.quizNumber;
    if (typeof evt.quizNumber === 'number') return evt.quizNumber;
    const match = typeof evt.title === 'string' ? evt.title.match(/#(\d+)/) : null;
    return match ? parseInt(match[1], 10) : 0;
  };

  const groupedEvents = {
    quizzes: selectedDateEvents
      .filter(event => event.type === 'quiz' || event.type === 'planned')
      .sort((a, b) => getEventQuizNumber(a) - getEventQuizNumber(b)),
    custom: selectedDateEvents.filter(event => event.type === 'custom')
  };

  const getEventStatusText = (event) => {
    if (event.type === 'quiz' || event.type === 'planned') {
      switch (event.status) {
        case 'completed': return 'Completed';
        case 'in-progress': return 'In Progress';
        default: return 'Planned';
      }
    }
    return 'Custom Event';
  };

  // Cleanup effect
  useEffect(() => {
    if (!calendarEvents || !quizManager || allQuizzesLoading) return;

    const eventsArr = Array.isArray(calendarEvents) ? calendarEvents : [];
    const allQuizzes = quizManager.getAllQuizzes() || [];
    
    const patchedEvents = eventsArr.map(evt => {
      if ((evt.type === 'planned' || evt.type === 'quiz') && !evt.quizId) {
        const potentialMatch = allQuizzes.find(q => 
          q.id == evt.id || (q.metadata && q.metadata.calendarEventId === evt.id)
        );
        if (potentialMatch) {
          return { ...evt, quizId: potentialMatch.id };
        }
      }
      return evt;
    });

    const cleanedEvents = patchedEvents.filter(evt => {
      if (evt.type === 'custom' || evt.type === 'notes') return true;
      if (evt.status === 'planned' || evt.status === 'in-progress' || evt.type === 'planned') return true;
      if (evt.status === 'completed') {
        return evt.quizId ? true : false;
      }
      if ((evt.type === 'quiz' || evt.type === 'planned') && !evt.quizId) return false;
      return true;
    });

    // Ignore notes-only changes here; notes are saved via a single-row upsert.
    const hasChanged =
      calendarEventsFingerprint(cleanedEvents.filter((e) => e?.type !== 'notes')) !==
      calendarEventsFingerprint(eventsArr.filter((e) => e?.type !== 'notes'));
    if (hasChanged) {
      mergeAndSaveCalendarEvents(cleanedEvents);
    }
  }, [calendarEvents, quizManager, allQuizzesLoading]);

  const mergeAndSaveCalendarEvents = async (newOrUpdatedEvents) => {
    await upsertCalendarEvents(newOrUpdatedEvents);
  };

  // Get activity indicators for a date
  const getActivityIndicators = (dateStr) => {
    const events = getAllEventsForDate(dateStr);
    const indicators = { completed: 0, inProgress: 0, planned: 0, custom: 0 };
    
    events.forEach(event => {
      if (event.type === 'custom') indicators.custom++;
      else if (event.status === 'completed') indicators.completed++;
      else if (event.status === 'in-progress') indicators.inProgress++;
      else indicators.planned++;
    });
    
    return indicators;
  };

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                      'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden"
      style={{ background: 'var(--paper)' }}
    >
      {/* Editorial page hero — two direct children so .page-hero splits title vs legend */}
      <div
        className="page-hero page-hero--split flex-shrink-0"
        style={{
          margin: 0,
          padding: 'var(--shell-pad-y) var(--shell-pad-x)',
          background: 'var(--paper)',
        }}
      >
        <div className="min-w-0 flex-1">
          <span className="eyebrow">Progress · Calendar</span>
          <h1 className="headline-lg">
            Plan the <em>week</em>.
          </h1>
          <p>
            Plot study sessions, see what&apos;s done, and keep momentum.
          </p>
        </div>

        <div
          className="flex w-full shrink-0 flex-wrap items-center justify-start gap-5 sm:w-auto sm:justify-end"
          style={{ fontSize: 12, letterSpacing: '0.04em' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--ink-soft)' }}>
            <span className="status-dot status-dot--success" /> Done
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--ink-soft)' }}>
            <span className="status-dot status-dot--accent" /> Active
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--ink-soft)' }}>
            <span className="status-dot status-dot--planned" /> Planned
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--ink-soft)' }}>
            <span className="status-dot" /> Custom
          </span>
        </div>
      </div>

      {/* Main Content — flex chain fills viewport below hero inside .app-content */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-6 p-4 sm:p-6 overflow-y-auto lg:overflow-hidden">
          
          {/* Calendar Section */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="flex-1 min-h-0 flex flex-col lg:w-3/5 xl:w-2/3"
          >
            <div className="app-panel overflow-hidden flex-1 min-h-0 flex flex-col">

              {/* Calendar Header */}
              <div
                className="flex items-center justify-between flex-wrap gap-3"
                style={{ padding: '18px 22px', borderBottom: '1px solid var(--line)', background: '#fafafa' }}
              >
                <div className="flex items-center gap-3">
                  <span className="app-eyebrow">Month</span>
                  <h2
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 300,
                      fontSize: 28,
                      lineHeight: 1.1,
                      letterSpacing: '-0.01em',
                      color: 'var(--ink)',
                      margin: 0,
                    }}
                  >
                    {monthNames[currentMonth.getMonth()]}{' '}
                    <span style={{ color: 'var(--muted)', fontWeight: 300 }}>
                      {currentMonth.getFullYear()}
                    </span>
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={goToToday}
                    className="app-btn-ghost"
                    style={{ height: 30, padding: '0 12px', fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase' }}
                  >
                    Today
                  </button>
                  <div
                    className="flex items-center"
                    style={{ border: '1px solid var(--line)', background: 'var(--paper)' }}
                  >
                    <button
                      onClick={() => navigateMonth(-1)}
                      aria-label="Previous month"
                      style={{
                        width: 34, height: 30, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', border: 0, color: 'var(--ink-soft)', cursor: 'pointer',
                        borderRight: '1px solid var(--line)',
                      }}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => navigateMonth(1)}
                      aria-label="Next month"
                      style={{
                        width: 34, height: 30, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', border: 0, color: 'var(--ink-soft)', cursor: 'pointer',
                      }}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Week Days Header */}
              <div
                className="grid grid-cols-7"
                style={{ borderBottom: '1px solid var(--line)', background: '#fafafa' }}
              >
                {weekDays.map((day, idx) => (
                  <div
                    key={day}
                    style={{
                      padding: '10px 0',
                      textAlign: 'center',
                      fontFamily: 'var(--font-ui)',
                      fontSize: 10.5,
                      fontWeight: 600,
                      letterSpacing: '0.16em',
                      textTransform: 'uppercase',
                      color: idx === 0 || idx === 6 ? 'var(--muted-soft)' : 'var(--muted)',
                    }}
                  >
                    {day.slice(0, 3)}
                  </div>
                ))}
              </div>

              {/* Calendar grid: grows to fill remaining panel height (6 rows × 7 cols) */}
              <div className="grid grid-cols-7 flex-1 min-h-0 grid-rows-[repeat(6,minmax(0,1fr))]">
                {calendarData.map((dayData, idx) => {
                  const dateStr = toLocalDateString(dayData.date);
                  const isToday = dateStr === today;
                  const isSelected = dateStr === toLocalDateString(selectedDate);
                  const isHovered = hoveredDate === dateStr;
                  const indicators = getActivityIndicators(dateStr);
                  const hasEvents = indicators.completed + indicators.inProgress + indicators.planned + indicators.custom > 0;

                  const cellBg = isSelected
                    ? '#ffffff'
                    : isHovered
                    ? '#fafafa'
                    : !dayData.isCurrentMonth
                    ? 'transparent'
                    : 'var(--paper)';

                  const dayNumberColor = !dayData.isCurrentMonth
                    ? 'var(--muted-soft)'
                    : 'var(--ink)';

                  return (
                    <div
                      key={idx}
                      onClick={() => handleDayClick(dayData)}
                      onMouseEnter={() => setHoveredDate(dateStr)}
                      onMouseLeave={() => setHoveredDate(null)}
                      style={{
                        position: 'relative',
                        minHeight: 0,
                        padding: '10px 12px',
                        cursor: 'pointer',
                        background: cellBg,
                        borderBottom: '1px solid var(--line)',
                        borderRight: (idx + 1) % 7 === 0 ? 'none' : '1px solid var(--line)',
                        transition: 'background 180ms ease',
                        boxShadow: isSelected ? 'inset 0 0 0 2px var(--accent)' : 'none',
                      }}
                    >
                      {/* Day Number */}
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: isToday || isSelected ? 28 : 'auto',
                          height: isToday || isSelected ? 28 : 'auto',
                          background: isToday ? 'var(--ink)' : 'transparent',
                          color: isToday ? 'var(--paper)' : dayNumberColor,
                          fontFamily: 'var(--font-display)',
                          fontSize: isToday || isSelected ? 13 : 14,
                          fontWeight: isToday ? 500 : 300,
                          lineHeight: 1,
                          letterSpacing: 0,
                        }}
                      >
                        {dayData.date.getDate()}
                      </div>

                      {/* Activity Indicators */}
                      {hasEvents && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 8,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          {indicators.completed > 0 && <span className="status-dot status-dot--success" />}
                          {indicators.inProgress > 0 && <span className="status-dot status-dot--accent" />}
                          {indicators.planned > 0 && <span className="status-dot status-dot--planned" />}
                          {indicators.custom > 0 && <span className="status-dot" />}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>

          {/* Activities Panel */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="flex flex-col gap-6 lg:min-h-0 lg:w-2/5 xl:w-1/3 lg:max-h-full lg:overflow-hidden"
          >
            {/* Selected Date Card */}
            <div className="app-panel" style={{ padding: '18px 22px' }}>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <span className="app-eyebrow">
                    {selectedDate.toLocaleDateString('en-US', { weekday: 'long' })}
                  </span>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 300,
                      fontSize: 26,
                      lineHeight: 1.15,
                      color: 'var(--ink)',
                      marginTop: 6,
                    }}
                  >
                    {selectedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                  </h3>
                </div>
                {toLocalDateString(selectedDate) === today && (
                  <span className="app-badge app-badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles className="w-3 h-3" />
                    Today
                  </span>
                )}
              </div>
              <p className="app-text-muted">
                {selectedDateEvents.length} {selectedDateEvents.length === 1 ? 'activity' : 'activities'} scheduled
              </p>
            </div>

            {/* Notes Section */}
            <div className="app-panel" style={{ padding: '18px 22px' }}>
              <div className="flex items-center justify-between mb-3">
                <span className="app-eyebrow">Daily notes</span>
                <span className="app-text-muted" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                  Autosaved
                </span>
              </div>
              <div
                style={{
                  height: 220,
                  border: '1px solid var(--line)',
                  background: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                <RichNotesEditor
                  variant="logger"
                  compact
                  value={notes}
                  onChange={(newValue) => {
                    notesDirtyRef.current = true;
                    const cleaned = sanitizeHtml(newValue);
                    setNotes(cleaned);
                    if (notesSaveTimeoutRef.current) clearTimeout(notesSaveTimeoutRef.current);
                    notesSaveTimeoutRef.current = setTimeout(() => {
                      saveNotesForDate(toLocalDateString(selectedDate), cleaned);
                    }, 1000);
                  }}
                  placeholder="Begin your notes for the day…"
                />
              </div>
            </div>

            {/* Activities List */}
            <div className="app-panel flex-1 overflow-hidden flex flex-col" style={{ padding: '18px 22px' }}>
              <div className="app-card-header" style={{ padding: 0, border: 0, marginBottom: 14 }}>
                <span className="app-card-header__title">Activities</span>
                {selectedDateEvents.length > 0 && (
                  <span className="app-eyebrow">{selectedDateEvents.length} on the day</span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto -mx-2 px-2">
                {selectedDateEvents.length === 0 ? (
                  <div className="app-empty-state">
                    <span className="app-empty-state__glyph" aria-hidden="true">
                      <CalendarIcon style={{ width: 16, height: 16 }} />
                    </span>
                    <span className="app-empty-state__eyebrow">Nothing scheduled</span>
                    <h4>The day is <em>open</em>.</h4>
                    <p>Schedule a quiz from the Question Bank, or add a custom event to block out time.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <AnimatePresence mode="popLayout">
                      {/* Quizzes */}
                      {groupedEvents.quizzes.map((event, idx) => (
                        <ModernQuizCard
                          key={`${event.id}-${event.status}-${idx}`}
                          event={event}
                          onStart={handleStartQuiz}
                          onDelete={handleDeleteEvent}
                        />
                      ))}
                      
                      {/* Custom Events */}
                      {groupedEvents.custom.map((event, idx) => (
                        <motion.div
                          key={`${event.id}-${idx}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="group rounded-xl p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
                                <CalendarIcon className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                              </div>
                              <div>
                                <h4 className="font-medium text-slate-900 dark:text-white text-sm">
                                  {event.title}
                                </h4>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  Custom event
                                </span>
                              </div>
                            </div>
                            
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(event)}
                              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
                              aria-label="Delete event"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 ${
              toastType === 'success'
                ? 'text-white shadow-lg [background-color:var(--perf-strong)]'
                : 'text-white shadow-lg [background-color:var(--perf-weak)]'
            }`}
          >
            {toastType === 'success' ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            <span className="font-medium">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CalendarPage;

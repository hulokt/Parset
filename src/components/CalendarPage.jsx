import React, { useState, useEffect, useMemo } from 'react';
import { useCalendarEvents } from '../hooks/useUserData';
import { useQuizManager } from './QuizManager';
import { CheckCircle, Clock, Plus, Play, Calendar as CalendarIcon, Trash2, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useUndo } from '../contexts/UndoContext';
import RichNotesEditor from './ui/RichNotesEditor';
import ModernQuizCard from './ui/ModernQuizCard';
import { motion, AnimatePresence } from 'framer-motion';

// Suppress verbose calendar debug logging in production
const dbg = () => {};

const CalendarPage = ({ onStartQuiz }) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success');
  const [notes, setNotes] = useState('');
  const [hoveredDate, setHoveredDate] = useState(null);
  const { isDarkMode } = useDarkMode();
  
  const { data: calendarEvents, upsertData: upsertCalendarEvents } = useCalendarEvents();
  const { quizManager, completedQuizzes, inProgressQuizzes, allQuizzesLoading } = useQuizManager();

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
    try {
      const existingEvents = calendarEvents || [];
      const existingNotesIndex = existingEvents.findIndex(event => 
        event.type === 'notes' && event.date === dateStr
      );

      let updatedEvents;
      if (existingNotesIndex >= 0) {
        updatedEvents = [...existingEvents];
        updatedEvents[existingNotesIndex] = {
          ...updatedEvents[existingNotesIndex],
          content,
          lastUpdated: new Date().toISOString()
        };
      } else {
        const newNotesEvent = {
          id: Date.now(),
          type: 'notes',
          date: dateStr,
          content,
          title: 'Daily Notes',
          status: 'notes',
          createdAt: new Date().toISOString(),
          lastUpdated: new Date().toISOString()
        };
        updatedEvents = [...existingEvents, newNotesEvent];
      }

      await mergeAndSaveCalendarEvents(updatedEvents);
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
    const currentNotes = getNotesForDate(dateStr);
    setNotes(currentNotes);
  }, [selectedDate, calendarEvents]);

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
    
    return uniqueEvents;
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

  const getEventIcon = (event) => {
    if (event.type === 'quiz' || event.type === 'planned') {
      switch (event.status) {
        case 'completed':
          return <CheckCircle className="w-4 h-4 text-emerald-500" />;
        case 'in-progress':
          return <Clock className="w-4 h-4 text-amber-500" />;
        default:
          return <Play className="w-4 h-4 text-blue-500" />;
      }
    }
    return <CalendarIcon className="w-4 h-4 text-violet-500" />;
  };

  const getEventStatusColor = (event) => {
    if (event.type === 'quiz' || event.type === 'planned') {
      switch (event.status) {
        case 'completed':
          return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700';
        case 'in-progress':
          return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700';
        default:
          return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700';
      }
    }
    return 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700';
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

    const hasChanged = JSON.stringify(cleanedEvents) !== JSON.stringify(calendarEvents);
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
    <div className="h-full overflow-hidden flex flex-col relative">
      {/* Subtle Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className={`absolute inset-0 ${
          isDarkMode 
            ? 'bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800' 
            : 'bg-gradient-to-br from-slate-50 via-white to-slate-100'
        }`}></div>
        
        {/* Subtle gradient orbs */}
        <div className={`absolute -top-40 -right-40 w-80 h-80 rounded-full blur-3xl ${
          isDarkMode ? 'bg-blue-500/5' : 'bg-blue-500/10'
        }`}></div>
        <div className={`absolute -bottom-40 -left-40 w-80 h-80 rounded-full blur-3xl ${
          isDarkMode ? 'bg-violet-500/5' : 'bg-violet-500/10'
        }`}></div>
      </div>

      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 px-4 sm:px-8 py-6 border-b border-slate-200/50 dark:border-slate-700/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">
              Calendar
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Plan your study sessions and track progress
            </p>
          </div>
          
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span className="text-slate-600 dark:text-slate-400">Done</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-amber-500"></div>
              <span className="text-slate-600 dark:text-slate-400">Active</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-blue-500"></div>
              <span className="text-slate-600 dark:text-slate-400">Planned</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-violet-500"></div>
              <span className="text-slate-600 dark:text-slate-400">Custom</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden relative z-10">
        <div className="h-full flex flex-col lg:flex-row gap-6 p-4 sm:p-6 overflow-auto">
          
          {/* Calendar Section */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:w-3/5 xl:w-2/3"
          >
            <div className="bg-white dark:bg-slate-800/50 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-slate-900/50 border border-slate-200/50 dark:border-slate-700/50 overflow-hidden backdrop-blur-xl">
              
              {/* Calendar Header */}
              <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                      {monthNames[currentMonth.getMonth()]}
                      <span className="text-slate-400 dark:text-slate-500 font-normal ml-2">
                        {currentMonth.getFullYear()}
                      </span>
                    </h2>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={goToToday}
                      className="px-4 py-2 text-sm font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                    >
                      Today
                    </motion.button>
                    <div className="flex items-center gap-1">
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => navigateMonth(-1)}
                        className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => navigateMonth(1)}
                        className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </motion.button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Week Days Header */}
              <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-700/50">
                {weekDays.map((day, idx) => (
                  <div 
                    key={day} 
                    className={`py-3 text-center text-xs font-semibold uppercase tracking-wider ${
                      idx === 0 || idx === 6 
                        ? 'text-slate-400 dark:text-slate-500' 
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7">
                {calendarData.map((dayData, idx) => {
                  const dateStr = toLocalDateString(dayData.date);
                  const isToday = dateStr === today;
                  const isSelected = dateStr === toLocalDateString(selectedDate);
                  const isHovered = hoveredDate === dateStr;
                  const indicators = getActivityIndicators(dateStr);
                  const hasEvents = indicators.completed + indicators.inProgress + indicators.planned + indicators.custom > 0;
                  const isWeekend = dayData.date.getDay() === 0 || dayData.date.getDay() === 6;
                  
                  return (
                    <motion.div
                      key={idx}
                      whileHover={{ scale: 0.98 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleDayClick(dayData)}
                      onMouseEnter={() => setHoveredDate(dateStr)}
                      onMouseLeave={() => setHoveredDate(null)}
                      className={`
                        relative min-h-[80px] sm:min-h-[100px] p-2 sm:p-3 cursor-pointer transition-all duration-200
                        border-b border-r border-slate-100 dark:border-slate-700/30
                        ${!dayData.isCurrentMonth ? 'bg-slate-50/50 dark:bg-slate-800/30' : 'bg-white dark:bg-transparent'}
                        ${isSelected ? 'bg-blue-50 dark:bg-blue-900/20' : ''}
                        ${isHovered && !isSelected ? 'bg-slate-50 dark:bg-slate-700/30' : ''}
                      `}
                    >
                      {/* Day Number */}
                      <div className={`
                        w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl text-sm font-medium transition-all duration-200
                        ${isToday && !isSelected ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900' : ''}
                        ${isSelected ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 ring-2 ring-slate-300 dark:ring-slate-600' : ''}
                        ${!isToday && !isSelected && dayData.isCurrentMonth ? 'text-slate-900 dark:text-slate-100' : ''}
                        ${!isToday && !isSelected && !dayData.isCurrentMonth ? 'text-slate-400 dark:text-slate-600' : ''}
                        ${!isToday && !isSelected && isWeekend && dayData.isCurrentMonth ? 'text-slate-500 dark:text-slate-400' : ''}
                      `}>
                        {dayData.date.getDate()}
                      </div>

                      {/* Activity Indicators */}
                      {hasEvents && (
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1">
                          {indicators.completed > 0 && (
                            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                          )}
                          {indicators.inProgress > 0 && (
                            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-amber-500 shadow-sm shadow-amber-500/50 animate-pulse" />
                          )}
                          {indicators.planned > 0 && (
                            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-blue-500 shadow-sm shadow-blue-500/50" />
                          )}
                          {indicators.custom > 0 && (
                            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-violet-500 shadow-sm shadow-violet-500/50" />
                          )}
                        </div>
                      )}
                    </motion.div>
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
            className="lg:w-2/5 xl:w-1/3 flex flex-col gap-6"
          >
            {/* Selected Date Card */}
            <div className="bg-white dark:bg-slate-800/50 rounded-2xl shadow-sm border border-slate-200/50 dark:border-slate-700/50 p-5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-0.5">
                    {selectedDate.toLocaleDateString('en-US', { weekday: 'long' })}
                  </p>
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                    {selectedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                  </h3>
                </div>
                {toLocalDateString(selectedDate) === today && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="text-sm font-medium">Today</span>
                  </div>
                )}
              </div>
              
              <div className="text-sm text-slate-500 dark:text-slate-400">
                {selectedDateEvents.length} {selectedDateEvents.length === 1 ? 'activity' : 'activities'} scheduled
              </div>
            </div>

            {/* Notes Section */}
            <div className="bg-white dark:bg-slate-800/50 rounded-2xl shadow-sm border border-slate-200/50 dark:border-slate-700/50 p-5">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-3">Daily Notes</h3>
              
              <div className="h-40 sm:h-48 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-900/50">
                <RichNotesEditor
                  value={notes}
                  onChange={(newValue) => {
                    setNotes(newValue);
                    clearTimeout(window.notesSaveTimeout);
                    window.notesSaveTimeout = setTimeout(() => {
                      saveNotesForDate(toLocalDateString(selectedDate), newValue);
                    }, 1000);
                  }}
                  placeholder="Start typing your notes..."
                />
              </div>
            </div>

            {/* Activities List */}
            <div className="flex-1 bg-white dark:bg-slate-800/50 rounded-2xl shadow-sm border border-slate-200/50 dark:border-slate-700/50 p-5 overflow-hidden flex flex-col">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Activities</h3>

              <div className="flex-1 overflow-y-auto -mx-2 px-2">
                {selectedDateEvents.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center py-12 text-center"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-700/50 flex items-center justify-center mb-4">
                      <CalendarIcon className="w-7 h-7 text-slate-400 dark:text-slate-500" />
                    </div>
                    <h4 className="text-base font-medium text-slate-900 dark:text-white mb-1">
                      No activities
                    </h4>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Schedule a quiz to get started
                    </p>
                  </motion.div>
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
                            
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => handleDeleteEvent(event)}
                              className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </motion.button>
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
                ? 'bg-emerald-500 text-white shadow-emerald-500/25' 
                : 'bg-red-500 text-white shadow-red-500/25'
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

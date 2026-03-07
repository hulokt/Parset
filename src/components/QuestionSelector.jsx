import React, { useState, useEffect, useMemo, useRef } from 'react';
import AnimatedQuestionList from './AnimatedQuestionList';
import { useQuestionAnswers } from '../hooks/useUserData';
import { useQuizManager, QUIZ_STATUS } from './QuizManager';
import { 
  SAT_SECTIONS, 
  getDomainOptions, 
  getQuestionTypeOptions,
  getQuestionTypeOptionsByDomain,
  READING_WRITING_DOMAINS,
  MATH_DOMAINS,
  READING_WRITING_QUESTION_TYPES_BY_DOMAIN,
  MATH_QUESTION_TYPES_BY_DOMAIN
} from '../data';
import jsPDF from 'jspdf';
import Calendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import { useCalendarEvents } from '../hooks/useUserData';
import {
  buildSearchIndex,
  runQuestionBankSearch,
  createFuzzyFallback,
} from '../lib/questionBankSearch';
import { useAuth } from '../contexts/AuthContext';
import { useDarkMode } from '../contexts/DarkModeContext';
import { awardPoints, handleHighScore } from '../lib/userPoints';
import PointsAnimation from './PointsAnimation';
import { exportQuestionsAsPDF } from '../utils/pdfExport';

const QuestionSelector = ({ questions, onStartQuiz, onResumeQuiz, inProgressQuizzes }) => {
  const { isDarkMode } = useDarkMode();
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [filters, setFilters] = useState({
    section: 'All',
    domain: 'All',
    questionType: 'All',
    difficulty: 'All',
    status: 'All',
    source: 'All' // All | Catalog | Wrong Log
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [sortBy, setSortBy] = useState('unsolved-first');
  const debounceTimerRef = useRef(null);
  const [filteredQuestions, setFilteredQuestions] = useState([]);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [csvCopied, setCsvCopied] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);

  // Get question answers and quiz history from Supabase
  const { data: questionAnswers } = useQuestionAnswers();
  const { quizManager, completedQuizzes, inProgressQuizzes: managerInProgressQuizzes } = useQuizManager();

  // Calendar event state
  const { data: calendarEvents, upsertData: saveCalendarEvents } = useCalendarEvents();
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [showToast, setShowToast] = useState(false);
  const [toastDate, setToastDate] = useState('');
  const [toastError, setToastError] = useState(false);

  // Ensure calendar events is always an array
  const safeCalendarEvents = Array.isArray(calendarEvents) ? calendarEvents : [];

  // Debug modal state changes
  useEffect(() => {

  }, [showCalendarModal]);

  // Debounce search input (200ms) for performance
  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      setIsSearchActive(searchQuery.trim().length > 0);
    }, 200);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [searchQuery]);

  // Memoized search index - rebuild only when questions change
  const searchIndex = useMemo(() => {
    return buildSearchIndex(questions, undefined, undefined);
  }, [questions]);

  useEffect(() => {
    applyFilters();
  }, [questions, filters, sortBy, questionAnswers, completedQuizzes, managerInProgressQuizzes, debouncedSearchQuery, searchIndex]);

  const applyFilters = () => {

    let filtered = [...questions];



    // Only exclude hidden questions from quiz builder
    filtered = filtered.filter(q => !q.hidden);

    // Apply source filter (visually distinguish catalog vs user wrong-log)
    if (filters.source !== 'All') {
      filtered = filtered.filter(q => {
        const origin = q.origin || 'user';
        return filters.source === 'Catalog' ? origin === 'catalog' : origin !== 'catalog';
      });
    }

    // Apply section filter
    if (filters.section !== 'All') {
      filtered = filtered.filter(q => q.section === filters.section);
    }

    // Apply domain filter
    if (filters.domain !== 'All') {
      filtered = filtered.filter(q => q.domain === filters.domain);
    }

    // Apply question type filter
    if (filters.questionType !== 'All') {
      filtered = filtered.filter(q => q.questionType === filters.questionType);
    }

    // Apply difficulty filter
    if (filters.difficulty !== 'All') {
      filtered = filtered.filter(q => q.difficulty === filters.difficulty);
    }

    // Apply status filter
    if (filters.status !== 'All') {
      filtered = filtered.filter(q => {
        const status = getQuestionStatus(q.id);
        
        switch (filters.status) {
          case 'Correct':
            return status === 'correct';
          case 'Incorrect':
            return status === 'incorrect';
          case 'Mixed':
            return status === 'mixed';
          case 'Not Attempted':
            return status === 'not-attempted';
          case 'Flagged':
            return isQuestionFlagged(q.id);
          default:
            return true;
        }
      });
    }

    // --- Apply Search Query (new layered pipeline) ---
    if (debouncedSearchQuery.trim() && searchIndex.length > 0) {
      const filteredIds = new Set(filtered.map((q) => q.id));
      const filteredIndex = searchIndex.filter((ix) => filteredIds.has(ix._item.id));
      const fuzzyFallback = createFuzzyFallback(filteredIndex);
      filtered = runQuestionBankSearch(
        filteredIndex,
        debouncedSearchQuery,
        fuzzyFallback
      );
    }


    // Apply sorting: when search active, results are relevance-ranked; else apply sort dropdown
    const sorted = debouncedSearchQuery.trim() ? filtered : applySorting(filtered);
    

    if (sortBy === 'unsolved-first' && sorted.length > 0) {
      // Log first few questions to verify sorting
      const statusSample = sorted.slice(0, 5).map(q => ({
        id: q.id,
        status: getQuestionStatus(q.id)
      }));

    }
    
    setFilteredQuestions(sorted);
  };

  const applySorting = (questionsToSort) => {
    if (!questionsToSort || questionsToSort.length === 0) {
      return [];
    }

    const sortedQuestions = [...questionsToSort];

    switch (sortBy) {
      case 'unsolved-first': {

        
        const result = sortedQuestions.sort((a, b) => {
          const statusA = getQuestionStatus(a.id);
          const statusB = getQuestionStatus(b.id);
          
          // Define priority order: not-attempted > incorrect/mixed > correct
          const getPriority = (status) => {
            switch (status) {
              case 'not-attempted': return 1; // Highest priority (truly unsolved)
              case 'incorrect': return 2;     // Medium priority (attempted but wrong)
              case 'mixed': return 3;         // Medium priority (mixed results)
              case 'correct': return 4;       // Lowest priority (solved correctly)
              default: return 5;
            }
          };
          
          const priorityA = getPriority(statusA);
          const priorityB = getPriority(statusB);
          
                  // Log some comparisons for debugging
        if (Math.random() < 0.2) { // 20% chance to log
          // Debug comparison removed
        }
          
          // Primary sort: By priority (lower number = higher priority)
          if (priorityA !== priorityB) {
            return priorityA - priorityB;
          }
          
          // Secondary sort: By creation date (newest first)
          const dateA = new Date(a.createdAt || a.id || 0);
          const dateB = new Date(b.createdAt || b.id || 0);
          return dateB - dateA;
        });

        
        return result;
      }
      
      case 'newest-first': {

        return sortedQuestions.sort((a, b) => {
          const dateA = new Date(a.createdAt || a.id || 0);
          const dateB = new Date(b.createdAt || b.id || 0);
          return dateB - dateA;
        });
      }
      
      case 'oldest-first': {

        return sortedQuestions.sort((a, b) => {
          const dateA = new Date(a.createdAt || a.id || 0);
          const dateB = new Date(b.createdAt || b.id || 0);
          return dateA - dateB;
        });
      }
      
      default: {

        return sortedQuestions;
      }
    }
  };

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    setIsSearchActive(query.trim().length > 0);
  };

  const handleCopyId = (questionId, event) => {
    event.stopPropagation();
    navigator.clipboard.writeText(questionId).then(() => {
      // Show a brief notification
      const notification = document.createElement('div');
      notification.textContent = 'ID copied to clipboard!';
      notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 8px 16px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 9999;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      `;
      document.body.appendChild(notification);
      setTimeout(() => {
        document.body.removeChild(notification);
      }, 2000);
    }).catch(err => {
      console.error('Failed to copy ID:', err);
    });
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => {
      const newFilters = { ...prev, [field]: value };
      
      // Reset dependent filters when parent filters change
      if (field === 'section') {
        newFilters.domain = 'All';
        newFilters.questionType = 'All';
      } else if (field === 'domain') {
        newFilters.questionType = 'All';
      }
      
      return newFilters;
    });
  };

  const handleQuestionToggle = (questionId) => {
    setSelectedQuestions(prev => 
      prev.includes(questionId)
        ? prev.filter(id => id !== questionId)
        : [...prev, questionId]
    );
  };

  const handleSelectAll = () => {
    // Add unselected questions to the existing selection, preserving order
    const currentlySelectedIds = new Set(selectedQuestions);
    const newSelectedIds = filteredQuestions
      .filter(q => !currentlySelectedIds.has(q.id))
      .map(q => q.id);
    
    setSelectedQuestions(prev => [...prev, ...newSelectedIds]);
  };

  const handleDeselectAll = () => {
    setSelectedQuestions([]);
  };

  const handleStartQuiz = () => {
    // Preserve the order in which questions were selected
    const selectedQuestionData = selectedQuestions.map(questionId => 
      questions.find(q => q.id === questionId)
    ).filter(Boolean); // Remove any undefined entries
    onStartQuiz(selectedQuestionData);
  };

  const handleAddToCalendar = () => {
    
    if (selectedQuestions.length === 0) {
      return;
    }
    
    setShowCalendarModal(true);
  };

  const handleSaveToCalendar = async () => {
    if (isScheduling) return;
    setIsScheduling(true);
    try {
      const selectedQuestionData = selectedQuestions.map(questionId => 
        questions.find(q => q.id === questionId)
      ).filter(Boolean);
      
      if (selectedQuestionData.length === 0) {
        setIsScheduling(false);
        return;
      }
      
      if (!quizManager) {
        setIsScheduling(false);
        return;
      }
      
      // Fix: Use proper local date string conversion to avoid timezone issues
      const toLocalDateString = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };
      
      const dayKey = toLocalDateString(calendarDate);
      
      const existingQuizForDate = safeCalendarEvents.find(event => 
        event.date === dayKey && 
        event.type === 'quiz' && 
        event.status === 'planned' &&
        event.questions && 
        event.questions.length === selectedQuestionData.length &&
        event.questions.every(q => selectedQuestionData.some(sq => sq.id === q.id))
      );
      
      if (existingQuizForDate) {
        setToastDate(calendarDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
        setToastError(false);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 4000);
        setIsScheduling(false);
        setShowCalendarModal(false);
        return;
      }
      
      // Create planned quiz
      const plannedQuiz = quizManager.createPlannedQuiz(selectedQuestionData, calendarDate.toISOString());
      
      // Save quiz to quiz manager
      await quizManager.addQuiz(plannedQuiz);
      
      // Save calendar event
      const newCalendarEvent = { 
        id: Date.now(),
        date: dayKey, 
        type: 'quiz', 
        title: `Quiz #${plannedQuiz.quizNumber}`, 
        quizId: plannedQuiz.id,
        status: 'planned',
        questions: selectedQuestionData,
        metadata: plannedQuiz
      };
      
      const newEvents = [...safeCalendarEvents, newCalendarEvent];
      
      const saveResult = await mergeAndSaveCalendarEvents(newEvents);
      
      if (saveResult) {
        
        // Show modern toast notification
        setToastDate(calendarDate.toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        }));
        setToastError(false);
        setShowToast(true);
        
        // Auto-hide toast after 4 seconds
        setTimeout(() => {
          setShowToast(false);
        }, 4000);
        
        // Close modal
        setIsScheduling(false);
        setShowCalendarModal(false);
        
        // Clear selected questions
        setSelectedQuestions([]);
        
      } else {
        throw new Error('Failed to save calendar events');
      }
      
    } catch (err) {
      setIsScheduling(false);
      // Show error toast
      setToastDate('Error occurred');
      setToastError(true);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 4000);
    }
  };

  const getQuestionStatus = (questionId) => {
    if (!questionAnswers) {
      return 'not-attempted';
    }
    if (!questionAnswers[questionId]) {
      return 'not-attempted';
    }
    const answers = questionAnswers[questionId];
    if (!Array.isArray(answers) || answers.length === 0) {
      return 'not-attempted';
    }
    
    // Only consider answers from completed quizzes
    const completedAnswers = answers.filter(answer => {
      // Check if this answer is from a completed quiz
      const isFromCompletedQuiz = completedQuizzes && completedQuizzes.some(quiz => {
        // Old system: completed quizzes have score and endTime
        const hasScore = quiz.score !== undefined && quiz.score !== null;
        const hasEndTime = quiz.endTime !== undefined && quiz.endTime !== null;
        const isCompleted = hasScore && hasEndTime;
        
        // New system: completed quizzes have status === 'completed'
        const isNewSystemCompleted = quiz.status === QUIZ_STATUS.COMPLETED;
        
        return (isCompleted || isNewSystemCompleted) && quiz.id === answer.quizId;
      });
      return isFromCompletedQuiz;
    });
    
    if (completedAnswers.length === 0) {
      return 'not-attempted';
    }
    
    const correctCount = completedAnswers.filter(answer => answer && answer.isCorrect === true).length;
    const incorrectCount = completedAnswers.filter(answer => answer && answer.isCorrect === false).length;
    
    // Determine status based on answer history from completed quizzes only
    if (correctCount > 0 && incorrectCount > 0) {
      return 'mixed';
    } else if (correctCount > 0) {
      return 'correct';
    } else if (incorrectCount > 0) {
      return 'incorrect';
    } else {
      return 'not-attempted';
    }
  };

  const isQuestionFlagged = (questionId) => {
    // Check if question was flagged in any completed quiz
    // In the old system, we need to check both quiz history and in-progress quizzes
    const allQuizzes = [...(completedQuizzes || []), ...(managerInProgressQuizzes || [])];
    return allQuizzes.some(quiz => 
      quiz.flaggedQuestions && Array.isArray(quiz.flaggedQuestions) && quiz.flaggedQuestions.includes(questionId)
    );
  };

  // Get unique values for filter options
  const sections = ['All', ...Object.values(SAT_SECTIONS)];
  
  // Get domains based on selected section
  const getAvailableDomains = () => {
    if (filters.section === 'All') {
      // Show all domains from both sections
      return ['All', ...Object.values(READING_WRITING_DOMAINS), ...Object.values(MATH_DOMAINS)];
    } else {
      return ['All', ...getDomainOptions(filters.section)];
    }
  };
  
  const domains = getAvailableDomains();
  
  // Get question types based on selected section and domain
  const getAvailableQuestionTypes = () => {
    // 1) No specific section or domain selected → return every type (31 total), but ensure uniqueness
    if (filters.section === 'All' && filters.domain === 'All') {
      const allTypes = new Set([
        ...getQuestionTypeOptions(SAT_SECTIONS.READING_WRITING),
        ...getQuestionTypeOptions(SAT_SECTIONS.MATH)
      ]);
      return ['All', ...Array.from(allTypes)];
    }

    // 2) "All" section but a concrete domain chosen → figure out the parent section of that domain and return its types
    if (filters.section === 'All' && filters.domain !== 'All') {
      // Determine section based on domain and show question types for that domain
      const isReadingWritingDomain = Object.values(READING_WRITING_DOMAINS).includes(filters.domain);
      const isMathDomain = Object.values(MATH_DOMAINS).includes(filters.domain);
      
      if (isReadingWritingDomain) {
        return ['All', ...getQuestionTypeOptionsByDomain(SAT_SECTIONS.READING_WRITING, filters.domain)];
      } else if (isMathDomain) {
        return ['All', ...getQuestionTypeOptionsByDomain(SAT_SECTIONS.MATH, filters.domain)];
      } else {
        return ['All'];
      }
    }

    // 3) A section was explicitly selected → respect current domain filter
    if (filters.section !== 'All') {
      // Show question types for the selected section and domain
      return ['All', ...getQuestionTypeOptionsByDomain(filters.section, filters.domain)];
    }

    return ['All'];
  };
  
  const questionTypes = getAvailableQuestionTypes();
  const difficulties = ['All', 'Easy', 'Medium', 'Hard'];

  // Modern Export as PDF function for selected questions
  // Copy selected questions as CSV to clipboard
  const copySelectedQuestionsAsCSV = async () => {
    // Preserve the order in which questions were selected
    const selected = selectedQuestions.map(questionId => 
      questions.find(q => q.id === questionId)
    ).filter(Boolean); // Remove any undefined entries
    
    // Filter out hidden questions from export
    const exportableQuestions = selected.filter(q => !q.hidden);
    
    if (exportableQuestions.length === 0) {
      alert('No visible questions to copy!');
      return;
    }

    // Helper function to convert commas to exclamation marks and escape CSV values
    const convertAndEscapeCSVValue = (value) => {
      if (value === null || value === undefined) return '';
      
      // First convert to string and replace ALL commas with exclamation marks
      let str = String(value).replace(/,/g, '!');
      
      // Also replace newlines with spaces to prevent CSV line breaks
      str = str.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
      
      // Always wrap in quotes to ensure proper CSV formatting
      // Escape existing quotes by doubling them
      str = str.replace(/"/g, '""');
      // Wrap in quotes
      str = `"${str}"`;
      
      return str;
    };

    // Convert questions to CSV format in the specified order
    const csvRows = exportableQuestions.map(question => {
      // Combine passage text and image into a single field
      let passageContent = question.passageText || '';
      
      // If there's an image, add it to the passage content with a special marker
      if (question.passageImage) {
        const imageMarker = '[IMAGE_DATA]';
        const imageEndMarker = '[/IMAGE_DATA]';
        // Add image data after text (or as standalone if no text)
        if (passageContent.trim()) {
          passageContent = `${passageContent} ${imageMarker}${question.passageImage}${imageEndMarker}`;
        } else {
          passageContent = `${imageMarker}${question.passageImage}${imageEndMarker}`;
        }
      }

      // Combine explanation text and image into a single field
      let explanationContent = question.explanation || '';
      
      // If there's an explanation image, add it to the explanation content with a special marker
      if (question.explanationImage) {
        const imageMarker = '[IMAGE_DATA]';
        const imageEndMarker = '[/IMAGE_DATA]';
        // Add image data after text (or as standalone if no text)
        if (explanationContent.trim()) {
          explanationContent = `${explanationContent} ${imageMarker}${question.explanationImage}${imageEndMarker}`;
        } else {
          explanationContent = `${imageMarker}${question.explanationImage}${imageEndMarker}`;
        }
      }
      
      const row = [
        convertAndEscapeCSVValue(question.section),
        convertAndEscapeCSVValue(question.domain),
        convertAndEscapeCSVValue(question.questionType),
        convertAndEscapeCSVValue(passageContent),
        convertAndEscapeCSVValue(question.questionText || ''),
        convertAndEscapeCSVValue(question.answerChoices?.A || ''),
        convertAndEscapeCSVValue(question.answerChoices?.B || ''),
        convertAndEscapeCSVValue(question.answerChoices?.C || ''),
        convertAndEscapeCSVValue(question.answerChoices?.D || ''),
        convertAndEscapeCSVValue(question.correctAnswer || 'A'),
        convertAndEscapeCSVValue(explanationContent),
        convertAndEscapeCSVValue(question.difficulty || 'Medium')
      ];
      return row.join(',');
    });

    // Create CSV content (no header for paste-friendly format)
    const csvContent = csvRows.join('\n');

    try {
      // Copy to clipboard
      await navigator.clipboard.writeText(csvContent);
      
      // Show success state and auto-close modal
      setCsvCopied(true);
      setTimeout(() => {
        setCsvCopied(false);
        setShowExportModal(false);
      }, 1500);
      
    } catch (err) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = csvContent;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      try {
        document.execCommand('copy');
        setCsvCopied(true);
        setTimeout(() => {
          setCsvCopied(false);
          setShowExportModal(false);
        }, 1500);
      } catch (fallbackErr) {
        alert('Failed to copy to clipboard. Please try again.');
      }
      
      document.body.removeChild(textArea);
    }
  };

  const exportSelectedQuestionsAsPDF = async () => {
    // Preserve the order in which questions were selected
    const selected = selectedQuestions.map(questionId => 
      questions.find(q => q.id === questionId)
    ).filter(Boolean); // Remove any undefined entries
    
    // Filter out hidden questions from export
    const exportableQuestions = selected.filter(q => !q.hidden);

    setIsExporting(true);
    setExportSuccess(false);

    try {
      const result = await exportQuestionsAsPDF(exportableQuestions, 'Thinklytics_SAT_Selected_Questions');
      
      if (result.success) {
        setIsExporting(false);
        setExportSuccess(true);
        setTimeout(() => setExportSuccess(false), 3000);
        setShowExportModal(false);
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      alert(`Error generating PDF: ${error.message}`);
      setIsExporting(false);
      setExportSuccess(false);
    }
  };



  // Add these helpers at the top of the component (after useState, etc.)
  const getTodayString = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const toLocalDateString = (date) => {
    if (typeof date === 'string') date = new Date(date);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const today = getTodayString();

  // Helper to always merge and save calendar events safely
  const mergeAndSaveCalendarEvents = async (newOrUpdatedEvents) => {
    // Just save the provided array directly - it should already be the complete merged array
    return await saveCalendarEvents(newOrUpdatedEvents);
  };

  return (
    <div className="relative h-full overflow-hidden flex flex-col">
      {/* Layered background — bluish kick + dotted grid, like homepage but slightly stronger */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className={`absolute inset-0 ${isDarkMode ? 'bg-[#0b1120]' : 'bg-[#F9FAFB]'}`} />
        {!isDarkMode && (
          <>
            <div className="absolute -top-24 left-[12%] h-[500px] w-[500px] rounded-full bg-blue-100/50 blur-[120px]" />
            <div className="absolute top-[40%] right-[5%] h-[480px] w-[480px] rounded-full bg-indigo-100/40 blur-[110px]" />
            <div className="absolute top-[70%] left-[5%] h-[400px] w-[400px] rounded-full bg-sky-100/35 blur-[100px]" />
          </>
        )}
        {isDarkMode ? (
          <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(circle, #334155 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        ) : (
          <div className="absolute inset-0 opacity-[0.4] [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:28px_28px]" />
        )}
      </div>
      <div className="relative z-10 flex flex-col h-full">
      {/* Header */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-6 py-5 flex-shrink-0">
        <h1 className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">Question Bank</h1>
        <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">Build and start a custom quiz from your question library</p>
      </div>

      <div className="flex-1 overflow-hidden">
        <div className="w-full px-4 sm:px-6 pt-5 pb-4 lg:h-full flex flex-col lg:pb-6 pb-20">
          <div className="w-full max-w-7xl mx-auto lg:h-full flex flex-col">
          
          {/* Filters Section */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl px-5 pt-4 pb-5 mb-3 flex-shrink-0">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Filter & Sort</span>
              {isSearchActive && (
                <span className="text-[12px] font-medium text-blue-600 dark:text-blue-400">Sorted by relevance</span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-x-3 gap-y-3.5">
              {[
                { label: 'Source', value: filters.source, key: 'source', options: ['All','Catalog','Wrong Log'] },
                { label: 'Section', value: filters.section, key: 'section', options: sections },
                { label: 'Domain', value: filters.domain, key: 'domain', options: domains },
                { label: 'Question Type', value: filters.questionType, key: 'questionType', options: questionTypes },
                { label: 'Difficulty', value: filters.difficulty, key: 'difficulty', options: difficulties },
                { label: 'Status', value: filters.status, key: 'status', options: ['All','Not Attempted','Correct','Incorrect','Mixed','Flagged'] },
              ].map(({ label, value, key, options }) => (
                <div key={key}>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">{label}</label>
                  <select
                    value={value}
                    onChange={(e) => handleFilterChange(key, e.target.value)}
                    className="app-select w-full"
                  >
                    {options.map(opt => {
                      const words = opt.split(' ');
                      const display = words.length > 5 ? `${words.slice(0, 5).join(' ')}…` : opt;
                      return <option key={opt} value={opt}>{display}</option>;
                    })}
                  </select>
                </div>
              ))}
              {/* Sort — integrated as 7th control */}
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">Sort By</label>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="app-select w-full" disabled={isSearchActive}>
                  <option value="unsolved-first">Unsolved First</option>
                  <option value="newest-first">Newest First</option>
                  <option value="oldest-first">Oldest First</option>
                </select>
              </div>
            </div>
          </div>

          {/* Toolbar + Search */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl px-4 pt-3.5 pb-4 mb-3 flex-shrink-0">
            {/* Search bar */}
            <div className="relative mb-3">
              <svg
                className="w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M4 10a6 6 0 1112 0 6 6 0 01-12 0z" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search by section, domain, type, keyword…"
                className="app-input text-[13px]"
                style={{ paddingLeft: '44px', paddingRight: searchQuery ? '36px' : '14px' }}
              />
              {searchQuery && (
                <button
                  onClick={() => { setSearchQuery(''); setDebouncedSearchQuery(''); setIsSearchActive(false); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              )}
            </div>
            {/* Actions row */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <span className="text-[13px] font-semibold text-slate-800 dark:text-white tabular-nums">
                  {filteredQuestions.length} <span className="font-normal text-slate-500 dark:text-slate-400">questions</span>
                </span>
                {selectedQuestions.length > 0 && (
                  <span className="text-[12px] text-blue-600 dark:text-blue-400 font-medium">{selectedQuestions.length} selected</span>
                )}
                <div className="flex gap-1.5">
                  <button onClick={handleSelectAll} className="app-btn-secondary h-7 text-[11px] px-2.5">All</button>
                  <button onClick={handleDeselectAll} className="app-btn-ghost h-7 text-[11px] px-2.5">Clear</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleStartQuiz}
                  disabled={selectedQuestions.length === 0}
                  className="app-btn-primary h-9 text-[13px] px-4 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {selectedQuestions.length > 0 ? `Start Quiz (${selectedQuestions.length})` : 'Start Quiz'}
                </button>
                <button
                  onClick={handleAddToCalendar}
                  disabled={selectedQuestions.length === 0}
                  className="app-btn-secondary h-9 text-[13px] px-3.5 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                  Schedule
                </button>
                <button
                  onClick={() => setShowExportModal(true)}
                  disabled={selectedQuestions.length === 0}
                  className="app-btn-secondary h-9 text-[13px] px-3.5 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  Export
                </button>
              </div>
            </div>
          </div>

          {/* Questions List */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl flex-1 lg:overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 rounded-t-2xl">
              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Questions</span>
            </div>
            <div className="p-2 lg:h-full lg:overflow-hidden">
              {filteredQuestions.length === 0 ? (
                <div className="app-empty-state py-12">
                  <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <p className="text-[14px] font-medium text-slate-700 dark:text-slate-300 mb-1">No questions found</p>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400">Try adjusting your filters or add more questions to your question bank.</p>
                </div>
              ) : (
                <div className="lg:h-full">
                  <AnimatedQuestionList
                    questions={filteredQuestions}
                    selectedQuestions={selectedQuestions}
                    onQuestionToggle={handleQuestionToggle}
                    getQuestionStatus={getQuestionStatus}
                    isQuestionFlagged={isQuestionFlagged}
                    showGradients={true}
                    enableArrowNavigation={true}
                    displayScrollbar={true}
                    onCopyId={handleCopyId}
                  />
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </div>
      </div>

      {/* Calendar Modal */}
      {showCalendarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCalendarModal(false)}
          />
          
          {/* Modal Content */}
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full max-h-[90vh] overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Schedule Quiz</h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">Pick a date for your study session</p>
              </div>
              <button
                onClick={() => setShowCalendarModal(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                aria-label="Close"
              >
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            {/* Calendar */}
            <div className="p-5 overflow-y-auto max-h-[60vh]">
              <style>{`
                .qs-cal .react-calendar {
                  width: 100%;
                  background: white;
                  border: 1px solid #e2e8f0;
                  border-radius: 10px;
                  font-family: 'Inter', system-ui, sans-serif;
                  line-height: 1.125em;
                }
                .dark .qs-cal .react-calendar {
                  background: #1e293b;
                  border-color: #334155;
                  color: #f1f5f9;
                }
                .qs-cal .react-calendar__navigation {
                  display: flex;
                  height: 44px;
                  margin-bottom: 0.5em;
                  background: #f8fafc;
                  border-radius: 8px 8px 0 0;
                }
                .dark .qs-cal .react-calendar__navigation {
                  background: #0f172a;
                }
                .qs-cal .react-calendar__navigation button {
                  min-width: 44px;
                  background: none;
                  color: #1e293b;
                  font-size: 14px;
                  font-weight: 600;
                }
                .dark .qs-cal .react-calendar__navigation button { color: #f1f5f9; }
                .qs-cal .react-calendar__navigation button:enabled:hover,
                .qs-cal .react-calendar__navigation button:enabled:focus { background-color: #e2e8f0; }
                .dark .qs-cal .react-calendar__navigation button:enabled:hover,
                .dark .qs-cal .react-calendar__navigation button:enabled:focus { background-color: #1e293b; }
                .qs-cal .react-calendar__month-view__weekdays {
                  text-align: center;
                  text-transform: uppercase;
                  font-weight: 600;
                  font-size: 0.7em;
                  background: #f8fafc;
                  color: #64748b;
                  padding: 6px 0;
                }
                .dark .qs-cal .react-calendar__month-view__weekdays { background: #0f172a; color: #94a3b8; }
                .qs-cal .react-calendar__month-view__days__day--weekend { color: #334155; }
                .dark .qs-cal .react-calendar__month-view__days__day--weekend { color: #cbd5e1; }
                .qs-cal .react-calendar__month-view__days__day--neighboringMonth { color: #cbd5e1; }
                .dark .qs-cal .react-calendar__month-view__days__day--neighboringMonth { color: #475569; }
                .qs-cal .react-calendar__tile {
                  max-width: 100%;
                  padding: 8px 4px;
                  background: none;
                  text-align: center;
                  font-size: 13px;
                  font-weight: 500;
                  border-radius: 6px;
                  margin: 1px;
                  transition: background 0.15s;
                  min-height: 38px;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  color: #1e293b;
                }
                .dark .qs-cal .react-calendar__tile { color: #f1f5f9; }
                .qs-cal .react-calendar__tile:enabled:hover,
                .qs-cal .react-calendar__tile:enabled:focus { background-color: #eff6ff; color: #1d4ed8; }
                .dark .qs-cal .react-calendar__tile:enabled:hover,
                .dark .qs-cal .react-calendar__tile:enabled:focus { background-color: #1e3a5f; color: #93c5fd; }
                .qs-cal .react-calendar__tile--now { background: #dbeafe; color: #1e40af; font-weight: 700; }
                .dark .qs-cal .react-calendar__tile--now { background: #1e3a8a; color: #93c5fd; }
                .qs-cal .react-calendar__tile--active,
                .qs-cal .react-calendar__tile--hasActive { background: #3b82f6 !important; color: #fff !important; font-weight: 700; }
                .qs-cal .react-calendar__tile--active:enabled:hover,
                .qs-cal .react-calendar__tile--hasActive:enabled:hover { background: #2563eb !important; }
                .qs-cal .selected-blue { background: #3b82f6 !important; color: #fff !important; font-weight: 700; }
                .qs-cal .selected-blue-dark { background: #1e40af !important; color: #fff !important; font-weight: 700; }
                .qs-cal .today-outline { border: 2px solid #3b82f6 !important; background: #fff !important; color: #1e40af !important; font-weight: 700; }
                .qs-cal .today-outline-dark { border: 2px solid #60a5fa !important; background: #1e293b !important; color: #93c5fd !important; font-weight: 700; }
                .qs-cal .disabled { color: #cbd5e1 !important; pointer-events: none; opacity: 0.5; }
                .qs-cal .disabled-dark { color: #475569 !important; pointer-events: none; opacity: 0.4; }
              `}</style>
              
              <div className="qs-cal">
                <Calendar
                  onChange={setCalendarDate}
                  value={calendarDate}
                  className="rounded-lg"
                  minDate={new Date()}
                  tileClassName={({ date, view }) => {
                    if (view !== 'month') return '';
                    const dateStr = toLocalDateString(date);
                    const selectedStr = calendarDate ? toLocalDateString(calendarDate) : null;
                    if (selectedStr && dateStr === selectedStr) {
                      return document.documentElement.classList.contains('dark') ? 'selected-blue-dark' : 'selected-blue';
                    }
                    if (dateStr === today) {
                      return document.documentElement.classList.contains('dark') ? 'today-outline-dark' : 'today-outline';
                    }
                    const now = new Date();
                    if (date < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
                      return document.documentElement.classList.contains('dark') ? 'disabled-dark' : 'disabled';
                    }
                    return '';
                  }}
                />
              </div>
              
              {/* Quiz summary */}
              <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-700/60 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-700/30 border-b border-slate-200 dark:border-slate-700/60">
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Summary</span>
                </div>
                <div className="px-4 py-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[12px] text-slate-500 dark:text-slate-400">Questions</span>
                    <span className="text-[13px] font-semibold text-slate-800 dark:text-white">{selectedQuestions.length}</span>
                  </div>
                  <div className="flex justify-between items-start gap-4">
                    <span className="text-[12px] text-slate-500 dark:text-slate-400 flex-shrink-0">Date</span>
                    <span className="text-[12px] font-medium text-slate-700 dark:text-slate-300 text-right">
                      {calendarDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex gap-3">
              <button onClick={() => setShowCalendarModal(false)} className="app-btn-secondary flex-1 flex items-center justify-center">Cancel</button>
              <button
                onClick={handleSaveToCalendar}
                disabled={isScheduling}
                className="app-btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isScheduling ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                    </svg>
                    <span>Scheduling…</span>
                  </>
                ) : (
                  <span>Schedule Quiz</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed top-4 right-4 z-50">
          <div className={`rounded-xl shadow-lg border p-4 max-w-sm flex items-center gap-3 ${toastError ? 'bg-white dark:bg-slate-800 border-red-200 dark:border-red-500/30' : 'bg-white dark:bg-slate-800 border-emerald-200 dark:border-emerald-500/30'}`}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${toastError ? 'bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400' : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'}`}>
              {toastError ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{toastError ? 'Scheduling Failed' : 'Quiz Scheduled'}</p>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{toastError ? 'Please try again' : `Scheduled for ${toastDate}`}</p>
            </div>
            <button onClick={() => setShowToast(false)} className="flex-shrink-0 text-slate-400 hover:text-slate-600">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <dialog
          open
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 w-full h-full"
          onClick={(e) => { if (e.target === e.currentTarget) setShowExportModal(false); }}
        >
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Export Questions</h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">{selectedQuestions.length} questions selected</p>
              </div>
              <button
                onClick={() => setShowExportModal(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                aria-label="Close"
              >
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="px-6 py-5 space-y-2.5">
              {/* Copy CSV */}
              <button
                onClick={copySelectedQuestionsAsCSV}
                disabled={csvCopied}
                className={`w-full px-4 py-3.5 rounded-xl border transition-all text-left flex items-center gap-4 group ${
                  csvCopied
                    ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 cursor-default'
                    : 'border-slate-200 dark:border-slate-600/80 hover:border-blue-200 dark:hover:border-blue-600/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/40 hover:shadow-sm'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                  csvCopied ? 'bg-emerald-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 group-hover:bg-blue-50 dark:group-hover:bg-blue-900/30 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                }`}>
                  {csvCopied
                    ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-slate-800 dark:text-white">{csvCopied ? 'Copied!' : 'Copy as CSV'}</p>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">{csvCopied ? 'Questions copied to clipboard' : 'Paste into a spreadsheet or import tool'}</p>
                </div>
              </button>
              {/* Export PDF */}
              <button
                onClick={exportSelectedQuestionsAsPDF}
                disabled={isExporting}
                className={`w-full px-4 py-3.5 rounded-xl border transition-all text-left flex items-center gap-4 group ${
                  isExporting
                    ? 'border-slate-200 dark:border-slate-600/80 opacity-70 cursor-not-allowed'
                    : exportSuccess
                    ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 cursor-default'
                    : 'border-slate-200 dark:border-slate-600/80 hover:border-blue-200 dark:hover:border-blue-600/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/40 hover:shadow-sm'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                  exportSuccess ? 'bg-emerald-500 text-white'
                  : isExporting ? 'bg-slate-100 dark:bg-slate-700 text-slate-400'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 group-hover:bg-blue-50 dark:group-hover:bg-blue-900/30 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                }`}>
                  {isExporting
                    ? <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                    : exportSuccess
                    ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-slate-800 dark:text-white">
                    {isExporting ? 'Generating PDF…' : exportSuccess ? 'Downloaded!' : 'Export as PDF'}
                  </p>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isExporting ? 'Please wait, this may take a moment' : exportSuccess ? 'PDF saved successfully' : 'Download a formatted PDF of selected questions'}
                  </p>
                </div>
              </button>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700">
              <button onClick={() => setShowExportModal(false)} className="app-btn-secondary w-full flex items-center justify-center">Close</button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
};

export default QuestionSelector; 
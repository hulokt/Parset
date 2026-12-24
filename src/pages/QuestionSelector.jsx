// Question Bank — filter, select, export, and start quizzes from the catalog.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, CalendarDays, Download, Play, UsersThree } from '../components/ui/icons';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { routes } from '../app/routes';
import QuestionPreview from '../components/quiz/QuestionPreview';
import QuestionTable from '../components/quiz/QuestionTable';
import { Button, Chip, EmptyState, SearchInput, SegmentedControl, Skeleton } from '../components/ui/controls';
import { Select } from '../components/ui/overlays';
import { ExportDialog, QuizSetupDialog, ScheduleDialog } from '../features/bank/BankDialogs';
import { QUIZ_STATUS } from '../features/quiz/QuizManager';
import { useQuestionBankDeepSearch } from '../hooks/useQuestionBankDeepSearch';
import { useCalendarEvents, useQuestionAnswers } from '../hooks/useUserData';
import { SAT_SECTIONS, getDomainOptions, getQuestionTypeOptionsByDomain } from '../lib/constants/satDomains';
import { questionsToCsv } from '../lib/export/questionCsv';
import { filterPreviewsByLocalNeedle } from '../lib/previewText';
import { deriveBankFilterStatus } from '../lib/questionAttemptStatus';
import { applyQuestionBankParam, clearQuestionBankParams, loadSavedQuestionBankSection, parseQuestionBankParams, QUESTION_BANK_DEFAULTS, QUESTION_BANK_QUERY_MAX_CHARS, saveQuestionBankSection } from '../lib/questionBank/urlState';
import { fetchCatalogQuestionDetail, hydrateFullQuestionsInOrderForQuiz, hydrateQuestionImagesForQuestion } from '../lib/questionDetailFetch';
import { prepareQuestionsForQuiz } from '../lib/quiz/questionPrep';
import { formatRelativeTime } from '../lib/utils';
import { WatchLink } from '../features/tutorials/Watch';
import '../styles/pages/bank.css';

const STATUS_LABEL = { 'not-attempted': 'Unattempted', correct: 'Correct', incorrect: 'Incorrect', mixed: 'Mixed results' };

const all = (label, values) => values.map(value => ({ value, label: value === 'All' ? label : value === 'Not Attempted' ? 'Not attempted' : value }));

const QuestionSelector = ({
  questions,
  onStartQuiz,
  inProgressQuizzes,
  // Optional shared-cache props from AppContent:
  quizManager,
  completedQuizzes,
  questionAnswers,
  /** When true, status / answered-at use RPC summary (no full `quiz_responses` load). */
  useQuestionBankSummary = false,
  questionBankAnswerSummary = null,
  questionBankLatestAttempts = null,
}) => {
  const [isStartingQuiz, setIsStartingQuiz] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersReady, setFiltersReady] = useState(false);
  const urlState = useMemo(() => parseQuestionBankParams(searchParams), [searchParams]);
  const PAGE_SIZE = 50;

  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [filters, setFilters] = useState({
    section: SAT_SECTIONS.READING_WRITING,
    domain: 'All',
    questionType: 'All',
    difficulty: 'All',
    status: 'All',
  });
  const [searchQuery, setSearchQuery] = useState(urlState.q);
  const isSearchActive = searchQuery.trim().length > 0;
  const pendingSearchQuery = useRef(null);
  const [sortBy, setSortBy] = useState('random');
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportError, setExportError] = useState('');
  const [pdfExportState, setPdfExportState] = useState({ active: false, message: '' });
  const [csvCopied, setCsvCopied] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showQuizSetupModal, setShowQuizSetupModal] = useState(false);
  const { data: calendarEventsForModal, upsertOne: upsertCalendarEvent } = useCalendarEvents({
    enabled: showCalendarModal,
  });

  // Fallback to fetching only if not provided (non–Question Bank routes).
  const { data: questionAnswersFetched } = useQuestionAnswers({
    enabled: !questionAnswers && !useQuestionBankSummary,
  });
  const resolvedQuestionAnswers = questionAnswers ?? questionAnswersFetched;
  const managerInProgressQuizzes = inProgressQuizzes;
  const summaryByQuestionId =
    useQuestionBankSummary && questionBankAnswerSummary && typeof questionBankAnswerSummary === 'object'
      ? questionBankAnswerSummary
      : null;

  /** Answers that count toward Question Bank status (completed quizzes only). */
  const getCompletedQuizAnswers = React.useCallback(
    (questionId) => {
      if (!resolvedQuestionAnswers?.[questionId]) return [];
      const answers = resolvedQuestionAnswers[questionId];
      if (!Array.isArray(answers) || answers.length === 0) return [];

      return answers.filter((answer) => {
        const isFromCompletedQuiz =
          completedQuizzes &&
          completedQuizzes.some((quiz) => {
            const hasScore = quiz.score !== undefined && quiz.score !== null;
            const hasEndTime = quiz.endTime !== undefined && quiz.endTime !== null;
            const isCompleted = hasScore && hasEndTime;
            const isNewSystemCompleted = quiz.status === QUIZ_STATUS.COMPLETED;
            return (isCompleted || isNewSystemCompleted) && quiz.id === answer.quizId;
          });
        return isFromCompletedQuiz;
      });
    },
    [resolvedQuestionAnswers, completedQuizzes],
  );

  const getQuestionStatus = React.useCallback(
    (questionId) => {
      const key = String(questionId);
      if (summaryByQuestionId || questionBankLatestAttempts) {
        const s = summaryByQuestionId?.[key];
        const latest = questionBankLatestAttempts?.get(key) ?? null;
        const counts = s
          ? { correctCount: Number(s.correctCount) || 0, incorrectCount: Number(s.incorrectCount) || 0 }
          : null;
        if (!counts && !latest) return 'not-attempted';
        return deriveBankFilterStatus(counts, latest);
      }

      const completedAnswers = getCompletedQuizAnswers(questionId);
      if (completedAnswers.length === 0) return 'not-attempted';

      let latest = null;
      let bestTs = -1;
      let correctCount = 0;
      let incorrectCount = 0;
      for (const answer of completedAnswers) {
        if (typeof answer?.isCorrect !== 'boolean') continue;
        if (answer.isCorrect) correctCount += 1;
        else incorrectCount += 1;
        const ts = new Date(answer.answeredAt || answer.date || 0).getTime();
        if (Number.isFinite(ts) && ts >= bestTs) {
          bestTs = ts;
          latest = { isCorrect: answer.isCorrect };
        }
      }
      return deriveBankFilterStatus(
        { correctCount, incorrectCount },
        latest ? { questionId: key, isCorrect: latest.isCorrect, answeredAt: '' } : null,
      );
    },
    [getCompletedQuizAnswers, summaryByQuestionId, questionBankLatestAttempts],
  );

  /** Latest `answeredAt` among completed-quiz attempts (ms); 0 if none. */
  const getLatestCompletedAnsweredAtMs = React.useCallback(
    (questionId) => {
      const key = String(questionId);
      if (summaryByQuestionId) {
        const iso = summaryByQuestionId[key]?.lastAnsweredAt;
        if (!iso) return 0;
        const t = new Date(iso).getTime();
        return Number.isNaN(t) ? 0 : t;
      }

      const completedAnswers = getCompletedQuizAnswers(questionId);
      let maxT = 0;
      for (const a of completedAnswers) {
        const t = new Date(a.answeredAt || a.date || 0).getTime();
        if (!Number.isNaN(t) && t > maxT) maxT = t;
      }
      return maxT;
    },
    [getCompletedQuizAnswers, summaryByQuestionId],
  );

  /** Question Bank list: show last completed answer time when present. */
  const getBankListTimestampLine = React.useCallback(
    (question) => {
      if (!question?.id) return null;
      const answeredMs = getLatestCompletedAnsweredAtMs(question.id);
      if (answeredMs > 0) {
        const rel = formatRelativeTime(new Date(answeredMs).toISOString());
        return rel ? `Answered ${rel}` : null;
      }
      return null;
    },
    [getLatestCompletedAnsweredAtMs],
  );

  const isQuestionFlagged = React.useCallback(
    (questionId) => {
      const activeQuizzes = managerInProgressQuizzes || [];
      return activeQuizzes.some(
        (quiz) =>
          Array.isArray(quiz.flaggedQuestions) &&
          quiz.flaggedQuestions.includes(questionId),
      );
    },
    [managerInProgressQuizzes],
  );

  const [toast, setToast] = useState(null);
  const [scheduleError, setScheduleError] = useState('');
  const toastTimer = useRef(null);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const notify = (message, action) => {
    clearTimeout(toastTimer.current);
    setToast({ message, action });
    toastTimer.current = setTimeout(() => setToast(null), action ? 5000 : 2200);
  };
  const [previewTarget, setPreviewTarget] = useState(null);
  const [previewDetail, setPreviewDetail] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewRequest = useRef(0);

  const safeCalendarEvents = Array.isArray(calendarEventsForModal) ? calendarEventsForModal : [];

  const deepFilterSnapshot = useMemo(
    () => ({
      sourceUi: 'Official',
      section: filters.section,
      domain: filters.domain,
      questionType: filters.questionType,
      difficulty: filters.difficulty,
    }),
    [filters.section, filters.domain, filters.questionType, filters.difficulty],
  );

  const { debouncedTerm, deepRows, deepLoading, fireEnter } = useQuestionBankDeepSearch({
    searchQuery,
    filters: deepFilterSnapshot,
    debounceMs: 600,
    minChars: 3,
    limit: 400,
    offset: 0,
  });

  const openQuestionPreview = useCallback(async (question) => {
    if (!question?.id) return;
    const request = ++previewRequest.current;
    setPreviewTarget(question);
    setPreviewDetail(null);
    setPreviewLoading(true);
    try {
      const raw = await fetchCatalogQuestionDetail(question.id);
      if (raw) {
        const hydrated = await hydrateQuestionImagesForQuestion(raw);
        if (request === previewRequest.current) setPreviewDetail(hydrated);
      }
    } catch {
      // The drawer shows a retry action when detail is unavailable.
    } finally {
      if (request === previewRequest.current) setPreviewLoading(false);
    }
  }, []);

  // Mount once: URL wins for all filters. If URL has no section, restore section from localStorage only.
  useEffect(() => {
    if (filtersReady) return;
    if (!searchParams.has('section')) {
      const savedSection = loadSavedQuestionBankSection();
      if (savedSection && savedSection !== QUESTION_BANK_DEFAULTS.section) {
        setSearchParams(
          (prev) => applyQuestionBankParam(prev, 'section', savedSection, { resetPage: false }),
          { replace: true },
        );
        return;
      }
    }
    setFiltersReady(true);
  }, [searchParams, setSearchParams, filtersReady]);

  // Persist section only (not domain/search/sort/etc).
  useEffect(() => {
    if (!filtersReady) return;
    saveQuestionBankSection(urlState.section);
  }, [urlState.section, filtersReady]);

  // URL -> local state sync (single source of truth is the URL)
  useEffect(() => {
    const nextFilters = {
      section: urlState.section,
      domain: urlState.domain,
      questionType: urlState.questionType,
      difficulty: urlState.difficulty,
      status: urlState.status,
    };
    const sameFilters =
      filters.section === nextFilters.section &&
      filters.domain === nextFilters.domain &&
      filters.questionType === nextFilters.questionType &&
      filters.difficulty === nextFilters.difficulty &&
      filters.status === nextFilters.status;
    if (!sameFilters) setFilters(nextFilters);
    if (sortBy !== urlState.sort) setSortBy(urlState.sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlState.section, urlState.domain, urlState.questionType, urlState.difficulty, urlState.status, urlState.sort]);

  useEffect(() => {
    pendingSearchQuery.current = null;
    setSearchQuery(urlState.q);
  }, [urlState.q]);

  // Drop selections from other sections when switching Reading & Writing ↔ Math.
  useEffect(() => {
    setSelectedQuestions((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.filter((id) => {
        const q = questions.find((item) => item.id === id);
        return q && q.section === filters.section;
      });
      return next.length === prev.length ? prev : next;
    });
  }, [filters.section, questions]);

  // Debounced search -> URL (replace history to avoid spam). `q` is clamped in applyQuestionBankParam.
  useEffect(() => {
    const trimmed = (debouncedTerm || '').trim();
    if (trimmed !== pendingSearchQuery.current) return;
    pendingSearchQuery.current = null;
    if (trimmed === (urlState.q || '')) return;
    setSearchParams((prev) => applyQuestionBankParam(prev, 'q', trimmed, { resetPage: true }), { replace: true });
  }, [debouncedTerm, setSearchParams, urlState.q]);

  const taxonomyFiltered = useMemo(() => {
    let arr = Array.isArray(questions) ? [...questions] : [];
    arr = arr.filter((q) => q.section === filters.section);
    if (filters.domain !== 'All') arr = arr.filter((q) => q.domain === filters.domain);
    if (filters.questionType !== 'All') arr = arr.filter((q) => q.questionType === filters.questionType);
    if (filters.difficulty !== 'All') arr = arr.filter((q) => q.difficulty === filters.difficulty);
    return arr;
  }, [questions, filters.section, filters.domain, filters.questionType, filters.difficulty]);

  const localSearchPool = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return taxonomyFiltered;
    return filterPreviewsByLocalNeedle(taxonomyFiltered, q);
  }, [taxonomyFiltered, searchQuery]);

  // Short queries filter locally; 3+ chars use server deep search when results are ready.
  const effectivePool = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length >= 3 && deepRows !== null) return deepRows;
    return localSearchPool;
  }, [searchQuery, deepRows, localSearchPool]);

  const applySorting = React.useCallback(
    (questionsToSort) => {
      if (!questionsToSort || questionsToSort.length === 0) {
        return [];
      }

      const sortedQuestions = [...questionsToSort];

      switch (sortBy) {
        case 'random': {
          const copy = [...sortedQuestions];
          for (let i = copy.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
          }
          return copy;
        }

        case 'unsolved-first': {
          const result = sortedQuestions.sort((a, b) => {
            const statusA = getQuestionStatus(a.id);
            const statusB = getQuestionStatus(b.id);

            const getPriority = (status) => {
              switch (status) {
                case 'not-attempted':
                  return 1;
                case 'incorrect':
                  return 2;
                case 'mixed':
                  return 3;
                case 'correct':
                  return 4;
                default:
                  return 5;
              }
            };

            const priorityA = getPriority(statusA);
            const priorityB = getPriority(statusB);

            if (priorityA !== priorityB) {
              return priorityA - priorityB;
            }

            const dateA = new Date(a.createdAt || a.id || 0);
            const dateB = new Date(b.createdAt || b.id || 0);
            return dateB - dateA;
          });

          return result;
        }

        case 'answered-at-latest': {
          return sortedQuestions.sort((a, b) => {
            const tb = getLatestCompletedAnsweredAtMs(b.id);
            const ta = getLatestCompletedAnsweredAtMs(a.id);
            if (tb !== ta) return tb - ta;
            const dateA = new Date(a.createdAt || a.id || 0).getTime();
            const dateB = new Date(b.createdAt || b.id || 0).getTime();
            return dateB - dateA;
          });
        }

        default: {
          return sortedQuestions;
        }
      }
    },
    [sortBy, getQuestionStatus, getLatestCompletedAnsweredAtMs],
  );

  const filteredQuestions = useMemo(() => {
    let filtered = [...effectivePool];

    filtered = filtered.filter((q) => !q.hidden);

    filtered = filtered.filter((q) => q.section === filters.section);

    if (filters.domain !== 'All') {
      filtered = filtered.filter((q) => q.domain === filters.domain);
    }

    if (filters.questionType !== 'All') {
      filtered = filtered.filter((q) => q.questionType === filters.questionType);
    }

    if (filters.difficulty !== 'All') {
      filtered = filtered.filter((q) => q.difficulty === filters.difficulty);
    }

    if (filters.status !== 'All') {
      filtered = filtered.filter((q) => {
        const status = getQuestionStatus(q.id);

        switch (filters.status) {
          case 'Attempted':
            return status !== 'not-attempted';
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

    const sorted = searchQuery.trim() ? filtered : applySorting(filtered);
    return sorted;
  }, [
    effectivePool,
    filters.section,
    filters.domain,
    filters.questionType,
    filters.difficulty,
    filters.status,
    searchQuery,
    applySorting,
    getQuestionStatus,
    isQuestionFlagged,
  ]);

  const handleSearchChange = (e) => {
    let query = e.target.value;
    if (query.length > QUESTION_BANK_QUERY_MAX_CHARS) {
      query = query.slice(0, QUESTION_BANK_QUERY_MAX_CHARS);
    }
    pendingSearchQuery.current = query.trim();
    setSearchQuery(query);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      fireEnter();
    }
  };

  const handleCopyId = (question, event) => {
    event.stopPropagation();
    const satId = String(
      question?.questionBankItemId ?? question?.question_bank_item_id ?? ''
    ).trim();
    const catalogId = String(question?.id ?? '').trim();
    const useSat = satId.length > 0;
    const textToCopy = useSat ? satId : catalogId;
    if (!textToCopy) return;
    if (!navigator.clipboard) return notify('The ID could not be copied');
    navigator.clipboard.writeText(textToCopy).then(
      () => notify('Question ID copied'),
      () => notify('The ID could not be copied'),
    );
  };

  const handleFilterChange = (field, value) => {
    const wasAllStatus = urlState.status === 'All';
    setSearchParams((prev) => {
      let next = applyQuestionBankParam(prev, field, value, { resetPage: true });
      if (
        field === 'status' &&
        wasAllStatus &&
        value !== 'All' &&
        value !== 'Not Attempted'
      ) {
        next = applyQuestionBankParam(next, 'sort', 'answered-at-latest', { resetPage: false });
      }
      return next;
    });
  };

  const handleClearAllFilters = () => {
    setSearchParams(prev => {
      const next = clearQuestionBankParams(prev);
      const sort = prev.get('sort');
      if (sort && sort !== 'random') next.set('sort', sort);
      return next;
    });
  };

  const totalPages = Math.max(1, Math.ceil((filteredQuestions.length || 0) / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, urlState.page), totalPages);
  const pagedQuestions = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, currentPage]);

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

  const resolveBankPreviewRow = React.useCallback(
    (questionId) =>
      filteredQuestions.find((q) => q.id === questionId) ??
      questions.find((q) => q.id === questionId),
    [filteredQuestions, questions],
  );

  const buildQuizSetupOptions = ({ quizMode, timerType, durationMinutes }) => {
    const limit = timerType === 'countdown' ? Math.max(1, Math.round(durationMinutes)) : null;
    return { quizMode, timerType, durationMinutes: limit, timeLimitSeconds: limit ? limit * 60 : null, startedFrom: 'question_bank' };
  };

  // Hydrate full question rows (images, choices) before handing off to the quiz shell.
  const startingQuizRef = useRef(false);
  const [setupError, setSetupError] = useState("");
  const launchQuizWithSetup = async (setupOptions) => {
    if (startingQuizRef.current) return;
    const orderedPreviews = selectedQuestions
      .map((questionId) => resolveBankPreviewRow(questionId))
      .filter(Boolean);
    if (!orderedPreviews.length) return;

    startingQuizRef.current = true;
    setSetupError("");
    setIsStartingQuiz(true);
    try {
      const orderedIds = orderedPreviews.map((p) => ({
        id: p.id,
        origin: 'catalog',
      }));
      const full = await hydrateFullQuestionsInOrderForQuiz(orderedIds);
      if (!full.length) throw new Error('No questions available');
      const prepared = prepareQuestionsForQuiz(full, {
        shuffleOrder: sortBy === 'random',
        shuffleChoices: false,
      });
      await Promise.resolve(onStartQuiz(prepared, setupOptions));
      setShowQuizSetupModal(false);
    } catch {
      setSetupError("The quiz could not start. Your selection is still here. Try again.");
    } finally {
      startingQuizRef.current = false;
      setIsStartingQuiz(false);
    }
  };

  const handleOpenQuizSetup = () => {
    if (!selectedQuestions.length) return;
    setSetupError('');
    setShowQuizSetupModal(true);
  };

  const handleAddToCalendar = () => {
    
    if (selectedQuestions.length === 0) {
      return;
    }
    setScheduleError('');
    setShowCalendarModal(true);
  };

  const handleSaveToCalendar = async (calendarDate) => {
    if (isScheduling) return;
    setIsScheduling(true);
    setScheduleError('');
    try {
      const orderedPreviews = selectedQuestions
        .map((questionId) => resolveBankPreviewRow(questionId))
        .filter(Boolean);

      if (orderedPreviews.length === 0) {
        setIsScheduling(false);
        return;
      }

      const selectedQuestionData = await hydrateFullQuestionsInOrderForQuiz(
        orderedPreviews.map((p) => ({ id: p.id, origin: 'catalog' })),
      );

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
        notify('This quiz is already on your calendar that day', { to: `${routes.calendar}?day=${dayKey}`, label: 'Open calendar' });
        setIsScheduling(false);
        setShowCalendarModal(false);
        return;
      }
      
      // Create planned quiz
      const draftQuiz = quizManager.createPlannedQuiz(selectedQuestionData, calendarDate.toISOString());
      const plannedQuiz = await quizManager.addQuiz(draftQuiz);
      
      // Save calendar event
      const newCalendarEvent = { 
        id: Date.now(),
        date: dayKey, 
        type: 'quiz', 
        title: `Quiz #${plannedQuiz.quizNumber}`, 
        quizId: plannedQuiz.id,
        quizNumber: plannedQuiz.quizNumber,
        status: 'planned',
        totalQuestions: selectedQuestionData.length,
        questions: selectedQuestionData,
        metadata: {
          quizNumber: plannedQuiz.quizNumber,
          totalQuestions: selectedQuestionData.length,
          plannedDate: plannedQuiz.plannedDate,
          question_ids: selectedQuestionData.map((q) => String(q.id)),
        },
      };
      
      if (typeof upsertCalendarEvent !== 'function') {
        throw new Error('Calendar is not ready. Try again in a moment.');
      }
      await upsertCalendarEvent(newCalendarEvent);

      notify(`Scheduled for ${calendarDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`, { to: `${routes.calendar}?day=${dayKey}`, label: 'Open calendar' });
      setIsScheduling(false);
      setShowCalendarModal(false);
      setSelectedQuestions([]);
    } catch {
      setIsScheduling(false);
      setScheduleError('The quiz could not be scheduled. Try again.');
    }
  };

  // Get unique values for filter options
  const sections = Object.values(SAT_SECTIONS);
  
  const getAvailableDomains = () => ['All', ...getDomainOptions(filters.section)];
  
  const domains = getAvailableDomains();
  
  const getAvailableQuestionTypes = () => [
    'All',
    ...getQuestionTypeOptionsByDomain(filters.section, filters.domain),
  ];
  
  const questionTypes = getAvailableQuestionTypes();
  const difficulties = ['All', 'Easy', 'Medium', 'Hard'];

  const loadSelected = async () => {
    const rows = selectedQuestions.map(resolveBankPreviewRow).filter(Boolean);
    const full = (await hydrateFullQuestionsInOrderForQuiz(rows.map(row => ({ id: row.id, origin: 'catalog' })))).filter(question => !question.hidden);
    if (!full.length) throw new Error('No questions');
    return full;
  };
  const copySelectedQuestionsAsCSV = async () => {
    setExportError('');
    try {
      await navigator.clipboard.writeText(questionsToCsv(await loadSelected()));
      setCsvCopied(true);
      setTimeout(() => { setCsvCopied(false); setShowExportModal(false); }, 1200);
    } catch { setExportError('The questions could not be copied. Try again.'); }
  };

  const runPdfExport = async (mode) => {
    setExportError('');
    setPdfExportState({ active: true, message: 'Preparing your questions' });
    try {
      const full = await loadSelected();
      const { downloadSatQuestionBankPdf } = await import('../lib/export/questionBankPdfExport.js');
      await downloadSatQuestionBankPdf(full, { mode, onProgress: (message) => setPdfExportState({ active: true, message }) });
      setShowExportModal(false);
    } catch { setExportError('The PDF could not be made. Try again.'); }
    finally { setPdfExportState({ active: false, message: '' }); }
  };

  const selectedCount = selectedQuestions.length;
  const selectedPreviews = showQuizSetupModal || showCalendarModal || showExportModal ? selectedQuestions.map(resolveBankPreviewRow).filter(Boolean) : [];
  const filterFields = [
    { label: 'Topic', key: 'domain', options: all('All topics', domains) },
    { label: 'Skill', key: 'questionType', options: all('All skills', questionTypes) },
    { label: 'Difficulty', key: 'difficulty', options: all('All levels', difficulties) },
    { label: 'Status', key: 'status', options: all('Any status', ['All', 'Not Attempted', 'Attempted', 'Correct', 'Incorrect', 'Mixed', 'Flagged']) },
  ];
  const activeFilters = filterFields.filter(({ key }) => filters[key] !== QUESTION_BANK_DEFAULTS[key]);
  const goToPage = (page) => {
    setSearchParams(prev => applyQuestionBankParam(prev, 'page', page, { resetPage: false }));
  };
  const togglePage = (on) => {
    const ids = pagedQuestions.map(question => question.id);
    setSelectedQuestions(prev => on ? [...new Set([...prev, ...ids])] : prev.filter(id => !ids.includes(id)));
  };
  const loading = deepLoading || !questions?.length;

  return (
    <div className="ps-page bank">
      <header className="ps-header"><div className="watch-title"><h1 className="ps-title">Question Bank</h1><WatchLink id="question-bank" /></div>
        <SearchInput label="Search by keyword or question ID" value={searchQuery} onChange={handleSearchChange} onKeyDown={handleSearchKeyDown} /></header>
      <div className="bank__filters" role="group" aria-label="Filters">
        <SegmentedControl label="Section" value={filters.section} onChange={value => handleFilterChange('section', value)} options={sections.map(value => ({ value, label: value }))} />
        {filterFields.map(({ key, label, options }) => <Select key={key} label={label} value={filters[key]} active={filters[key] !== QUESTION_BANK_DEFAULTS[key]} options={options} onChange={value => handleFilterChange(key, value)} />)}
        <Select className="bank__sort" label="Sort" prefix="Sort" value={sortBy} disabled={isSearchActive} onChange={value => setSearchParams(prev => applyQuestionBankParam(prev, 'sort', value, { resetPage: true }))} options={[{ value: 'random', label: 'Shuffled' }, { value: 'unsolved-first', label: 'Unsolved first' }, { value: 'answered-at-latest', label: 'Last answered' }]} />
      </div>
      <div className="bank__applied"><span role="status">{deepLoading ? 'Searching' : `${filteredQuestions.length.toLocaleString()} question${filteredQuestions.length === 1 ? '' : 's'}`}</span>
        {activeFilters.map(({ key, label }) => <Chip key={key} label={`Remove ${label.toLowerCase()} filter`} onRemove={() => handleFilterChange(key, QUESTION_BANK_DEFAULTS[key])}>{filters[key] === 'Not Attempted' ? 'Not attempted' : filters[key]}</Chip>)}
        {activeFilters.length > 1 && <Button size="sm" variant="ghost" onClick={handleClearAllFilters}>Clear all</Button>}</div>

      {pagedQuestions.length > 0 ? <>
        <QuestionTable label="Question list" questions={pagedQuestions} selected={selectedQuestions} onToggle={handleQuestionToggle} onTogglePage={togglePage} onPreview={openQuestionPreview} onCopyId={handleCopyId}
          page={currentPage} pages={totalPages} pageSize={PAGE_SIZE} total={filteredQuestions.length} onPage={goToPage}
          columns={[{ head: 'Status', width: '136px', cell: question => { const status = getQuestionStatus(question.id); return <span className="q-status" data-status={status} title={getBankListTimestampLine(question) || undefined}><i aria-hidden="true" />{STATUS_LABEL[status] ?? STATUS_LABEL['not-attempted']}{isQuestionFlagged(question.id) && <Bookmark weight="fill" aria-label="Marked for review" />}</span>; } }]}
          toolbar={<><span role="status">{selectedCount.toLocaleString()} selected</span>
            <Button size="sm" variant="ghost" disabled={selectedCount >= filteredQuestions.length} onClick={handleSelectAll}><span className="q-table__wide">Select all</span> {filteredQuestions.length.toLocaleString()}</Button>
            {selectedCount > 0 && <Button size="sm" variant="ghost" onClick={handleDeselectAll}>Clear</Button>}
            <span className="q-table__actions"><Button icon={CalendarDays} disabled={!selectedCount} aria-label="Schedule" onClick={handleAddToCalendar}><span>Schedule</span></Button>
              <Button icon={UsersThree} disabled={!selectedCount} aria-label="Study together" onClick={() => navigate(routes.studyTogether, { state: { newRoom: { chosen: selectedQuestions.map(String) } } })}><span>Study together</span></Button>
              <Button icon={Download} disabled={!selectedCount} aria-label="Export" onClick={() => { setExportError(''); setShowExportModal(true); }}><span>Export</span></Button>
              <Button variant="primary" icon={Play} disabled={!selectedCount} busy={isStartingQuiz} onClick={handleOpenQuizSetup}>Start quiz</Button></span></>} />
      </> : loading ? <div className="bank__loading" role="status"><span className="ps-sr">Loading questions</span>{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} height={52} />)}</div>
        : <EmptyState title="No questions match" actions={<Button onClick={() => { setSearchQuery(''); handleClearAllFilters(); }}>Clear filters</Button>}>Try another word, or remove a filter.</EmptyState>}

      

      {showQuizSetupModal && <QuizSetupDialog questions={selectedPreviews} busy={isStartingQuiz} error={setupError} onStart={options => void launchQuizWithSetup(buildQuizSetupOptions(options))} onClose={() => setShowQuizSetupModal(false)} />}
      {showCalendarModal && <ScheduleDialog questions={selectedPreviews} busy={isScheduling} error={scheduleError} onSchedule={handleSaveToCalendar} onClose={() => setShowCalendarModal(false)} />}
      {showExportModal && <ExportDialog questions={selectedPreviews} pdf={pdfExportState} copied={csvCopied} error={exportError} onCopy={copySelectedQuestionsAsCSV} onPdf={runPdfExport} onClose={() => setShowExportModal(false)} />}
      {previewTarget && <QuestionPreview key={previewTarget.id} context={previewTarget} detail={previewDetail} loading={previewLoading} onRetry={() => openQuestionPreview(previewTarget)}
        action={<Button className="bank__preview-select" aria-pressed={selectedQuestions.includes(previewTarget.id)} onClick={() => handleQuestionToggle(previewTarget.id)}>{selectedQuestions.includes(previewTarget.id) ? 'Remove from quiz' : 'Add to quiz'}</Button>}
        onClose={() => { previewRequest.current += 1; setPreviewTarget(null); setPreviewDetail(null); }} />}
      {toast && <div className="ps-toast" role="status">{toast.message}{toast.action && <Link to={toast.action.to}>{toast.action.label}</Link>}</div>}
    </div>
  );
};

export default QuestionSelector;

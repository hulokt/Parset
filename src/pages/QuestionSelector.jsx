// Question Bank — filter, select, export, and start quizzes from the catalog.
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import AnimatedQuestionList from '../components/common/AnimatedQuestionList';
import { useCalendarEvents, useQuestionAnswers } from '../hooks/useUserData';
import { QUIZ_STATUS } from '../features/quiz/QuizManager';
import { 
  SAT_SECTIONS, 
  getDomainOptions, 
  getQuestionTypeOptionsByDomain,
  READING_WRITING_QUESTION_TYPES_BY_DOMAIN,
  MATH_QUESTION_TYPES_BY_DOMAIN
} from '../lib/constants/satDomains';
import Calendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import {
  fetchCatalogQuestionDetail,
  hydrateFullQuestionsInOrderForQuiz,
  hydrateQuestionImagesForQuestion,
} from '../lib/questionDetailFetch';
import QuestionPreviewModal from '../components/common/QuestionPreviewModal';
import { useAuth } from '../contexts/AuthContext';
import { useQuestionBankDeepSearch } from '../hooks/useQuestionBankDeepSearch';
import { filterPreviewsByLocalNeedle } from '../lib/previewText';
import { awardPoints } from '../lib/userPoints';
import PointsAnimation from '../components/common/PointsAnimation';
import { SAT_PDF_EXPORT_MODE } from '../lib/export/questionBankPdfExport';
import {
  applyQuestionBankParam,
  clearQuestionBankParams,
  loadSavedQuestionBankSection,
  parseQuestionBankParams,
  QUESTION_BANK_DEFAULTS,
  QUESTION_BANK_QUERY_MAX_CHARS,
  saveQuestionBankSection,
} from '../lib/questionBank/urlState';
import { DownloadPdfIcon } from '../components/icons/DownloadPdfIcon';
import { formatRelativeTime } from '../lib/utils';
import { prepareQuestionsForQuiz } from '../lib/quiz/questionPrep';
import { deriveBankFilterStatus } from '../lib/questionAttemptStatus';

const QB_FILTERS_PANEL_ID = 'question-bank-filters-panel';

const QuestionSelector = ({
  questions,
  onStartQuiz,
  onResumeQuiz,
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
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [sortBy, setSortBy] = useState('random');
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportModalPanel, setExportModalPanel] = useState('main');
  const [pdfExportState, setPdfExportState] = useState({ active: false, message: '' });
  const [csvCopied, setCsvCopied] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showQuizSetupModal, setShowQuizSetupModal] = useState(false);
  const [quizSetupMode, setQuizSetupMode] = useState('practice');
  const [quizSetupTimer, setQuizSetupTimer] = useState('stopwatch');
  const [quizSetupMinutes, setQuizSetupMinutes] = useState(10);
  const [quizSetupCustomMinutes, setQuizSetupCustomMinutes] = useState(20);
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

  const [calendarDate, setCalendarDate] = useState(new Date());
  const [showToast, setShowToast] = useState(false);
  const [toastDate, setToastDate] = useState('');
  const [toastError, setToastError] = useState(false);
  /** Filters panel: collapsed on phone, expanded on desktop (top bar carries the page title on small screens). */
  const [bankFiltersOpen, setBankFiltersOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 901px)').matches;
  });
  const bankSearchInputRef = useRef(null);
  const [bankSearchOpen, setBankSearchOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [previewDetail, setPreviewDetail] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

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

  useEffect(() => {
    setIsSearchActive(searchQuery.trim().length > 0);
  }, [searchQuery]);

  useEffect(() => {
    if (searchQuery.trim()) setBankSearchOpen(true);
  }, [searchQuery]);

  useEffect(() => {
    if (!bankSearchOpen) return undefined;
    const id = requestAnimationFrame(() => bankSearchInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [bankSearchOpen]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && bankSearchOpen && !searchQuery.trim()) {
        setBankSearchOpen(false);
        bankSearchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bankSearchOpen, searchQuery]);

  const toggleBankSearch = useCallback(() => {
    if (bankSearchOpen) {
      if (!searchQuery.trim()) setBankSearchOpen(false);
      else bankSearchInputRef.current?.focus();
    } else {
      setBankSearchOpen(true);
    }
  }, [bankSearchOpen, searchQuery]);

  const clearBankSearch = useCallback(() => {
    setSearchQuery('');
    setIsSearchActive(false);
    setSearchParams((prev) => applyQuestionBankParam(prev, 'q', '', { resetPage: true }), { replace: true });
    requestAnimationFrame(() => bankSearchInputRef.current?.focus());
  }, [setSearchParams]);

  const openQuestionPreview = useCallback(async (question) => {
    if (!question?.id) return;
    setPreviewTarget(question);
    setPreviewDetail(null);
    setPreviewLoading(true);
    try {
      const raw = await fetchCatalogQuestionDetail(question.id);
      if (raw) {
        const hydrated = await hydrateQuestionImagesForQuestion(raw);
        setPreviewDetail(hydrated);
      }
    } finally {
      setPreviewLoading(false);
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
    if (searchQuery !== urlState.q) setSearchQuery(urlState.q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlState.section, urlState.domain, urlState.questionType, urlState.difficulty, urlState.status, urlState.sort, urlState.q]);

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
    const inputTrimmed = searchQuery.trim();
    // Ignore stale debounced values (e.g. user cleared via X before debounce fired).
    if (trimmed !== inputTrimmed) return;
    if (trimmed === (urlState.q || '')) return;
    setSearchParams((prev) => applyQuestionBankParam(prev, 'q', trimmed, { resetPage: true }), { replace: true });
  }, [debouncedTerm, searchQuery, setSearchParams, urlState.q]);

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
    setSearchQuery(query);
    setIsSearchActive(query.trim().length > 0);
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
    navigator.clipboard.writeText(textToCopy).then(() => {
      // Show a brief notification
      const notification = document.createElement('div');
      notification.textContent = useSat
        ? 'SAT question ID copied to clipboard!'
        : 'Question ID copied to clipboard!';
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
      void err
    });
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
    setSearchParams((prev) => clearQuestionBankParams(prev));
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

  const buildQuizSetupOptions = (overrides = {}) => {
    const mode = overrides.quizMode ?? quizSetupMode;
    const timer = overrides.timerType ?? quizSetupTimer;
    const minutesPreset = overrides.durationMinutes ?? quizSetupMinutes;
    const customMinutes = overrides.customMinutes ?? quizSetupCustomMinutes;
    const durationMinutes =
      timer === 'countdown'
        ? Math.max(
            1,
            Math.round(
              Number(minutesPreset === 'custom' ? customMinutes : minutesPreset) || 10,
            ),
          )
        : null;
    return {
      quizMode: mode === 'testing' ? 'testing' : 'practice',
      timerType: timer === 'countdown' ? 'countdown' : 'stopwatch',
      durationMinutes,
      timeLimitSeconds:
        timer === 'countdown' && durationMinutes ? durationMinutes * 60 : null,
      startedFrom: 'question_bank',
    };
  };

  // Hydrate full question rows (images, choices) before handing off to the quiz shell.
  const launchQuizWithSetup = async (setupOptions) => {
    const orderedPreviews = selectedQuestions
      .map((questionId) => resolveBankPreviewRow(questionId))
      .filter(Boolean);
    if (!orderedPreviews.length) return;

    setIsStartingQuiz(true);
    try {
      const orderedIds = orderedPreviews.map((p) => ({
        id: p.id,
        origin: 'catalog',
      }));
      const full = await hydrateFullQuestionsInOrderForQuiz(orderedIds);
      if (!full.length) return;
      const prepared = prepareQuestionsForQuiz(full, {
        shuffleOrder: sortBy === 'random',
        shuffleChoices: false,
      });
      await Promise.resolve(onStartQuiz(prepared, setupOptions));
      setShowQuizSetupModal(false);
    } catch {
      /* ignore */
    } finally {
      setIsStartingQuiz(false);
    }
  };

  const handleOpenQuizSetup = () => {
    if (selectedQuestions.length === 0) return;
    setQuizSetupMode('practice');
    setQuizSetupTimer('stopwatch');
    setQuizSetupMinutes(10);
    setShowQuizSetupModal(true);
  };

  const handleStartQuiz = handleOpenQuizSetup;

  const handleConfirmQuizSetup = () => {
    void launchQuizWithSetup(buildQuizSetupOptions());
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

      setToastDate(calendarDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }));
      setToastError(false);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 4000);
      setIsScheduling(false);
      setShowCalendarModal(false);
      setSelectedQuestions([]);
    } catch (err) {
      setIsScheduling(false);
      const msg = err && typeof err === 'object' && 'message' in err ? String(err.message) : 'Scheduling failed';
      setToastDate(msg);
      setToastError(true);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 5000);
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

  const copySelectedQuestionsAsCSV = async () => {
    const orderedPreviews = selectedQuestions
      .map((questionId) => resolveBankPreviewRow(questionId))
      .filter(Boolean);

    if (orderedPreviews.length === 0) {
      alert('No questions selected.');
      return;
    }

    let exportableQuestions = [];
    try {
      exportableQuestions = (
        await hydrateFullQuestionsInOrderForQuiz(
          orderedPreviews.map((p) => ({ id: p.id, origin: 'catalog' })),
        )
      ).filter((q) => !q.hidden);
    } catch {
      alert('Could not load full question details for export. Please try again.');
      return;
    }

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
      const passageImageValue = question.passageImagePath || question.passageImage;
      if (passageImageValue) {
        const imageMarker = '[IMAGE_DATA]';
        const imageEndMarker = '[/IMAGE_DATA]';
        // Add image data after text (or as standalone if no text)
        if (passageContent.trim()) {
          passageContent = `${passageContent} ${imageMarker}${passageImageValue}${imageEndMarker}`;
        } else {
          passageContent = `${imageMarker}${passageImageValue}${imageEndMarker}`;
        }
      }

      // Combine explanation text and image into a single field
      let explanationContent = question.explanation || '';
      
      // If there's an explanation image, add it to the explanation content with a special marker
      const explanationImageValue = question.explanationImagePath || question.explanationImage;
      if (explanationImageValue) {
        const imageMarker = '[IMAGE_DATA]';
        const imageEndMarker = '[/IMAGE_DATA]';
        // Add image data after text (or as standalone if no text)
        if (explanationContent.trim()) {
          explanationContent = `${explanationContent} ${imageMarker}${explanationImageValue}${imageEndMarker}`;
        } else {
          explanationContent = `${imageMarker}${explanationImageValue}${imageEndMarker}`;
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
        setExportModalPanel('main');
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
          setExportModalPanel('main');
        }, 1500);
      } catch (fallbackErr) {
        alert('Failed to copy to clipboard. Please try again.');
      }
      
      document.body.removeChild(textArea);
    }
  };

  const closeExportModal = () => {
    if (pdfExportState.active) return;
    setShowExportModal(false);
    setExportModalPanel('main');
  };

  // Lazy-load PDF builder after hydrating selected questions from the catalog.
  const runPdfExport = async (mode) => {
    const orderedPreviews = selectedQuestions
      .map((questionId) => resolveBankPreviewRow(questionId))
      .filter(Boolean);

    if (!orderedPreviews.length) {
      alert('No questions selected.');
      return;
    }

    setPdfExportState({ active: true, message: 'Preparing selected questions' });
    try {
      const hydrated = (
        await hydrateFullQuestionsInOrderForQuiz(
          orderedPreviews.map((p) => ({ id: p.id, origin: 'catalog' })),
        )
      ).filter((q) => !q.hidden);

      if (!hydrated.length) {
        throw new Error('Could not load full question details for export.');
      }

      const { downloadSatQuestionBankPdf } = await import('../lib/export/questionBankPdfExport.js');

      await downloadSatQuestionBankPdf(hydrated, {
        mode,
        onProgress: (message) => setPdfExportState({ active: true, message }),
      });
    } catch (error) {
      alert(`Error generating PDF: ${error?.message || 'Export failed'}`);
    } finally {
      setPdfExportState({ active: false, message: '' });
      setShowExportModal(false);
      setExportModalPanel('main');
    }
  };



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

  return (
    <div className="relative h-full overflow-hidden flex flex-col" style={{ background: 'var(--paper)' }}>
      <div className="relative z-10 flex flex-col h-full">
      {/* Editorial page hero — use same shell padding as other dashboard pages
          so .app-content rules restore horizontal inset next to the sidebar */}
      <div className="page-hero" style={{ margin: 0, padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}>
        <div>
          <span className="eyebrow">Study · Question bank</span>
          <h1 className="headline-lg">
            Build a <em>custom</em> quiz.
          </h1>
          <p>
            Browse, filter, and sequence questions from your library — then
            launch a focused practice session.
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        <div className="w-full px-4 sm:px-6 pt-2 pb-3 lg:h-full min-h-0 flex flex-col lg:pb-6 pb-20">
          <div className="w-full max-w-7xl mx-auto lg:h-full min-h-0 flex flex-col">
          
          {/* Filters + search + toolbar — compact chevron toggle on all breakpoints */}
          <div className="app-filter-row app-filter-row--compact mb-2 flex-shrink-0">
            <div className="qb-filters-header">
              <div className="qb-filters-header__labels">
                <span className="qb-filters-header__title">Filter &amp; Sort</span>
                {isSearchActive && (
                  <span className="qb-filters-relevance">Sorted by relevance</span>
                )}
              </div>
              <button
                type="button"
                className="qb-filters-chevron"
                onClick={() => setBankFiltersOpen((v) => !v)}
                aria-expanded={bankFiltersOpen}
                aria-controls={QB_FILTERS_PANEL_ID}
                aria-label={bankFiltersOpen ? 'Collapse filters and search' : 'Expand filters and search'}
              >
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>

            <div
              id={QB_FILTERS_PANEL_ID}
              className={`qb-filters-collapse ${bankFiltersOpen ? 'qb-filters-collapse--open' : ''}`}
            >
              <div className="qb-filters-collapse__inner">
              <div className="qb-filters-controls">
              <div className="qb-filters-grid">
                {[
                  { label: 'Section', value: filters.section, key: 'section', options: sections },
                  { label: 'Domain', value: filters.domain, key: 'domain', options: domains },
                  { label: 'Type', value: filters.questionType, key: 'questionType', options: questionTypes },
                  { label: 'Difficulty', value: filters.difficulty, key: 'difficulty', options: difficulties },
                  { label: 'Status', value: filters.status, key: 'status', options: ['All','Attempted','Not Attempted','Correct','Incorrect','Mixed','Flagged'] },
                ].map(({ label, value, key, options }) => (
                  <div key={key} className="qb-filter-field">
                    <label className="qb-filter-field__label" htmlFor={`qb-filter-${key}`}>{label}</label>
                    <select
                      id={`qb-filter-${key}`}
                      value={value}
                      onChange={(e) => handleFilterChange(key, e.target.value)}
                      className="app-select app-select--sm app-select--border-label"
                    >
                      {options.map(opt => {
                        const words = opt.split(' ');
                        const display = words.length > 5 ? `${words.slice(0, 5).join(' ')}…` : opt;
                        return <option key={opt} value={opt}>{display}</option>;
                      })}
                    </select>
                  </div>
                ))}
                <div className="qb-filter-field">
                  <label className="qb-filter-field__label" htmlFor="qb-filter-sort">Sort</label>
                  <select
                    id="qb-filter-sort"
                    value={sortBy}
                    onChange={(e) => setSearchParams((prev) => applyQuestionBankParam(prev, 'sort', e.target.value, { resetPage: true }))}
                    className="app-select app-select--sm app-select--border-label"
                    disabled={isSearchActive}
                  >
                    <option value="random">Random</option>
                    <option value="unsolved-first">Unsolved First</option>
                    <option value="answered-at-latest">Answered at</option>
                  </select>
                </div>
              </div>

              <div
                className={`qb-expand-search ${bankSearchOpen ? 'qb-expand-search--open' : ''}`}
                role="search"
              >
                <button
                  type="button"
                  className="qb-expand-search__trigger"
                  onClick={toggleBankSearch}
                  aria-expanded={bankSearchOpen}
                  aria-controls="qb-bank-search-input"
                  aria-label={bankSearchOpen ? 'Collapse search' : 'Open search'}
                >
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M21 21l-4.35-4.35M4 10a6 6 0 1112 0 6 6 0 01-12 0z" />
                  </svg>
                </button>
                <div className="qb-expand-search__field">
                  <input
                    id="qb-bank-search-input"
                    ref={bankSearchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={handleSearchChange}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Search section, domain, keyword…"
                    tabIndex={bankSearchOpen ? 0 : -1}
                    aria-hidden={!bankSearchOpen}
                  />
                  {searchQuery && bankSearchOpen && (
                    <button
                      type="button"
                      className="qb-expand-search__clear"
                      onClick={clearBankSearch}
                      aria-label="Clear search"
                    >
                      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              </div>
              </div>
            </div>

            <div className="qb-filters-toolbar flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
                <span className="app-body flex items-baseline gap-1.5 shrink-0" style={{ fontSize: 12, letterSpacing: '0.02em' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 300, fontSize: 17, lineHeight: 1 }}>
                    {deepLoading ? '…' : filteredQuestions.length}
                  </span>
                  <span className="app-eyebrow" style={{ fontSize: 10 }}>Questions</span>
                </span>
                  {(searchParams.toString() !== '') && (
                    <button
                      onClick={handleClearAllFilters}
                      className="app-btn-ghost"
                      style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                    >
                      Clear filters
                    </button>
                  )}
                {selectedQuestions.length > 0 && (
                  <span className="app-eyebrow" style={{ color: 'var(--accent)', fontSize: 10 }}>
                    {selectedQuestions.length} selected
                  </span>
                )}
                <div className="flex gap-1">
                  <button onClick={handleSelectAll} className="app-btn-ghost" style={{ height: 28, padding: '0 10px', fontSize: 12 }}>Select all</button>
                  <button onClick={handleDeselectAll} className="app-btn-ghost" style={{ height: 28, padding: '0 10px', fontSize: 12 }}>Clear</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 justify-end">
                <button
                  onClick={handleOpenQuizSetup}
                  disabled={selectedQuestions.length === 0 || isStartingQuiz}
                  className="app-btn-primary"
                  style={{ height: 34, padding: '0 14px', fontSize: 13 }}
                >
                  {isStartingQuiz
                    ? 'Starting…'
                    : (selectedQuestions.length > 0 ? `Start Quiz (${selectedQuestions.length})` : 'Start Quiz')}
                </button>
                <button
                  onClick={handleAddToCalendar}
                  disabled={selectedQuestions.length === 0}
                  className="app-btn-secondary flex items-center gap-1.5"
                  style={{ height: 34, padding: '0 12px', fontSize: 13 }}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                  Schedule
                </button>
                <button
                  onClick={() => setShowExportModal(true)}
                  disabled={selectedQuestions.length === 0}
                  className="app-btn-secondary flex items-center gap-1.5"
                  style={{ height: 34, padding: '0 12px', fontSize: 13 }}
                >
                  <DownloadPdfIcon size={15} className="shrink-0 opacity-90" />
                  Export
                </button>
              </div>
            </div>
          </div>

          {/* Questions List */}
          <div className="app-panel flex-1 min-h-0 flex flex-col lg:overflow-hidden">
            <div className="app-card-header app-card-header--compact">
              <span className="app-card-header__title">Questions</span>
              <span className="app-eyebrow">
                {filteredQuestions.length} results · Page {currentPage}/{totalPages}
              </span>
            </div>
            <div className="p-1.5 lg:flex-1 lg:min-h-0 lg:flex lg:flex-col lg:overflow-hidden">
              {filteredQuestions.length === 0 ? (
                <div className="app-empty-state">
                  <span className="app-empty-state__glyph" aria-hidden="true">
                    <svg style={{ width: 18, height: 18 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </span>
                  <span className="app-empty-state__eyebrow">The library is quiet</span>
                  <h4>Nothing matches <em>yet</em>.</h4>
                  <p>Try loosening a filter, clearing the search, or add more questions to your bank.</p>
                </div>
              ) : (
                <div className="flex flex-col flex-1 min-h-0 lg:overflow-hidden">
                  <div className="flex-1 min-h-0 overflow-hidden">
                    <AnimatedQuestionList
                      questions={pagedQuestions}
                      selectedQuestions={selectedQuestions}
                      onQuestionToggle={handleQuestionToggle}
                      getQuestionStatus={getQuestionStatus}
                      isQuestionFlagged={isQuestionFlagged}
                      showGradients={true}
                      enableArrowNavigation={true}
                      displayScrollbar={true}
                      onCopyId={handleCopyId}
                      getListTimestampLine={getBankListTimestampLine}
                      onPreview={openQuestionPreview}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 px-2 py-2 flex-shrink-0 border-t border-[var(--line)]">
                    <button
                      className="app-btn-secondary"
                      style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                      disabled={currentPage <= 1}
                      onClick={() => setSearchParams((prev) => applyQuestionBankParam(prev, 'page', currentPage - 1, { resetPage: false }))}
                    >
                      Prev
                    </button>
                    <div className="app-eyebrow" style={{ fontSize: 11 }}>
                      Page {currentPage} of {totalPages}
                    </div>
                    <button
                      className="app-btn-secondary"
                      style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                      disabled={currentPage >= totalPages}
                      onClick={() => setSearchParams((prev) => applyQuestionBankParam(prev, 'page', currentPage + 1, { resetPage: false }))}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </div>
      </div>

      {/* Quiz setup modal */}
      {showQuizSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md backdrop-saturate-150"
            onClick={() => !isStartingQuiz && setShowQuizSetupModal(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qs-setup-title"
            className="app-modal relative w-full max-w-lg max-h-[90vh] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.12)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
              <div className="min-w-0">
                <h3 id="qs-setup-title" className="font-[family-name:var(--font-display)] text-[17px] font-light tracking-tight text-[var(--ink)]">
                  Quiz setup
                </h3>
                <p className="mt-1 text-[13px] text-[var(--muted)]">
                  {selectedQuestions.length} question{selectedQuestions.length === 1 ? '' : 's'} selected
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuizSetupModal(false)}
                disabled={isStartingQuiz}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] transition-colors hover:bg-[var(--paper-warm)] hover:border-[var(--ink-soft)] disabled:opacity-50"
                aria-label="Close quiz setup"
              >
                <svg
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2.5}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-6 py-4 space-y-4">
              <div>
                <p className="app-eyebrow mb-1.5 text-[10px] text-[var(--muted)]">Mode</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setQuizSetupMode('practice')}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      quizSetupMode === 'practice'
                        ? 'border-[var(--accent)] bg-[rgba(180,95,42,0.08)]'
                        : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink-soft)]'
                    }`}
                  >
                    <span className="block text-[13px] font-semibold text-[var(--ink)]">Practice mode</span>
                    <span className="mt-0.5 block text-[11px] text-[var(--muted)]">Check as you go</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizSetupMode('testing')}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      quizSetupMode === 'testing'
                        ? 'border-[var(--accent)] bg-[rgba(180,95,42,0.08)]'
                        : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink-soft)]'
                    }`}
                  >
                    <span className="block text-[13px] font-semibold text-[var(--ink)]">Testing mode</span>
                    <span className="mt-0.5 block text-[11px] text-[var(--muted)]">Score after submit</span>
                  </button>
                </div>
              </div>

              <div>
                <p className="app-eyebrow mb-1.5 text-[10px] text-[var(--muted)]">Timer</p>
                <div className="inline-flex flex-wrap gap-1.5">
                  {[
                    { id: 'stopwatch', label: 'Stopwatch' },
                    { id: 'countdown', label: 'Countdown' },
                  ].map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setQuizSetupTimer(id)}
                      className={`rounded-md border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                        quizSetupTimer === id
                          ? 'border-[var(--accent)] text-[var(--accent)] bg-[rgba(180,95,42,0.08)]'
                          : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink-soft)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {quizSetupTimer === 'countdown' && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {[5, 10, 15, 'custom'].map((m) => (
                      <button
                        key={String(m)}
                        type="button"
                        onClick={() => setQuizSetupMinutes(m)}
                        className={`min-w-[3.25rem] rounded-md border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                          quizSetupMinutes === m
                            ? 'border-[var(--accent)] bg-[rgba(180,95,42,0.08)] text-[var(--accent)]'
                            : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink-soft)]'
                        }`}
                      >
                        {m === 'custom' ? 'Custom' : `${m} min`}
                      </button>
                    ))}
                    {quizSetupMinutes === 'custom' && (
                      <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={quizSetupCustomMinutes}
                          onChange={(e) => setQuizSetupCustomMinutes(Number(e.target.value) || 1)}
                          className="w-14 rounded-md border border-[var(--line)] px-2 py-1 text-[13px] text-[var(--ink)]"
                          aria-label="Custom countdown minutes"
                        />
                        <span>min</span>
                      </label>
                    )}
                  </div>
                )}
              </div>

            </div>

            <div className="border-t border-[var(--line)] px-6 py-4">
              <button
                type="button"
                onClick={handleConfirmQuizSetup}
                disabled={isStartingQuiz}
                className="app-btn-primary w-full justify-center"
                style={{ height: 40, fontSize: 14 }}
              >
                {isStartingQuiz
                  ? 'Starting…'
                  : quizSetupMode === 'testing'
                    ? 'Start Test'
                    : 'Start Practice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Modal */}
      {showCalendarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md backdrop-saturate-150"
            onClick={() => setShowCalendarModal(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qs-schedule-title"
            className="app-modal relative w-full max-w-md max-h-[90vh] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.12)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
              <div className="min-w-0">
                <p className="app-eyebrow text-[10px] text-[var(--muted)]">Study calendar</p>
                <h3 id="qs-schedule-title" className="font-[family-name:var(--font-display)] text-[17px] font-light tracking-tight text-[var(--ink)]">
                  Schedule quiz
                </h3>
                <p className="mt-1 text-[12px] text-[var(--muted)]">Pick a date for this session.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCalendarModal(false)}
                className="app-btn-ghost h-9 w-9 shrink-0 p-0"
                aria-label="Close"
              >
                <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-5">
              <style>{`
                .qs-cal .react-calendar {
                  width: 100%;
                  background: var(--paper);
                  border: 1px solid var(--line);
                  border-radius: 10px;
                  font-family: var(--font-ui), system-ui, sans-serif;
                  line-height: 1.125em;
                  color: var(--ink);
                }
                .qs-cal .react-calendar__navigation {
                  display: flex;
                  height: 44px;
                  margin-bottom: 0.5em;
                  background: #fafafa;
                  border-radius: 8px 8px 0 0;
                }
                .qs-cal .react-calendar__navigation button {
                  min-width: 44px;
                  background: none;
                  color: var(--ink);
                  font-size: 14px;
                  font-weight: 600;
                }
                .qs-cal .react-calendar__navigation button:enabled:hover,
                .qs-cal .react-calendar__navigation button:enabled:focus {
                  background-color: #f0f0f0;
                }
                .qs-cal .react-calendar__month-view__weekdays {
                  text-align: center;
                  text-transform: uppercase;
                  font-weight: 600;
                  font-size: 0.7em;
                  background: #fafafa;
                  color: var(--muted);
                  padding: 6px 0;
                }
                .qs-cal .react-calendar__month-view__days__day--weekend { color: var(--muted); }
                .qs-cal .react-calendar__month-view__days__day--neighboringMonth {
                  color: var(--muted-soft);
                  opacity: 0.65;
                }
                .qs-cal .react-calendar__tile {
                  max-width: 100%;
                  padding: 8px 4px;
                  background: none;
                  text-align: center;
                  font-size: 13px;
                  font-weight: 500;
                  border-radius: 6px;
                  margin: 1px;
                  transition: background 0.15s, color 0.15s;
                  min-height: 38px;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  color: var(--ink);
                }
                .qs-cal .react-calendar__tile:enabled:hover,
                .qs-cal .react-calendar__tile:enabled:focus {
                  background-color: #f3f3f3;
                  color: var(--ink);
                }
                .qs-cal .react-calendar__tile--now {
                  background: #ffffff;
                  color: var(--ink);
                  font-weight: 700;
                  box-shadow: inset 0 0 0 1px var(--accent);
                }
                .qs-cal .react-calendar__tile--active,
                .qs-cal .react-calendar__tile--hasActive,
                .qs-cal .qs-cal-selected {
                  background: var(--accent) !important;
                  color: var(--paper) !important;
                  font-weight: 700;
                  box-shadow: none !important;
                }
                .qs-cal .react-calendar__tile--active:enabled:hover,
                .qs-cal .react-calendar__tile--hasActive:enabled:hover,
                .qs-cal .qs-cal-selected:enabled:hover {
                  background: color-mix(in srgb, var(--accent) 88%, var(--ink)) !important;
                  color: var(--paper) !important;
                }
                .qs-cal .qs-cal-today-ring {
                  box-shadow: inset 0 0 0 2px var(--accent) !important;
                  background: var(--paper) !important;
                  color: var(--ink) !important;
                  font-weight: 700;
                }
                .qs-cal .qs-cal-disabled {
                  color: var(--muted-soft) !important;
                  pointer-events: none;
                  opacity: 0.45;
                }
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
                    if (selectedStr && dateStr === selectedStr) return 'qs-cal-selected';
                    if (dateStr === today) return 'qs-cal-today-ring';
                    const now = new Date();
                    if (date < new Date(now.getFullYear(), now.getMonth(), now.getDate())) return 'qs-cal-disabled';
                    return '';
                  }}
                />
              </div>
            </div>

            <div className="flex gap-3 border-t border-[var(--line)] px-6 py-4">
              <button type="button" onClick={() => setShowCalendarModal(false)} className="app-btn-secondary flex flex-1 items-center justify-center">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveToCalendar}
                disabled={isScheduling}
                className="app-btn-primary flex flex-1 items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-70"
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
        <div className="fixed top-4 right-4 z-[60]">
          <div
            className={`app-modal flex max-w-sm items-center gap-3 rounded-xl border p-4 shadow-[0_16px_40px_rgba(11,11,10,0.1)] ${
              toastError
                ? 'border-[var(--accent-red,#d83b3b)]/35 bg-[var(--paper)]'
                : 'border-[var(--accent-green,#2f8b5d)]/35 bg-[var(--paper)]'
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                toastError ? 'bg-[color-mix(in_srgb,var(--accent-red,#d83b3b)_14%,var(--paper))] text-[var(--accent-red,#d83b3b)]' : 'bg-[color-mix(in_srgb,var(--accent-green,#2f8b5d)_14%,var(--paper))] text-[var(--accent-green,#2f8b5d)]'
              }`}
            >
              {toastError ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[var(--ink)]">{toastError ? 'Scheduling failed' : 'Quiz scheduled'}</p>
              <p className="mt-0.5 truncate text-[12px] text-[var(--muted)]">{toastError ? 'Please try again.' : `Scheduled for ${toastDate}`}</p>
            </div>
            <button type="button" onClick={() => setShowToast(false)} className="app-btn-ghost h-8 w-8 shrink-0 p-0 text-[var(--muted)]">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md backdrop-saturate-150"
            onClick={closeExportModal}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qs-export-title"
            className="app-modal relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.16)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-5">
              <div className="min-w-0 flex items-start gap-3">
                {exportModalPanel === 'pdf' ? (
                  <button
                    type="button"
                    onClick={() => setExportModalPanel('main')}
                    disabled={pdfExportState.active}
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface-header)] disabled:opacity-50"
                    aria-label="Back"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                ) : null}
                <div className="min-w-0">
                  <h3 id="qs-export-title" className="text-[18px] font-semibold tracking-tight text-[var(--ink)]">
                    {exportModalPanel === 'pdf' ? 'Export PDF' : 'Export selection'}
                  </h3>
                  <p className="mt-1 text-[14px] text-[var(--ink-soft,var(--ink))]">
                    {selectedQuestions.length} question{selectedQuestions.length !== 1 ? 's' : ''} selected
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeExportModal}
                disabled={pdfExportState.active}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface-header)] disabled:opacity-50"
                aria-label="Close"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="relative overflow-hidden">
              <div
                className="flex transition-transform duration-300 ease-out"
                style={{ transform: exportModalPanel === 'pdf' ? 'translateX(-100%)' : 'translateX(0)' }}
              >
                {/* Panel 1 — main export options */}
                <div className="w-full shrink-0 space-y-3 px-6 py-5">
                  <button
                    type="button"
                    onClick={copySelectedQuestionsAsCSV}
                    disabled={csvCopied || pdfExportState.active}
                    className={`group flex w-full min-h-[64px] items-center gap-4 rounded-xl border px-4 py-4 text-left transition-[border-color,background-color] ${
                      csvCopied
                        ? 'cursor-default border-[var(--accent-green,#2f8b5d)] bg-[color-mix(in_srgb,var(--accent-green,#2f8b5d)_10%,var(--paper))]'
                        : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] hover:bg-[var(--paper-warm)]'
                    } disabled:opacity-60`}
                  >
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${
                        csvCopied
                          ? 'border-transparent bg-[var(--accent-green,#2f8b5d)] text-white'
                          : 'border-[var(--line)] bg-[var(--surface-header)] text-[var(--ink)]'
                      }`}
                    >
                      {csvCopied ? (
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4 5h16v14H4V5zM4 9h16M4 13h16M10 5v14M14 5v14" />
                        </svg>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[var(--ink)]">{csvCopied ? 'Copied' : 'Copy as CSV'}</p>
                      <p className="mt-0.5 text-[13px] text-[var(--ink-soft,var(--ink))]">
                        {csvCopied ? 'Ready to paste into a sheet or tool.' : 'Tab-friendly text on your clipboard.'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportModalPanel('pdf')}
                    disabled={pdfExportState.active}
                    className="group flex w-full min-h-[64px] items-center gap-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 py-4 text-left hover:border-[var(--ink)] hover:bg-[var(--paper-warm)] disabled:opacity-60"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface-header)] text-[var(--ink)]">
                      <DownloadPdfIcon size={22} className="text-[var(--ink)]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[var(--ink)]">Export as PDF</p>
                      <p className="mt-0.5 text-[13px] text-[var(--ink-soft,var(--ink))]">
                        Official SAT Question Bank-style download.
                      </p>
                    </div>
                    <svg className="h-5 w-5 shrink-0 text-[var(--ink)]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>

                {/* Panel 2 — PDF options */}
                <div className="w-full shrink-0 space-y-3 px-6 py-5">
                  <button
                    type="button"
                    onClick={() => runPdfExport(SAT_PDF_EXPORT_MODE.QUESTIONS_ONLY)}
                    disabled={pdfExportState.active}
                    className="group flex w-full min-h-[64px] items-center gap-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 py-4 text-left hover:border-[var(--ink)] hover:bg-[var(--paper-warm)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface-header)] text-[var(--ink)]">
                      <DownloadPdfIcon size={22} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[var(--ink)]">Questions only</p>
                      <p className="mt-0.5 text-[13px] text-[var(--ink-soft,var(--ink))]">
                        Question ID, metadata, prompt, and answer choices.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => runPdfExport(SAT_PDF_EXPORT_MODE.WITH_RATIONALE)}
                    disabled={pdfExportState.active}
                    className="group flex w-full min-h-[64px] items-center gap-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-4 py-4 text-left hover:border-[var(--ink)] hover:bg-[var(--paper-warm)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface-header)] text-[var(--ink)]">
                      <DownloadPdfIcon size={22} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[var(--ink)]">Questions with answers and explanations</p>
                      <p className="mt-0.5 text-[13px] text-[var(--ink-soft,var(--ink))]">
                        Includes correct answer, rationale, and video link when available.
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </div>

            {pdfExportState.active ? (
              <div className="border-t border-[var(--line)] bg-[var(--surface-header)] px-6 py-4">
                <p className="text-[14px] font-medium text-[var(--ink)]">{pdfExportState.message}</p>
                <p className="mt-1 text-[13px] text-[var(--ink-soft,var(--ink))]">Stay on this page — your PDF will download when ready.</p>
              </div>
            ) : (
              <div className="border-t border-[var(--line)] px-6 py-4">
                <button type="button" onClick={closeExportModal} className="app-btn-secondary flex w-full min-h-[44px] items-center justify-center text-[14px]">
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {previewTarget && (
        <QuestionPreviewModal
          question={previewTarget}
          detail={previewDetail}
          loading={previewLoading}
          onClose={() => {
            setPreviewTarget(null);
            setPreviewDetail(null);
          }}
        />
      )}
    </div>
  );
};

export default QuestionSelector; 
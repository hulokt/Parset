// Quiz list and results — /history/:quizId deep links, resume in-progress quizzes.
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { QUIZ_STATUS } from '../features/quiz/QuizManager';
import { useAuth } from '../contexts/AuthContext';
import { useUndo } from '../contexts/UndoContext';
import { useDarkMode } from '../contexts/DarkModeContext';
import { awardPoints } from '../lib/userPoints';
import PointsAnimation from '../components/common/PointsAnimation';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import ImageModal from '../components/common/ImageModal';
import VideoExplanationControl from '../components/common/VideoExplanationControl';
import { toYoutubeWatchUrl } from '../lib/youtubeUrl';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import { getQuestionTypeOptionsByDomain, SAT_SECTIONS } from '../lib/constants/satDomains';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { dateMs, NO_DATE_LABEL, quizDisplayDate, hasStoredAiAnalysis } from '../lib/dataAccess/relationalMappers';
import { supabase } from '../lib/supabaseClient';
import { Flag, Clock, ChevronDown, MoreHorizontal, Search, ChevronRight, BookOpen, ChartNoAxesColumn, ClipboardList, Trash2 } from 'lucide-react';
import { AnswerOption, StudyDialog, StudyDialogHeader, StudyHeader } from '../components/quiz/StudyUi';
import { routes } from '../app/routes';
import { sanitizeQuestionHtml } from '../lib/sanitizeQuestionHtml';
import { clearQuizTerminalAction } from '../lib/quizTerminalAction';
import { patchQuizDetailCachedAi, putQuizDetailCached } from '../lib/quizDetailCache';
import { getQuizDeleteErrorMessage } from '../lib/quizDeleteErrors';
import { getQuizHistoryUserLabel } from '../lib/questionSourceUtils';
import { buildAiAnalysisRequestPayload } from '../lib/quizAiAnalysisClient';
import { evaluateSprCorrect, isSprQuestion } from '../lib/sprAnswerGrading';
import { getSatQuestionId } from '../lib/catalog/satQuestionId';
import { getPromptHtmlForQuestion } from '../lib/mathQuestionContent';
import { countAnsweredQuestions } from '../lib/quizSummary';

function getQuizAnsweredDisplayCount(quiz) {
  if (typeof quiz?.answeredCount === 'number') return quiz.answeredCount;
  return countAnsweredQuestions(quiz?.userAnswers, quiz?.questions);
}

// Import sound files
import quizFinishedSound from '../assets/audio/quizFinishedSound.wav';
import deletedQuestionOrQuizSound from '../assets/audio/deltedQuestionOrQuiz.wav';
import addedOrEditedNewQuestionSound from '../assets/audio/addedOrEditedNewQuestion.wav';

const QuizHistory = ({
  onBack,
  onResumeQuiz,
  quizManager,
  allQuizzes,
  allQuizzesLoading,
  inProgressQuizzes: inProgressQuizzesRaw,
  completedQuizzes: completedQuizzesRaw,
}) => {
  const navigate = useNavigate();
  const { quizId: routeQuizId } = useParams();
  const { isDarkMode } = useDarkMode();
  const { soundEnabled } = useSoundSettings();
  // Initial props and state
  const [editingQuiz, setEditingQuiz] = useState(null);
  const [editingAnswers, setEditingAnswers] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [currentView, setCurrentView] = useState('list');
  const [pointsAnimation, setPointsAnimation] = useState({ show: false, points: 0, action: '' });
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedExplanations, setExpandedExplanations] = useState(new Set());
  const [overviewRevealed, setOverviewRevealed] = useState(false);
  const [isDeletingQuiz, setIsDeletingQuiz] = useState(false);
  const [isResettingNumbers, setIsResettingNumbers] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationAudio, setCelebrationAudio] = useState(null);
  const [deleteAudio, setDeleteAudio] = useState(null);
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [saveAudio, setSaveAudio] = useState(null);
  const [imageModal, setImageModal] = useState({ isOpen: false, imageSrc: '', imageAlt: '' });
  const [aiAnalysisGenerating, setAiAnalysisGenerating] = useState(false);
  const [aiAnalysisError, setAiAnalysisError] = useState(null);
  const SAFE_AI_REPORT_ERROR = 'Coaching is unavailable right now.';
  const [resumingQuizId, setResumingQuizId] = useState(null);
  const [historyStatus, setHistoryStatus] = useState('all');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyOrder, setHistoryOrder] = useState('newest');
  const pendingQuestionJump = useRef(null);
  useLayoutEffect(() => {
    if (!pendingQuestionJump.current) return;
    const question = document.getElementById(pendingQuestionJump.current);
    if (!question) return;
    pendingQuestionJump.current = null;
    question.focus({ preventScroll: true });
    question.scrollIntoView({ block: 'start' });
  });
  const aiAnalysisInFlightRef = useRef(new Map());

  // Filter state
  const [filters, setFilters] = useState({
    status: 'all', // all, flagged, incorrect, correct
    domain: 'all',
    questionType: 'all',
    score: 'all', // all, high (80+), medium (60-79), low (0-59)
    dateRange: 'all' // all, today, week, month
  });
  const [showFilters, setShowFilters] = useState(false);

  // Quiz edit filter state
  const [quizFilters, setQuizFilters] = useState({
    status: 'all', // review, all, correct, incorrect, flagged, slow
    domain: 'all',
    questionType: 'all',
    difficulty: 'all'
  });
  const [showQuizFilters, setShowQuizFilters] = useState(false);
  const [qvSort, setQvSort] = useState('inOrder');

  const celebrationCheckedRef = useRef(false);
  const celebrationSessionRef = useRef(null);
  const handleEditQuizRef = useRef(null);
  const editingQuizIdRef = useRef(null);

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
      void err
    });
  };

  // Get location to check for celebration state
  const location = useLocation();

  useEffect(() => {
    const clearTerminalAction = location.state?.clearTerminalAction;
    if (!clearTerminalAction) return;

    clearQuizTerminalAction({
      ...clearTerminalAction,
      page: routeQuizId ? 'QuizHistoryResults' : 'QuizHistory',
    });

    const { clearTerminalAction: _cleared, ...remainingState } = location.state;
    navigate(location.pathname, {
      replace: true,
      state: Object.keys(remainingState).length ? remainingState : null,
    });
  }, [location.pathname, location.state, navigate, routeQuizId]);

  // Initialize celebration audio
  useEffect(() => {
    const audio = new Audio(quizFinishedSound);
    audio.volume = 0.5;

    // Wait for audio to be loaded before setting it
    audio.addEventListener('canplaythrough', () => {
      setCelebrationAudio(audio);
      setAudioLoaded(true);
    });

    // Load the audio
    audio.load();

    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  // Initialize delete audio
  useEffect(() => {
    const audio = new Audio(deletedQuestionOrQuizSound);
    audio.volume = 0.4;
    setDeleteAudio(audio);

    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  // Initialize save audio
  useEffect(() => {
    const audio = new Audio(addedOrEditedNewQuestionSound);
    audio.volume = 0.4;
    setSaveAudio(audio);

    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  const completedQuizzesForRoute = useMemo(
    () => (Array.isArray(completedQuizzesRaw) ? completedQuizzesRaw : []),
    [completedQuizzesRaw],
  );
  // Just-finished quiz passed via navigation state before the list refetch catches up.
  const optimisticCompletedQuiz = useMemo(() => {
    const state = location?.state;
    if (!state || typeof state !== 'object') return null;
    const candidate = state.completedQuiz;
    if (!candidate || typeof candidate !== 'object') return null;
    if (!routeQuizId) return null;
    return String(candidate.id) === String(routeQuizId) ? candidate : null;
  }, [location?.state, routeQuizId]);
  const selectedQuiz = useMemo(() => {
    if (!routeQuizId) return null;
    return (
      completedQuizzesForRoute.find((q) => String(q.id) === String(routeQuizId)) ||
      optimisticCompletedQuiz ||
      null
    );
  }, [routeQuizId, completedQuizzesForRoute, optimisticCompletedQuiz]);
  const isDetailLoading = Boolean(routeQuizId) && allQuizzesLoading && !selectedQuiz;
  const detailNotFound = Boolean(routeQuizId) && !allQuizzesLoading && !selectedQuiz;

  // Local state for immediate UI updates
  const [localInProgressQuizzes, setLocalInProgressQuizzes] = useState([]);
  const [localCompletedQuizzes, setLocalCompletedQuizzes] = useState([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // If we navigated here immediately after finishing a quiz, seed the local
  // list so the just-finished quiz appears instantly (no refresh required).
  useEffect(() => {
    if (!optimisticCompletedQuiz) return;
    setLocalCompletedQuizzes((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      if (list.some((q) => String(q?.id) === String(optimisticCompletedQuiz.id))) {
        return list;
      }
      return [...list, optimisticCompletedQuiz];
    });
  }, [optimisticCompletedQuiz]);

  // Memoize particle effect to avoid recreating on every render
  const particleEffect = useMemo(() => 
    [...Array(15)].map((_, i) => {
      const left = Math.random() * 100;
      const top = Math.random() * 100;
      const delay = Math.random() * 3;
      const duration = 2 + Math.random() * 2;
      const size = Math.random() * 3 + 1;

      return {
        id: i,
        left: `${left}%`,
        top: `${top}%`,
        size: `${size}px`,
        delay: `${delay}s`,
        duration: `${duration}s`
      };
    }), [isDarkMode]
  );

  // Get user for points
  const { user } = useAuth();

  const runJsonAnalysisForQuiz = useCallback(
    async (quiz, { force = false } = {}) => {
      if (!quiz?.id || quiz.isInProgress) return;
      if (!force && hasStoredAiAnalysis(quiz.aiAnalysisJson)) return;
      const legacyQuizId = quiz.legacyQuizId ?? quiz.legacy_quiz_id ?? quiz.id;
      if (legacyQuizId == null || legacyQuizId === '') return;
      const inflightKey = String(legacyQuizId);
      if (aiAnalysisInFlightRef.current.get(inflightKey)) return;
      aiAnalysisInFlightRef.current.set(inflightKey, true);

      setAiAnalysisError(null);
      setAiAnalysisGenerating(true);
      let safeError = SAFE_AI_REPORT_ERROR;
      try {
        const quizQuestions = Array.isArray(quiz.questions) ? quiz.questions : [];
        const { resolved_questions: resolvedQuestions } = await buildAiAnalysisRequestPayload(quizQuestions);
        const { data, error } = await supabase.functions.invoke('quiz-ai-analysis', {
          body: {
            legacy_quiz_id: String(legacyQuizId),
            force: Boolean(force),
            ...(resolvedQuestions.length ? { resolved_questions: resolvedQuestions } : {}),
          },
        });
        if (error) {
          const response = error.context;
          const detail = await response?.json?.().catch(() => null);
          if (response?.status === 404 && detail?.stage === 'quiz_database_lookup') {
            safeError = 'The coaching service could not find this session. Try again shortly.';
          }
          if (response?.status === 401 || response?.status === 403) {
            safeError = 'Your session could not be verified. Sign in again if retrying fails.';
          }
          if (detail?.stage === 'groq_request' || detail?.stage === 'server_config') {
            safeError = 'Coaching is temporarily unavailable.';
          }
          throw error;
        }
        const json = data?.ai_analysis_json;
        if (data?.error || !hasStoredAiAnalysis(json)) throw new Error(SAFE_AI_REPORT_ERROR);
        if (String(editingQuizIdRef.current) !== String(quiz.id)) return;
        setEditingQuiz((prev) =>
          prev && String(prev.id) === String(quiz.id)
            ? { ...prev, aiAnalysisJson: json }
            : prev,
        );
        const rid = quiz?.relationalId != null ? String(quiz.relationalId) : null;
        if (rid && user?.id) {
          patchQuizDetailCachedAi(user.id, rid, json);
          putQuizDetailCached(user.id, rid, { ...quiz, aiAnalysisJson: json });
        }
      } catch {
        if (String(editingQuizIdRef.current) === String(quiz.id)) {
          setAiAnalysisError(safeError);
        }
      } finally {
        aiAnalysisInFlightRef.current.delete(inflightKey);
        if (String(editingQuizIdRef.current) === String(quiz.id)) {
          setAiAnalysisGenerating(false);
        }
      }
    },
    [user?.id, SAFE_AI_REPORT_ERROR],
  );

  // Award points and show animation
  const awardPointsAndAnimate = async (actionType, additionalData = {}) => {
    if (!user?.id) return;

    try {
      const result = await awardPoints(user.id, actionType, additionalData);
      if (result.success && result.pointsAwarded !== 0) {

        setPointsAnimation({
          show: true,
          points: result.pointsAwarded,
          action: actionType
        });
      }
    } catch (error) {
      // Error awarding points
    }
  };

  // Handle points animation completion
  const handlePointsAnimationComplete = () => {
    setPointsAnimation({ show: false, points: 0, action: '' });
  };

  // Image modal handlers
  const handleImageClick = (imageSrc, imageAlt) => {
    setImageModal({ isOpen: true, imageSrc, imageAlt });
  };

  const handleCloseImageModal = () => {
    setImageModal({ isOpen: false, imageSrc: '', imageAlt: '' });
  };

  // Handle celebration completion
  const handleCelebrationComplete = () => {
    setShowCelebration(false);
    // Clean up celebration session
    celebrationSessionRef.current = null;
  };

  // Celebration Animation Component
  const CelebrationAnimation = () => {
    const [confetti, setConfetti] = useState([]);
    const animationStartedRef = useRef(false);
    const confettiIntervalRef = useRef(null);
    const hideTimeoutRef = useRef(null);
    const celebrationIdRef = useRef(null);

    useEffect(() => {
      if (showCelebration) {
        // Only start if not already running
        if (!animationStartedRef.current) {
          animationStartedRef.current = true;

          // Create confetti particles with better physics
          const confettiParticles = Array.from({ length: 80 }, (_, i) => ({
            id: i,
            x: Math.random() * window.innerWidth,
            y: -20,
            vx: (Math.random() - 0.5) * 6,
            vy: Math.random() * 2 + 1,
            color: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'][Math.floor(Math.random() * 10)],
            size: Math.random() * 8 + 4,
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 8,
            gravity: 0.08,
            wind: (Math.random() - 0.5) * 0.02
          }));

          setConfetti(confettiParticles);

          // Animate confetti with smoother physics
          const animateConfetti = () => {
            setConfetti(prev => prev.map(particle => ({
              ...particle,
              x: particle.x + particle.vx,
              y: particle.y + particle.vy,
              vy: particle.vy + particle.gravity,
              vx: particle.vx + particle.wind,
              rotation: particle.rotation + particle.rotationSpeed
            })).filter(particle => particle.y < window.innerHeight + 100));
          };

          // Much faster animation interval for smoother movement
          confettiIntervalRef.current = setInterval(animateConfetti, 16); // ~60fps

          // Auto-hide celebration after 4 seconds
          hideTimeoutRef.current = setTimeout(() => {
            handleCelebrationComplete();
          }, 4000);
        } else {
          // Celebration animation already running - skipping restart
        }
      } else {
        // Clean up when celebration ends
        if (animationStartedRef.current) {
          animationStartedRef.current = false;

          // Clear intervals and timeouts
          if (confettiIntervalRef.current) {
            clearInterval(confettiIntervalRef.current);
            confettiIntervalRef.current = null;
          }
          if (hideTimeoutRef.current) {
            clearTimeout(hideTimeoutRef.current);
            hideTimeoutRef.current = null;
          }

          setConfetti([]);
        }
      }

      // Cleanup on unmount
      return () => {
        if (confettiIntervalRef.current) {
          clearInterval(confettiIntervalRef.current);
        }
        if (hideTimeoutRef.current) {
          clearTimeout(hideTimeoutRef.current);
        }
      };
    }, [showCelebration]);

    // Debug re-renders
    useEffect(() => {
      if (showCelebration) {
        // CelebrationAnimation re-rendered while celebration active
      }
    });

    return (
      <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
        {/* Confetti */}
        {confetti.map(particle => (
          <div
            key={particle.id}
            className="absolute rounded-full"
            style={{
              left: `${particle.x}px`,
              top: `${particle.y}px`,
              backgroundColor: particle.color,
              width: `${particle.size}px`,
              height: `${particle.size}px`,
              transform: `rotate(${particle.rotation}deg)`,
              opacity: 0.9,
              willChange: 'transform, left, top'
            }}
          />
        ))}
      </div>
    );
  };

  // Defensive: always use arrays
  useEffect(() => {
    if (!Array.isArray(inProgressQuizzesRaw) || !Array.isArray(completedQuizzesRaw)) {
      // One of the quiz arrays is not an array
    }
  }, [inProgressQuizzesRaw, completedQuizzesRaw]);

  // Sync local state with QuizManager state
  useEffect(() => {
    setLocalInProgressQuizzes(Array.isArray(inProgressQuizzesRaw) ? inProgressQuizzesRaw : []);
    setLocalCompletedQuizzes(Array.isArray(completedQuizzesRaw) ? completedQuizzesRaw : []);
  }, [inProgressQuizzesRaw, completedQuizzesRaw]);

  // Avoid forcing a refresh on mount to prevent extra RPC calls/flicker when backend is slow

  // Handle initial loading state
  useEffect(() => {
    if (!allQuizzesLoading && (Array.isArray(inProgressQuizzesRaw) || Array.isArray(completedQuizzesRaw))) {
      setIsInitialLoading(false);
    }
  }, [allQuizzesLoading, inProgressQuizzesRaw, completedQuizzesRaw]);

  // Quiz view: delay bar reveal by 1s for a clean entrance
  useEffect(() => {
    if (!editingQuiz?.id) {
      setOverviewRevealed(false);
      return;
    }
    setOverviewRevealed(false);
    const t = setTimeout(() => setOverviewRevealed(true), 50);
    return () => clearTimeout(t);
  }, [editingQuiz?.id]);

  // De-duplicate quizzes by ID to prevent duplicates from transient data issues
  const dedupeById = (items) => {
    const seen = new Set();
    const result = [];
    for (const item of Array.isArray(items) ? items : []) {
      const key = String(item?.id);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    }
    return result;
  };

  const inProgressQuizzes = dedupeById(localInProgressQuizzes);
  const completedQuizzes = dedupeById(localCompletedQuizzes);

  // One-time background cleanup: if duplicates exist in the unified array, persist a deduped version
  useEffect(() => {
    try {
      if (quizManager && Array.isArray(allQuizzes)) {
        const dedupedAll = dedupeById(allQuizzes);
        if (dedupedAll.length !== allQuizzes.length) {
          // Fire-and-forget; don't block UI
          quizManager.updateQuizzes(dedupedAll).catch(() => {});
        }
      }
    } catch {}
  }, [quizManager, allQuizzes]);

  // Ensure both arrays are properly formatted
  const inProgressQuizzesArray = inProgressQuizzes;
  const quizHistoryArray = completedQuizzes;

  // Combine both completed and in-progress quizzes (not used in rendering)
  const allQuizData = [
    ...quizHistoryArray,
    ...inProgressQuizzesArray.map(quiz => ({ ...quiz, isInProgress: true }))
  ];

  const handleEditQuiz = async (quiz) => {
    // Only allow editing completed quizzes, not in-progress ones
    if (quiz.isInProgress) {
      alert('Cannot edit in-progress quizzes. Please complete the quiz first.');
      return;
    }

    // Set before any await so useLayoutEffect can see hydration in-flight and avoid re-entrant
    // handleEditQuiz calls when ensureQuizDetail's setData updates selectedQuiz mid-await.
    editingQuizIdRef.current = String(quiz.id);
    try {
      const hydratedQuiz =
        (typeof quizManager?.ensureQuizDetail === 'function'
          ? await quizManager.ensureQuizDetail(quiz.id)
          : null) || quiz;

      // Initialize editing answers with current user answers converted to letters
      const initialEditingAnswers = {};
      (hydratedQuiz.questions || []).forEach(question => {
        if (question.userAnswer) {
          // Convert user answer to letter format if it's text
          let userAnswerLetter = question.userAnswer;

          // If the user answer is not already a letter, find the corresponding letter
          if (!['A', 'B', 'C', 'D'].includes(question.userAnswer)) {
            const choices = question.answerChoices || {};
            for (const [letter, text] of Object.entries(choices)) {
              if (text === question.userAnswer) {
                userAnswerLetter = letter;
                break;
              }
            }

            // Fallback: check options array
            if (!['A', 'B', 'C', 'D'].includes(userAnswerLetter) && question.options) {
              const answerIndex = question.options.findIndex(option => option === question.userAnswer);
              if (answerIndex !== -1) {
                userAnswerLetter = ['A', 'B', 'C', 'D'][answerIndex];
              }
            }
          }

          initialEditingAnswers[question.id] = userAnswerLetter;
        }
      });

      setAiAnalysisError(null);
      setEditingQuiz(hydratedQuiz);
      setEditingAnswers(initialEditingAnswers);
      setSelectedQuestionIndex(0);
      setExpandedExplanations(new Set());
      // Request coaching when opening a completed quiz without a saved report.
      if (!hydratedQuiz.isInProgress && !hasStoredAiAnalysis(hydratedQuiz.aiAnalysisJson)) {
        void runJsonAnalysisForQuiz(hydratedQuiz);
      }
    } catch (err) {
      if (String(editingQuizIdRef.current) === String(quiz.id)) {
        editingQuizIdRef.current = null;
      }
      throw err;
    }
  };

  handleEditQuizRef.current = handleEditQuiz;

  // After finishing a quiz: optional open review + celebration (state cleared once processed)
  useEffect(() => {
    const state = location.state;
    if (!state || typeof state !== 'object') return;
    if (Object.keys(state).length === 0) return;

    const showCelebration = state.showCelebration;
    const celebrationId = state.celebrationId || `celebration-${Date.now()}`;

    if (showCelebration && audioLoaded && celebrationAudio) {
      if (celebrationSessionRef.current !== celebrationId) {
        celebrationSessionRef.current = celebrationId;
        const hasShownThisCelebration = sessionStorage.getItem(
          `satlog-celebration-${celebrationId}`,
        );
        if (!hasShownThisCelebration) {
          sessionStorage.setItem(`satlog-celebration-${celebrationId}`, 'true');
          setShowCelebration(true);
          if (soundEnabled) {
            const freshAudio = new Audio(quizFinishedSound);
            freshAudio.volume = 0.5;
            freshAudio.play().catch(() => {});
          }
        }
      }
    }
  }, [
    location.state,
    audioLoaded,
    celebrationAudio,
    soundEnabled,
  ]);

  // Open the results editor when the URL names a completed quiz.
  useLayoutEffect(() => {
    if (!routeQuizId) {
      editingQuizIdRef.current = null;
      setEditingQuiz(null);
      setEditingAnswers({});
      setSelectedQuestionIndex(0);
      return;
    }
    if (allQuizzesLoading) return;

    const selectedId = selectedQuiz ? String(selectedQuiz.id) : null;
    const hydrateInFlight =
      selectedId != null &&
      editingQuizIdRef.current != null &&
      String(editingQuizIdRef.current) === selectedId;

    if (
      selectedQuiz &&
      String(editingQuiz?.id) !== String(selectedQuiz.id) &&
      !hydrateInFlight
    ) {
      handleEditQuizRef.current?.({ ...selectedQuiz });
      return;
    }
    if (!selectedQuiz) {
      editingQuizIdRef.current = null;
      setEditingQuiz(null);
      setEditingAnswers({});
    }
  }, [routeQuizId, allQuizzesLoading, selectedQuiz, editingQuiz?.id]);

  const handleViewQuiz = useCallback(
    (quizId) => {
      navigate(routes.historyById(quizId));
    },
    [navigate],
  );

  const handleDeleteQuiz = (quiz) => {
    setShowDeleteConfirm(quiz);
  };

  const { addUndoAction } = useUndo();

  const confirmDeleteQuiz = async () => {
    if (!showDeleteConfirm || isDeletingQuiz) return;

    const quizToDelete = showDeleteConfirm;
    const originalInProgress = localInProgressQuizzes;
    const originalCompleted = localCompletedQuizzes;

    setIsDeletingQuiz(true);
    try {
      const deleted = await quizManager.deleteQuiz(quizToDelete.id);
      if (!deleted) {
        alert('Quiz not found.');
        return;
      }

      setLocalInProgressQuizzes((prev) => prev.filter((q) => q.id !== quizToDelete.id));
      setLocalCompletedQuizzes((prev) => prev.filter((q) => q.id !== quizToDelete.id));
      setShowDeleteConfirm(null);

      if (deleteAudio && soundEnabled) {
        deleteAudio.currentTime = 0;
        deleteAudio.play().catch(() => {});
      }

      addUndoAction({
        id: `quiz-${quizToDelete.id}-${Date.now()}`,
        type: 'quiz',
        data: {
          quiz: quizToDelete,
          originalInProgress,
          originalCompleted,
        },
        onUndo: async (data) => {
          setLocalInProgressQuizzes(data.originalInProgress);
          setLocalCompletedQuizzes(data.originalCompleted);
          try {
            await quizManager.addQuiz(data.quiz);
          } catch {
            // restore failed
          }
        },
        onConfirm: () => {},
      });
    } catch (error) {
      alert(error?.message || getQuizDeleteErrorMessage(error));
    } finally {
      setIsDeletingQuiz(false);
    }
  };

  const cancelDeleteQuiz = () => {
    setShowDeleteConfirm(null);
  };

  const handleResetNumbering = () => {
    setShowResetConfirm(true);
  };

  const confirmResetNumbers = async () => {
    setIsResettingNumbers(true);
    try {
      if (!quizManager) return;

      // Reset the numbering system by clearing all quizzes
      await quizManager.deleteAllQuizzes();

      setLocalInProgressQuizzes([]);
      setLocalCompletedQuizzes([]);
      setShowResetConfirm(false);
    } catch (err) {
      alert(err?.message || getQuizDeleteErrorMessage(err));
    } finally {
      setIsResettingNumbers(false);
    }
  };

  const cancelResetNumbers = () => setShowResetConfirm(false);

  // Helper function to clean answer choices that start with letter prefixes
  const cleanAnswerChoice = (choice) => {
    if (!choice || typeof choice !== 'string') return choice;

    // Remove common letter prefixes like "A)", "b)", "c)", "d)" from the beginning of choices
    const cleaned = choice.replace(/^[A-Da-d]\)\s*/, '');
    return cleaned;
  };

  // Helper function to get specific tips for question types
  const getTipsForQuestionType = (questionType) => {
    const type = questionType.toLowerCase();

    if (type.includes('multiple choice') || type.includes('mcq')) {
      return ['Read all options before selecting', 'Eliminate obviously wrong answers', 'Look for keywords in the question'];
    } else if (type.includes('true/false') || type.includes('boolean')) {
      return ['Look for absolute words like "always" or "never"', 'Consider exceptions to statements', 'Read the entire statement carefully'];
    } else if (type.includes('fill in the blank') || type.includes('completion')) {
      return ['Pay attention to grammar and context', 'Look for clues in surrounding text', 'Consider the logical flow'];
    } else if (type.includes('matching')) {
      return ['Start with items you know for sure', 'Cross out used matches', 'Look for patterns or relationships'];
    } else if (type.includes('short answer') || type.includes('essay')) {
      return ['Plan your response before writing', 'Include key terms and concepts', 'Support your answer with evidence'];
    } else if (type.includes('problem solving') || type.includes('calculation')) {
      return ['Show your work step by step', 'Check your calculations', 'Verify your answer makes sense'];
    } else if (type.includes('reading comprehension') || type.includes('passage')) {
      return ['Read the passage first, then the questions', 'Look for evidence in the text', 'Don\'t rely on outside knowledge'];
    } else if (type.includes('vocabulary') || type.includes('word meaning')) {
      return ['Use context clues from surrounding text', 'Look for word roots and prefixes', 'Consider the tone of the passage'];
    } else if (type.includes('grammar') || type.includes('syntax')) {
      return ['Read the sentence aloud', 'Check subject-verb agreement', 'Look for parallel structure'];
    } else if (type.includes('data interpretation') || type.includes('graph') || type.includes('chart')) {
      return ['Read the title and labels carefully', 'Look for trends and patterns', 'Check the scale and units'];
    } else {
      return ['Read the question carefully', 'Look for key words and phrases', 'Eliminate obviously wrong answers', 'Double-check your work'];
    }
  };

  // Helper function to get a random DSAT tip for a question type
  const getDSATTip = (questionType) => {
    const type = questionType.toLowerCase();

    // Map question types to DSAT categories
    let dsatCategory = '';
    if (type.includes('central ideas') || type.includes('main idea') || type.includes('details')) {
      dsatCategory = 'Central Ideas and Details';
    } else if (type.includes('inference') || type.includes('infer')) {
      dsatCategory = 'Inferences';
    } else if (type.includes('evidence') || type.includes('command')) {
      dsatCategory = 'Command of Evidence';
    } else if (type.includes('vocabulary') || type.includes('word') || type.includes('context')) {
      dsatCategory = 'Words in Context';
    } else if (type.includes('structure') || type.includes('purpose') || type.includes('text structure')) {
      dsatCategory = 'Text Structure and Purpose';
    } else if (type.includes('cross') || type.includes('connection') || type.includes('compare')) {
      dsatCategory = 'Cross-Text Connections';
    } else if (type.includes('rhetorical') || type.includes('synthesis')) {
      dsatCategory = 'Rhetorical Synthesis';
    } else if (type.includes('transition')) {
      dsatCategory = 'Transitions';
    } else if (type.includes('boundary') || type.includes('punctuation')) {
      dsatCategory = 'Boundaries';
    } else if (type.includes('form') || type.includes('sense')) {
      dsatCategory = 'Form, Structure, and Sense';
    } else {
      dsatCategory = 'Central Ideas and Details'; // Default
    }

    // Return a random tip number (1-15) for the category
    const tipNumber = Math.floor(Math.random() * 15) + 1;
    return `${dsatCategory} Tip ${tipNumber}`;
  };

  // Helper function to get the actual DSAT tip content
  const getDSATTipContent = (questionType) => {
    const type = questionType.toLowerCase();

    // Map question types to DSAT categories and return actual tip content
    if (type.includes('central ideas') || type.includes('main idea') || type.includes('details')) {
      return "If your accuracy is under 80% on Central Ideas and Details, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Central Ideas and Details questions.";
    } else if (type.includes('inference') || type.includes('infer')) {
      return "If your accuracy is under 80% on Inferences, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Inferences questions.";
    } else if (type.includes('evidence') || type.includes('command')) {
      return "If your accuracy is under 80% on Command of Evidence, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Command of Evidence questions.";
    } else if (type.includes('vocabulary') || type.includes('word') || type.includes('context')) {
      return "If your accuracy is under 80% on Words in Context, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Words in Context questions.";
    } else if (type.includes('structure') || type.includes('purpose') || type.includes('text structure')) {
      return "If your accuracy is under 80% on Text Structure and Purpose, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Text Structure and Purpose questions.";
    } else if (type.includes('cross') || type.includes('connection') || type.includes('compare')) {
      return "If your accuracy is under 80% on Cross-Text Connections, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Cross-Text Connections questions.";
    } else if (type.includes('rhetorical') || type.includes('synthesis')) {
      return "If your accuracy is under 80% on Rhetorical Synthesis, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Rhetorical Synthesis questions.";
    } else if (type.includes('transition')) {
      return "If your accuracy is under 80% on Transitions, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Transitions questions.";
    } else if (type.includes('boundary') || type.includes('punctuation')) {
      return "If your accuracy is under 80% on Boundaries, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Boundaries questions.";
    } else if (type.includes('form') || type.includes('sense')) {
      return "If your accuracy is under 80% on Form, Structure, and Sense, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Form, Structure, and Sense questions.";
    } else {
      return "If your accuracy is under 80% on Central Ideas and Details, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Central Ideas and Details questions.";
    }
  };

  // Helper function to get the correct answer letter for a question
  const getCorrectAnswerLetter = (question) => {
    if (!question.answerChoices && !question.options) {
      return null;
    }

    const choices = question.answerChoices || {};
    const options = question.options || [];

    // Check if correctAnswer is already a letter (A, B, C, D)
    if (['A', 'B', 'C', 'D'].includes(question.correctAnswer)) {
      return question.correctAnswer;
    }

    // Find which letter corresponds to the correct answer text
    for (const [letter, text] of Object.entries(choices)) {
      if (text === question.correctAnswer) {
        return letter;
      }
    }

    // Fallback: check options array
    const correctIndex = options.findIndex(option => option === question.correctAnswer);
    if (correctIndex !== -1) {
      const letter = ['A', 'B', 'C', 'D'][correctIndex];
      return letter;
    }

    return null;
  };

  /** Normalize stored or edited answers to A/B/C/D for equality checks (edit vs persisted). */
  const normalizeAnswerToLetter = (question, raw) => {
    if (raw === undefined || raw === null || raw === '') return null;
    let cur = raw;
    if (cur && !['A', 'B', 'C', 'D'].includes(cur)) {
      const choices = question.answerChoices || {};
      for (const [letter, text] of Object.entries(choices)) {
        if (text === cur) {
          cur = letter;
          break;
        }
      }
      if (!['A', 'B', 'C', 'D'].includes(cur) && question.options) {
        const answerIndex = question.options.findIndex(option => option === cur);
        if (answerIndex !== -1) cur = ['A', 'B', 'C', 'D'][answerIndex];
      }
    }
    return ['A', 'B', 'C', 'D'].includes(cur) ? cur : null;
  };

  const handleAnswerChange = (questionId, newAnswer) => {
    setEditingAnswers(prev => {
      const updated = {
        ...prev,
        [questionId]: newAnswer
      };

      return updated;
    });
  };

  const handleSaveChanges = async () => {
    if (!editingQuiz || !editingQuiz.questions) {
      return;
    }

    setIsSaving(true);

    try {
      // Build updated questions with current answers
      const updatedQuestions = editingQuiz.questions.map((question, index) => {
        // Get current answer, converting from text to letter format if needed
        let currentAnswer = editingAnswers.hasOwnProperty(question.id) 
          ? editingAnswers[question.id] 
          : question.userAnswer;

        // Ensure the current answer is in letter format
        if (currentAnswer && !['A', 'B', 'C', 'D'].includes(currentAnswer)) {
          const choices = question.answerChoices || {};
          for (const [letter, text] of Object.entries(choices)) {
            if (text === currentAnswer) {
              currentAnswer = letter;
              break;
            }
          }

          // Fallback: check options array
          if (!['A', 'B', 'C', 'D'].includes(currentAnswer) && question.options) {
            const answerIndex = question.options.findIndex(option => option === currentAnswer);
            if (answerIndex !== -1) {
              currentAnswer = ['A', 'B', 'C', 'D'][answerIndex];
            }
          }
        }

        const correctLetter = getCorrectAnswerLetter(question);

        return {
          ...question,
          userAnswer: currentAnswer,
          isCorrect: currentAnswer === correctLetter
        };
      });

      // Calculate new statistics
      const correctCount = updatedQuestions.filter(q => q.isCorrect).length;
      const totalQuestions = updatedQuestions.length;
      const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

      // Create updated quiz
      const updatedQuiz = {
        ...editingQuiz,
        questions: updatedQuestions,
        score: score,
        correctAnswers: correctCount,
        totalQuestions: totalQuestions,
        lastModified: new Date().toISOString()
      };

      // Check if answers were actually changed before making database calls
      const originalAnswers = editingQuiz.questions.reduce((acc, q) => {
        acc[q.id] = q.userAnswer;
        return acc;
      }, {});

      const hasChanges = Object.keys(editingAnswers).some(key => 
        editingAnswers[key] !== originalAnswers[key]
      );

      // Use QuizManager to update the quiz (this is the main save operation)
      await quizManager.updateQuiz(editingQuiz.id, updatedQuiz);

      // Play save sound immediately after successful save
      if (saveAudio && soundEnabled) {
        saveAudio.currentTime = 0;
        saveAudio.play().catch(error => {
          // Save audio play failed
        });
      }

      // Only do additional operations if there were actual changes (non-blocking)
      if (hasChanges) {
        // Run points animation non-blocking (don't await it)
        awardPointsAndAnimate('EDIT_ANSWER').catch(error => {
          // Points animation failed
        });

      }

      // Keep the updated quiz open. Closing edit mode immediately can cause
      // the UI to rehydrate from stale cached props for a tick.
      setEditingQuiz((prev) => (prev ? updatedQuiz : prev));
      editingQuizIdRef.current = String(updatedQuiz.id);

    } catch (error) {
      alert('Error saving changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    editingQuizIdRef.current = null;
    setEditingQuiz(null);
    setEditingAnswers({});
    setSelectedQuestionIndex(0);
    if (routeQuizId) {
      navigate(routes.history);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString || dateString === NO_DATE_LABEL || dateMs(dateString) === 0) {
      return NO_DATE_LABEL;
    }
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatTime = (seconds) => {
    if (!seconds && seconds !== 0) return 'N/A';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  const allQuizzesSorted = [...allQuizData].sort((a, b) => dateMs(quizDisplayDate(b)) - dateMs(quizDisplayDate(a)));
  const fallbackNumbers = new Map([...allQuizzesSorted].reverse().map((quiz, index) => [String(quiz.id), index + 1]));
  const getQuizDisplayNumber = (quiz) => {
    const number = Number(quiz?.quizNumber);
    return Number.isFinite(number) && number >= 1 ? number : fallbackNumbers.get(String(quiz?.id)) || 1;
  };
  const getSessionTitle = (quiz) => quiz.title || quiz.quizTitle || `Quiz #${getQuizDisplayNumber(quiz)}`;
  const sessionDateFormatter = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

  const matchingSessions = allQuizzesSorted.filter(quiz => {
    if (historyStatus !== 'all' && (historyStatus === 'progress') !== Boolean(quiz.isInProgress)) return false;
    const identity = [quiz.title, quiz.quizTitle, quiz.categories?.section, `Quiz #${getQuizDisplayNumber(quiz)}`];
    return identity.join(' ').toLowerCase().includes(historyQuery.trim().toLowerCase());
  });
  if (historyOrder === 'oldest') matchingSessions.reverse();

  if (isDetailLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-0">
        <NewtonsCradle size="lg" text="Loading quiz..." />
      </div>
    );
  }

  if (detailNotFound) {
    return (
      <div className="h-full overflow-y-auto p-6 sm:p-10" style={{ background: 'var(--paper)' }}>
        <div className="app-empty-state">
          <span className="app-empty-state__eyebrow">Quiz not found</span>
          <h4>This quiz record is unavailable.</h4>
          <p>The selected quiz may have been deleted or never existed.</p>
          <button
            type="button"
            onClick={() => navigate(routes.history)}
            className="app-btn-secondary"
            style={{ marginTop: 10 }}
          >
            Back to History
          </button>
        </div>
      </div>
    );
  }

  if (routeQuizId && selectedQuiz && selectedQuiz.questions) {
    const quizForRender =
      editingQuiz && String(editingQuiz.id) === String(routeQuizId) ? editingQuiz : selectedQuiz;
    // Calculate real-time statistics using current answers
    const updatedQuestions = quizForRender.questions.map(question => {
      // Use editing answer if available, otherwise convert original user answer to letter format
      let currentAnswer = editingAnswers[question.id];

      if (currentAnswer === undefined) {
        // Convert original user answer to letter format
        currentAnswer = question.userAnswer;
        if (currentAnswer && !['A', 'B', 'C', 'D'].includes(currentAnswer)) {
          const choices = question.answerChoices || {};
          for (const [letter, text] of Object.entries(choices)) {
            if (text === currentAnswer) {
              currentAnswer = letter;
              break;
            }
          }

          // Fallback: check options array
          if (!['A', 'B', 'C', 'D'].includes(currentAnswer) && question.options) {
            const answerIndex = question.options.findIndex(option => option === currentAnswer);
            if (answerIndex !== -1) {
              currentAnswer = ['A', 'B', 'C', 'D'][answerIndex];
            }
          }
        }
      }

      const correctLetter = getCorrectAnswerLetter(question);

      return {
        ...question,
        userAnswer: currentAnswer,
        isCorrect: currentAnswer != null && String(currentAnswer).trim() !== '' && (isSprQuestion(question)
          ? evaluateSprCorrect(question, currentAnswer)
          : currentAnswer === correctLetter)
      };
    });

    const correctCount = updatedQuestions.filter(q => q.isCorrect).length;
    const previewTotalQuestions = Number(quizForRender.totalQuestions) || 0;
    const previewCorrectAnswers = Number(quizForRender.correctAnswers) || 0;
    const previewScore = Number(quizForRender.score);
    const statsTotalQuestions = updatedQuestions.length > 0 ? updatedQuestions.length : previewTotalQuestions;
    const statsCorrectAnswers = updatedQuestions.length > 0 ? correctCount : previewCorrectAnswers;
    const newScore = updatedQuestions.length > 0
      ? Math.round((correctCount / updatedQuestions.length) * 100)
      : (Number.isFinite(previewScore)
        ? previewScore
        : (statsTotalQuestions > 0 ? Math.round((statsCorrectAnswers / statsTotalQuestions) * 100) : 0));
    const statsTimeSpent = Number(quizForRender.timeSpent) || 0;
    const hasAnswer = question => question.userAnswer != null && String(question.userAnswer).trim() !== '';
    const unansweredTotal = updatedQuestions.length > 0
      ? updatedQuestions.filter(question => !hasAnswer(question)).length
      : Number.isFinite(quizForRender.answeredCount)
        ? Math.max(0, statsTotalQuestions - quizForRender.answeredCount)
        : null;

    // ─── derive review data ───────────────────────────────────────
    const aiData = quizForRender.aiAnalysisJson || null;

    // Map question_number → AI review note (for "Why this matters" on missed cards)
    const missedNoteByQNum = {};
    if (Array.isArray(aiData?.missed_questions_review)) {
      aiData.missed_questions_review.forEach(m => {
        if (m && m.question_number != null) missedNoteByQNum[m.question_number] = m;
      });
    }

    // Compute slow questions (top quartile of time spent, only if data is meaningful)
    const timesArr = updatedQuestions.map(q => Number(q.timeSpent ?? q.time_spent_seconds) || 0);
    const hasTiming = timesArr.some(t => t > 0);
    const sortedTimes = [...timesArr].filter(t => t > 0).sort((a, b) => a - b);
    const slowThreshold = sortedTimes.length >= 8 ? sortedTimes[Math.floor(sortedTimes.length * 0.75)] : Infinity;
    const isSlow = (q) => {
      const t = Number(q.timeSpent ?? q.time_spent_seconds) || 0;
      return hasTiming && t > 0 && t >= slowThreshold;
    };
    const slowCount = hasTiming ? updatedQuestions.filter(isSlow).length : 0;

    const safeAiArr = (v) => (Array.isArray(v) ? v : []);
    const trimAi = (v, n = 170) => (typeof v === 'string' && v.length > n ? `${v.slice(0, n - 1)}…` : (v || ''));
    const mathDomains = ['Algebra', 'Advanced Math', 'Problem Solving and Data Analysis', 'Geometry and Trigonometry'];
    const isFastMiss = (q) => {
      const t = Number(q.timeSpent ?? q.time_spent_seconds) || 0;
      const threshold = mathDomains.includes(q.domain) ? 95 : 75;
      return !q.isCorrect && t > 0 && t < threshold;
    };
    const missedTotal = Math.max(0, statsTotalQuestions - statsCorrectAnswers);
    const incorrectTotal = unansweredTotal == null ? null : Math.max(0, missedTotal - unansweredTotal);
    const outcomes = [
      { label: 'Correct', count: statsCorrectAnswers, tone: 'correct' },
      { label: 'Incorrect', count: incorrectTotal, tone: 'incorrect' },
      { label: 'Unanswered', count: unansweredTotal, tone: 'unanswered' },
    ];
    const longReport = statsTotalQuestions >= 12;
    const reportSections = [
      ['qv-overview', 'Overview'],
      ['qv-review-path', 'Review priorities'],
      ['qv-coach', 'Coaching report'],
      ['qv-skills', 'Skills'],
      ['qv-questions', 'Question review'],
    ];
    const flaggedTotal = (quizForRender.flaggedQuestions || []).length;
    const missedIds = new Set(updatedQuestions.filter((q) => !q.isCorrect).map((q) => q.id));
    const flaggedIds = new Set(quizForRender.flaggedQuestions || []);
    const priorityIds = new Set([
      ...missedIds,
      ...flaggedIds,
      ...updatedQuestions.filter((q) => q.isCorrect && isSlow(q)).map((q) => q.id),
      ...updatedQuestions.filter(isFastMiss).map((q) => q.id),
    ]);

    const coachPrimary = aiData?.student_friendly_summary?.short_message || aiData?.overall?.main_pattern || aiData?.overall?.headline;
    const fixFirst = safeAiArr(aiData?.priority_growth_areas)[0];
    const slipPattern = safeAiArr(aiData?.mistake_patterns)[0];
    const strength = safeAiArr(aiData?.strengths)[0];
    const nextDrill = safeAiArr(aiData?.recommended_drills)[0] || safeAiArr(aiData?.study_plan?.next_24_hours)[0];
    const coachTiles = [
      { label: "Review first", tone: "focus", title: fixFirst?.title || aiData?.student_friendly_summary?.one_thing_to_fix_first, body: fixFirst?.evidence || fixFirst?.how_to_fix || fixFirst?.likely_reason },
      { label: "Mistake pattern", tone: "miss", title: slipPattern?.pattern_name, body: slipPattern?.evidence || slipPattern?.fix },
      { label: "Strength", tone: "strong", title: strength?.title || aiData?.student_friendly_summary?.one_thing_to_keep_doing, body: strength?.evidence || strength?.why_it_matters },
      { label: "Next drill", tone: "neutral", title: nextDrill?.skill || nextDrill?.question_type || nextDrill?.task, body: nextDrill?.success_goal || nextDrill?.reason },
    ].filter(tile => tile.title || tile.body);

    const reviewKind = (q) => {
      if (!hasAnswer(q)) return 'Unanswered';
      if (!q.isCorrect && isFastMiss(q)) return 'Fast miss';
      if (!q.isCorrect) return 'Missed';
      if (flaggedIds.has(q.id)) return 'Flagged';
      if (isSlow(q)) return 'Slow correct';
      return 'Review';
    };
    function jumpToQuestion(id) {
      const target = `qv-question-${id}`;
      const question = document.getElementById(target);
      if (question) {
        question.focus({ preventScroll: true });
        question.scrollIntoView({ block: 'start' });
      } else {
        pendingQuestionJump.current = target;
        setQuizFilters({ status: 'all', domain: 'all', questionType: 'all', difficulty: 'all' });
      }
    }
    const reviewQueue = updatedQuestions
      .map((q, i) => ({ q, originalIndex: i }))
      .filter(({ q }) => priorityIds.has(q.id))
      .sort((a, b) => {
        const rank = (q) => hasAnswer(q) && !q.isCorrect ? 0 : flaggedIds.has(q.id) ? 1 : !hasAnswer(q) ? 2 : 3;
        return rank(a.q) - rank(b.q) || a.originalIndex - b.originalIndex;
      });
    const visiblePriorities = reviewQueue.slice(0, 4);

    // Filtered + sorted question list
    const passesFilters = (q) => {
      const flagged = quizForRender.flaggedQuestions?.includes(q.id);
      if (quizFilters.status === 'review' && !priorityIds.has(q.id)) return false;
      if (quizFilters.status === 'correct' && !q.isCorrect) return false;
      if (quizFilters.status === 'missed' && q.isCorrect) return false;
      if (quizFilters.status === 'incorrect' && (q.isCorrect || !hasAnswer(q))) return false;
      if (quizFilters.status === 'unanswered' && hasAnswer(q)) return false;
      if (quizFilters.status === 'flagged' && !flagged) return false;
      if (quizFilters.status === 'slow' && !isSlow(q)) return false;
      if (quizFilters.domain !== 'all' && q.domain !== quizFilters.domain) return false;
      if (quizFilters.questionType !== 'all' && q.questionType !== quizFilters.questionType) return false;
      if (quizFilters.difficulty !== 'all' && q.difficulty !== quizFilters.difficulty) return false;
      return true;
    };
    let visibleQuestions = updatedQuestions
      .map((q, i) => ({ q, originalIndex: i }))
      .filter(({ q }) => passesFilters(q));
    if (qvSort === 'missedFirst') {
      visibleQuestions = [...visibleQuestions].sort((a, b) => {
        const aMissed = !a.q.isCorrect ? 0 : 1;
        const bMissed = !b.q.isCorrect ? 0 : 1;
        if (aMissed !== bMissed) return aMissed - bMissed;
        const aFlag = quizForRender.flaggedQuestions?.includes(a.q.id) ? 0 : 1;
        const bFlag = quizForRender.flaggedQuestions?.includes(b.q.id) ? 0 : 1;
        if (aFlag !== bFlag) return aFlag - bFlag;
        return a.originalIndex - b.originalIndex;
      });
    }
    const reviewAnswersDirty = quizForRender.questions.some((q) => {
      const effectiveRaw = Object.prototype.hasOwnProperty.call(editingAnswers, q.id)
        ? editingAnswers[q.id]
        : q.userAnswer;
      return normalizeAnswerToLetter(q, effectiveRaw) !== normalizeAnswerToLetter(q, q.userAnswer);
    });

    return (
      <div className="qv-page study-surface study-results">

        <style>{`
          .qh-html-content ul { list-style-type: disc; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
          .qh-html-content ol { list-style-type: decimal; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
          .qh-html-content li { margin-bottom: 0.25rem; }
          .qh-html-content p { margin-bottom: 0.5rem; }
          .qh-html-content strong { font-weight: 600; }
          .qh-html-content em { font-style: italic; }
          .qh-html-content u { text-decoration: underline; }

          @keyframes qv-in { from { opacity:0; transform:translateY(4px) } to { opacity:1; transform:translateY(0) } }
          .qv-card { animation: qv-in 0.24s ease-out both; }
          @keyframes qv-spin { to { transform: rotate(360deg); } }
          .qv-spinner { animation: qv-spin 0.7s linear infinite; }

          /* Workspace */

          /* Filter chips — editorial accent ring, not inverted fill */
          .qv-chip { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 1px solid var(--line); background: var(--paper); color: var(--ink); font-family: var(--font-ui); font-size: 12px; font-weight: 500; cursor: pointer; transition: border-color 0.12s, background 0.12s, box-shadow 0.12s; white-space: nowrap; line-height: 1; }
          .qv-chip:hover { background: #fafafa; border-color: var(--line); }
          .qv-chip[data-active="true"] { background: var(--paper); border-color: var(--accent); color: var(--ink); box-shadow: inset 0 0 0 1px var(--accent); }
          .qv-chip[data-active="true"] svg { color: var(--accent); }
          .qv-chip-count { font-size: 10.5px; color: var(--muted); font-variant-numeric: tabular-nums; font-weight: 500; }
          select.qv-chip { padding-right: 28px; background-color: var(--paper); background-image: linear-gradient(45deg, transparent 50%, var(--muted) 50%), linear-gradient(135deg, var(--muted) 50%, transparent 50%); background-position: calc(100% - 14px) 50%, calc(100% - 9px) 50%; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; color: var(--ink); font-weight: 500; }
          select.qv-chip[data-active="true"] { background-color: var(--paper); border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }

          /* Question cards */
          .qv-q { background: var(--paper); border: 1px solid var(--line); padding: 0; }
          .qv-q + .qv-q { border-top: none; }
          .qv-q[data-status="missed"] { border-left: 3px solid #8C2E1E; }
          .qv-q[data-status="correct"] { border-left: 3px solid var(--line); }
          .qv-q[data-status="correct"] .qv-q-meta { opacity: 0.65; }
          .qv-q:hover .qv-copy-btn { opacity: 1; }


          .qv-page {
            background: var(--paper);
          }
          .qv-shell { padding: clamp(18px, 2.5vw, 34px) clamp(16px, 3.5vw, 44px) 56px; max-width: 1440px; margin: 0 auto; }

          .qv-coach { padding: clamp(22px, 3vw, 34px); }
          .qv-coach-lede { font-family: var(--font-display); font-size: clamp(22px, 2.4vw, 32px); line-height: 1.18; letter-spacing: -.025em; font-weight: 300; margin: 0 0 20px; color: var(--ink); max-width: 800px; }
          .qv-insights { display:grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 14px 22px; }
          .qv-insight { padding: 14px 0 0 14px; border-top: 1px solid var(--line); border-left: 3px solid var(--line); }
          .qv-insight[data-tone='focus'] { border-left-color: var(--accent); }
          .qv-insight[data-tone='miss'] { border-left-color: #8C2E1E; }
          .qv-insight[data-tone='strong'] { border-left-color: #3F5A2A; }
          .qv-insight p:first-child { font: 600 11px/1 var(--font-ui); color: var(--muted); margin: 0 0 7px; letter-spacing: .04em; }
          .qv-insight h3 { font-family: var(--font-display); font-weight: 400; font-size: 18px; line-height: 1.25; color: var(--ink); margin: 0 0 6px; }
          .qv-insight p:last-child { font-family: var(--font-ui); font-size: 13px; line-height: 1.58; color: var(--ink); margin: 0; }

          .qv-section { padding: clamp(18px, 2.2vw, 28px); margin-bottom: 24px; }
          .qv-section h2 { font-family: var(--font-display); font-weight: 400; font-size: clamp(22px, 2.2vw, 28px); line-height: 1.1; letter-spacing: -.025em; color: var(--ink); margin: 0; }
          .qv-section-intro { font-family: var(--font-ui); font-size: 13.5px; color: var(--muted); line-height:1.55; max-width: 62ch; margin: 6px 0 0; }
          .qv-queue { display:grid; grid-template-columns: repeat(auto-fit, minmax(210px,1fr)); gap: 12px; }
          .qv-queue-card { background: var(--paper); border: 1px solid var(--line); padding: 14px 15px; display:flex; flex-direction:column; gap: 8px; min-height: 132px; }
          .qv-queue-card[data-kind='Missed'], .qv-queue-card[data-kind='Fast miss'] { border-left: 3px solid #8C2E1E; }
          .qv-queue-card[data-kind='Flagged'] { border-left: 3px solid var(--accent); }
          .qv-queue-card[data-kind='Slow correct'] { border-left: 3px solid #8A735E; }

          .qv-chip { height:34px; padding:0 13px; border:1px solid var(--line); background:var(--paper); border-radius:999px; font-size:12.5px; }
          .qv-chip[data-active="true"] { border-color:var(--accent); box-shadow: inset 0 0 0 1px var(--accent); background:var(--paper); }
          .qv-q { box-shadow: 0 14px 38px -34px rgba(11,11,10,.08); border-color: var(--line); }
          .qv-q + .qv-q { margin-top: 12px; border-top: 1px solid var(--line); }
          .qv-q[data-status="missed"] { border-left: 4px solid #8C2E1E; background: var(--paper); box-shadow: none; }
          .qv-q[data-status="correct"] { border-left: 4px solid rgba(63,90,42,.25); }
          .qv-note { padding:14px 16px; background:var(--surface-header); border-left:3px solid var(--accent); font:13px/1.65 var(--font-ui); color:var(--ink); }
          .qv-img-frame { border:1px solid var(--line-soft); background:var(--paper); box-shadow:0 16px 34px -26px rgba(0,0,0,.35); overflow:hidden; }


        `}</style>

        {/* ── HEADER ──────────────────────────────────────────────── */}
        <StudyHeader title="Quiz Results"
          description={`${getSessionTitle(quizForRender)} · ${formatDate(quizForRender.date)}`}
          actions={<>              {reviewAnswersDirty ? (
                <>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', fontFamily: 'var(--font-ui)', whiteSpace: 'nowrap' }}>Unsaved edits</span>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="app-btn-secondary"
                    style={{ height: 32, padding: '0 12px', fontSize: 12.5, border: '1px solid var(--line)', background: 'transparent' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="app-btn-primary"
                    style={{ opacity: isSaving ? 0.6 : 1 }}
                  >
                    {isSaving ? 'Saving…' : 'Save changes'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="app-btn-secondary"
                  style={{ height: 32, padding: '0 12px', fontSize: 12.5, border: '1px solid var(--line)', background: 'transparent' }}
                >
                  Back to Quiz History
                </button>
              )}
</>} />

        {/* ── SCROLLABLE BODY ─────────────────────────────────────── */}
        <div className="study-report-body">
          <div className="qv-shell" data-long-report={longReport}>
            <nav className="report-outline" aria-label="Report sections">

              {reportSections.map(([id, label]) => <button type="button" key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start' })}>{label}</button>)}
            </nav>
            <div className="report-main">
              <section id="qv-overview" className="report-overview" aria-labelledby="report-accuracy-title">
                <div className="report-score">
                  <h2 id="report-accuracy-title">Quiz accuracy</h2>
                  <strong>{statsTotalQuestions > 0 ? <>{newScore}<span>%</span></> : '\u2014'}</strong>
                  <p>{statsCorrectAnswers} of {statsTotalQuestions} {statsTotalQuestions === 1 ? 'question' : 'questions'} correct</p>
                </div>
                <div className="report-outcomes">
                  {statsTotalQuestions >= 6 && unansweredTotal != null && <div className="report-distribution" role="img"
                    aria-label={outcomes.map(({label, count}) => `${count} ${label.toLowerCase()}`).join(', ')}>
                    {outcomes.filter(outcome => outcome.count > 0).map(({ label, count, tone }) =>
                      <span key={label} data-tone={tone} style={{ flexGrow: count }} />)}
                  </div>}
                  <dl>
                    {outcomes.map(({ label, count, tone }) => <div key={label}>
                      <dt><i data-tone={tone} aria-hidden="true" />{label}</dt><dd>{count ?? '\u2014'}</dd>
                    </div>)}
                    <div><dt>Time spent</dt><dd>{statsTimeSpent > 0 ? formatTime(statsTimeSpent) : "\u2014"}</dd></div>
                  </dl>
                </div>
              </section>

              <div className="report-decisions" data-long-coaching={coachTiles.length > 2 || String(coachPrimary || '').length > 180}>
            <section id="qv-review-path" className="qv-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
                <div>
                  <h2><ClipboardList size={20} aria-hidden="true" />Review priorities</h2>

                </div>
              </div>
              {reviewQueue.length === 0 ? (
                <p style={{ font: '13px/1.55 var(--font-ui)', color: 'var(--muted)', margin: 0 }}>No questions are queued for review.</p>
              ) : (
                <div className="qv-queue">
                  {visiblePriorities.map(({ q, originalIndex }) => {
                    const kind = reviewKind(q);
                    const note = missedNoteByQNum[originalIndex + 1];
                    return (
                      <article key={q.id} className="qv-queue-card" data-kind={kind}>
                        <span className="report-question-number">Q{originalIndex + 1}</span>
                        <div><strong>{q.questionType || q.domain || 'Question'}</strong>
                          <p>{trimAi(note?.what_to_review || note?.likely_mistake_type || (kind === 'Slow correct' ? 'Correct, with more time spent.' : kind === 'Unanswered' ? 'No answer submitted.' : kind === 'Flagged' ? 'Marked for review.' : 'Incorrect answer.'), 130)}</p>
                        </div>
                        <span className="report-reason" data-kind={kind}>{kind}</span>
                        <button type="button" className="study-icon-button" onClick={() => jumpToQuestion(q.id)} title="Jump to question" aria-label="Jump to question">
                          <ChevronRight size={17} aria-hidden="true" />
                        </button>
                      </article>
                    );
                  })}
                  {reviewQueue.length > visiblePriorities.length && <button type="button" className="app-btn-ghost report-review-all"
                    onClick={() => {
                      setQuizFilters({ status: 'review', domain: 'all', questionType: 'all', difficulty: 'all' });
                      const section = document.getElementById('qv-questions');
                      section?.focus({ preventScroll: true });
                      section?.scrollIntoView({ block: 'start' });
                    }}>Review all {reviewQueue.length} priority questions</button>}
                </div>
              )}
            </section>

            {/* ── 2-COL WORKSPACE ─────────────────────────────────── */}
              <section id="qv-coach" className="qv-coach qv-section">
                <h2><BookOpen size={20} aria-hidden="true" />Coaching report</h2>
                {aiData ? (
                  <>
                    {coachPrimary && <p className="qv-coach-lede">{coachPrimary}</p>}
                    <div className="qv-insights">
                      {coachTiles.map((tile) => (
                        <div key={tile.label} className="qv-insight" data-tone={tile.tone}>
                          <p>{tile.label}</p>
                          {tile.title && <h3>{tile.title}</h3>}
                          {tile.body && <p>{tile.body}</p>}
                        </div>
                      ))}
                    </div>
                    {aiData?.parse_failed && (
                      <div style={{ marginTop: 16, padding: '11px 13px', background: 'var(--surface-header)', border: '1px solid var(--line)', borderLeft: '3px solid var(--accent)', font: '12px var(--font-ui)', color: 'var(--muted)' }}>
                        Structured analysis was repaired. <button type="button" disabled={aiAnalysisGenerating} onClick={() => runJsonAnalysisForQuiz(quizForRender, { force: true })} style={{ color: 'var(--accent)', border: 0, background: 'transparent', padding: 0, cursor: 'pointer', textDecoration: 'underline' }}>{aiAnalysisGenerating ? 'Regenerating…' : 'Regenerate'}</button>
                      </div>
                    )}
                  </>
                ) : aiAnalysisGenerating ? (
                  <div className="study-report-loading" role="status">
                    <span className="qv-spinner" style={{ display: 'inline-block', width: 22, height: 22, border: '2px solid var(--line)', borderTopColor: 'var(--accent)', borderRadius: '50%', marginBottom: 12 }} aria-hidden />
                    <p className="report-loading-title">Building your coaching report…</p>
                    <p>You can continue reviewing your results.</p>
                  </div>
                ) : (
                  <div className="report-coach-state" role={aiAnalysisError ? 'status' : undefined}>
                    <div>
                      <p>{!user?.id ? 'Sign in to generate your coaching report.' : aiAnalysisError || 'Your coaching report is ready to generate.'}</p>
                      {user?.id && <button type="button" onClick={() => runJsonAnalysisForQuiz(quizForRender, { force: Boolean(aiAnalysisError) })}
                        className="app-btn-secondary">{aiAnalysisError ? 'Retry' : 'Generate report'}</button>}
                    </div>
                  </div>
                )}
              </section>

              </div>

              <section id="qv-skills" className="qv-section">
                <h2><ChartNoAxesColumn size={20} aria-hidden="true" />Skills map</h2>
                <p className="qv-section-intro">Based on the questions you answered in this quiz.</p>
                <ul className="report-skills" aria-label="Accuracy by skill">
                  {Array.from(updatedQuestions.reduce((skills, question) => {
                    const label = question.questionType || question.domain || 'Other';
                    const tally = skills.get(label) || { correct: 0, attempted: 0 };
                    if (hasAnswer(question)) { tally.attempted++; if (question.isCorrect) tally.correct++; }
                    skills.set(label, tally);
                    return skills;
                  }, new Map()), ([label, { correct, attempted }]) => {
                    const accuracy = attempted ? Math.round(correct / attempted * 100) : null;
                    return <li key={label}>
                      <div><strong>{label}</strong><p>{attempted ? correct + ' of ' + attempted + ' correct' : 'Not attempted'}</p></div>
                      {attempted >= 4 && <div className="report-skill-accuracy">
                        <meter min={0} max={100} value={accuracy} aria-label={label + ' accuracy'} />
                        <span>{accuracy}%</span>
                      </div>}
                    </li>;
                  })}
                </ul>
              </section>

              {/* Question Review */}
              <section id="qv-questions" className="qv-section" tabIndex={-1} aria-labelledby="report-question-review-title">
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h2 id="report-question-review-title">Question review</h2>

                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11.5, color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>Sort</span>
                    {[
                      { v: 'missedFirst', l: 'Missed first' },
                      { v: 'inOrder', l: 'In order' },
                    ].map(opt => (
                      <button
                        key={opt.v}
                        onClick={() => setQvSort(opt.v)}
                        style={{ height: 24, padding: 0, fontSize: 12, border: 'none', background: 'transparent', color: qvSort === opt.v ? 'var(--ink)' : 'var(--muted)', cursor: 'pointer', fontFamily: 'var(--font-ui)', fontWeight: qvSort === opt.v ? 600 : 400, textDecoration: qvSort === opt.v ? 'underline' : 'none', textUnderlineOffset: 4 }}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="report-review-tools">
                  <div className="study-text-tabs" aria-label="Question outcomes">
                    {[
                      ['all', 'All'], ['review', 'Review first'], ['incorrect', 'Incorrect'],
                      ['unanswered', 'Unanswered'], ['flagged', 'Flagged'], ['correct', 'Correct'],
                    ].map(([key, label]) => <button key={key} type="button" aria-pressed={quizFilters.status === key}
                      onClick={() => setQuizFilters(prev => ({ ...prev, status: key }))}>{label}</button>)}
                  </div>
                  <button type="button" className="app-btn-secondary" aria-expanded={showQuizFilters} aria-controls="report-filters"
                    onClick={() => setShowQuizFilters(value => !value)}>Filters</button>
                  {(quizFilters.status !== 'all' || quizFilters.domain !== 'all' || quizFilters.questionType !== 'all' || quizFilters.difficulty !== 'all') && (
                    <button
                      type="button"
                      onClick={() => setQuizFilters({ status: 'all', domain: 'all', questionType: 'all', difficulty: 'all' })}
                      style={{ height: 28, padding: '0 6px', border: 'none', background: 'transparent', color: 'var(--accent)', fontSize: 11.5, cursor: 'pointer', fontFamily: 'var(--font-ui)', textDecoration: 'underline' }}
                    >
                      Reset
                    </button>
                  )}
                </div>

                {showQuizFilters && (
                  <div id="report-filters" className="report-extra-filters">
                    <div className="bank-filter">
                      <label htmlFor="report-domain">Domain</label>
                      <select id="report-domain" value={quizFilters.domain} onChange={event => setQuizFilters(prev => ({ ...prev, domain: event.target.value, questionType: 'all' }))}>
                        <option value="all">All domains</option>
                        {[...new Set(updatedQuestions.map(question => question.domain).filter(Boolean))].map(domain => <option key={domain}>{domain}</option>)}
                      </select>
                    </div>
                    <div className="bank-filter">
                      <label htmlFor="report-outcome">Additional views</label>
                      <select id="report-outcome" value={['missed', 'slow'].includes(quizFilters.status) ? quizFilters.status : 'all'}
                        onChange={event => setQuizFilters(prev => ({ ...prev, status: event.target.value }))}>
                        <option value="all">All outcomes</option><option value="missed">Incorrect and unanswered</option>
                        {hasTiming && <option value="slow">Slow answers</option>}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="report-skill">Skill</label>
                      <select id="report-skill" value={quizFilters.questionType} onChange={(e) => setQuizFilters(prev => ({ ...prev, questionType: e.target.value }))} >
                        <option value="all">All</option>
                        {(() => {
                          if (quizFilters.domain !== 'all') {
                            const isMath = ['Algebra', 'Advanced Math', 'Problem Solving and Data Analysis', 'Geometry and Trigonometry'].includes(quizFilters.domain);
                            return getQuestionTypeOptionsByDomain(isMath ? SAT_SECTIONS.MATH : SAT_SECTIONS.READING_WRITING, quizFilters.domain)
                              .filter(t => updatedQuestions.some(q => q.questionType === t))
                              .map(t => <option key={t} value={t}>{t}</option>);
                          }
                          return [...new Set(updatedQuestions.map(q => q.questionType).filter(Boolean))].map(t => <option key={t} value={t}>{t}</option>);
                        })()}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="report-difficulty">Difficulty</label>
                      <select id="report-difficulty" value={quizFilters.difficulty} onChange={(e) => setQuizFilters(prev => ({ ...prev, difficulty: e.target.value }))} className="select" style={{ height: 32, fontSize: 12.5, width: '100%' }}>
                        <option value="all">All</option>
                        {[...new Set(updatedQuestions.map(q => q.difficulty).filter(Boolean))].map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  </div>
                )}

                {/* Question count */}
                <p style={{ fontSize: 11.5, color: 'var(--muted)', fontFamily: 'var(--font-ui)', margin: '0 0 12px', fontVariantNumeric: 'tabular-nums' }}>
                  {visibleQuestions.length === updatedQuestions.length ? visibleQuestions.length : visibleQuestions.length + ' of ' + updatedQuestions.length} {updatedQuestions.length === 1 ? 'question' : 'questions'}
                </p>

                {/* Question cards */}
                <div>
                  {visibleQuestions.length === 0 ? (
                    <div style={{ padding: '32px 20px', textAlign: 'center', background: 'var(--paper)', border: '1px solid var(--line)' }}>
                      <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 8px', fontFamily: 'var(--font-ui)' }}>No questions match the current filters.</p>
                      <button onClick={() => setQuizFilters({ status: 'all', domain: 'all', questionType: 'all', difficulty: 'all' })} style={{ fontSize: 12, color: 'var(--accent)', cursor: 'pointer', border: 'none', background: 'none', textDecoration: 'underline', fontFamily: 'var(--font-ui)' }}>Reset filters</button>
                    </div>
                  ) : visibleQuestions.map(({ q: question, originalIndex }, displayIdx) => {
                    let currentAnswer = editingAnswers[question.id];
                    if (currentAnswer === undefined) {
                      currentAnswer = question.userAnswer;
                      if (currentAnswer && !['A', 'B', 'C', 'D'].includes(currentAnswer)) {
                        const choices = question.answerChoices || {};
                        for (const [letter, text] of Object.entries(choices)) {
                          if (text === currentAnswer) { currentAnswer = letter; break; }
                        }
                        if (!['A', 'B', 'C', 'D'].includes(currentAnswer) && question.options) {
                          const idx = question.options.findIndex(o => o === currentAnswer);
                          if (idx !== -1) currentAnswer = ['A', 'B', 'C', 'D'][idx];
                        }
                      }
                    }
                    const isQuestionCorrect = isSprQuestion(question)
                      ? evaluateSprCorrect(question, question.userAnswer)
                      : currentAnswer === getCorrectAnswerLetter(question);
                    const isFlagged = quizForRender.flaggedQuestions?.includes(question.id);
                    const qNum = originalIndex + 1;
                    const aiNote = missedNoteByQNum[qNum];
                    const timeSec = Number(question.timeSpent ?? question.time_spent_seconds) || 0;
                    const hasExplanation = Boolean(question.explanation || question.explanationImage || toYoutubeWatchUrl(question.explanationVideoUrl));
                    const hasTutorNote = !isQuestionCorrect && Boolean(aiNote?.what_to_review || aiNote?.next_time_strategy || aiNote?.likely_mistake_type);
                    return (
                      <div
                        key={question.id}
                        id={`qv-question-${question.id}`}
                        className="qv-card qv-q" tabIndex={-1}
                        data-status={!hasAnswer(question) ? 'unanswered' : isQuestionCorrect ? 'correct' : 'missed'}
                        style={{ animationDelay: `${Math.min(displayIdx * 25, 250)}ms` }}
                      >
                        {/* Header row */}
                        <div className="qv-q-meta" style={{ padding: '11px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderBottom: isQuestionCorrect ? 'none' : '1px solid var(--line)', background: isQuestionCorrect ? 'transparent' : 'var(--surface-header)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', minWidth: 0 }}>
                            <span style={{ fontSize: 11.5, fontWeight: 700, color: isQuestionCorrect ? 'var(--muted-soft)' : 'var(--muted)', fontFamily: 'var(--font-ui)', letterSpacing: '0.04em', flexShrink: 0 }}>Q{qNum}</span>
                            {question.domain && (
                              <span style={{ fontSize: 10.5, color: 'var(--ink-soft)', fontFamily: 'var(--font-ui)', border: '1px solid var(--line)', padding: '1px 7px', background: 'var(--paper)' }}>{question.domain}</span>
                            )}
                            {question.questionType && (
                              <span style={{ fontSize: 10.5, color: 'var(--muted)', fontFamily: 'var(--font-ui)', border: '1px solid var(--line)', padding: '1px 7px', background: 'var(--paper)' }}>{question.questionType}</span>
                            )}
                            {question.difficulty && (
                              <span style={{ fontSize: 10.5, fontFamily: 'var(--font-ui)', border: '1px solid var(--line)', padding: '1px 7px', background: 'var(--paper)', color: question.difficulty === 'Easy' ? '#3F5A2A' : question.difficulty === 'Medium' ? 'var(--accent)' : '#8C2E1E' }}>{question.difficulty}</span>
                            )}
                            {timeSec > 0 && (
                              <span style={{ fontSize: 10.5, color: 'var(--muted)', fontFamily: 'var(--font-ui)', display: 'inline-flex', alignItems: 'center', gap: 3, fontVariantNumeric: 'tabular-nums' }}>
                                <Clock size={10} /> {timeSec >= 60 ? `${Math.floor(timeSec / 60)}m ${timeSec % 60}s` : `${timeSec}s`}
                              </span>
                            )}
                            {isFlagged && (
                              <span style={{ fontSize: 10.5, fontFamily: 'var(--font-ui)', border: '1px solid var(--accent)', padding: '1px 7px', background: 'var(--paper)', color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <Flag size={9} /> Flagged
                              </span>
                            )}
                            <button
                              onClick={(e) => handleCopyId(question.id, e)}
                              className="qv-copy-btn"
                              style={{ opacity: 0, transition: 'opacity 0.15s', border: 'none', background: 'none', cursor: 'pointer', padding: 2, color: 'var(--muted)' }}
                              title="Copy ID"
                            >
                              <svg width="11" height="11" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                            </button>
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 600, fontFamily: 'var(--font-ui)', color: isQuestionCorrect ? '#3F5A2A' : '#8C2E1E', flexShrink: 0, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                            {!hasAnswer(question) ? 'Unanswered' : isQuestionCorrect ? '✓ Correct' : '✗ Incorrect'}
                          </span>
                        </div>

                        {/* Body */}
                        <div className="report-question-layout" data-has-detail={hasExplanation || hasTutorNote}>
                          <div className="report-question-content">
                          {question.passageImage && (
                            <div className="qv-img-frame">
                              <img src={question.passageImage} alt="Passage" style={{ maxHeight: 250, width: '100%', objectFit: 'contain', display: 'block' }} />
                            </div>
                          )}
                          {question.passageText && (
                            <div
                              className="qh-html-content"
                              style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.65, paddingBottom: 12, borderBottom: '1px solid var(--line)' }}
                              dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(question.passageText) }}
                            />
                          )}
                          <div
                            className="qh-html-content"
                            style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink)', lineHeight: 1.6 }}
                            dangerouslySetInnerHTML={{ __html: getPromptHtmlForQuestion(question) || sanitizeQuestionHtml(question.questionText) }}
                          />
                          {getSatQuestionId(question) && (
                            <p
                              className="m-0"
                              style={{ fontSize: 10, color: 'var(--muted)', fontFamily: 'ui-monospace, monospace', letterSpacing: '0.02em', marginTop: -8 }}
                            >
                              SAT ID: {getSatQuestionId(question)}
                            </p>
                          )}

                          {isSprQuestion(question) ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px', border: '1px solid var(--line)', background: 'var(--paper)' }}>
                              <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
                                Your answer: <strong style={{ color: 'var(--ink)' }}>{String(question.userAnswer ?? '—')}</strong>
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
                                Correct answer: <strong style={{ color: 'var(--ink)' }}>{String(question.correctAnswer ?? '—')}</strong>
                              </div>
                            </div>
                          ) : (
                          /* Answer choices */
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {['A', 'B', 'C', 'D'].map((choice, optionIndex) => {
                              const answerText = question.answerChoices ? question.answerChoices[choice] : (question.options && question.options[optionIndex]);
                              const cleanedAnswerText = cleanAnswerChoice(answerText);
                              const correctLetter = getCorrectAnswerLetter(question);
                              const isCorrectAnswer = choice === correctLetter;
                              const isUserAnswer = choice === currentAnswer;

                              if (!answerText) return null;
                              const answerState = isCorrectAnswer ? 'correct-answer' : isUserAnswer ? 'incorrect-answer' : '';
                              const feedback = isUserAnswer && isCorrectAnswer ? 'Your answer, correct'
                                : isUserAnswer ? 'Your answer, incorrect' : isCorrectAnswer ? 'Correct answer' : undefined;
                              return <AnswerOption key={choice} letter={choice} content={cleanedAnswerText} selected={isUserAnswer}
                                className={answerState} feedback={feedback} groupName={`question-${question.id}`}
                                onSelect={() => handleAnswerChange(question.id, choice)} />;
                            })}
                          </div>
                          )}

                          </div>
                          {(hasExplanation || hasTutorNote) && <div className="report-question-details">
                          {hasTutorNote && (
                            <div className="qv-note">
                              <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--accent)', margin: '0 0 8px', fontFamily: 'var(--font-ui)' }}>Tutor note</p>
                              {aiNote.likely_mistake_type && (
                                <p style={{ fontSize: 12, color: 'var(--ink-soft)', margin: '0 0 4px', fontFamily: 'var(--font-ui)', lineHeight: 1.55 }}>
                                  <span style={{ color: 'var(--muted)' }}>Pattern — </span>{aiNote.likely_mistake_type}
                                </p>
                              )}
                              {aiNote.what_to_review && (
                                <p style={{ fontSize: 12, color: 'var(--ink-soft)', margin: '0 0 4px', fontFamily: 'var(--font-ui)', lineHeight: 1.55 }}>{aiNote.what_to_review}</p>
                              )}
                              {aiNote.next_time_strategy && (
                                <p style={{ fontSize: 12, color: 'var(--ink)', margin: 0, fontFamily: 'var(--font-ui)', lineHeight: 1.55, fontWeight: 500 }}>{aiNote.next_time_strategy}</p>
                              )}
                            </div>
                          )}

                          {/* Explanation */}
                          {hasExplanation && (
                            <div className="report-explanation-panel">
                              <button
                                type="button"
                                aria-expanded={expandedExplanations.has(question.id)}
                                onClick={() => setExpandedExplanations(prev => {
                                  const next = new Set(prev);
                                  if (next.has(question.id)) next.delete(question.id); else next.add(question.id);
                                  return next;
                                })}
                                className="report-explanation-trigger"
                              >
                                <span><BookOpen size={17} aria-hidden="true" />Explanation</span>
                                <ChevronDown size={15} style={{ color: 'var(--muted)', flexShrink: 0, transform: expandedExplanations.has(question.id) ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                              </button>
                              {expandedExplanations.has(question.id) && (
                                <div className="report-explanation">
                                  {question.explanationImage && (
                                    <div className="qv-img-frame" style={{ marginBottom: 12 }}>
                                      <img src={question.explanationImage} alt="Explanation" style={{ maxHeight: 210, width: 'auto', display: 'block', margin: '0 auto', cursor: 'pointer' }} onClick={() => handleImageClick(question.explanationImage, 'Explanation')} />
                                    </div>
                                  )}
                                  {question.explanation && (
                                    <div
                                      className="qh-html-content"
                                      style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.7 }}
                                      dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(question.explanation) }}
                                    />
                                  )}
                                  <div style={{ marginTop: 14 }}>
                                    {toYoutubeWatchUrl(question.explanationVideoUrl) ? (
                                      <VideoExplanationControl explanationVideoUrl={question.explanationVideoUrl} />
                                    ) : (question.explanation || question.explanationImage) ? (
                                      <VideoExplanationControl explanationVideoUrl="" showNoVideoMessage />
                                    ) : null}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                          </div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

            </div>
          </div>{/* end content wrapper */}
        </div>{/* end scrollable body */}
      </div>
    );
  }

  return (
    <div className="study-surface study-history relative">
      <div className="relative z-10 h-full overflow-hidden flex flex-col">
      <style>{`
        .qh-html-content ul { list-style-type: disc; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
        .qh-html-content ol { list-style-type: decimal; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
        .qh-html-content li { margin-bottom: 0.25rem; }
        .qh-html-content p { margin-bottom: 0.5rem; }
        .qh-html-content strong { font-weight: 600; }
        .qh-html-content em { font-style: italic; }
        .qh-html-content u { text-decoration: underline; }
      `}</style>

      <StudyHeader title="Quiz History" description="Review completed quizzes or resume unfinished sessions." />

      {/* Main Content */}
      <div>
        <div className="study-history-scroll">
          <div className="study-history-inner">
          {(allQuizzesLoading || isInitialLoading) ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-4">
                <NewtonsCradle size="lg" />
                <div className="space-y-2 mt-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Loading Quiz History...</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Retrieving your completed and in-progress quizzes
                  </p>
                </div>
              </div>
            </div>
          ) : (allQuizData.length === 0) ? (
            <div className="app-empty-state">
              <span className="app-empty-state__glyph" aria-hidden="true">
                <svg style={{ width: 18, height: 18 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
              <h4>No quizzes yet</h4>
              <p>Completed and unfinished quizzes will appear here.</p>
              <button type="button" className="app-btn-primary" onClick={() => navigate(routes.selector)}>Open Question Bank</button>
            </div>
          ) : (
            <section className="study-session-table" aria-label="Quiz sessions">
              <div className="study-history-tools">
                <div className="study-text-tabs" aria-label="Session status">
                  {[['all', 'All sessions'], ['completed', 'Completed'], ['progress', 'In progress']].map(([value, label]) =>
                    <button type="button" key={value} aria-pressed={historyStatus === value} onClick={() => setHistoryStatus(value)}>{label}</button>)}
                </div>
                <div className="history-search-tools">
                  <label className="history-search"><Search size={16} aria-hidden="true" />
                    <input type="search" aria-label="Search quiz history" placeholder="Search sessions" value={historyQuery} onChange={event => setHistoryQuery(event.target.value)} />
                  </label>
                  <select aria-label="Sort sessions" value={historyOrder} onChange={event => setHistoryOrder(event.target.value)}>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                </div>
              </div>
              <p className="study-session-count" role="status">
                {matchingSessions.length === allQuizzesSorted.length
                  ? `${matchingSessions.length} ${matchingSessions.length === 1 ? 'session' : 'sessions'}`
                  : `${matchingSessions.length} of ${allQuizzesSorted.length} sessions`}
              </p>
              {matchingSessions.length ? <table className="history-table" role="table" aria-label="Quiz sessions">
                <thead role="rowgroup"><tr role="row">
                  {['Session', 'Performance', 'Activity', 'Actions'].map(label => (
                    <th scope="col" role="columnheader" key={label}>{label}</th>
                  ))}
                </tr></thead>
                <tbody role="rowgroup">
                  {matchingSessions.map(quiz => {
                    const total = Number(quiz.totalQuestions ?? quiz.questions?.length) || 0;
                    const title = getSessionTitle(quiz);
                    const inProgress = Boolean(quiz.isInProgress);
                    const mode = quiz.quizMode || quiz.mode || quiz.metadata?.quizMode;
                    const type = getQuizHistoryUserLabel(quiz);
                    const subtitle = type && type !== title ? type : mode === 'testing' ? 'Test' : mode === 'practice' ? 'Practice' : null;
                    const resuming = String(resumingQuizId) === String(quiz.id);
                    const date = dateMs(quizDisplayDate(quiz));
                    const accuracy = quiz.score == null ? null : Number(quiz.score);
                    const section = quiz.categories?.section;
                    const secondary = [section, subtitle].filter(Boolean).join(' \u00b7 ');
                    const progress = getQuizAnsweredDisplayCount(quiz);
                    return <tr key={quiz.id} role="row">
                      <th scope="row" role="rowheader" className="study-session-name"><strong>{title}</strong>
                        {secondary && <small>{secondary}</small>}
                      </th>
                      <td role="cell" data-label="Performance">{inProgress ? <>
                        <strong>{total ? progress + ' of ' + total + ' answered' : 'In progress'}</strong>
                        {total > 0 && <progress className="history-session-progress" value={Math.min(total, progress)} max={total} aria-label={`${progress} of ${total} answered`} />}
                      </> : Number.isFinite(accuracy) ? <><strong>{accuracy}%</strong><small>Accuracy</small></> : 'No score recorded'}</td>
                      <td role="cell" data-label="Activity">
                        {date > 0 && <time dateTime={new Date(date).toISOString()}>{sessionDateFormatter.format(date)}</time>}
                        <small>{[total > 0 ? total + (total === 1 ? ' question' : ' questions') : null,
                          Number(quiz.timeSpent) > 0 ? formatTime(quiz.timeSpent) : null].filter(Boolean).join(' \u00b7 ')}</small>
                      </td>
                      <td role="cell" className="study-session-action-cell"><div className="study-session-actions">
                        {inProgress ? <button type="button" className="app-btn-primary" disabled={resuming} onClick={() => {
                          setResumingQuizId(String(quiz.id));
                          Promise.resolve().then(() => onResumeQuiz(quiz)).catch(() => setResumingQuizId(null));
                        }}>{resuming ? 'Resuming...' : 'Resume'}</button>
                        : <button type="button" className="app-btn-ghost study-results-link" onClick={() => handleViewQuiz(quiz.id)}>View results</button>}
                        <details className="study-session-menu" onKeyDown={event => {
                          if (event.key === 'Escape') {
                            event.currentTarget.open = false;
                            event.currentTarget.querySelector('summary').focus();
                          }
                        }}>
                          <summary aria-label={`Actions for ${title}`}><MoreHorizontal size={18} aria-hidden="true" /></summary>
                          <button type="button" onClick={event => { const menu = event.currentTarget.closest('details'); menu.open = false; menu.querySelector('summary').focus(); handleDeleteQuiz(quiz); }}>Delete quiz</button>
                        </details>
                      </div></td>
                    </tr>;
                  })}
                </tbody>
              </table> : <div className="study-session-empty">
                No sessions match. <button type="button" className="app-btn-ghost" onClick={() => { setHistoryStatus('all'); setHistoryQuery(''); }}>Clear filters</button>
              </div>}
            </section>
          )}
          </div>
        </div>
      </div>

      {/* Points Animation */}
      {pointsAnimation.show && (
        <PointsAnimation
          pointsAwarded={pointsAnimation.points}
          actionType={pointsAnimation.action}
          onComplete={handlePointsAnimationComplete}
        />
      )}

      {/* Image Modal */}
      <ImageModal
        isOpen={imageModal.isOpen}
        imageSrc={imageModal.imageSrc}
        imageAlt={imageModal.imageAlt}
        onClose={handleCloseImageModal}
      />

              {/* Celebration Animation */}
        {showCelebration && <CelebrationAnimation />}

      {/* Reset Numbering Confirmation Modal */}
      {showResetConfirm && (
        <StudyDialog titleId="study-reset-title" onClose={cancelResetNumbers} busy={isResettingNumbers}>
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
              <div className="min-w-0">
                <p className="app-eyebrow text-[10px] text-[var(--muted)]">Quiz history</p>
                <h3 id="study-reset-title" className="font-[family-name:var(--font-display)] text-[17px] font-light tracking-tight text-[var(--ink)]">Reset quiz numbers</h3>
              </div>
              <button type="button" onClick={cancelResetNumbers} className="app-btn-ghost h-9 w-9 shrink-0 p-0" aria-label="Close">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-4 p-6">
              <p className="text-[13.5px] leading-relaxed text-[var(--muted)]">
                The next quiz you create will be numbered 1. Existing quiz numbers stay as they are.
              </p>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-header)] p-3.5">
                <p className="text-[13px] text-[var(--ink-soft)]">Only the sequence for <em className="not-italic text-[var(--accent)]">future</em> quizzes changes.</p>
              </div>
            </div>
            <div className="flex gap-3 border-t border-[var(--line)] px-6 py-4">
              <button type="button" onClick={cancelResetNumbers} className="app-btn-secondary flex flex-1 justify-center">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmResetNumbers}
                disabled={isResettingNumbers}
                className="app-btn-primary flex flex-1 justify-center disabled:opacity-50"
              >
                {isResettingNumbers ? 'Resetting…' : 'Reset numbers'}
              </button>
            </div>
        </StudyDialog>
      )}

      {showDeleteConfirm && (
        <StudyDialog titleId="study-delete-title" onClose={cancelDeleteQuiz} busy={isDeletingQuiz} className="study-delete-dialog">
          <StudyDialogHeader titleId="study-delete-title" title={showDeleteConfirm.isInProgress ? 'Delete in-progress quiz?' : 'Delete quiz?'}
            onClose={cancelDeleteQuiz} busy={isDeletingQuiz} icon={Trash2} />
          <div className="study-delete-copy">
            <p>{showDeleteConfirm.isInProgress
              ? 'The saved answers and progress for this attempt will be permanently removed.'
              : 'This quiz and its recorded answers will be permanently removed from your history.'}</p>
          </div>
          <div className="study-dialog-actions study-modal-footer">
            <button type="button" onClick={cancelDeleteQuiz} disabled={isDeletingQuiz} data-initial-focus className="app-btn-secondary">Cancel</button>
            <button type="button" onClick={confirmDeleteQuiz} disabled={isDeletingQuiz} className="app-btn-danger study-delete-button">
              {isDeletingQuiz ? 'Deleting...' : 'Delete quiz'}
            </button>
          </div>
        </StudyDialog>
      )}
      </div>
    </div>
  );
};

export default QuizHistory;

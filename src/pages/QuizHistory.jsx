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
import { dateMs, NO_DATE_LABEL, quizDisplayDate } from '../lib/dataAccess/relationalMappers';
import { supabaseUrl, supabaseAnonKey } from '../lib/supabaseClient';
import { Flag, Clock, ChevronDown } from 'lucide-react';
import { routes } from '../app/routes';
import { sanitizeHtml } from '../lib/sanitizeHtml';
import { clearQuizTerminalAction } from '../lib/quizTerminalAction';
import { patchQuizDetailCachedAi } from '../lib/quizDetailCache';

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
  questionAnswers,
  upsertQuestionAnswers,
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
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedExplanations, setExpandedExplanations] = useState(new Set());
  const [overviewRevealed, setOverviewRevealed] = useState(false);
  const [isDeletingQuiz, setIsDeletingQuiz] = useState(false);
  const [isDeletingAllQuizzes, setIsDeletingAllQuizzes] = useState(false);
  const [isResettingNumbers, setIsResettingNumbers] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationAudio, setCelebrationAudio] = useState(null);
  const [deleteAudio, setDeleteAudio] = useState(null);
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [saveAudio, setSaveAudio] = useState(null);
  const [imageModal, setImageModal] = useState({ isOpen: false, imageSrc: '', imageAlt: '' });
  const [aiAnalysisGenerating, setAiAnalysisGenerating] = useState(false);
  const [aiAnalysisError, setAiAnalysisError] = useState(null);
  const SAFE_AI_REPORT_ERROR = 'There was an error generating the report. Please try again later.';
  const [resumingQuizId, setResumingQuizId] = useState(null);
  const aiAnalysisUnavailableRef = useRef(false);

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
  const { user, session } = useAuth();

  const runJsonAnalysisForQuiz = useCallback(
    async (quiz, { force = false } = {}) => {
      if (!quiz?.id || quiz.isInProgress) return;
      if (!force && quiz.aiAnalysisJson) return;
      if (aiAnalysisUnavailableRef.current) {
        setAiAnalysisError(SAFE_AI_REPORT_ERROR);
        return;
      }
      setAiAnalysisError(null);
      setAiAnalysisGenerating(true);
      try {
        const accessToken = session?.access_token;
        if (!accessToken) {
          setAiAnalysisError(SAFE_AI_REPORT_ERROR);
          return;
        }
        const legacyQuizId = quiz.legacyQuizId || quiz.legacy_quiz_id || quiz.id;
        if (legacyQuizId == null || legacyQuizId === '') {
          setAiAnalysisError(SAFE_AI_REPORT_ERROR);
          return;
        }
        if (!supabaseUrl || !supabaseAnonKey) {
          throw new Error('Missing Supabase configuration for AI analysis.');
        }
        const response = await fetch(`${supabaseUrl}/functions/v1/quiz-ai-analysis`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            legacy_quiz_id: String(legacyQuizId),
          }),
        });
        const data = await response.json().catch(() => null);
        if (response.status === 404) {
          aiAnalysisUnavailableRef.current = true;
          throw new Error('AI coaching report service is not deployed (404).');
        }
        if (!response.ok) {
          const stage = data?.stage ? `[${data.stage}] ` : '';
          const provider =
            typeof data?.provider_message === 'string' && data.provider_message
              ? `${data.provider_message.slice(0, 400)} `
              : '';
          const core = data?.message || data?.error || `HTTP ${response.status}`;
          throw new Error(`${stage}${provider}${core}`.trim());
        }
        if (data?.error) {
          const stage = data?.stage ? `[${data.stage}] ` : '';
          const provider =
            typeof data?.provider_message === 'string' && data.provider_message
              ? `${data.provider_message.slice(0, 400)} `
              : '';
          throw new Error(`${stage}${provider}${String(data.error)}`.trim());
        }
        const json = data?.ai_analysis_json ?? null;
        if (String(editingQuizIdRef.current) !== String(quiz.id)) return;
        setEditingQuiz((prev) =>
          prev && String(prev.id) === String(quiz.id)
            ? { ...prev, aiAnalysisJson: json ?? prev.aiAnalysisJson }
            : prev,
        );
        const rid = quiz?.relationalId != null ? String(quiz.relationalId) : null;
        if (rid && user?.id && json != null) {
          patchQuizDetailCachedAi(user.id, rid, json);
        }
        // Avoid a full quizzes/question snapshots reload after AI analysis generation.
        // The active quiz panel state is already patched above.
      } catch (e) {
        if (String(editingQuizIdRef.current) === String(quiz.id)) {
          setAiAnalysisError(SAFE_AI_REPORT_ERROR);
        }
      } finally {
        if (String(editingQuizIdRef.current) === String(quiz.id)) {
          setAiAnalysisGenerating(false);
        }
      }
    },
    [user?.id, session?.access_token],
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
      // Auto-generate coaching report once when opening a completed quiz.
      // If the Edge Function isn't deployed, we latch that (404) and stop retrying.
      if (!hydratedQuiz.isInProgress && !hydratedQuiz.aiAnalysisJson) {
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
    if (!showDeleteConfirm) return;
    
    const quizToDelete = showDeleteConfirm;
    
    // Immediately hide modal and remove quiz from UI for instant feedback
    setShowDeleteConfirm(null);
    setIsDeletingQuiz(false);
    
    // Store the original state for potential undo
    const originalInProgress = localInProgressQuizzes;
    const originalCompleted = localCompletedQuizzes;
    
    // Immediately remove the quiz from local state for instant visual feedback
    setLocalInProgressQuizzes(prev => prev.filter(q => q.id !== quizToDelete.id));
    setLocalCompletedQuizzes(prev => prev.filter(q => q.id !== quizToDelete.id));
    
    // Play delete sound immediately
    if (deleteAudio && soundEnabled) {
      deleteAudio.currentTime = 0;
      deleteAudio.play().catch(error => {
        // Delete audio play failed
      });
    }
    
    // Immediately delete from database for persistence
    try {
      await quizManager.deleteQuiz(quizToDelete.id);
      
      // Only update question answers if there are actually answers to remove
      if (questionAnswers && quizToDelete.questions && Object.keys(questionAnswers).length > 0) {
        const updatedAnswers = { ...questionAnswers };
        let hasChanges = false;
        
        // Only process questions that actually have answers in the database
        quizToDelete.questions.forEach(question => {
          if (updatedAnswers[question.id] && updatedAnswers[question.id].length > 0) {
            const originalLength = updatedAnswers[question.id].length;
            updatedAnswers[question.id] = updatedAnswers[question.id].filter(
              answer => answer.quizId !== quizToDelete.id
            );
            if (updatedAnswers[question.id].length !== originalLength) {
              hasChanges = true;
            }
            // Remove empty arrays
            if (updatedAnswers[question.id].length === 0) {
              delete updatedAnswers[question.id];
            }
          }
        });
        
        // Only call upsertQuestionAnswers if there were actual changes
        if (hasChanges) {
          // Fire and forget - don't wait for this operation
          upsertQuestionAnswers(updatedAnswers).catch(error => {
            // Failed to update question answers
          });
        }
      }
    } catch (error) {
    
      // If database deletion fails, restore the UI
      setLocalInProgressQuizzes(originalInProgress);
      setLocalCompletedQuizzes(originalCompleted);
      alert('Failed to delete quiz. Please try again.');
      return;
    }
    
    // Add to undo stack
    addUndoAction({
      id: `quiz-${quizToDelete.id}-${Date.now()}`,
      type: 'quiz',
      data: {
        quiz: quizToDelete,
        originalInProgress,
        originalCompleted,
        questionAnswers: questionAnswers
      },
      onUndo: async (data) => {
        // Restore the quiz to the UI and database
        setLocalInProgressQuizzes(data.originalInProgress);
        setLocalCompletedQuizzes(data.originalCompleted);
        
        // Re-add the quiz to the database
        try {
          await quizManager.addQuiz(data.quiz);
        } catch (error) {
         
        }
      },
      onConfirm: () => {
        // The deletion is already done, just confirm it
      }
    });
  };

  const cancelDeleteQuiz = () => {
    setShowDeleteConfirm(null);
  };

  const handleResetNumbering = () => {
    setShowResetConfirm(true);
  };

  const handleDeleteAllQuizzes = () => {
    setShowDeleteAllConfirm(true);
  };

  const confirmDeleteAllQuizzes = async () => {
    setIsDeletingAllQuizzes(true);
    try {
      if (!quizManager) return;

      // Play delete sound
      if (deleteAudio && soundEnabled) {
        deleteAudio.currentTime = 0;
        deleteAudio.play().catch(error => {
          // Delete audio play failed
        });
      }

      await quizManager.deleteAllQuizzes();

      // Clear question answers mapping if desired
      if (questionAnswers) {
        await upsertQuestionAnswers({});
      }

      setShowDeleteAllConfirm(false);
    } catch (err) {
      alert('Failed to delete all quizzes. Please try again.');
    } finally {
      setIsDeletingAllQuizzes(false);
    }
  };

  const cancelDeleteAllQuizzes = () => setShowDeleteAllConfirm(false);

  const confirmResetNumbers = async () => {
    setIsResettingNumbers(true);
    try {
      if (!quizManager) return;

      // Reset the numbering system by clearing all quizzes
      await quizManager.deleteAllQuizzes();

      setShowResetConfirm(false);
    } catch (err) {
      alert('Failed to reset quiz numbers. Please try again.');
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
        
        // Update question answers for analytics (non-blocking)
        const currentAnswers = questionAnswers || {};
        const updatedAnswers = { ...currentAnswers };
        
        updatedQuestions.forEach(question => {
          if (question.userAnswer) {
            if (!updatedAnswers[question.id]) {
              updatedAnswers[question.id] = [];
            }
            
            // Remove existing answer for this quiz
            updatedAnswers[question.id] = updatedAnswers[question.id].filter(
              answer => answer.quizId !== editingQuiz.id
            );
            
            // Add new answer
            updatedAnswers[question.id].push({
              quizId: editingQuiz.id,
              answer: question.userAnswer,
              isCorrect: question.isCorrect,
              date: editingQuiz.date || new Date().toISOString()
            });
          }
        });
        
        // Run analytics update non-blocking
        upsertQuestionAnswers(updatedAnswers).catch(error => {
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

  // Get quiz display number - fix the "a" issue
  const getQuizDisplayNumber = (quiz) => {
    if (quiz.quizNumber && typeof quiz.quizNumber === 'number') {
      return quiz.quizNumber;
    }
    
    // Fallback: use index + 1 if quiz number is missing or invalid
    const allQuizzesSorted = [...allQuizData].sort((a, b) => dateMs(quizDisplayDate(a)) - dateMs(quizDisplayDate(b)));
    const index = allQuizzesSorted.findIndex(q => q.id === quiz.id);
    return index >= 0 ? index + 1 : 1;
  };

  // Sort all quizzes by latest first (mixed in-progress + completed)
  const allQuizzesSorted = allQuizData
    .sort((a, b) => dateMs(quizDisplayDate(b)) - dateMs(quizDisplayDate(a)));

  // Group quizzes by date
  const groupQuizzesByDate = (quizzes) => {
    const groups = {};
    
    quizzes.forEach(quiz => {
      const displaySource = quizDisplayDate(quiz);
      const date = displaySource === NO_DATE_LABEL ? null : new Date(displaySource);
      if (!date || Number.isNaN(date.getTime())) {
        if (!groups[NO_DATE_LABEL]) groups[NO_DATE_LABEL] = [];
        groups[NO_DATE_LABEL].push(quiz);
        return;
      }
      const dateKey = date.toDateString(); // This gives us "Mon Dec 25 2023" format
      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();
      
      let displayDate;
      if (dateKey === today) {
        displayDate = 'Today';
      } else if (dateKey === yesterday) {
        displayDate = 'Yesterday';
      } else {
        displayDate = date.toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        });
      }
      
      if (!groups[displayDate]) {
        groups[displayDate] = [];
      }
      groups[displayDate].push(quiz);
    });
    
    // Sort groups by date (most recent first)
    return Object.entries(groups)
      .sort(([dateA], [dateB]) => {
        if (dateA === NO_DATE_LABEL) return 1;
        if (dateB === NO_DATE_LABEL) return -1;
        if (dateA === 'Today') return -1;
        if (dateB === 'Today') return 1;
        if (dateA === 'Yesterday') return -1;
        if (dateB === 'Yesterday') return 1;
        
        // For other dates, sort by actual date
        const dateAObj = new Date(dateA);
        const dateBObj = new Date(dateB);
        return dateBObj - dateAObj;
      })
      .map(([date, quizzes]) => {
        const ordered = [...quizzes].sort((a, b) => {
          // Inside each day: In Progress first, then Completed.
          if (Boolean(a?.isInProgress) !== Boolean(b?.isInProgress)) {
            return a?.isInProgress ? -1 : 1;
          }
          // Within each status bucket: latest first.
          return dateMs(quizDisplayDate(b)) - dateMs(quizDisplayDate(a));
        });
        return { date, quizzes: ordered };
      });
  };

  // Group all quizzes by date
  const allQuizzesGrouped = groupQuizzesByDate(allQuizzesSorted);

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
        isCorrect: currentAnswer === correctLetter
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
    const flaggedTotal = (quizForRender.flaggedQuestions || []).length;
    const missedIds = new Set(updatedQuestions.filter((q) => !q.isCorrect).map((q) => q.id));
    const flaggedIds = new Set(quizForRender.flaggedQuestions || []);
    const priorityIds = new Set([
      ...missedIds,
      ...flaggedIds,
      ...updatedQuestions.filter((q) => q.isCorrect && isSlow(q)).map((q) => q.id),
      ...updatedQuestions.filter(isFastMiss).map((q) => q.id),
    ]);
    const priorityReviewCount = priorityIds.size;

    const coachPrimary =
      aiData?.student_friendly_summary?.short_message ||
      aiData?.overall?.main_pattern ||
      aiData?.overall?.headline ||
      'Generate the coaching report to turn this quiz into a focused study plan.';
    const fixFirst = safeAiArr(aiData?.priority_growth_areas)[0];
    const slipPattern = safeAiArr(aiData?.mistake_patterns)[0];
    const protectStrength = safeAiArr(aiData?.strengths)[0];
    const nextDrill = safeAiArr(aiData?.recommended_drills)[0] || safeAiArr(aiData?.study_plan?.next_24_hours)[0];
    const coachTiles = [
      {
        label: 'Fix first',
        tone: 'focus',
        title: fixFirst?.title || aiData?.student_friendly_summary?.one_thing_to_fix_first || (newScore >= 90 ? 'Protect the routine that worked' : 'Review the highest-leverage misses'),
        body: trimAi(fixFirst?.likely_reason || fixFirst?.evidence || fixFirst?.how_to_fix || 'Start with the questions that cost points or felt uncertain before reviewing correct work.', 210),
      },
      {
        label: 'Why points slipped',
        tone: 'miss',
        title: slipPattern?.pattern_name || 'Look for the repeated trap',
        body: trimAi(slipPattern?.evidence || slipPattern?.fix || safeAiArr(aiData?.missed_questions_review)[0]?.what_to_review || 'Missed questions and flags are prioritized below so the pattern is easier to spot.', 210),
      },
      {
        label: 'Protect this strength',
        tone: 'strong',
        title: protectStrength?.title || aiData?.student_friendly_summary?.one_thing_to_keep_doing || 'Keep efficient wins efficient',
        body: trimAi(protectStrength?.why_it_matters || protectStrength?.evidence || 'Do not over-study what is already stable; use it as your timing anchor.', 210),
      },
      {
        label: "Today's drill",
        tone: 'neutral',
        title: nextDrill?.skill || nextDrill?.question_type || nextDrill?.task || 'Targeted mixed review',
        body: trimAi(nextDrill?.success_goal || nextDrill?.reason || (nextDrill?.target_count ? `${nextDrill.target_count} focused reps before the next quiz.` : 'Spend 20 minutes on the review queue, then take a short mixed set.'), 210),
      },
    ];

    const reviewKind = (q) => {
      if (!q.isCorrect && isFastMiss(q)) return 'Fast miss';
      if (!q.isCorrect) return 'Missed';
      if (flaggedIds.has(q.id)) return 'Flagged';
      if (isSlow(q)) return 'Slow correct';
      return 'Review';
    };
    const reviewQueue = updatedQuestions
      .map((q, i) => ({ q, originalIndex: i }))
      .filter(({ q }) => priorityIds.has(q.id))
      .sort((a, b) => {
        const rank = (item) => !item.q.isCorrect ? 0 : flaggedIds.has(item.q.id) ? 1 : isFastMiss(item.q) ? 2 : isSlow(item.q) ? 3 : 4;
        return rank(a) - rank(b) || a.originalIndex - b.originalIndex;
      });

    // Filtered + sorted question list
    const passesFilters = (q) => {
      const flagged = quizForRender.flaggedQuestions?.includes(q.id);
      if (quizFilters.status === 'review' && !priorityIds.has(q.id)) return false;
      if (quizFilters.status === 'correct' && !q.isCorrect) return false;
      if (quizFilters.status === 'incorrect' && q.isCorrect) return false;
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
      <div className="qv-page" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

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
          .qv-workspace { display: grid; grid-template-columns: minmax(0,1fr) 260px; gap: 28px; align-items: start; }
          .qv-sidebar { position: sticky; top: 0; align-self: start; max-height: calc(100vh - 56px); overflow-y: auto; padding-right: 4px; display: flex; flex-direction: column; gap: 16px; }
          .qv-snapshot { display: grid; grid-template-columns: repeat(4, 1fr); }
          .qv-snapshot > div { padding: 10px 14px 12px; }
          .qv-snapshot > div + div { border-left: 1px solid var(--line); }

          .qv-skills { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: var(--line); border: 1px solid var(--line); }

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

          @media (max-width: 1180px) {
            .qv-workspace { grid-template-columns: 1fr; }
            .qv-sidebar { position: static; max-height: none; }
          }
          @media (max-width: 700px) {
            .qv-snapshot { grid-template-columns: repeat(2, 1fr); }
            .qv-snapshot > div:nth-child(2n+1) { border-left: none; }
            .qv-snapshot > div:nth-child(n+3) { border-top: 1px solid var(--line); }
            .qv-skills { grid-template-columns: 1fr; }
          }

          .qv-page {
            background: var(--paper);
          }
          .qv-shell { padding: clamp(18px, 2.5vw, 34px) clamp(16px, 3.5vw, 44px) 56px; max-width: 1440px; margin: 0 auto; }
          .qv-surface { background: var(--paper); border: 1px solid var(--line); box-shadow: 0 22px 55px -42px rgba(11,11,10,0.08); }
          .qv-hero { display: grid; grid-template-columns: minmax(260px, .86fr) minmax(0, 1.14fr); overflow: hidden; margin-bottom: 24px; }
          .qv-hero-score { padding: clamp(24px, 3vw, 38px); border-right: 1px solid var(--line); background: var(--paper); }
          .qv-hero-score__number { font-family: var(--font-display); font-size: clamp(56px, 8vw, 82px); line-height: .9; letter-spacing: -.055em; font-weight: 300; margin: 0; }
          .qv-hero-meta { display:flex; flex-wrap:wrap; gap: 14px 26px; margin-top: 20px; }
          .qv-hero-meta p { margin: 0; }
          .qv-hero-meta span { display:block; font-family: var(--font-ui); font-size: 12px; color: var(--muted); margin-bottom: 4px; }
          .qv-hero-meta strong { display:block; font-family: var(--font-display); font-size: 28px; line-height: 1; font-weight: 300; color: var(--ink); }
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
          .qv-workspace { grid-template-columns: minmax(0,1fr) 270px; }
          .qv-section { padding: clamp(18px, 2.2vw, 28px); margin-bottom: 24px; }
          .qv-section h2 { font-family: var(--font-display); font-weight: 400; font-size: clamp(22px, 2.2vw, 28px); line-height: 1.1; letter-spacing: -.025em; color: var(--ink); margin: 0; }
          .qv-section-intro { font-family: var(--font-ui); font-size: 13.5px; color: var(--muted); line-height:1.55; max-width: 62ch; margin: 6px 0 0; }
          .qv-queue { display:grid; grid-template-columns: repeat(auto-fit, minmax(210px,1fr)); gap: 12px; }
          .qv-queue-card { background: var(--paper); border: 1px solid var(--line); padding: 14px 15px; display:flex; flex-direction:column; gap: 8px; min-height: 132px; }
          .qv-queue-card[data-kind='Missed'], .qv-queue-card[data-kind='Fast miss'] { border-left: 3px solid #8C2E1E; }
          .qv-queue-card[data-kind='Flagged'] { border-left: 3px solid var(--accent); }
          .qv-queue-card[data-kind='Slow correct'] { border-left: 3px solid #8A735E; }
          .qv-skills { gap: 14px; background: transparent; border: none; }
          .qv-skill { padding: 16px 17px; background: var(--paper); border: 1px solid var(--line); min-height: 136px; }
          .qv-skill[data-tone='strong'] { background: linear-gradient(145deg, rgba(63,90,42,.08), var(--paper) 68%); }
          .qv-skill[data-tone='watch'] { background: linear-gradient(145deg, rgba(11,11,10,.04), var(--paper) 68%); }
          .qv-skill[data-tone='weak'] { background: linear-gradient(145deg, rgba(11,11,10,.05), var(--paper) 68%); border-left: 3px solid #8C2E1E; }
          .qv-chip { height:34px; padding:0 13px; border:1px solid var(--line); background:var(--paper); border-radius:999px; font-size:12.5px; }
          .qv-chip[data-active="true"] { border-color:var(--accent); box-shadow: inset 0 0 0 1px var(--accent); background:var(--paper); }
          .qv-q { box-shadow: 0 14px 38px -34px rgba(11,11,10,.08); border-color: var(--line); }
          .qv-q + .qv-q { margin-top: 12px; border-top: 1px solid var(--line); }
          .qv-q[data-status="missed"] { border-left: 4px solid #8C2E1E; background: var(--paper); box-shadow: none; }
          .qv-q[data-status="correct"] { border-left: 4px solid rgba(63,90,42,.25); }
          .qv-note { padding:14px 16px; background:var(--surface-header); border-left:3px solid var(--accent); font:13px/1.65 var(--font-ui); color:var(--ink); }
          .qv-img-frame { border:1px solid var(--line-soft); background:var(--paper); box-shadow:0 16px 34px -26px rgba(0,0,0,.35); overflow:hidden; }
          .qv-sidebar { top:12px; gap: 12px; }
          .qv-nav-card { padding:16px 18px; }
          .qv-nav-card button { color:var(--accent); background:transparent; border:0; padding:7px 0; text-align:left; cursor:pointer; text-decoration: underline; text-underline-offset: 3px; font:500 13px var(--font-ui); }
          @media (max-width: 1180px) { .qv-workspace { grid-template-columns:1fr; } .qv-sidebar { position:static; max-height:none; display:grid; grid-template-columns: repeat(auto-fit,minmax(210px,1fr)); } }
          @media (max-width: 900px) { .qv-hero { grid-template-columns:1fr; } .qv-hero-score { border-right:0; border-bottom:1px solid var(--line); } .qv-insights, .qv-skills { grid-template-columns:1fr; } }
        `}</style>

        {/* ── HEADER ──────────────────────────────────────────────── */}
        <header style={{ background: 'var(--paper)', borderBottom: '1px solid var(--line)', padding: '9px clamp(16px, 3.5vw, 40px)', flexShrink: 0, position: 'relative', zIndex: 20, backdropFilter: 'blur(10px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', minWidth: 0, flex: '1 1 200px' }}>
              <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 300, fontSize: 20, letterSpacing: '-0.015em', margin: 0, color: 'var(--ink)', lineHeight: 1.1 }}>
                Quiz <em style={{ color: 'var(--accent)' }}>#{getQuizDisplayNumber(quizForRender)}</em>
              </h1>
              <span style={{ display: 'inline-flex', alignItems: 'center', height: 22, padding: '0 8px', border: '1px solid var(--line)', background: 'var(--paper)', fontSize: 12, fontFamily: 'var(--font-ui)', fontWeight: 600, color: newScore >= 70 ? '#3F5A2A' : newScore >= 40 ? 'var(--accent)' : '#8C2E1E' }}>
                {newScore}%
              </span>
              <span style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
                {formatDate(quizForRender.date)} · {quizForRender.questions.length} questions
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, marginLeft: 'auto' }}>
              {reviewAnswersDirty ? (
                <>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', fontFamily: 'var(--font-ui)', whiteSpace: 'nowrap' }}>Unsaved edits</span>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="btn-ghost btn-sm"
                    style={{ height: 32, padding: '0 12px', fontSize: 12.5, border: '1px solid var(--line)', background: 'transparent' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="btn btn-sm"
                    style={{ opacity: isSaving ? 0.6 : 1 }}
                  >
                    {isSaving ? 'Saving…' : 'Save changes'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="btn-ghost btn-sm"
                  style={{ height: 32, padding: '0 12px', fontSize: 12.5, border: '1px solid var(--line)', background: 'transparent' }}
                >
                  Back
                </button>
              )}
            </div>
          </div>
        </header>

        {/* ── SCROLLABLE BODY ─────────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          <div className="qv-shell">

            <section id="qv-coach" className="qv-hero qv-surface">
              <div className="qv-hero-score">
                <p style={{ font: '600 12px var(--font-ui)', color: 'var(--muted)', letterSpacing: '.04em', margin: '0 0 12px' }}>
                  {newScore >= 90 ? 'Excellent run' : newScore >= 80 ? 'Strong performance' : newScore >= 70 ? 'Solid work' : 'High-impact review'}
                </p>
                <p className="qv-hero-score__number" style={{ color: newScore >= 70 ? '#3F5A2A' : newScore >= 40 ? 'var(--accent)' : '#8C2E1E' }}>
                  {newScore}<span style={{ fontSize: '.42em', color: 'var(--muted)' }}>%</span>
                </p>
                <div className="qv-hero-meta">
                  <p><span>Correct</span><strong>{statsCorrectAnswers}<small style={{ font: '400 14px var(--font-ui)', color: 'var(--muted)' }}> / {statsTotalQuestions}</small></strong></p>
                  <p><span>Missed</span><strong style={{ color: missedTotal ? '#8C2E1E' : '#3F5A2A' }}>{missedTotal}</strong></p>
                  <p><span>Time</span><strong style={{ fontSize: 25 }}>{statsTimeSpent > 0 ? formatTime(statsTimeSpent) : 'No time recorded'}</strong></p>
                </div>
              </div>
              <div className="qv-coach">
                {aiData ? (
                  <>
                    <p className="qv-coach-lede">{coachPrimary}</p>
                    <div className="qv-insights">
                      {coachTiles.map((tile) => (
                        <div key={tile.label} className="qv-insight" data-tone={tile.tone}>
                          <p>{tile.label}</p>
                          <h3>{tile.title}</h3>
                          <p>{tile.body}</p>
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
                  <div style={{ padding: '18px 0' }}>
                    <span className="qv-spinner" style={{ display: 'inline-block', width: 22, height: 22, border: '2px solid var(--line)', borderTopColor: 'var(--accent)', borderRadius: '50%', marginBottom: 12 }} aria-hidden />
                    <p style={{ fontFamily: 'var(--font-display)', fontWeight: 300, fontSize: 22, color: 'var(--ink)', margin: '0 0 4px' }}>Building your coaching report…</p>
                    <p style={{ fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--muted)', margin: 0 }}>This is saved when complete.</p>
                  </div>
                ) : (
                  <div style={{ padding: '10px 0' }}>
                    {!user?.id ? (
                      <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, fontFamily: 'var(--font-ui)' }}>Sign in to generate your coaching report.</p>
                    ) : (
                      <>
                        <p style={{ fontFamily: 'var(--font-display)', fontWeight: 300, fontSize: 22, color: 'var(--ink)', margin: '0 0 8px' }}>
                          {aiAnalysisError ? 'There was an error, please try again later.' : 'Coaching report not generated yet.'}
                        </p>
                        <button type="button" disabled={aiAnalysisGenerating} onClick={() => runJsonAnalysisForQuiz(quizForRender)} className="btn btn-sm">
                          {aiAnalysisError ? 'Generate report again' : 'Generate report'}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </section>

            <section id="qv-review-path" className="qv-section qv-surface">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
                <div>
                  <h2>Review path</h2>
                  <p className="qv-section-intro">Start with the items most likely to change your next score: misses, flags, rushed errors, and slow wins.</p>
                </div>
              </div>
              {reviewQueue.length === 0 ? (
                <p style={{ font: '13px/1.55 var(--font-ui)', color: 'var(--muted)', margin: 0 }}>Nothing urgent is queued from this quiz. Use the skills map and explanations for light review.</p>
              ) : (
                <div className="qv-queue">
                  {reviewQueue.slice(0, 8).map(({ q, originalIndex }) => {
                    const kind = reviewKind(q);
                    const note = missedNoteByQNum[originalIndex + 1];
                    return (
                      <article key={q.id} className="qv-queue-card" data-kind={kind}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                          <strong style={{ font: '700 14px var(--font-ui)', color: 'var(--ink)' }}>Q{originalIndex + 1}</strong>
                          <span style={{ font: '600 11px var(--font-ui)', color: kind.includes('Miss') ? '#8C2E1E' : kind === 'Flagged' ? 'var(--accent)' : 'var(--muted)' }}>{kind}</span>
                        </div>
                        <p style={{ font: '12px/1.45 var(--font-ui)', color: 'var(--muted)', margin: 0 }}>{q.questionType || q.domain || 'Question'}{q.domain ? ` · ${q.domain}` : ''}</p>
                        <p style={{ font: '13px/1.5 var(--font-ui)', color: 'var(--ink)', margin: 0, flex: 1 }}>{trimAi(note?.what_to_review || note?.likely_mistake_type || (kind === 'Slow correct' ? 'You got this right, but it cost time. Look for a cleaner path.' : 'Review the reasoning and the trap answer.'), 130)}</p>
                        <button type="button" onClick={() => document.getElementById(`qv-question-${q.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} style={{ border: 0, background: 'transparent', color: 'var(--accent)', padding: 0, textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer', font: '600 12px var(--font-ui)' }}>Jump to question</button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ── 2-COL WORKSPACE ─────────────────────────────────── */}
            <div className="qv-workspace">

            {/* ── LEFT COLUMN ─────────────────────────────────────── */}
            <div style={{ minWidth: 0 }}>

              {/* Skills at a glance — Strong / Watch / Weak */}
              {(() => {
                const stats = {};
                updatedQuestions.forEach(q => {
                  const k = q.questionType || q.domain || 'Other';
                  if (!stats[k]) stats[k] = { correct: 0, total: 0 };
                  stats[k].total++;
                  if (q.isCorrect) stats[k].correct++;
                });
                const entries = Object.entries(stats).map(([name, s]) => ({ name, ...s, pct: Math.round((s.correct / s.total) * 100) }));
                const strong = entries.filter(e => e.pct >= 90).sort((a, b) => b.total - a.total);
                const watch  = entries.filter(e => e.pct >= 70 && e.pct < 90).sort((a, b) => a.pct - b.pct);
                const weak   = entries.filter(e => e.pct < 70).sort((a, b) => a.pct - b.pct);
                return (
                  <section id="qv-skills" className="qv-section qv-surface">
                    <h2>Skills map</h2>
                    <p className="qv-section-intro">Grouped by what deserves attention, not as a top-heavy data table.</p>
                    <div className="qv-skills">
                      {[
                        { label: 'Strong',  items: strong, color: '#3F5A2A',     desc: '90%+ accuracy' },
                        { label: 'Watch',   items: watch,  color: 'var(--accent)', desc: '70–89% accuracy' },
                        { label: 'Weak',    items: weak,   color: '#8C2E1E',     desc: 'Under 70%' },
                      ].map(g => (
                        <div key={g.label} className="qv-skill" data-tone={g.label.toLowerCase()} style={{ marginTop: 16 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                            <span style={{ width: 7, height: 7, background: g.color, flexShrink: 0 }} />
                            <span style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 400, color: g.color }}>{g.label}</span>
                          </div>
                          <p style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--font-ui)', margin: '0 0 12px', lineHeight: 1.45 }}>{g.desc}</p>
                          {g.items.length === 0 ? (
                            <p style={{ fontSize: 12, color: 'var(--muted-soft)', margin: 0, fontFamily: 'var(--font-ui)', fontStyle: 'italic' }}>None on this quiz</p>
                          ) : (
                            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {g.items.slice(0, 5).map(it => (
                                <li key={it.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 12.5, fontFamily: 'var(--font-ui)' }}>
                                  <span style={{ color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={it.name}>{it.name}</span>
                                  <span style={{ color: g.color, fontWeight: 600, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{it.correct}/{it.total}</span>
                                </li>
                              ))}
                              {g.items.length > 5 && (
                                <li style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>+{g.items.length - 5} more</li>
                              )}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })()}

              {/* Question Review */}
              <section id="qv-questions" className="qv-section qv-surface">
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h2>Question review</h2>
                    <p className="qv-section-intro">Filter by status, domain, and more. Sort puts misses first or keeps quiz order.</p>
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

                {/* Filter chips */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, alignItems: 'center' }}>
                  {[
                    { v: 'review',    l: 'Review first', count: priorityReviewCount },
                    { v: 'incorrect', l: 'Missed',       count: missedTotal },
                    { v: 'flagged',   l: 'Flagged',      count: flaggedTotal },
                    ...(hasTiming ? [{ v: 'slow', l: 'Slow', count: slowCount }] : []),
                    { v: 'correct',   l: 'Correct',      count: correctCount },
                    { v: 'all',       l: 'All',          count: updatedQuestions.length },
                  ].map(opt => (
                    <button
                      key={opt.v}
                      type="button"
                      className="qv-chip"
                      data-active={quizFilters.status === opt.v}
                      onClick={() => setQuizFilters(prev => ({ ...prev, status: opt.v }))}
                    >
                      {opt.l}
                      <span className="qv-chip-count">{opt.count}</span>
                    </button>
                  ))}
                  <select
                    value={quizFilters.domain}
                    onChange={(e) => setQuizFilters(prev => ({ ...prev, domain: e.target.value, questionType: 'all' }))}
                    className="qv-chip"
                    style={{ appearance: 'none', cursor: 'pointer' }}
                    data-active={quizFilters.domain !== 'all'}
                  >
                    <option value="all">All domains</option>
                    {[...new Set(updatedQuestions.map(q => q.domain).filter(Boolean))].map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowQuizFilters(!showQuizFilters)}
                    title={showQuizFilters ? 'Hide type and difficulty filters' : 'Show type and difficulty filters'}
                    style={{
                      height: 26,
                      padding: '0 8px',
                      fontSize: 11.5,
                      border: `1px solid ${showQuizFilters ? 'var(--accent)' : 'var(--line)'}`,
                      borderRadius: 6,
                      background: showQuizFilters ? 'var(--paper)' : 'var(--surface-header)',
                      color: 'var(--ink)',
                      cursor: 'pointer',
                      fontFamily: 'var(--font-ui)',
                      fontWeight: showQuizFilters ? 600 : 500,
                      boxShadow: showQuizFilters ? 'inset 0 0 0 1px var(--accent)' : 'none',
                      lineHeight: 1.2,
                    }}
                  >
                    More filters
                  </button>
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
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 14, padding: '12px 14px', border: '1px solid var(--line)', background: 'var(--surface-header)' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 10.5, fontWeight: 500, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 5, fontFamily: 'var(--font-ui)' }}>Question type</label>
                      <select value={quizFilters.questionType} onChange={(e) => setQuizFilters(prev => ({ ...prev, questionType: e.target.value }))} className="select" style={{ height: 32, fontSize: 12.5, width: '100%' }}>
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
                      <label style={{ display: 'block', fontSize: 10.5, fontWeight: 500, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 5, fontFamily: 'var(--font-ui)' }}>Difficulty</label>
                      <select value={quizFilters.difficulty} onChange={(e) => setQuizFilters(prev => ({ ...prev, difficulty: e.target.value }))} className="select" style={{ height: 32, fontSize: 12.5, width: '100%' }}>
                        <option value="all">All</option>
                        {[...new Set(updatedQuestions.map(q => q.difficulty).filter(Boolean))].map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  </div>
                )}

                {/* Question count */}
                <p style={{ fontSize: 11.5, color: 'var(--muted)', fontFamily: 'var(--font-ui)', margin: '0 0 12px', fontVariantNumeric: 'tabular-nums' }}>
                  Showing {visibleQuestions.length} of {updatedQuestions.length} questions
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
                    const isQuestionCorrect = currentAnswer === getCorrectAnswerLetter(question);
                    const isFlagged = quizForRender.flaggedQuestions?.includes(question.id);
                    const qNum = originalIndex + 1;
                    const aiNote = missedNoteByQNum[qNum];
                    const timeSec = Number(question.timeSpent ?? question.time_spent_seconds) || 0;
                    return (
                      <div
                        key={question.id}
                        id={`qv-question-${question.id}`}
                        className="qv-card qv-q"
                        data-status={isQuestionCorrect ? 'correct' : 'missed'}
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
                            {isQuestionCorrect ? '✓ Correct' : '✗ Missed'}
                          </span>
                        </div>

                        {/* Body */}
                        <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                          {question.passageImage && (
                            <div className="qv-img-frame">
                              <img src={question.passageImage} alt="Passage" style={{ maxHeight: 250, width: '100%', objectFit: 'contain', display: 'block' }} />
                            </div>
                          )}
                          {question.passageText && (
                            <div
                              className="qh-html-content"
                              style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.65, paddingBottom: 12, borderBottom: '1px solid var(--line)' }}
                              dangerouslySetInnerHTML={{ __html: sanitizeHtml(question.passageText) }}
                            />
                          )}
                          <div
                            className="qh-html-content"
                            style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink)', lineHeight: 1.6 }}
                            dangerouslySetInnerHTML={{ __html: sanitizeHtml(question.questionText) }}
                          />

                          {/* Answer choices */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {['A', 'B', 'C', 'D'].map((choice, optionIndex) => {
                              const answerText = question.answerChoices ? question.answerChoices[choice] : (question.options && question.options[optionIndex]);
                              const cleanedAnswerText = cleanAnswerChoice(answerText);
                              const correctLetter = getCorrectAnswerLetter(question);
                              const isCorrectAnswer = choice === correctLetter;
                              const isUserAnswer = choice === currentAnswer;

                              let borderColor = 'var(--line)';
                              let bg = 'var(--paper)';
                              let letterBg = 'var(--surface-header)';
                              let letterColor = 'var(--muted)';
                              let textColor = 'var(--ink-soft)';
                              let letterBorder = '1px solid var(--line)';

                              if (isUserAnswer && isCorrectAnswer) {
                                borderColor = '#3F5A2A';
                                bg = 'var(--section-subtle)';
                                letterBg = '#3F5A2A';
                                letterColor = 'white';
                                textColor = '#2A4018';
                                letterBorder = 'none';
                              } else if (isUserAnswer && !isCorrectAnswer) {
                                borderColor = '#8C2E1E';
                                bg = 'var(--paper)';
                                letterBg = '#8C2E1E';
                                letterColor = 'white';
                                textColor = 'var(--ink-soft)';
                                letterBorder = 'none';
                              } else if (isCorrectAnswer) {
                                borderColor = '#3F5A2A';
                                bg = 'var(--paper)';
                                letterBg = 'var(--surface-header)';
                                letterColor = '#3F5A2A';
                                letterBorder = '1px solid var(--line)';
                              }

                              return (
                                <label key={choice} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: `1px solid ${borderColor}`, background: bg, cursor: 'pointer' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                                    <input type="radio" name={`question-${question.id}`} value={choice} checked={currentAnswer === choice} onChange={() => handleAnswerChange(question.id, choice)} style={{ display: 'none' }} />
                                    <span style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', background: letterBg, color: letterColor, fontSize: 11, fontWeight: 700, flexShrink: 0, fontFamily: 'var(--font-ui)', border: letterBorder }}>{choice}</span>
                                    <span style={{ fontSize: 13, color: textColor, fontFamily: 'var(--font-ui)', lineHeight: 1.5 }}>{cleanedAnswerText}</span>
                                  </div>
                                  <div style={{ flexShrink: 0, marginLeft: 8 }}>
                                    {isUserAnswer && isCorrectAnswer && <span style={{ fontSize: 9.5, fontWeight: 600, color: '#3F5A2A', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--font-ui)', whiteSpace: 'nowrap' }}>Your answer · Correct</span>}
                                    {isUserAnswer && !isCorrectAnswer && <span style={{ fontSize: 9.5, fontWeight: 600, color: '#8C2E1E', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--font-ui)', whiteSpace: 'nowrap' }}>Your answer</span>}
                                    {!isUserAnswer && isCorrectAnswer && <span style={{ fontSize: 9.5, fontWeight: 600, color: '#3F5A2A', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--font-ui)', whiteSpace: 'nowrap' }}>Correct</span>}
                                  </div>
                                </label>
                              );
                            })}
                          </div>

                          {/* "Why this matters" mini-note for missed questions */}
                          {!isQuestionCorrect && aiNote && (aiNote.what_to_review || aiNote.next_time_strategy || aiNote.likely_mistake_type) && (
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
                          {(question.explanation || question.explanationImage || toYoutubeWatchUrl(question.explanationVideoUrl)) && (
                            <div>
                              <button
                                onClick={() => setExpandedExplanations(prev => {
                                  const next = new Set(prev);
                                  if (next.has(question.id)) next.delete(question.id); else next.add(question.id);
                                  return next;
                                })}
                                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 13px', background: 'var(--surface-header)', border: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}
                              >
                                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)', fontFamily: 'var(--font-ui)' }}>Explanation</span>
                                <ChevronDown size={15} style={{ color: 'var(--muted)', flexShrink: 0, transform: expandedExplanations.has(question.id) ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                              </button>
                              {expandedExplanations.has(question.id) && (
                                <div className="qv-note" style={{ marginTop: 12, borderLeftColor: 'var(--line)', background: 'var(--paper)' }}>
                                  {question.explanationImage && (
                                    <div className="qv-img-frame" style={{ marginBottom: 12 }}>
                                      <img src={question.explanationImage} alt="Explanation" style={{ maxHeight: 210, width: 'auto', display: 'block', margin: '0 auto', cursor: 'pointer' }} onClick={() => handleImageClick(question.explanationImage, 'Explanation')} />
                                    </div>
                                  )}
                                  {question.explanation && (
                                    <div
                                      className="qh-html-content"
                                      style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.7 }}
                                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(question.explanation) }}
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
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

            </div>{/* end left column */}

            {/* ── RIGHT SIDEBAR — navigation + queue only (coach lives above) ─ */}
            <aside className="qv-sidebar">

              <div className="qv-nav-card qv-surface">
                <p style={{ fontFamily: 'var(--font-ui)', fontSize: 11, fontWeight: 600, color: 'var(--muted)', margin: '0 0 7px', letterSpacing: '.04em' }}>Review queue</p>
                <p style={{ fontFamily: 'var(--font-display)', fontWeight: 300, fontSize: 38, letterSpacing: '-0.04em', color: 'var(--ink)', margin: '0 0 6px', lineHeight: 1 }}>
                  {priorityReviewCount}
                </p>
                <p style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--font-ui)', margin: 0, lineHeight: 1.45 }}>Questions worth reviewing before anything else.</p>
              </div>

              <div className="qv-nav-card qv-surface">
                <p style={{ fontFamily: 'var(--font-ui)', fontSize: 11, fontWeight: 600, color: 'var(--muted)', margin: '0 0 8px' }}>Fix first</p>
                <p style={{ fontSize: 13, color: 'var(--ink)', fontFamily: 'var(--font-ui)', margin: 0, lineHeight: 1.5 }}>{trimAi(coachTiles[0]?.title, 120)}</p>
              </div>

              <div className="qv-nav-card qv-surface">
                <p style={{ fontFamily: 'var(--font-ui)', fontSize: 11, fontWeight: 600, color: 'var(--muted)', margin: '0 0 8px' }}>Next action</p>
                <p style={{ fontSize: 13, color: 'var(--ink)', fontFamily: 'var(--font-ui)', margin: 0, lineHeight: 1.5 }}>{trimAi(coachTiles[3]?.title, 120)}</p>
              </div>

              <div className="qv-nav-card qv-surface">
                <p style={{ fontFamily: 'var(--font-ui)', fontSize: 11, fontWeight: 600, color: 'var(--muted)', margin: '0 0 8px' }}>Jump to</p>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <button type="button" onClick={() => document.getElementById('qv-review-path')?.scrollIntoView({ behavior: 'smooth' })}>Review path</button>
                  <button type="button" onClick={() => { setQuizFilters(prev => ({ ...prev, status: 'incorrect' })); document.getElementById('qv-questions')?.scrollIntoView({ behavior: 'smooth' }); }}>Missed questions</button>
                  <button type="button" onClick={() => document.getElementById('qv-skills')?.scrollIntoView({ behavior: 'smooth' })}>Skills map</button>
                  <button type="button" onClick={() => document.getElementById('qv-questions')?.scrollIntoView({ behavior: 'smooth' })}>Full review</button>
                </div>
              </div>

            </aside>{/* end sidebar */}

          </div>{/* end 2-column layout */}
          </div>{/* end content wrapper */}
        </div>{/* end scrollable body */}
      </div>
    );
  }

  return (
    <div className="relative h-full overflow-hidden flex flex-col" style={{ background: 'var(--paper)' }}>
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

      {/* Editorial page hero */}
      <div className="page-hero" style={{ margin: 0, padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}>
        <div>
          <span className="eyebrow">Progress · Quiz history</span>
          <h1 className="headline-lg" style={{ marginTop: 8 }}>
            Every quiz, <em>kept on the record</em>.
          </h1>
          <p style={{ color: 'var(--muted)', marginTop: 10, maxWidth: '52ch' }}>
            Review past attempts, resume anything still in progress, and
            watch your accuracy bend over time.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="h-full px-4 sm:px-6 py-5 pb-20 sm:pb-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto h-full flex flex-col min-h-0">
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
              <span className="app-empty-state__eyebrow">The ledger is blank</span>
              <h4>No quiz history <em>yet</em>.</h4>
              <p>Start your first quiz and every attempt will be recorded here — dates, scores, and all.</p>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-6">


              {/* Quizzes by date (mixed in-progress + completed) */}
              {allQuizzesGrouped.length > 0 && (
                <div>
                  <div className="flex items-center gap-3 mb-4" style={{ paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
                    <span className="app-eyebrow" style={{ color: 'var(--ink)' }}>History</span>
                    <span className="app-badge">{allQuizzesSorted.length}</span>
                    <span style={{ flex: 1 }} />
                    <span className="app-text-muted">Sorted by date</span>
                  </div>
                  <div className="space-y-5">
                    {allQuizzesGrouped.map((group) => (
                      <div key={`all-${group.date}`}>
                        <div className="app-ledger-date">
                          <span>{group.date}</span>
                          <span style={{ color: 'var(--muted-soft)' }}>
                            · {group.quizzes.length} quiz{group.quizzes.length !== 1 ? 'zes' : ''}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {(() => {
                            const dayInProgress = group.quizzes.filter((q) => q.isInProgress);
                            const dayCompleted = group.quizzes.filter((q) => !q.isInProgress);
                            return (
                              <>
                                {dayInProgress.length > 0 && (
                                  <div className="app-eyebrow" style={{ color: 'var(--muted)', padding: '2px 2px 0' }}>
                                    In Progress
                                  </div>
                                )}
                                {dayInProgress.map((quiz) => (
                                  <div key={`ip-${String(quiz.id)}`} className="app-quiz-card app-quiz-card--in-progress">
                                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                                      <div className="flex-1 min-w-0">
                                        <div className="app-quiz-card__meta">
                                          <span className="app-quiz-card__num">
                                            Quiz <em>#{getQuizDisplayNumber(quiz)}</em>
                                          </span>
                                          <span className="app-text-muted">{formatDate(quiz.lastUpdated || quiz.date)}</span>
                                          <span className="app-badge app-badge-warning">In Progress</span>
                                        </div>
                                        <p className="app-quiz-card__sub" style={{ marginTop: 6 }}>
                                          {quiz.totalQuestions || quiz.questions.length} questions · {Object.keys(quiz.userAnswers || {}).length}/{quiz.totalQuestions || quiz.questions.length} answered
                                        </p>
                                        <p className="app-text-muted" style={{ marginTop: 2 }}>
                                          Last updated {new Date(quiz.lastUpdated || quiz.date).toLocaleString()}
                                        </p>
                                      </div>
                                      <div className="flex gap-2 sm:ml-4 flex-shrink-0">
                                        <button
                                          onClick={() => {
                                            setResumingQuizId(String(quiz?.id ?? ''));
                                            Promise.resolve()
                                              .then(() => onResumeQuiz(quiz))
                                              .catch(() => setResumingQuizId(null));
                                          }}
                                          className="app-btn-primary"
                                          disabled={String(resumingQuizId) === String(quiz?.id ?? '')}
                                          style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                                        >
                                          {String(resumingQuizId) === String(quiz?.id ?? '') ? 'Resuming…' : 'Resume'}
                                        </button>
                                        <button onClick={() => handleDeleteQuiz(quiz)} className="app-btn-danger" style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}>Delete</button>
                                      </div>
                                    </div>
                                  </div>
                                ))}

                                {dayCompleted.length > 0 && (
                                  <div
                                    className="app-eyebrow"
                                    style={{ color: 'var(--muted)', padding: '8px 2px 0', marginTop: dayInProgress.length > 0 ? 2 : 0 }}
                                  >
                                    Completed
                                  </div>
                                )}
                                {dayCompleted.map((quiz) => (
                                  <div key={`comp-${String(quiz.id)}`} className="app-quiz-card app-quiz-card--complete">
                                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                                      <div className="flex-1 min-w-0">
                                        <div className="app-quiz-card__meta">
                                          <span className="app-quiz-card__num">
                                            Quiz <em>#{getQuizDisplayNumber(quiz)}</em>
                                          </span>
                                          <span className="app-text-muted">{formatDate(quiz.date)}</span>
                                          <span className={`app-badge ${
                                            quiz.score >= 80 ? 'app-badge-success' :
                                            quiz.score >= 60 ? 'app-badge-warning' : 'app-badge-danger'
                                          }`}>{quiz.score}%</span>
                                        </div>
                                        <p className="app-quiz-card__sub" style={{ marginTop: 6 }}>
                                          {quiz.totalQuestions || quiz.questions.length} questions ·{' '}
                                          {(typeof quiz.correctAnswers === 'number'
                                            ? quiz.correctAnswers
                                            : quiz.questions.filter(q => {
                                                const correctAnswer = getCorrectAnswerLetter(q);
                                                return q.userAnswer === correctAnswer;
                                              }).length)} correct ·{' '}
                                          {quiz.timeSpent ? formatTime(quiz.timeSpent) : 'No time recorded'}
                                        </p>
                                      </div>
                                      <div className="flex gap-2 sm:ml-4 flex-shrink-0">
                                        <button onClick={() => handleViewQuiz(quiz.id)} className="app-btn-secondary" style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}>View</button>
                                        <button onClick={() => handleDeleteQuiz(quiz)} className="app-btn-danger" style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}>Delete</button>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md backdrop-saturate-150"
            onClick={cancelResetNumbers}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="app-modal relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.12)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
              <div className="min-w-0">
                <p className="app-eyebrow text-[10px] text-[var(--muted)]">Quiz history</p>
                <h3 className="font-[family-name:var(--font-display)] text-[17px] font-light tracking-tight text-[var(--ink)]">Reset quiz numbers</h3>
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
          </div>
        </div>
      )}

      {/* Delete All Confirmation Modal */}
      {showDeleteAllConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md backdrop-saturate-150"
            onClick={cancelDeleteAllQuizzes}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="app-modal relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.12)]"
          >
            <div className="border-b border-[var(--line)] px-6 py-4">
              <p className="app-eyebrow text-[10px] text-[var(--muted)]">Danger zone</p>
              <h3 className="mt-1 font-[family-name:var(--font-display)] text-[17px] font-light tracking-tight text-[var(--ink)]">Delete all quizzes</h3>
            </div>
            <div className="space-y-3 p-6">
              <p className="text-[13.5px] leading-relaxed text-[var(--muted)]">
                This permanently removes every quiz — in progress and completed.
              </p>
              <div className="rounded-xl border border-[color-mix(in_srgb,var(--accent-red,#d83b3b)_35%,var(--line))] bg-[color-mix(in_srgb,var(--accent-red,#d83b3b)_7%,var(--paper))] p-3.5">
                <p className="text-[13px] font-medium text-[var(--accent-red,#d83b3b)]">This cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-3 border-t border-[var(--line)] px-6 py-4">
              <button
                type="button"
                onClick={cancelDeleteAllQuizzes}
                disabled={isDeletingAllQuizzes}
                className="app-btn-secondary flex flex-1 justify-center disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteAllQuizzes}
                disabled={isDeletingAllQuizzes}
                className="flex flex-1 justify-center border border-[var(--accent-red,#d83b3b)] bg-[var(--accent-red,#d83b3b)] px-4 py-2.5 text-[13px] font-medium text-[var(--paper)] transition-colors hover:brightness-95 disabled:opacity-50"
              >
                {isDeletingAllQuizzes ? 'Deleting…' : 'Delete all'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Quiz Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md backdrop-saturate-150"
            onClick={cancelDeleteQuiz}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="app-modal relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.12)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-6 py-4">
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--accent-red,#d83b3b)_35%,var(--line))] bg-[color-mix(in_srgb,var(--accent-red,#d83b3b)_9%,var(--paper))] text-[var(--accent-red,#d83b3b)]"
                  aria-hidden="true"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </div>
                <div className="min-w-0 pt-0.5">
                  <p className="app-eyebrow text-[10px] text-[var(--muted)]">Quiz history</p>
                  <h3 className="font-[family-name:var(--font-display)] text-[17px] font-light tracking-tight text-[var(--ink)]">
                    {showDeleteConfirm.isInProgress ? 'Delete in-progress quiz?' : 'Delete this quiz?'}
                  </h3>
                </div>
              </div>
              <button type="button" onClick={cancelDeleteQuiz} className="app-btn-ghost h-9 w-9 shrink-0 p-0" aria-label="Close">
                <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-3 px-6 py-5">
              <p className="text-[13.5px] leading-relaxed text-[var(--muted)]">
                {showDeleteConfirm.isInProgress
                  ? 'All progress on this attempt will be lost.'
                  : 'This quiz and its recorded answers will be removed from your history.'}
              </p>
              
            </div>
            <div className="flex gap-3 border-t border-[var(--line)] px-6 py-4">
              <button type="button" onClick={cancelDeleteQuiz} disabled={isDeletingQuiz} className="app-btn-secondary flex flex-1 justify-center disabled:opacity-50">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteQuiz}
                disabled={isDeletingQuiz}
                className="flex flex-1 justify-center border border-[var(--accent-red,#d83b3b)] bg-[var(--accent-red,#d83b3b)] px-4 py-2.5 text-[13px] font-medium text-[var(--paper)] transition-colors hover:brightness-95 disabled:opacity-50"
              >
                {isDeletingQuiz ? 'Deleting…' : 'Delete quiz'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default QuizHistory; 

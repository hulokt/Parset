import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { QUIZ_STATUS } from '../features/quiz/QuizManager';
import { buildQuizSummaryFromRuntimeState } from '../lib/quizSummary';
import { awardPoints } from '../lib/userPoints';
import PointsAnimation from '../components/common/PointsAnimation';
import ImageModal from '../components/common/ImageModal';
import VideoExplanationControl from '../components/common/VideoExplanationControl';
import { toYoutubeWatchUrl } from '../lib/youtubeUrl';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { routes } from '../app/routes';
import { sanitizeQuestionHtml } from '../lib/sanitizeQuestionHtml';
import { normalizeToAppQuestion } from '../lib/canonicalQuestion';
import {
  getPassageHtmlForQuestion,
  getPromptHtmlForQuestion,
  shouldShowPassagePanel,
  shouldShowSprDirectionsPanel,
  isMathSection,
} from '../lib/mathQuestionContent';
import { evaluateSprCorrect, isSprQuestion } from '../lib/sprAnswerGrading';
import SprMathInput from '../components/quiz/SprMathInput';
import SprDirectionsPanel from '../components/quiz/SprDirectionsPanel';
import {
  MathCalculatorModal,
  MathReferenceModal,
  MathToolHeaderButtons,
} from '../components/quiz/MathQuizTools';
import { getSatQuestionId } from '../lib/satQuestionId';
import {
  clearQuizTerminalAction,
  readQuizTerminalAction,
  setQuizTerminalAction,
} from '../lib/quizTerminalAction';

// Import sound files
import onclickV2 from '../assets/audio/onclickV2.mp3';
import correctChoicev2 from '../assets/audio/correctChoicev2.wav';
import wrongChoiceSound from '../assets/audio/wrongChoiceSound.wav';

/** Bottom-sheet question nav — compact cells so the panel fits without scrolling */
const QUIZ_MODAL_QUESTION_NAV_CSS = `
        .quiz-page-container .quiz-question-nav-modal .question-box.current::after {
          content: none !important;
        }
        .quiz-page-container .quiz-question-nav-modal .question-box.flagged::before {
          content: none !important;
        }
        .quiz-question-nav-modal .question-box {
          border: 1px solid var(--line);
          cursor: pointer;
          padding: 6px 4px;
          margin: 2px;
          border-radius: 0;
          min-height: 30px;
          min-width: 30px;
          width: auto;
          height: auto;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: var(--paper);
          color: var(--ink);
          font-weight: 600;
          font-size: 11px;
          font-family: var(--font-display), Georgia, serif;
          position: relative;
          box-sizing: border-box;
        }
        @media (min-width: 640px) {
          .quiz-question-nav-modal .question-box {
            min-height: 34px;
            min-width: 34px;
            padding: 7px 5px;
            font-size: 12px;
          }
        }
        .quiz-question-nav-modal .question-box span {
          color: var(--ink) !important;
        }
        .quiz-question-nav-modal .question-box:hover,
        .quiz-question-nav-modal .question-box:focus,
        .quiz-question-nav-modal .question-box:active,
        .quiz-question-nav-modal .question-box:focus-visible,
        .quiz-question-nav-modal .question-box:focus-within {
          border-color: var(--ink-soft) !important;
          background-color: var(--paper-warm) !important;
          transform: none !important;
          box-shadow: none !important;
          outline: none !important;
        }
        .quiz-question-nav-modal .question-box.current {
          border-color: var(--accent);
          background-color: var(--section-subtle);
          box-shadow: inset 0 -2px 0 var(--accent);
        }
        .quiz-question-nav-modal .question-box.current span {
          color: var(--ink) !important;
        }
        .quiz-question-nav-modal .question-box.current::before {
          content: "\\e0c8";
          font-family: 'Material Icons';
          position: absolute;
          top: -18px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 17px;
          color: var(--accent);
        }
        .quiz-question-nav-modal .question-box.current:hover,
        .quiz-question-nav-modal .question-box.current:focus {
          border-color: var(--accent) !important;
          background-color: var(--section-subtle) !important;
        }
        .quiz-question-nav-modal .question-box.answered {
          background-color: var(--ink);
          border-color: var(--ink);
          color: var(--paper);
        }
        .quiz-question-nav-modal .question-box.answered span {
          color: var(--paper) !important;
        }
        .quiz-question-nav-modal .question-box.answered:hover,
        .quiz-question-nav-modal .question-box.answered:focus {
          background-color: var(--ink) !important;
          border-color: var(--ink) !important;
        }
        .quiz-question-nav-modal .question-box.flagged::after {
          content: "";
          position: absolute;
          top: 3px;
          right: 3px;
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: var(--accent);
        }
        .quiz-question-nav-modal .question-box.flagged:not(.answered):not(.current) {
          border-color: var(--line);
          background-color: var(--paper);
        }
        .quiz-question-nav-modal .question-box.answered.flagged {
          background-color: var(--ink) !important;
          border-color: var(--ink) !important;
        }
        .quiz-question-nav-modal .question-box.current.flagged {
          border-color: var(--accent);
          background-color: var(--section-subtle);
        }
`;

/** End-of-quiz review grid — larger tap targets (not shared with modal) */
const QUIZ_REVIEW_QUESTION_GRID_CSS = `
        .quiz-page-container .quiz-review-question-grid .question-box.current::after {
          content: none !important;
        }
        .quiz-page-container .quiz-review-question-grid .question-box.flagged::before {
          content: none !important;
        }
        .quiz-review-question-grid .question-box {
          border: 1px solid var(--line);
          cursor: pointer;
          padding: 10px 8px;
          margin: 4px;
          border-radius: 0;
          min-height: 40px;
          min-width: 40px;
          width: auto;
          height: auto;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: var(--paper);
          color: var(--ink);
          font-weight: 600;
          font-size: 13px;
          font-family: var(--font-display), Georgia, serif;
          position: relative;
          box-sizing: border-box;
        }
        @media (min-width: 640px) {
          .quiz-review-question-grid .question-box {
            min-height: 48px;
            min-width: 48px;
            padding: 12px 10px;
            font-size: 14px;
          }
        }
        .quiz-review-question-grid .question-box span {
          color: var(--ink) !important;
        }
        .quiz-review-question-grid .question-box:hover,
        .quiz-review-question-grid .question-box:focus,
        .quiz-review-question-grid .question-box:active,
        .quiz-review-question-grid .question-box:focus-visible,
        .quiz-review-question-grid .question-box:focus-within {
          border-color: var(--ink-soft) !important;
          background-color: var(--paper-warm) !important;
          transform: none !important;
          box-shadow: none !important;
          outline: none !important;
        }
        .quiz-review-question-grid .question-box.current {
          border-color: var(--accent);
          background-color: var(--section-subtle);
          box-shadow: inset 0 -2px 0 var(--accent);
        }
        .quiz-review-question-grid .question-box.current span {
          color: var(--ink) !important;
        }
        .quiz-review-question-grid .question-box.current::before {
          content: "\\e0c8";
          font-family: 'Material Icons';
          position: absolute;
          top: -22px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 20px;
          color: var(--accent);
        }
        .quiz-review-question-grid .question-box.current:hover,
        .quiz-review-question-grid .question-box.current:focus {
          border-color: var(--accent) !important;
          background-color: var(--section-subtle) !important;
        }
        .quiz-review-question-grid .question-box.answered {
          background-color: var(--ink);
          border-color: var(--ink);
          color: var(--paper);
        }
        .quiz-review-question-grid .question-box.answered span {
          color: var(--paper) !important;
        }
        .quiz-review-question-grid .question-box.answered:hover,
        .quiz-review-question-grid .question-box.answered:focus {
          background-color: var(--ink) !important;
          border-color: var(--ink) !important;
        }
        .quiz-review-question-grid .question-box.flagged::after {
          content: "";
          position: absolute;
          top: 4px;
          right: 4px;
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: var(--accent);
        }
        .quiz-review-question-grid .question-box.flagged:not(.answered):not(.current) {
          border-color: var(--line);
          background-color: var(--paper);
        }
        .quiz-review-question-grid .question-box.answered.flagged {
          background-color: var(--ink) !important;
          border-color: var(--ink) !important;
        }
        .quiz-review-question-grid .question-box.current.flagged {
          border-color: var(--accent);
          background-color: var(--section-subtle);
        }
`;

const QUIZ_PASSAGE_UI_CSS = `
        .quiz-passage-hl-yellow { background-color: rgba(254, 240, 138, 0.9); color: inherit; }
        .quiz-passage-hl-pink { background-color: rgba(252, 231, 243, 0.95); color: inherit; }
        .quiz-passage-hl-blue { background-color: rgba(219, 234, 254, 0.95); color: inherit; }
        .quiz-passage-text mark { padding: 0 1px; border-radius: 2px; }
        .quiz-passage-annotate-active .quiz-passage-text { cursor: text; user-select: text; }
        .quiz-split-divider {
          flex-shrink: 0;
          width: 6px;
          cursor: col-resize;
          background: var(--line);
          transition: background 0.15s;
          position: relative;
          z-index: 2;
          touch-action: none;
        }
        .quiz-split-divider:hover,
        .quiz-split-divider.quiz-split-divider--active {
          background: var(--muted-soft);
        }
        .quiz-split-divider::after {
          content: '';
          position: absolute;
          top: 0;
          bottom: 0;
          left: -5px;
          right: -5px;
        }
        .quiz-annotate-popover {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          z-index: 80;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 10px;
          border-radius: 14px;
          background: var(--paper);
          border: 1px solid var(--line);
          box-shadow: 0 10px 28px rgba(11, 11, 10, 0.14);
          white-space: nowrap;
        }
        .quiz-annotate-popover::before {
          content: '';
          position: absolute;
          top: -5px;
          right: 20px;
          width: 10px;
          height: 10px;
          background: var(--paper);
          border-left: 1px solid var(--line);
          border-top: 1px solid var(--line);
          transform: rotate(45deg);
        }
        .quiz-annotate-popover__swatch {
          width: 20px;
          height: 20px;
          border-radius: 999px;
          border: 2px solid var(--line);
          cursor: pointer;
          padding: 0;
        }
        .quiz-annotate-popover__swatch[aria-pressed="true"] {
          border-color: var(--ink);
        }
`;

const QUIZ_PASSAGE_SPLIT_KEY = 'satlog:quizPassageSplitPercent';
const HIGHLIGHT_CLASS = {
  yellow: 'quiz-passage-hl-yellow',
  pink: 'quiz-passage-hl-pink',
  blue: 'quiz-passage-hl-blue',
};

function readStoredPassageSplitPercent() {
  try {
    const v = Number(localStorage.getItem(QUIZ_PASSAGE_SPLIT_KEY));
    if (Number.isFinite(v) && v >= 22 && v <= 78) return v;
  } catch {
    /* ignore */
  }
  return 50;
}

function wrapRangeWithHighlight(range, className) {
  const mark = document.createElement('mark');
  mark.className = className;
  try {
    range.surroundContents(mark);
  } catch {
    const fragment = range.extractContents();
    mark.appendChild(fragment);
    range.insertNode(mark);
  }
}

function applyHighlightInRoot(root, className) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return false;
  wrapRangeWithHighlight(range, className);
  sel.removeAllRanges();
  return true;
}

function getBasePassageHtml(question) {
  const raw = getPassageHtmlForQuestion(question);
  return raw ? sanitizeQuestionHtml(raw) : '';
}

function getQuestionPromptHtml(question) {
  const raw = getPromptHtmlForQuestion(question);
  return raw ? sanitizeQuestionHtml(raw) : '';
}

function resolveQuizDisplayNumber(quizData, initialQuizData, quizManager) {
  const candidates = [
    quizData?.quizNumber,
    initialQuizData?.quizNumber,
    quizData?.quiz_number,
    initialQuizData?.quiz_number,
    quizData?.metadata?.quizNumber,
    quizData?.metadata?.quiz_number,
    initialQuizData?.metadata?.quizNumber,
    initialQuizData?.metadata?.quiz_number,
  ];
  const id = quizData?.id ?? initialQuizData?.id;
  if (id && quizManager?.allQuizzes) {
    const found = quizManager.allQuizzes.find((q) => String(q.id) === String(id));
    if (found?.quizNumber != null) candidates.unshift(found.quizNumber);
  }
  for (const n of candidates) {
    const num = Number(n);
    if (Number.isFinite(num) && num >= 1) return Math.round(num);
  }
  return null;
}

const QuizPage = ({
  questions,
  onBack,
  isResuming = false,
  initialQuizData = null,
  quizManager: quizManagerProp,
  allQuizzesLoading: allQuizzesLoadingProp,
}) => {
  const terminalLockRef = useRef(null);
  const terminalQuizActionRef = useRef(null);
  const [terminalAction, setTerminalAction] = useState(null);
  const [isRedirectingAfterQuizAction, setIsRedirectingAfterQuizAction] = useState(false);
  const { soundEnabled } = useSoundSettings();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [quizData, setQuizData] = useState(null);
  const [flaggedQuestions, setFlaggedQuestions] = useState(new Set());
  const [showQuestionNavigation, setShowQuestionNavigation] = useState(false);
  const [isStopwatchHidden, setIsStopwatchHidden] = useState(false);
  const [isTimerManuallyPaused, setIsTimerManuallyPaused] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [showReviewPage, setShowReviewPage] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isSavingAndExiting, setIsSavingAndExiting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pointsAnimation, setPointsAnimation] = useState({ show: false, points: 0, action: '' });
  const [eliminationMode, setEliminationMode] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState({});
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const desktopMoreMenuRef = useRef(null);
  const mobileMoreMenuRef = useRef(null);
  const [checkedQuestions, setCheckedQuestions] = useState(new Set());
  /** Count of wrong "Check" submissions per question (resets on new quiz). Third wrong forces reveal. */
  const [wrongGuessCounts, setWrongGuessCounts] = useState({});
  /** Option values verified wrong via Check, per question id */
  const [wrongVerifiedOptions, setWrongVerifiedOptions] = useState({});
  const [showExplanation, setShowExplanation] = useState({});
  const [imageModal, setImageModal] = useState({ isOpen: false, imageSrc: '', imageAlt: '' });
  const [stemFigureModal, setStemFigureModal] = useState({ open: false, html: '' });
  const [passageExpandOpen, setPassageExpandOpen] = useState(false);
  const [annotateModeActive, setAnnotateModeActive] = useState(false);
  const [highlightColor, setHighlightColor] = useState('yellow');
  const [passageHighlightsByQId, setPassageHighlightsByQId] = useState({});
  const [passageSplitPercent, setPassageSplitPercent] = useState(readStoredPassageSplitPercent);
  const [splitDragging, setSplitDragging] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const passageTextRefMobile = useRef(null);
  const passageTextRefDesktop = useRef(null);
  const questionPromptRefMobile = useRef(null);
  const questionPromptRefDesktop = useRef(null);

  const syncPassageHtml = useCallback((html) => {
    if (passageTextRefMobile.current) passageTextRefMobile.current.innerHTML = html;
    if (passageTextRefDesktop.current) passageTextRefDesktop.current.innerHTML = html;
  }, []);

  const getActivePassageEl = useCallback(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches) {
      return passageTextRefDesktop.current || passageTextRefMobile.current;
    }
    return passageTextRefMobile.current || passageTextRefDesktop.current;
  }, []);
  const splitContainerRef = useRef(null);
  const splitDragRef = useRef({ active: false, lastPct: 50 });
  const annotatePopoverRef = useRef(null);
  const annotateAnchorDesktopRef = useRef(null);
  const annotateAnchorMobileRef = useRef(null);

  useEffect(() => {
    const id = 'thinklytics-material-icons';
    if (document.getElementById(id)) return;

    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/icon?family=Material+Icons';
    document.head.appendChild(link);
  }, []);

  // Use refs to capture current values for cleanup function
  const quizDataRef = useRef(null);
  const userAnswersRef = useRef({});
  const currentQuestionIndexRef = useRef(0);
  const flaggedQuestionsRef = useRef(new Set());
  const elapsedTimeRef = useRef(0);
  const initialElapsedTimeRef = useRef(0);
  const mountedAtRef = useRef(Date.now());
  const showResultsRef = useRef(false);
  const isFinishingRef = useRef(false);
  const hasUnsavedChangesRef = useRef(false);
  const eliminationModeRef = useRef(false);
  const eliminatedOptionsRef = useRef({});
  const checkedQuestionsRef = useRef(new Set());
  const showExplanationRef = useRef({});
  const finishInFlightRef = useRef(false);
  const saveExitInFlightRef = useRef(false);
  const timerIntervalRef = useRef(null);
  const baseElapsedSecondsRef = useRef(0);
  const activeStartedAtRef = useRef(null);
  /** When true, elapsed time is frozen while the student reviews a checked question (explanation / video). */
  const timerFrozenForAnswerReviewRef = useRef(false);
  const timerManuallyPausedRef = useRef(false);
  const terminalActionPayloadRef = useRef(null);

  // Audio refs for sound effects
  const selectAudioRef = useRef(null);
  const correctAudioRef = useRef(null);
  const wrongAudioRef = useRef(null);

  // Update refs when state changes
  useEffect(() => {
    quizDataRef.current = quizData;
  }, [quizData]);

  useEffect(() => {
    userAnswersRef.current = userAnswers;
  }, [userAnswers]);

  useEffect(() => {
    currentQuestionIndexRef.current = currentQuestionIndex;
  }, [currentQuestionIndex]);

  useEffect(() => {
    flaggedQuestionsRef.current = flaggedQuestions;
  }, [flaggedQuestions]);

  useEffect(() => {
    elapsedTimeRef.current = elapsedTime;
  }, [elapsedTime]);

  useEffect(() => {
    showResultsRef.current = showResults;
  }, [showResults]);

  useEffect(() => {
    isFinishingRef.current = isFinishing;
  }, [isFinishing]);

  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  useEffect(() => {
    eliminationModeRef.current = eliminationMode;
  }, [eliminationMode]);

  useEffect(() => {
    eliminatedOptionsRef.current = eliminatedOptions;
  }, [eliminatedOptions]);

  useEffect(() => {
    checkedQuestionsRef.current = checkedQuestions;
  }, [checkedQuestions]);

  useEffect(() => {
    showExplanationRef.current = showExplanation;
  }, [showExplanation]);

  // Get user for display name and points
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { quizId } = useParams();

  const readCurrentStickyAction = () =>
    readQuizTerminalAction(quizId || quizDataRef.current?.id || quizData?.id)?.action ?? null;

  const getActiveTerminalAction = () =>
    terminalLockRef.current ||
    terminalQuizActionRef.current ||
    terminalAction ||
    readCurrentStickyAction() ||
    (isFinishing || finishInFlightRef.current ? 'finish' : null) ||
    (isSavingAndExiting || saveExitInFlightRef.current || isRedirectingAfterQuizAction ? 'save-exit' : null);

  const blockIfTerminalActionActive = () => {
    const activeAction = getActiveTerminalAction();
    if (!activeAction) return false;
    if (!terminalLockRef.current) terminalLockRef.current = activeAction;
    if (!terminalQuizActionRef.current) terminalQuizActionRef.current = activeAction;
    return true;
  };

  const clearQuizTimerInterval = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  };

  const getCurrentElapsedSeconds = () => {
    const baseElapsedSeconds = Number(baseElapsedSecondsRef.current || 0);
    const activeStartedAt = activeStartedAtRef.current;
    if (!activeStartedAt) return baseElapsedSeconds;
    return baseElapsedSeconds + Math.max(0, Math.floor((Date.now() - activeStartedAt) / 1000));
  };

  const pauseQuizTimer = (_action) => {
    timerFrozenForAnswerReviewRef.current = false;
    const finalElapsedSeconds = getCurrentElapsedSeconds();
    clearQuizTimerInterval();
    baseElapsedSecondsRef.current = finalElapsedSeconds;
    activeStartedAtRef.current = null;
    setElapsedTime(finalElapsedSeconds);
    elapsedTimeRef.current = finalElapsedSeconds;
    return finalElapsedSeconds;
  };

  // Reset action-only state when entering/resuming a quiz.
  // Ensures Save & Exit "sticky saving" cannot leak into Resume.
  useEffect(() => {
    if (blockIfTerminalActionActive()) {
      return;
    }
    terminalLockRef.current = null;
    terminalQuizActionRef.current = null;
    setTerminalAction(null);
    setIsRedirectingAfterQuizAction(false);
    setIsSavingAndExiting(false);
    setIsFinishing(false);
  }, [quizId, terminalAction]);

  const quizManager = quizManagerProp;
  const allQuizzesLoading = allQuizzesLoadingProp;

  useEffect(() => {
    if (!quizId || !initialQuizData) return;
    if (String(initialQuizData.id) !== String(quizId)) {
      navigate(routes.selector, { replace: true });
    }
  }, [quizId, initialQuizData, navigate]);

  // Function to play sound effects
  const playSound = (audioRef) => {
    if (!soundEnabled) return; // Skip if sound is disabled
    
    if (audioRef.current) {
      audioRef.current.currentTime = 0; // Reset to beginning
      audioRef.current.play().catch(error => {
        // Silently handle audio play errors (user might have blocked autoplay)
        void error
      });
    }
  };

  // Initialize audio elements
  useEffect(() => {
    selectAudioRef.current = new Audio(onclickV2);
    correctAudioRef.current = new Audio(correctChoicev2);
    wrongAudioRef.current = new Audio(wrongChoiceSound);
    
    // Set volume for all sounds
    selectAudioRef.current.volume = 0.5;
    correctAudioRef.current.volume = 0.5;
    wrongAudioRef.current.volume = 0.5;
  }, []);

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

  const toggleAnnotateMode = () => {
    setAnnotateModeActive((prev) => !prev);
  };

  const closeAnnotateMode = () => {
    setAnnotateModeActive(false);
  };

  const handleClearPassageHighlights = () => {
    const q = quizData?.questions?.[currentQuestionIndex];
    if (!q?.id) return;
    const qid = String(q.id);
    setPassageHighlightsByQId((prev) => {
      const next = { ...prev };
      delete next[qid];
      return next;
    });
    syncPassageHtml(getBasePassageHtml(q));
  };

  const handleSplitMouseDown = (event) => {
    event.preventDefault();
    splitDragRef.current.active = true;
    splitDragRef.current.lastPct = passageSplitPercent;
    setSplitDragging(true);
  };

  // Get user display name
  const getUserDisplayName = () => {
    if (!user) return 'User';

    const metadata = user.user_metadata || {};

    // Try to get the full name from the signup data
    if (metadata.name && metadata.name.trim() && !/^new\s+user$/i.test(metadata.name)) {
      return metadata.name.trim();
    }

    // Try to construct name from first and last name
    const firstName = metadata.first_name || metadata.given_name || '';
    const lastName = metadata.last_name || metadata.family_name || '';
    const constructedName = [firstName, lastName].filter(Boolean).join(' ').trim();
    
    if (constructedName) {
      return constructedName;
    }

    // Fall back to other metadata fields
    const fallbackNames = [
      metadata.full_name,
      metadata.preferred_username,
      metadata.nickname,
      metadata.user_name,
      metadata.username,
      metadata.display_name
    ].filter(Boolean);

    for (const rawName of fallbackNames) {
      const name = String(rawName).trim();
      if (name && !/^new\s+user$/i.test(name)) {
        return name;
      }
    }

    return 'User';
  };

  // Initialize elapsed timer from persisted active quiz time only.
  useEffect(() => {
    if (blockIfTerminalActionActive()) {
      return;
    }

    const savedElapsedSeconds = isResuming && initialQuizData
      ? Math.max(0, Math.round(Number(initialQuizData.timeSpent || 0)))
      : 0;

    baseElapsedSecondsRef.current = savedElapsedSeconds;
    activeStartedAtRef.current = Date.now();
    setElapsedTime(savedElapsedSeconds);
    elapsedTimeRef.current = savedElapsedSeconds;
  }, [isResuming, initialQuizData?.id]);

  // Track mount duration + baseline timeSpent to avoid autosave loops during remount churn.
  useEffect(() => {
    mountedAtRef.current = Date.now();
    initialElapsedTimeRef.current = Number(initialQuizData?.timeSpent || 0);
  }, [initialQuizData?.id]);

  const timeLimitSeconds = (() => {
    const raw = quizData?.timeLimitSeconds ?? initialQuizData?.timeLimitSeconds ?? null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  })();

  const quizType = quizData?.quizType ?? initialQuizData?.quizType ?? null;
  const isDrillQuiz = quizType === 'drill';
  const quizMode = quizData?.quizMode ?? initialQuizData?.quizMode ?? 'practice';
  const isTestingMode = quizMode === 'testing';
  const isPracticeMode = !isTestingMode;
  const isCountdownQuiz = timeLimitSeconds != null && timeLimitSeconds > 0;

  // Timer effect: exactly one active interval per QuizPage instance.
  useEffect(() => {
    if (blockIfTerminalActionActive()) {
      clearQuizTimerInterval();
      return;
    }

    if (!quizData || showResults) {
      clearQuizTimerInterval();
      return;
    }

    if (timerManuallyPausedRef.current || timerFrozenForAnswerReviewRef.current) {
      clearQuizTimerInterval();
      return;
    }

    if (!activeStartedAtRef.current) {
      activeStartedAtRef.current = Date.now();
    }

    clearQuizTimerInterval();
    timerIntervalRef.current = setInterval(() => {
      const calculatedElapsed = getCurrentElapsedSeconds();
      setElapsedTime(calculatedElapsed);
      elapsedTimeRef.current = calculatedElapsed;
      // Keep quizData.timeSpent updated for persistence/resume accuracy
      setQuizData(prev => prev ? { ...prev, timeSpent: calculatedElapsed } : prev);
    }, 1000);

    return () => {
      clearQuizTimerInterval();
    };
  }, [quizData?.id, showResults, terminalAction, isTimerManuallyPaused]);

  // Pause elapsed time while viewing a question after "Check answer" (reviewing explanation / video).
  // Resume when moving to a question that is not checked yet (actively solving).
  useEffect(() => {
    if (blockIfTerminalActionActive()) {
      return;
    }
    if (!quizData || showResults || isTestingMode) {
      timerFrozenForAnswerReviewRef.current = false;
      return;
    }
    const q = quizData.questions[currentQuestionIndex];
    if (!q?.id) {
      return;
    }
    const reviewing =
      checkedQuestions.has(q.id) || q.hasCheckedAnswer === true;

    if (reviewing) {
      timerFrozenForAnswerReviewRef.current = true;
      if (activeStartedAtRef.current) {
        const finalElapsedSeconds = getCurrentElapsedSeconds();
        activeStartedAtRef.current = null;
        baseElapsedSecondsRef.current = finalElapsedSeconds;
        setElapsedTime(finalElapsedSeconds);
        elapsedTimeRef.current = finalElapsedSeconds;
      }
    } else {
      timerFrozenForAnswerReviewRef.current = false;
      if (!activeStartedAtRef.current) {
        activeStartedAtRef.current = Date.now();
      }
    }
  }, [
    quizData?.id,
    currentQuestionIndex,
    checkedQuestions,
    showResults,
    terminalAction,
    quizData?.questions?.[currentQuestionIndex]?.id,
    quizData?.questions?.[currentQuestionIndex]?.hasCheckedAnswer,
    isTestingMode,
  ]);

  useEffect(() => {
    const onMove = (event) => {
      if (!splitDragRef.current.active || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const minPx = 240;
      const minPct = Math.max(22, (minPx / rect.width) * 100);
      const maxPct = Math.min(78, 100 - minPct);
      let pct = ((event.clientX - rect.left) / rect.width) * 100;
      pct = Math.min(maxPct, Math.max(minPct, pct));
      splitDragRef.current.lastPct = pct;
      setPassageSplitPercent(pct);
    };
    const onUp = () => {
      if (!splitDragRef.current.active) return;
      splitDragRef.current.active = false;
      setSplitDragging(false);
      try {
        localStorage.setItem(
          QUIZ_PASSAGE_SPLIT_KEY,
          String(Math.round(splitDragRef.current.lastPct)),
        );
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Only save when user navigates away (component unmounts)
  useEffect(() => {
    return () => {
      // This cleanup function runs when component unmounts
      // Use refs to capture current values without dependencies
      const currentQuizData = quizDataRef.current;
      const currentUserAnswers = userAnswersRef.current;
      const currentQuestionIdx = currentQuestionIndexRef.current;
      const currentFlaggedQuestions = flaggedQuestionsRef.current;
      const currentElapsedTime = getCurrentElapsedSeconds();
      const currentShowResults = showResultsRef.current;
      const currentIsFinishing = isFinishingRef.current;
      const isAlreadyCompleted = currentQuizData?.status === QUIZ_STATUS.COMPLETED;
      const isExplicitSaveExit = Boolean(saveExitInFlightRef.current);
      
      const mountedForMs = Date.now() - mountedAtRef.current;
      const initialSpent = Number(initialElapsedTimeRef.current || 0);
      const deltaSeconds = Math.max(0, Number(currentElapsedTime || 0) - initialSpent);
      const hasAnswers = Object.keys(currentUserAnswers || {}).length > 0;

      // Save only if user actually progressed (answered something OR spent meaningful additional time),
      // and the component was mounted long enough to avoid mount/unmount thrash loops.
      const hasProgress = currentQuizData && 
        currentQuizData.questions && 
        !currentShowResults && 
        !currentIsFinishing && 
        !isExplicitSaveExit &&
        !isAlreadyCompleted && 
        (hasAnswers || deltaSeconds >= 10) &&
        mountedForMs >= 2000;
      
      if (hasProgress) {
        const updatedQuizData = {
          ...currentQuizData,
          userAnswers: currentUserAnswers,
          currentQuestionIndex: currentQuestionIdx,
          flaggedQuestions: Array.from(currentFlaggedQuestions),
          eliminationMode: eliminationModeRef.current,
          eliminatedOptions: eliminatedOptionsRef.current,
          checkedQuestions: Array.from(checkedQuestionsRef.current),
          showExplanation: showExplanationRef.current,
          lastUpdated: new Date().toISOString(),
          timeSpent: currentElapsedTime
        };
        
        // Save immediately when unmounting (but don't block navigation)
        if (quizManager) {
          quizManager.saveQuiz(updatedQuizData).catch(error => {
            void error
          });
        }
      }

      clearQuizTimerInterval();
      
      // Cleanup audio elements
      if (selectAudioRef.current) {
        selectAudioRef.current.pause();
        selectAudioRef.current = null;
      }
      if (correctAudioRef.current) {
        correctAudioRef.current.pause();
        correctAudioRef.current = null;
      }
      if (wrongAudioRef.current) {
        wrongAudioRef.current.pause();
        wrongAudioRef.current = null;
      }
    };
  }, []); // Empty dependency array to prevent re-runs

  // Format time as MM:SS
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const timerDisplaySeconds = isCountdownQuiz
    ? Math.max(0, timeLimitSeconds - elapsedTime)
    : elapsedTime;
  const isTimerPaused =
    isPracticeMode &&
    Boolean(
      quizData &&
      !showResults &&
      (isTimerManuallyPaused ||
        (() => {
          const q = quizData.questions?.[currentQuestionIndex];
          return q?.id && (checkedQuestions.has(q.id) || q.hasCheckedAnswer === true);
        })()),
    );

  const toggleManualTimerPause = () => {
    if (timerManuallyPausedRef.current) {
      timerManuallyPausedRef.current = false;
      setIsTimerManuallyPaused(false);
      if (!showResults && quizData && !timerFrozenForAnswerReviewRef.current) {
        activeStartedAtRef.current = Date.now();
      }
      return;
    }
    const finalElapsedSeconds = getCurrentElapsedSeconds();
    timerManuallyPausedRef.current = true;
    setIsTimerManuallyPaused(true);
    activeStartedAtRef.current = null;
    baseElapsedSecondsRef.current = finalElapsedSeconds;
    setElapsedTime(finalElapsedSeconds);
    elapsedTimeRef.current = finalElapsedSeconds;
  };
  const timerLabel = isTimerPaused
    ? 'Paused'
    : isCountdownQuiz
      ? 'Remaining'
      : 'Elapsed';
  const resolvedQuizNumber = resolveQuizDisplayNumber(quizData, initialQuizData, quizManager);
  const quizNumberPending =
    Boolean(quizData?.id || initialQuizData?.id) &&
    resolvedQuizNumber == null &&
    Boolean(allQuizzesLoading);
  const quizHeading =
    quizData?.quizTitle && !/^quiz$/i.test(String(quizData.quizTitle).trim())
      ? quizData.quizTitle
      : resolvedQuizNumber != null
        ? `Quiz #${resolvedQuizNumber}`
        : quizNumberPending
          ? 'Quiz …'
          : 'Quiz';

  // Helper function to clean answer choices that start with letter prefixes
  const cleanAnswerChoice = (choice) => {
    if (!choice || typeof choice !== 'string') return choice;
    
    // Remove common letter prefixes like "A)", "b)", "c)", "d)" from the beginning of choices
    const cleaned = choice.replace(/^[A-Da-d]\)\s*/, '');
    return cleaned;
  };

  // Normalize to canonical app question shape (never split Math stems into fake RW passages).
  const normalizeQuestion = (question) => {
    const normalized = normalizeToAppQuestion(question);
    return normalized ?? question;
  };

  // Helper function to get correct answer letter
  const getCorrectAnswerLetter = (question) => {
    if (question.answerChoices && question.correctAnswer) {
      // If correctAnswer is already a letter (A, B, C, D)
      if (['A', 'B', 'C', 'D'].includes(question.correctAnswer)) {
        return question.correctAnswer;
      }
      // If correctAnswer is the text, find the corresponding letter
      for (const [letter, text] of Object.entries(question.answerChoices)) {
        if (text === question.correctAnswer) {
          return letter;
        }
      }
    }
    return question.correctAnswer;
  };

  const MAX_WRONG_CHECKS_BEFORE_REVEAL = 3;

  const evaluateUserChoiceCorrect = (question, userAnswer) => {
    if (userAnswer === undefined || userAnswer === null || userAnswer === '') return false;
    if (isSprQuestion(question)) {
      return evaluateSprCorrect(question, userAnswer);
    }
    const correctAnswerLetter = getCorrectAnswerLetter(question);
    if (userAnswer === question.correctAnswer) return true;
    if (['A', 'B', 'C', 'D'].includes(userAnswer) && userAnswer === correctAnswerLetter) return true;
    if (question.answerChoices && question.answerChoices[userAnswer] === question.correctAnswer) return true;
    if (question.answerChoices && question.answerChoices[correctAnswerLetter] === userAnswer) return true;
    if (question.options) {
      const correctIndex = ['A', 'B', 'C', 'D'].indexOf(correctAnswerLetter);
      if (correctIndex !== -1 && question.options[correctIndex] === userAnswer) return true;
    }
    return false;
  };



      



  const questionIdsJoined =
    Array.isArray(questions) && questions.length > 0
      ? questions.map((q) => q?.id).join(',')
      : '';

  const quizSessionKey = useMemo(() => {
    if (initialQuizData?.id != null) {
      const resumeQuestionCount = Array.isArray(initialQuizData.questions)
        ? initialQuizData.questions.length
        : 0;
      return `resume:${initialQuizData.id}:${resumeQuestionCount}`;
    }
    if (!questionIdsJoined) return 'empty';
    return `new:${questionIdsJoined}`;
  }, [initialQuizData?.id, initialQuizData?.questions?.length, questionIdsJoined]);

  const initializedSessionRef = useRef(null);

  // Reset and initialize quiz state for the active session (single effect avoids init/reset loops)
  useEffect(() => {
    if (blockIfTerminalActionActive()) {
      return;
    }

    if (initializedSessionRef.current === quizSessionKey) {
      return;
    }

    const sessionChanged = initializedSessionRef.current != null;
    if (sessionChanged) {
      setHasUnsavedChanges(false);
      if (!isResuming) {
        setCheckedQuestions(new Set());
        setWrongGuessCounts({});
        setWrongVerifiedOptions({});
        setFlaggedQuestions(new Set());
        setEliminationMode(false);
        setEliminatedOptions({});
        setShowExplanation({});
        setUserAnswers({});
        setCurrentQuestionIndex(0);
        setIsTimerManuallyPaused(false);
        timerManuallyPausedRef.current = false;
      }
    }

    if (isResuming && initialQuizData) {
      const resumeQuestionCount = Array.isArray(initialQuizData.questions)
        ? initialQuizData.questions.length
        : 0;
      if (resumeQuestionCount === 0) {
        return;
      }

      const resumeMode = initialQuizData.quizMode === 'testing' ? 'testing' : 'practice';
      const nextQuizData = {
        ...initialQuizData,
        quizNumber: resolveQuizDisplayNumber(initialQuizData, initialQuizData, quizManager) ?? initialQuizData.quizNumber,
        questions: (initialQuizData.questions || []).map(normalizeQuestion),
        quizType: initialQuizData.quizType ?? null,
        quizTitle: initialQuizData.quizTitle ?? null,
        quizMode: resumeMode,
        timerType: initialQuizData.timerType ?? (initialQuizData.timeLimitSeconds ? 'countdown' : 'stopwatch'),
        durationMinutes: initialQuizData.durationMinutes ?? null,
        startedFrom: initialQuizData.startedFrom ?? null,
        timeLimitSeconds: initialQuizData.timeLimitSeconds ?? null,
      };
      setQuizData((prev) => {
        if (
          prev &&
          String(prev.id) === String(nextQuizData.id) &&
          (Array.isArray(prev.questions) ? prev.questions.length : 0) === resumeQuestionCount
        ) {
          return prev;
        }
        return nextQuizData;
      });
      setUserAnswers(initialQuizData.userAnswers || {});
      setCurrentQuestionIndex(initialQuizData.currentQuestionIndex || 0);
      setFlaggedQuestions(new Set(initialQuizData.flaggedQuestions || []));
      setEliminationMode(initialQuizData.eliminationMode || false);
      setEliminatedOptions(initialQuizData.eliminatedOptions || {});
      setCheckedQuestions(new Set(initialQuizData.checkedQuestions || []));
      setShowExplanation(initialQuizData.showExplanation || {});
      initializedSessionRef.current = quizSessionKey;
      return;
    }

    if (allQuizzesLoading || !quizManager) {
      return;
    }

    if (quizId && initialQuizData?.id && String(initialQuizData.id) === String(quizId)) {
      return;
    }

    if (!questions || questions.length === 0) {
      onBack();
      return;
    }

    if (isFinishing || showResults) {
      return;
    }

    const normalizedQuestions = questions.map(normalizeQuestion);
    const newQuizData = quizManager.createNewQuiz(normalizedQuestions);
    setQuizData((prev) => (prev?.id === newQuizData.id ? prev : newQuizData));
    initializedSessionRef.current = quizSessionKey;
  }, [
    quizSessionKey,
    isResuming,
    quizId,
    initialQuizData?.quizNumber,
    initialQuizData?.id,
    initialQuizData?.questions?.length,
    questionIdsJoined,
    isFinishing,
    showResults,
    onBack,
    allQuizzesLoading,
    quizManager,
  ]);

  useEffect(() => {
    const n = resolveQuizDisplayNumber(quizData, initialQuizData, quizManager);
    if (n == null || !quizData?.id) return;
    if (Number(quizData.quizNumber) === n) return;
    setQuizData((prev) => (prev ? { ...prev, quizNumber: n } : prev));
  }, [initialQuizData?.quizNumber, initialQuizData?.id, quizData?.id, quizData?.quizNumber]);

  // Track unsaved changes - only when user makes changes from the current state
  useEffect(() => {
    if (quizData && Object.keys(userAnswers).length > 0) {
      // Only set as unsaved if we're not just resuming with existing answers
      // or if the user has made changes beyond what was already saved
      const originalAnswers = quizData.userAnswers || {};
      const hasNewChanges = Object.keys(userAnswers).some(key => 
        userAnswers[key] !== originalAnswers[key]
      );
      
      if (hasNewChanges) {
        setHasUnsavedChanges(true);
      }
    }
  }, [userAnswers, quizData]);

  const currentQuestion = quizData?.questions?.[currentQuestionIndex];
  const currentQuestionId = currentQuestion?.id ? String(currentQuestion.id) : '';
  const basePassageHtml = getBasePassageHtml(currentQuestion);
  const savedPassageHighlightHtml = currentQuestionId
    ? passageHighlightsByQId[currentQuestionId]
    : undefined;

  const persistPassageHighlights = useCallback(() => {
    const el = getActivePassageEl();
    if (!el || !currentQuestionId) return;
    setPassageHighlightsByQId((prev) => ({
      ...prev,
      [currentQuestionId]: el.innerHTML,
    }));
  }, [currentQuestionId, getActivePassageEl]);

  useEffect(() => {
    if (!currentQuestionId) return;
    syncPassageHtml(savedPassageHighlightHtml || basePassageHtml);
  }, [currentQuestionId, basePassageHtml, savedPassageHighlightHtml, syncPassageHtml]);

  useEffect(() => {
    if (!annotateModeActive) return;
    const applyHighlightFromSelection = () => {
      const root = getActivePassageEl();
      if (!root) return;
      const className = HIGHLIGHT_CLASS[highlightColor] || HIGHLIGHT_CLASS.yellow;
      if (applyHighlightInRoot(root, className)) {
        persistPassageHighlights();
      }
    };
    const onSelectionEnd = () => {
      requestAnimationFrame(applyHighlightFromSelection);
    };
    document.addEventListener('mouseup', onSelectionEnd);
    document.addEventListener('touchend', onSelectionEnd, { passive: true });
    return () => {
      document.removeEventListener('mouseup', onSelectionEnd);
      document.removeEventListener('touchend', onSelectionEnd);
    };
  }, [annotateModeActive, highlightColor, persistPassageHighlights, getActivePassageEl]);

  useEffect(() => {
    if (!annotateModeActive) return;
    const onPointerDown = (event) => {
      const target = event.target;
      if (annotatePopoverRef.current?.contains(target)) return;
      if (annotateAnchorDesktopRef.current?.contains(target)) return;
      if (annotateAnchorMobileRef.current?.contains(target)) return;
      if (target.closest?.('.quiz-passage-text, .quiz-passage-annotate-active, .quiz-mobile-passage')) return;
      closeAnnotateMode();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [annotateModeActive]);

  const renderAnnotatePopover = () => (
    <div ref={annotatePopoverRef} className="quiz-annotate-popover" role="toolbar" aria-label="Highlight colors">
      {(['yellow', 'pink', 'blue']).map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`${color} highlight`}
          aria-pressed={highlightColor === color}
          onClick={() => setHighlightColor(color)}
          className="quiz-annotate-popover__swatch"
          style={{
            background:
              color === 'yellow'
                ? 'rgba(254, 240, 138, 0.95)'
                : color === 'pink'
                  ? 'rgba(252, 231, 243, 0.95)'
                  : 'rgba(219, 234, 254, 0.95)',
          }}
        />
      ))}
      <button
        type="button"
        onClick={handleClearPassageHighlights}
        className="app-btn-ghost text-[11px]"
        style={{ padding: '2px 8px', minHeight: 24 }}
      >
        Clear
      </button>
    </div>
  );

  const renderPassageImage = (imageClassName) => {
    if (!currentQuestion?.passageImage) return null;
    return (
      <img
        src={currentQuestion.passageImage}
        alt="Passage"
        className={imageClassName}
        onClick={() => handleImageClick(currentQuestion.passageImage, 'Passage')}
      />
    );
  };

  const renderPassageTextArea = (extraClassName = '', passageRef) => {
    if (!basePassageHtml) return null;
    return (
      <div
        ref={passageRef}
        className={`quiz-passage-text quiz-content-text text-base leading-relaxed transition-colors duration-300 ${annotateModeActive ? 'quiz-passage-annotate-active' : ''} ${extraClassName}`.trim()}
        style={{ color: 'var(--ink)', fontFamily: 'var(--font-display), Georgia, serif' }}
      />
    );
  };

  const showPassagePanel = shouldShowPassagePanel(currentQuestion);
  const showSprDirectionsPanel = shouldShowSprDirectionsPanel(currentQuestion);
  const showLeftPanel = showPassagePanel || showSprDirectionsPanel;
  const currentIsSpr = isSprQuestion(currentQuestion);
  const currentIsMath = isMathSection(currentQuestion?.section);
  const mathCenteredLayout = currentIsMath && !showLeftPanel;
  const mathSprSplitLayout = currentIsMath && showSprDirectionsPanel;
  const questionColumnClass = mathCenteredLayout
    ? 'w-full max-w-[720px] px-6 py-6'
    : mathSprSplitLayout
      ? 'w-full max-w-[680px] px-8 py-6'
      : 'w-full p-6';
  const showMathTools =
    currentIsMath || isMathSection(quizData?.categories?.section ?? initialQuizData?.categories?.section);
  const quizToolSessionKey = String(quizData?.id ?? initialQuizData?.id ?? quizId ?? 'session');
  const questionPromptHtml = getQuestionPromptHtml(currentQuestion);
  const mathMcqCompactPrompt = currentIsMath && !currentIsSpr;
  const mathStemFigureExpand = currentIsMath;

  const openStemFigureFromTarget = useCallback((target, root) => {
    if (!target || !root || !root.contains(target)) return false;
    const figure =
      target.closest('figure.image') ||
      target.closest('figure') ||
      (target.closest('svg') ? target.closest('svg') : null);
    if (figure && root.contains(figure)) {
      setStemFigureModal({ open: true, html: figure.outerHTML });
      return true;
    }
    const img = target.closest('img');
    if (img && root.contains(img)) {
      const src = img.getAttribute('src') || img.src;
      if (src) {
        handleImageClick(src, 'Question figure');
        return true;
      }
    }
    return false;
  }, []);

  useEffect(() => {
    if (!mathStemFigureExpand) return undefined;
    const onPromptClick = (e) => {
      if (openStemFigureFromTarget(e.target, e.currentTarget)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const roots = [questionPromptRefMobile.current, questionPromptRefDesktop.current].filter(Boolean);
    for (const root of roots) {
      root.addEventListener('click', onPromptClick, true);
    }
    return () => {
      for (const root of roots) {
        root.removeEventListener('click', onPromptClick, true);
      }
    };
  }, [mathStemFigureExpand, questionPromptHtml, currentQuestionIndex, openStemFigureFromTarget]);

  useEffect(() => {
    if (!quizToolSessionKey) return;
    try {
      setCalculatorOpen(sessionStorage.getItem(`satlog:calc-open:${quizToolSessionKey}`) === '1');
      setReferenceOpen(sessionStorage.getItem(`satlog:ref-open:${quizToolSessionKey}`) === '1');
    } catch {
      /* ignore */
    }
  }, [quizToolSessionKey]);

  const toggleCalculatorOpen = useCallback(() => {
    setCalculatorOpen((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(`satlog:calc-open:${quizToolSessionKey}`, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [quizToolSessionKey]);

  const toggleReferenceOpen = useCallback(() => {
    setReferenceOpen((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(`satlog:ref-open:${quizToolSessionKey}`, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [quizToolSessionKey]);

  const currentSprFeedback = useMemo(() => {
    if (!currentIsSpr || !currentQuestion?.id) return { status: null, message: '' };
    const qid = currentQuestion.id;
    const answer = userAnswers[qid];
    if (checkedQuestions.has(qid)) {
      const correct = evaluateUserChoiceCorrect(currentQuestion, answer);
      if (correct) return { status: 'correct', message: 'Correct!' };
      const accepted = String(currentQuestion.correctAnswer ?? '').trim();
      return {
        status: 'revealed',
        message: accepted ? `Correct answer: ${accepted}` : 'See explanation below.',
      };
    }
    const wrongs = wrongGuessCounts[qid] || 0;
    if (wrongs > 0) {
      const remaining = MAX_WRONG_CHECKS_BEFORE_REVEAL - wrongs;
      if (remaining > 0) {
        return {
          status: 'incorrect',
          message: `Incorrect. ${remaining} more ${remaining === 1 ? 'try' : 'tries'} before the answer is revealed.`,
        };
      }
    }
    return { status: null, message: '' };
  }, [
    currentIsSpr,
    currentQuestion,
    userAnswers,
    checkedQuestions,
    wrongGuessCounts,
  ]);

  /** Dark “answered” nav cell only after Check (or restored completed question), not merely selected */
  const isQuestionCheckedOrLocked = (q) =>
    checkedQuestions.has(q.id) || q?.hasCheckedAnswer === true;

  const isQuestionNavComplete = (q) =>
    isTestingMode
      ? userAnswers[q?.id] != null && userAnswers[q?.id] !== ''
      : isQuestionCheckedOrLocked(q);

  const handleAnswerSelect = (answer) => {
    if (!currentQuestion) return;
    if (!isTestingMode && checkedQuestions.has(currentQuestion.id)) return;
    const verifiedWrong = wrongVerifiedOptions[currentQuestion.id] || [];
    if (verifiedWrong.includes(answer)) return;

    if (!isSprQuestion(currentQuestion)) {
      playSound(selectAudioRef);
    }

    setUserAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: answer
    }));

    setQuizData(prev => ({
      ...prev,
      questions: prev.questions.map((q, index) =>
        index === currentQuestionIndex
          ? { ...q, userAnswer: answer, isCorrect: null }
          : q
      )
    }));
  };

  const handleCheckSelectedChoice = (e) => {
    e?.stopPropagation?.();
    if (!currentQuestion || isTestingMode) return;
    if (checkedQuestions.has(currentQuestion.id)) return;

    const userAnswer = userAnswers[currentQuestion.id];
    if (userAnswer === undefined || userAnswer === null || String(userAnswer).trim() === '') return;

    const qid = currentQuestion.id;
    const verifiedWrongBefore = wrongVerifiedOptions[qid] || [];
    if (verifiedWrongBefore.includes(userAnswer)) return;

    const isCorrect = evaluateUserChoiceCorrect(currentQuestion, userAnswer);

    if (isCorrect) {
      playSound(correctAudioRef);
      setCheckedQuestions(prev => new Set([...prev, qid]));
      if (currentQuestion.explanation) {
        setShowExplanation(prev => ({
          ...prev,
          [qid]: true
        }));
      }
      setQuizData(prev => ({
        ...prev,
        questions: prev.questions.map((q, index) =>
          index === currentQuestionIndex
            ? {
                ...q,
                userAnswer,
                isCorrect: true,
                hasCheckedAnswer: true,
                showExplanation: Boolean(currentQuestion.explanation),
                answerLocked: true
              }
            : q
        )
      }));
      return;
    }

    playSound(wrongAudioRef);
    const prevCount = wrongGuessCounts[qid] || 0;
    const nextCount = prevCount + 1;

    setWrongGuessCounts(prev => ({ ...prev, [qid]: nextCount }));
    setWrongVerifiedOptions(prev => {
      const arr = Array.isArray(prev[qid]) ? [...prev[qid]] : [];
      if (!arr.includes(userAnswer)) arr.push(userAnswer);
      return { ...prev, [qid]: arr };
    });

    if (nextCount >= MAX_WRONG_CHECKS_BEFORE_REVEAL) {
      setCheckedQuestions(prev => new Set([...prev, qid]));
      if (currentQuestion.explanation) {
        setShowExplanation(prev => ({
          ...prev,
          [qid]: true
        }));
      }
      setQuizData(prev => ({
        ...prev,
        questions: prev.questions.map((q, index) =>
          index === currentQuestionIndex
            ? {
                ...q,
                userAnswer,
                isCorrect: false,
                hasCheckedAnswer: true,
                showExplanation: Boolean(currentQuestion.explanation),
                answerLocked: true
              }
            : q
        )
      }));
    } else {
      setQuizData(prev => ({
        ...prev,
        questions: prev.questions.map((q, index) =>
          index === currentQuestionIndex
            ? {
                ...q,
                userAnswer,
                isCorrect: null,
                hasCheckedAnswer: false,
                showExplanation: false,
                answerLocked: false
              }
            : q
        )
      }));
    }
  };

  const handleFlagQuestion = () => {
    if (!currentQuestion) return;
    
    setFlaggedQuestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(currentQuestion.id)) {
        newSet.delete(currentQuestion.id);
      } else {
        newSet.add(currentQuestion.id);
      }
      return newSet;
    });
  };

  const toggleEliminationMode = () => {
    setEliminationMode(prev => !prev);
  };

  const handleEliminateOption = (option) => {
    if (!currentQuestion) return;
    
    const questionId = currentQuestion.id;
    const currentEliminated = eliminatedOptions[questionId] || [];
    
    setEliminatedOptions(prev => ({
      ...prev,
      [questionId]: currentEliminated.includes(option)
        ? currentEliminated.filter(o => o !== option)
        : [...currentEliminated, option]
    }));
  };

  const navigateToQuestion = (index) => {
    setCurrentQuestionIndex(index);
    setShowQuestionNavigation(false);
  };

  const renderQuestionNavModalContent = () => (
    <>
      <div className="flex justify-between items-center mb-3 gap-2">
        <h2
          className="text-sm sm:text-base m-0"
          style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 300, color: 'var(--ink)' }}
        >
          Quiz {resolvedQuizNumber != null ? resolvedQuizNumber : '…'}
        </h2>
        <button
          type="button"
          onClick={() => setShowQuestionNavigation(false)}
          className="app-btn-ghost"
          style={{ padding: 6, minWidth: 36, minHeight: 36 }}
          aria-label="Close navigation"
        >
          <span className="material-icons" style={{ fontSize: 22, color: 'var(--ink-soft)' }}>close</span>
        </button>
      </div>

      <div
        className="grid grid-cols-3 gap-x-2 gap-y-1 mb-3 pb-3 text-[10px] sm:text-xs leading-tight"
        style={{ borderBottom: '1px solid var(--line)' }}
      >
        <div className="flex items-center gap-1 min-w-0" style={{ color: 'var(--ink-soft)' }}>
          <span className="material-icons text-sm flex-shrink-0" style={{ color: 'var(--accent)' }}>location_on</span>
          <span className="truncate">Current</span>
        </div>
        <div className="flex items-center gap-1 min-w-0" style={{ color: 'var(--ink-soft)' }}>
          <span className="material-icons text-sm flex-shrink-0" style={{ color: 'var(--muted)' }}>check_box_outline_blank</span>
          <span className="truncate">Unanswered</span>
        </div>
        <div className="flex items-center gap-1 min-w-0" style={{ color: 'var(--ink-soft)' }}>
          <span className="material-icons text-sm flex-shrink-0" style={{ color: 'var(--accent)' }}>bookmark</span>
          <span className="truncate">For Review</span>
        </div>
      </div>

      <div className="grid grid-cols-7 sm:grid-cols-8 gap-1 mb-3 justify-items-stretch">
        {quizData.questions.map((question, index) => {
          const isAnswered = isQuestionNavComplete(question);
          const isCurrent = index === currentQuestionIndex;
          const isFlagged = flaggedQuestions.has(question.id);

          return (
            <div
              key={index}
              role="button"
              tabIndex={0}
              onClick={() => navigateToQuestion(index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigateToQuestion(index);
                }
              }}
              className={`question-box cursor-pointer ${
                isCurrent ? 'current' : ''
              } ${isAnswered ? 'answered' : ''} ${isFlagged ? 'flagged' : ''}`}
              style={{ transition: 'none' }}
            >
              <span className="font-semibold text-[11px] sm:text-xs tabular-nums">
                {index + 1}
              </span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          setShowQuestionNavigation(false);
          setShowReviewPage(true);
        }}
        className="app-btn-secondary w-full"
        style={{ minHeight: 40, fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}
      >
        Go to Review Page
      </button>
    </>
  );

  const handleSaveAndExit = async (event) => {
    // Prevent event bubbling and default behavior
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (saveExitInFlightRef.current || isSavingAndExiting) return;
    saveExitInFlightRef.current = true;

    terminalLockRef.current = 'save-exit';
    terminalQuizActionRef.current = 'save-exit';
    setTerminalAction('save-exit');
    setIsRedirectingAfterQuizAction(true);
    setIsSavingAndExiting(true);
    const finalElapsedSeconds = pauseQuizTimer("save-exit-click");
    const terminalPayload = setQuizTerminalAction({
      quizId: quizData?.id ?? quizId ?? null,
      action: 'save-exit',
    });
    terminalActionPayloadRef.current = terminalPayload;

    try {
      if (quizData && quizManager) {
        try {
          const saveData = buildQuizSummaryFromRuntimeState(
            {
              ...quizData,
              status: QUIZ_STATUS.IN_PROGRESS,
              userAnswers,
              currentQuestionIndex,
              flaggedQuestions: Array.from(flaggedQuestions),
              eliminatedOptions,
              eliminationMode,
              checkedQuestions: Array.from(checkedQuestions),
              showExplanation,
              timeSpent: finalElapsedSeconds,
            },
            { elapsedSeconds: finalElapsedSeconds },
          );
          quizDataRef.current = saveData;
          await quizManager.saveQuiz(saveData);
        } catch (error) {
          void error
          alert('Failed to save quiz progress. Please try again.');
          const failedTerminalAction = terminalActionPayloadRef.current;
          terminalLockRef.current = null;
          terminalQuizActionRef.current = null;
          setTerminalAction(null);
          setIsRedirectingAfterQuizAction(false);
          setIsSavingAndExiting(false);
          saveExitInFlightRef.current = false;
          clearQuizTerminalAction({
            quizId: failedTerminalAction?.quizId ?? quizData?.id ?? quizId,
            action: 'save-exit',
            token: failedTerminalAction?.token,
            page: 'QuizPage save-exit error',
          });
          terminalActionPayloadRef.current = null;
          return;
        }
      }

      setShowMoreMenu(false);
      navigate(routes.history, {
        state: {
          clearTerminalAction: terminalPayload
            ? {
                quizId: terminalPayload.quizId,
                action: terminalPayload.action,
                token: terminalPayload.token,
              }
            : null,
        },
      });
      return;
    } finally {
      // Keep the saving overlay mounted until unmount/navigation completes
      // to avoid flickering back to the question UI.
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      const isDesktopClickOutside = desktopMoreMenuRef.current && !desktopMoreMenuRef.current.contains(event.target);
      const isMobileClickOutside = mobileMoreMenuRef.current && !mobileMoreMenuRef.current.contains(event.target);
      
      if (isDesktopClickOutside && isMobileClickOutside) {
        setShowMoreMenu(false);
      }
    };

    if (showMoreMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMoreMenu]);

  const handleFinishQuiz = async () => {
    if (!quizData || !quizData.questions || isFinishing || finishInFlightRef.current) {
      return;
    }
    finishInFlightRef.current = true;
    terminalLockRef.current = 'finish';
    terminalQuizActionRef.current = 'finish';
    setTerminalAction('finish');
    setIsRedirectingAfterQuizAction(true);
    setIsFinishing(true);
    const finalElapsedSeconds = pauseQuizTimer("finish-click");
    const terminalPayload = setQuizTerminalAction({
      quizId: quizData?.id ?? quizId ?? null,
      action: 'finish',
    });
    terminalActionPayloadRef.current = terminalPayload;
    try {
      // 1. Sync all answers from userAnswers to quizData.questions and recalculate isCorrect
      const syncedQuestions = quizData.questions.map(q => {
        const userAnswer = userAnswers[q.id] ?? q.userAnswer;
        // Try to convert userAnswer to letter if possible
        let userAnswerLetter = userAnswer;
        if (q.answerChoices && userAnswer && !['A', 'B', 'C', 'D'].includes(userAnswer)) {
          for (const [letter, text] of Object.entries(q.answerChoices)) {
            if (text === userAnswer) {
              userAnswerLetter = letter;
              break;
            }
          }
        }
        const treatUnansweredAsWrong = isDrillQuiz || isTestingMode || isCountdownQuiz;
        const isCorrectSynced =
          userAnswer != null && userAnswer !== ''
            ? evaluateUserChoiceCorrect(q, userAnswer)
            : treatUnansweredAsWrong
            ? false
            : null;
        return {
          ...q,
          userAnswer: userAnswerLetter,
          isCorrect: isCorrectSynced,
          hasCheckedAnswer: isTestingMode
            ? userAnswer != null && userAnswer !== ''
            : checkedQuestions.has(q.id) || q.hasCheckedAnswer,
          showExplanation: isTestingMode
            ? false
            : showExplanation[q.id] ?? q.showExplanation ?? checkedQuestions.has(q.id),
          answerLocked: isTestingMode
            ? userAnswer != null && userAnswer !== ''
            : checkedQuestions.has(q.id) || q.answerLocked,
        };
      });

      // 2. Use QuizManager to finish the quiz
      if (!quizManager) {
        throw new Error('QuizManager not available');
      }
      
      const completedQuiz = await quizManager.finishQuiz(
        { ...quizData, timeSpent: finalElapsedSeconds },
        syncedQuestions,
        userAnswers,
        flaggedQuestions,
        finalElapsedSeconds
      );

      // Relational quiz persistence writes quiz_questions and quiz_responses in one batch.
      
      // Update local state & refs so unmount cleanup sees the COMPLETED status
      setQuizData(completedQuiz);
      quizDataRef.current = completedQuiz;

      const celebrationId = `quiz-${completedQuiz.id}-${Date.now()}`;

      navigate(routes.historyById(completedQuiz.id), {
        state: {
          showCelebration: true,
          celebrationId,
          clearTerminalAction: terminalPayload
            ? {
                quizId: terminalPayload.quizId,
                action: terminalPayload.action,
                token: terminalPayload.token,
              }
            : null,
          // Optimistic: lets QuizHistory render immediately even if the
          // relational quiz list hasn't re-derived yet this tick.
          completedQuiz,
        },
      });
      return;
      
    } catch (error) {
      // Show user-friendly error message
      alert('There was an error completing the quiz. Please try again.');
      
      // If finalization fails, keep the user on this quiz and allow another attempt.
      const failedTerminalAction = terminalActionPayloadRef.current;
      terminalLockRef.current = null;
      terminalQuizActionRef.current = null;
      setTerminalAction(null);
      setIsRedirectingAfterQuizAction(false);
      finishInFlightRef.current = false;
      setIsFinishing(false);
      clearQuizTerminalAction({
        quizId: failedTerminalAction?.quizId ?? quizData?.id ?? quizId,
        action: 'finish',
        token: failedTerminalAction?.token,
        page: 'QuizPage finish error',
      });
      terminalActionPayloadRef.current = null;
    } finally {
      // Keep the finalizing overlay mounted until unmount/navigation completes
      // to avoid flickering back to the question UI.
    }
  };

  // Auto-finish when a countdown reaches zero.
  useEffect(() => {
    if (!isCountdownQuiz || !quizData || showResults || isFinishing || finishInFlightRef.current) {
      return;
    }
    if (elapsedTime >= timeLimitSeconds) {
      void handleFinishQuiz();
    }
  }, [elapsedTime, isCountdownQuiz, timeLimitSeconds, quizData?.id, showResults, isFinishing]);

  // NOTE: We cannot early-return here because hooks below must always run.
  // The hard overlay guard is applied at the final return.

  const getProgressSegmentColor = (index) => {
    if (index < currentQuestionIndex) {
      return 'blue'; // Completed
    } else if (index === currentQuestionIndex) {
      return 'yellow'; // Current
    } else {
      return 'gray'; // Not reached
    }
  };

  // Handle browser close/refresh
  useEffect(() => {
    const handleBeforeUnload = (event) => {
      const currentQuizData = quizDataRef.current;
      const currentUserAnswers = userAnswersRef.current;
      const currentElapsedTime = getCurrentElapsedSeconds();
      const currentShowResults = showResultsRef.current;
      const currentIsFinishing = isFinishingRef.current;
      
      // Save if we have quiz data and user has made any progress
      const hasProgress = currentQuizData && 
        currentQuizData.questions && 
        !currentShowResults && 
        !currentIsFinishing && 
        (Object.keys(currentUserAnswers).length > 0 || currentElapsedTime > 0);
      
      if (hasProgress) {
        const updatedQuizData = {
          ...currentQuizData,
          userAnswers: currentUserAnswers,
          currentQuestionIndex: currentQuestionIndexRef.current,
          flaggedQuestions: Array.from(flaggedQuestionsRef.current),
          eliminationMode: eliminationModeRef.current,
          eliminatedOptions: eliminatedOptionsRef.current,
          checkedQuestions: Array.from(checkedQuestionsRef.current),
          showExplanation: showExplanationRef.current,
          lastUpdated: new Date().toISOString(),
          timeSpent: currentElapsedTime
        };
        
        // Use synchronous storage or send a beacon request
        // For now, we'll just log it since we can't do async operations in beforeunload
        
        // Show a warning to the user
        event.preventDefault();
        event.returnValue = 'You have unsaved quiz progress. Are you sure you want to leave?';
        return event.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  const activeTerminalAction = getActiveTerminalAction();
  const showTerminalOverlay = Boolean(activeTerminalAction);
  const overlayIsFinishing = activeTerminalAction === 'finish' || isFinishing;

  const terminalOverlay = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-8 max-w-md w-full mx-4">
        <div className="text-center">
          <div
            className={`animate-spin rounded-full h-12 w-12 border-b-2 ${overlayIsFinishing ? 'border-green-500' : 'border-blue-500'} mx-auto mb-4`}
          />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {overlayIsFinishing ? 'Completing Quiz' : 'Saving Quiz Progress'}
          </h3>
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            {overlayIsFinishing
              ? 'Please wait while we process your results...'
              : 'Please wait while we save your progress...'}
          </p>
        </div>
      </div>
    </div>
  );

  if (showTerminalOverlay) {
    return terminalOverlay;
  }

  if (!quizData || !quizData.questions || !currentQuestion) {
    return (
      <div className="flex items-center justify-center h-64">
        <NewtonsCradle size="md" text="Loading quiz..." />
      </div>
    );
  }

  if (showResults) {
    return (
      <div className="flex items-center justify-center p-4 h-screen">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-2xl w-full">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">Almost Done!</h2>
            <p className="text-gray-600">Here's how you performed</p>
        </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="text-center p-6 bg-blue-50 rounded-lg">
              <div className="text-4xl font-bold text-blue-600 mb-2">{quizData.score}%</div>
              <div className="text-gray-600 font-medium">Overall Score</div>
            </div>
            <div className="text-center p-6 bg-green-50 rounded-lg">
              <div className="text-4xl font-bold text-green-600 mb-2">
                {quizData.correctAnswers}
              </div>
              <div className="text-gray-600 font-medium">Correct Answers</div>
            </div>
            <div className="text-center p-6 bg-red-50 rounded-lg">
              <div className="text-4xl font-bold text-red-600 mb-2">
                {quizData.totalQuestions - quizData.correctAnswers}
              </div>
              <div className="text-gray-600 font-medium">Incorrect Answers</div>
            </div>
          </div>

          <div className="bg-gray-50 rounded-lg p-6 mb-8">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Quiz Summary</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Questions:</span>
                <span className="font-medium ml-2">{quizData.totalQuestions}</span>
              </div>
              <div>
                <span className="text-gray-600">Time Spent:</span>
                <span className="font-medium ml-2">{formatTime(elapsedTime)}</span>
              </div>
              <div>
                <span className="text-gray-600">Flagged for Review:</span>
                <span className="font-medium ml-2">{flaggedQuestions.size}</span>
              </div>
              <div>
                <span className="text-gray-600">Completion:</span>
                <span className="font-medium ml-2">
                  {Math.round((quizData.totalQuestions - quizData.correctAnswers) / quizData.totalQuestions * 100)}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-center space-x-4">
            <button
              onClick={() => {
                setShowResults(false);
                setShowReviewPage(true);
              }}
              className="bg-gray-200 text-gray-700 px-6 py-3 rounded-lg font-medium hover:bg-gray-300 transition-colors"
            >
              Back to Review
            </button>
            <button
              onClick={handleFinishQuiz}
              disabled={isFinishing}
              className={`px-6 py-3 rounded-lg font-medium transition-colors ${
                isFinishing 
                  ? 'bg-gray-400 text-gray-600 cursor-not-allowed' 
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isFinishing ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Finishing...</span>
                </div>
              ) : (
                'Finish Quiz'
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Review Page
  if (showReviewPage) {
    return (
      <div className="quiz-page-container bg-gray-100 dark:bg-gray-900 flex flex-col h-screen overflow-hidden transition-colors duration-300">
        <style>{QUIZ_REVIEW_QUESTION_GRID_CSS}</style>
        {/* Header */}
        <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-3 sm:p-4 flex-shrink-0 relative transition-colors duration-300">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-0">
            {/* Left side - Quiz info */}
            <div className="flex items-center sm:flex-1">
              <div>
                <h1 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white transition-colors duration-300">{quizHeading}</h1>
                <button className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 hover:underline flex items-center transition-colors duration-300">
                  Directions <span className="material-icons text-sm">arrow_drop_down</span>
                </button>
              </div>
            </div>
            
            {/* Center - Timer (on mobile, shows at top-right, on desktop in center) */}
            <div className="absolute top-3 left-1/2 transform -translate-x-1/2 sm:relative sm:top-auto sm:left-auto sm:transform-none sm:flex-1 sm:flex sm:justify-center text-center quiz-main-header__timer">
              <div className="quiz-timer-block">
                <span className="quiz-timer-label text-gray-500 dark:text-gray-400">
                  {timerLabel}
                </span>
                <div className="quiz-timer-row">
                  <div className={`quiz-timer-value font-bold text-gray-900 dark:text-white transition-opacity duration-300 ${isStopwatchHidden ? 'opacity-0' : 'opacity-100'} ${isCountdownQuiz && timerDisplaySeconds <= 60 ? 'text-red-600 dark:text-red-400' : ''}`}>
                    {formatTime(timerDisplaySeconds)}
                  </div>
                  <div className="quiz-timer-controls">
                    {isPracticeMode && !isCountdownQuiz && (
                      <button
                        type="button"
                        onClick={toggleManualTimerPause}
                        className="quiz-timer-icon-btn text-gray-600 dark:text-gray-300"
                        aria-label={isTimerManuallyPaused ? 'Resume timer' : 'Pause timer'}
                      >
                        <span className="material-icons" aria-hidden="true">
                          {isTimerManuallyPaused ? 'play_arrow' : 'pause'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsStopwatchHidden(!isStopwatchHidden)}
                      className="quiz-timer-toggle text-xs bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-2 py-1 rounded hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-300"
                    >
                      {isStopwatchHidden ? 'Show' : 'Hide'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Right side - Tools (desktop only) */}
            <div className="hidden sm:flex items-center space-x-4 sm:flex-1 sm:justify-end">
              <button className="text-sm text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white flex items-center transition-colors duration-300">
                <span className="material-icons mr-1">edit</span> Annotate
              </button>
              <div className="relative" ref={desktopMoreMenuRef}>
                <button 
                  onClick={() => setShowMoreMenu(!showMoreMenu)}
                  className="text-sm text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white flex items-center transition-colors duration-300"
                >
                  <span className="material-icons mr-1">more_vert</span> More
                </button>
                
                {/* Dropdown Menu */}
                {showMoreMenu && (
                  <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50">
                    <button
                      onClick={handleSaveAndExit}
                      disabled={isSavingAndExiting}
                      data-testid="main-desktop-save-exit-btn"
                      className="save-exit-btn w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200 flex items-center disabled:opacity-50"
                    >
                      <span className="material-icons mr-2 text-sm">
                        {isSavingAndExiting ? 'hourglass_empty' : 'save'}
                      </span>
                      {isSavingAndExiting ? 'Saving...' : 'Save and Exit'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Tools - Icons only */}
            <div className="flex sm:hidden items-center space-x-3 absolute top-3 right-3">
              <button className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors duration-300">
                <span className="material-icons text-lg">edit</span>
              </button>
              <div className="relative" ref={mobileMoreMenuRef}>
                <button 
                  onClick={() => setShowMoreMenu(!showMoreMenu)}
                  className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors duration-300"
                >
                  <span className="material-icons text-lg">more_vert</span>
                </button>
                
                {/* Mobile Dropdown Menu */}
                {showMoreMenu && (
                  <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50">
                    <button
                      onClick={handleSaveAndExit}
                      disabled={isSavingAndExiting}
                      data-testid="main-mobile-save-exit-btn"
                      className="save-exit-btn w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200 flex items-center disabled:opacity-50"
                    >
                      <span className="material-icons mr-2 text-sm">
                        {isSavingAndExiting ? 'hourglass_empty' : 'save'}
                      </span>
                      {isSavingAndExiting ? 'Saving...' : 'Save and Exit'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Review Content */}
        <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-gray-800 transition-colors duration-300">
          {/* Check Your Work Section */}
          <div className="text-center py-4 sm:py-6 px-3 sm:px-0">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800 dark:text-white mb-2 transition-colors duration-300">Check Your Work</h2>
            <p className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm mb-1 transition-colors duration-300">
              On test day, you won't be able to move on to the next module until time expires.
            </p>
            <p className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm mb-4 sm:mb-6 transition-colors duration-300">
              For these practice questions, you can click <strong>Next</strong> when you're ready to move on.
            </p>
            
            {/* Separation Line */}
            <div className="w-full border-t border-gray-300 dark:border-gray-600 mb-4 sm:mb-6 transition-colors duration-300"></div>
          </div>

          {/* Question Grid Section */}
          <div className="flex-1 flex justify-center px-3 sm:px-6 lg:px-8 pb-4 sm:pb-6 lg:pb-8">
            <div className="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg p-3 sm:p-6 lg:p-8 w-full max-w-5xl transition-colors duration-300">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-4 sm:mb-6 gap-3">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white transition-colors duration-300">Section 1: Reading and Writing Module 1</h3>
                <div
                  className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs sm:text-sm"
                  style={{ color: 'var(--muted)' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="material-icons text-base flex-shrink-0" style={{ color: 'var(--accent)' }}>location_on</span>
                    <span>Current</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="material-icons text-base flex-shrink-0" style={{ color: 'var(--muted)' }}>check_box_outline_blank</span>
                    <span>Unanswered</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="material-icons text-base flex-shrink-0" style={{ color: 'var(--accent)' }}>bookmark</span>
                    <span>For Review</span>
                  </div>
                </div>
              </div>

              {/* Question grid — review-only sizing (.quiz-review-question-grid) */}
              <div className="quiz-review-question-grid grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-10 gap-2 sm:gap-3 mb-4 sm:mb-6 justify-items-center">
                {quizData.questions.map((question, index) => {
                  const isAnswered = isQuestionNavComplete(question);
                  const isCurrent = index === currentQuestionIndex;
                  const isFlagged = flaggedQuestions.has(question.id);

                  return (
                    <div
                      key={index}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setCurrentQuestionIndex(index);
                        setShowReviewPage(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setCurrentQuestionIndex(index);
                          setShowReviewPage(false);
                        }
                      }}
                      className={`question-box cursor-pointer ${isCurrent ? 'current' : ''} ${isAnswered ? 'answered' : ''} ${isFlagged ? 'flagged' : ''}`}
                      style={{ transition: 'none' }}
                    >
                      <span className="font-semibold text-sm sm:text-base">{index + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar - Review Page */}
        <div className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-4 sm:p-6 flex flex-col sm:flex-row sm:justify-between sm:items-center flex-shrink-0 transition-colors duration-300 gap-4 sm:gap-0">
          <div className="text-sm text-gray-700 dark:text-gray-300 transition-colors duration-300 text-center sm:text-left">
            Ready to submit your quiz?
          </div>
          
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
            <button
              onClick={() => setShowReviewPage(false)}
              className="bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-6 py-3 rounded-lg text-sm font-medium hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-300 w-full sm:w-auto"
            >
              Back to Questions
            </button>
            <button
              onClick={handleFinishQuiz}
              disabled={isFinishing}
              className={`px-8 py-3 rounded-lg text-sm font-medium transition-colors duration-300 shadow-lg hover:shadow-xl w-full sm:w-auto ${
                isFinishing 
                  ? 'bg-gray-400 text-gray-600 cursor-not-allowed' 
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              {isFinishing ? (
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Finishing...</span>
                </div>
              ) : (
                'Finish Quiz'
              )}
            </button>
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
      </div>
    );
  }

  

  return (
    <div
      className={`quiz-page-container flex flex-col h-screen overflow-hidden${annotateModeActive ? ' quiz-page-container--annotate' : ''}`}
      style={{ background: 'var(--paper)', color: 'var(--ink)' }}
    >
      <style>{`
        /* Disable outer page scrolling */
        html, body {
          overflow: hidden !important;
          position: fixed !important;
          width: 100% !important;
          height: 100% !important;
        } /* Disable overscroll (pull-to-refresh) */
        html, body, .quiz-page-container {
          overscroll-behavior: none !important;
          overscroll-behavior-x: none !important;
          overscroll-behavior-y: none !important;
          -webkit-overflow-scrolling: auto !important;
          -webkit-overscroll-behavior: none !important;
          -webkit-overscroll-behavior-x: none !important;
          -webkit-overscroll-behavior-y: none !important;
        }
        
        /* Prevent touch scrolling beyond boundaries */
        .quiz-page-container {
          touch-action: pan-x pan-y !important;
          /* allow text selection */
        }
        
        /* Save and Exit button styling */
        .save-exit-btn {
          cursor: pointer !important;
        }
        .save-exit-btn:disabled {
          cursor: not-allowed !important;
        }
        .save-exit-btn:focus {
          outline: 2px solid rgba(180, 95, 42, 0.55) !important;
          outline-offset: 2px !important;
        }

        .quiz-timer-label {
          display: block;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--muted-soft);
          line-height: 1.2;
        }
        .quiz-page-container--annotate .quiz-passage-text {
          -webkit-user-select: text !important;
          user-select: text !important;
          touch-action: auto !important;
        }
        
        .question-option.eliminated::after {
          pointer-events: none;
        }
        
        .progress-bar-segment {
          height: 3px;
          flex-grow: 1;
          border-radius: 0;
          transition: background 0.25s ease;
        }
        .progress-bar-segment.blue {
          background: var(--ink);
          box-shadow: none;
        }
        .progress-bar-segment.yellow {
          background: var(--accent);
          box-shadow: none;
        }
        .progress-bar-segment.gray {
          background: rgba(11, 11, 10, 0.12);
          box-shadow: none;
        }
        .question-option {
          display: flex;
          align-items: center;
          padding: 1rem 1.25rem;
          border: 1px solid var(--line);
          border-radius: 0;
          margin-bottom: 0.75rem;
          cursor: pointer;
          transition: background-color 140ms ease, border-color 140ms ease;
          color: var(--ink);
          background: var(--paper);
          box-shadow: none;
        }
        @media (min-width: 640px) {
          .question-option { background: var(--paper); }
        }
        .dark .question-option {
          border-color: var(--line);
          color: var(--ink);
          background: var(--paper);
          box-shadow: none;
        }
        .question-option:hover {
          background: var(--paper-warm);
          border-color: var(--ink-soft);
          transform: none;
          box-shadow: none;
        }
        .dark .question-option:hover {
          background: var(--paper-warm);
          border-color: var(--ink-soft);
          transform: none;
          box-shadow: none;
        }
        .question-option.selected {
          background-color: var(--section-subtle);
          border-color: var(--ink);
          box-shadow: inset 3px 0 0 var(--accent);
        }
        .dark .question-option.selected {
          background-color: var(--section-subtle);
          border-color: var(--ink);
          box-shadow: inset 3px 0 0 var(--accent);
        }
        .question-option.selected:hover {
          background-color: var(--section-subtle);
          border-color: var(--ink);
        }
        .dark .question-option.selected:hover {
          background-color: var(--section-subtle);
          border-color: var(--ink);
        }
        
        /* Correct answer — quiet sage, not neon green */
        .question-option.correct-answer {
          background-color: #EFF1E6;
          border-color: #3F5A2A;
          color: #1a2412;
          cursor: not-allowed;
        }
        .dark .question-option.correct-answer {
          background-color: #EFF1E6;
          border-color: #3F5A2A;
          color: #1a2412;
          cursor: not-allowed;
        }
        .question-option.correct-answer .option-letter {
          background-color: #3F5A2A;
          color: #ffffff;
          border-color: #3F5A2A;
        }
        .question-option.selected.correct-answer .option-letter {
          background-color: #3F5A2A !important;
          color: #ffffff !important;
          border-color: #3F5A2A !important;
        }
        .question-option.correct-answer:hover {
          background-color: #EFF1E6;
          border-color: #3F5A2A;
          cursor: not-allowed;
        }
        
        /* Incorrect — editorial terracotta */
        .question-option.incorrect-answer {
          background-color: #F0DDD7;
          border-color: #8C2E1E;
          color: #3d1410;
          cursor: not-allowed;
        }
        .dark .question-option.incorrect-answer {
          background-color: #F0DDD7;
          border-color: #8C2E1E;
          color: #3d1410;
          cursor: not-allowed;
        }
        .question-option.incorrect-answer .option-letter {
          background-color: #8C2E1E;
          color: #ffffff;
          border-color: #8C2E1E;
        }
        .question-option.selected.incorrect-answer .option-letter {
          background-color: #8C2E1E !important;
          color: #ffffff !important;
          border-color: #8C2E1E !important;
        }
        .question-option.incorrect-answer:hover {
          background-color: #F0DDD7;
          border-color: #8C2E1E;
          cursor: not-allowed;
        }
        
        .question-option.unselected-wrong {
          background-color: var(--paper);
          border-color: var(--line);
          color: var(--muted);
          opacity: 0.85;
          cursor: not-allowed;
        }
        .question-option.unselected-wrong .option-letter {
          background-color: var(--paper);
          color: var(--muted);
          border-color: var(--line);
        }
        .question-option.unselected-wrong:hover {
          background-color: var(--paper);
          border-color: var(--line);
          opacity: 0.85;
          cursor: not-allowed;
        }
        
        .question-option.eliminated {
          opacity: 0.38;
          pointer-events: none;
          background-color: var(--paper);
          border-color: var(--line);
          position: relative;
          overflow: visible !important;
        }
        .question-option.eliminated::after {
          content: '';
          position: absolute;
          top: 50%;
          left: -20px !important;
          right: -10px !important;
          height: 1px;
          background-color: var(--ink) !important;
          transform: translateY(-50%);
          z-index: 15 !important;
          margin: 0 !important;
          opacity: 0.45 !important;
        }
        .question-option.eliminated .option-letter {
          background-color: var(--paper);
          color: var(--muted);
          border-color: var(--line);
        }
        .question-option.eliminated:hover {
          background-color: var(--paper);
          border-color: var(--line);
          opacity: 0.38;
        }
        
        /* ABC button styles */
        .btn-default.btn-line-black.undo-btn {
          position: relative;
          overflow: hidden;
        }
        .option-letter {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 2rem;
          height: 2rem;
          border-radius: 999px;
          border: 1px solid var(--line);
          margin-right: 1rem;
          font-weight: 600;
          font-size: 0.8125rem;
          font-family: var(--font-display), Georgia, serif;
          transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
          color: var(--muted);
          background: var(--paper);
        }
        .dark .option-letter {
          border-color: var(--line);
          color: var(--muted);
          background: var(--paper);
        }
        .question-option.selected .option-letter {
          background: var(--ink);
          color: var(--paper);
          border-color: var(--ink);
          box-shadow: none;
        }
        .quiz-content-text {
          font-family: var(--font-ui), system-ui, sans-serif !important;
        }
        
        /* HTML content styling for passages, questions, and explanations */
        .quiz-content-text ul {
          list-style-type: disc;
          margin-left: 1.5rem;
          margin-top: 0.5rem;
          margin-bottom: 0.5rem;
        }
        .quiz-content-text ol {
          list-style-type: decimal;
          margin-left: 1.5rem;
          margin-top: 0.5rem;
          margin-bottom: 0.5rem;
        }
        .quiz-content-text li {
          margin-bottom: 0.25rem;
        }
        .quiz-content-text p {
          margin-bottom: 0.5rem;
        }
        .quiz-content-text strong {
          font-weight: 600;
        }
        .quiz-content-text em {
          font-style: italic;
        }
        .quiz-content-text u {
          text-decoration: underline;
        }
        .quiz-explanation-panel {
          margin-top: 1.5rem;
          padding: 1.25rem 1.35rem;
          background: var(--paper);
          border: 1px solid var(--line);
          border-left: 3px solid var(--accent);
        }
        .quiz-explanation-panel .quiz-explanation-panel__title {
          font-family: var(--font-ui), system-ui, sans-serif;
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--muted);
          margin: 0 0 12px;
        }
        .quiz-explanation-panel .material-icons {
          color: var(--accent) !important;
        }
        .quiz-explanation-panel .quiz-content-text,
        .quiz-explanation-panel .quiz-content-text p,
        .quiz-explanation-panel .quiz-content-text li,
        .quiz-explanation-panel .quiz-content-text span {
          color: var(--ink) !important;
        }
        ${QUIZ_MODAL_QUESTION_NAV_CSS}
        ${QUIZ_PASSAGE_UI_CSS}
      `}</style>

      {/* Header */}
      <header
        className="quiz-main-header flex-shrink-0 relative"
        style={{
          background: 'var(--paper)',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div className="quiz-main-header__row flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-0">
          {/* Left side - Quiz info */}
          <div className="quiz-main-header__title flex items-center sm:flex-1">
            <div>
              <h1
                className="text-base sm:text-lg transition-colors duration-300"
                style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 300, color: 'var(--ink)' }}
              >
                {quizHeading}
              </h1>
              <button
                type="button"
                className="text-xs sm:text-sm flex items-center gap-0.5 mt-0.5"
                style={{ color: 'var(--accent)', letterSpacing: '0.06em' }}
              >
                Directions <span className="material-icons text-sm">arrow_drop_down</span>
              </button>
            </div>
          </div>
          
          {/* Timer */}
          <div className="quiz-main-header__timer sm:relative sm:top-auto sm:left-auto sm:transform-none sm:flex-1 sm:flex sm:justify-center sm:text-center">
            <div className="quiz-timer-block min-w-0">
              <span className="quiz-timer-label" style={{ color: 'var(--muted-soft)' }}>
                {timerLabel}
              </span>
              <div className="quiz-timer-row">
                <div
                  className={`quiz-timer-value tabular-nums transition-all duration-500 ${isStopwatchHidden ? 'opacity-0 sm:opacity-100' : 'opacity-100'} ${isCountdownQuiz && timerDisplaySeconds <= 60 ? 'text-red-600' : ''}`}
                  style={{ color: isCountdownQuiz && timerDisplaySeconds <= 60 ? undefined : 'var(--ink)', fontFamily: 'var(--font-ui), system-ui, sans-serif' }}
                >
                  {formatTime(timerDisplaySeconds)}
                </div>
                <div className="quiz-timer-controls">
                  {isPracticeMode && !isCountdownQuiz && (
                    <button
                      type="button"
                      onClick={toggleManualTimerPause}
                      className="quiz-timer-icon-btn"
                      aria-label={isTimerManuallyPaused ? 'Resume timer' : 'Pause timer'}
                    >
                      <span className="material-icons" aria-hidden="true">
                        {isTimerManuallyPaused ? 'play_arrow' : 'pause'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsStopwatchHidden(!isStopwatchHidden)}
                    className="quiz-timer-toggle app-btn-ghost text-xs flex-shrink-0"
                  >
                    {isStopwatchHidden ? 'Show' : 'Hide'}
                  </button>
                </div>
              </div>
            </div>
          </div>
          
                      {/* Right side - Tools (desktop only) */}
            <div className="hidden sm:flex items-center space-x-4 sm:flex-1 sm:justify-end">
              {showMathTools ? (
                <MathToolHeaderButtons
                  onCalculator={toggleCalculatorOpen}
                  onReference={toggleReferenceOpen}
                  calculatorOpen={calculatorOpen}
                  referenceOpen={referenceOpen}
                />
              ) : null}
              <div className="relative" ref={annotateAnchorDesktopRef}>
                <button
                  type="button"
                  onClick={toggleAnnotateMode}
                  aria-pressed={annotateModeActive}
                  aria-expanded={annotateModeActive}
                  className="text-sm flex items-center transition-colors duration-300"
                  style={{ color: annotateModeActive ? 'var(--accent)' : 'var(--ink-soft)' }}
                >
                  <span className="material-icons mr-1" style={{ fontSize: 18 }}>edit</span> Annotate
                </button>
                {annotateModeActive && renderAnnotatePopover()}
              </div>
              <div className="relative" ref={desktopMoreMenuRef}>
                <button 
                  type="button"
                  onClick={() => setShowMoreMenu(!showMoreMenu)}
                  className="text-sm flex items-center transition-colors duration-300"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  <span className="material-icons mr-1" style={{ fontSize: 18 }}>more_vert</span> More
                </button>
                
                {/* Dropdown Menu */}
                {showMoreMenu && (
                  <div
                    className="absolute right-0 top-full mt-1 w-48 z-50"
                    style={{ background: 'var(--paper)', border: '1px solid var(--line)' }}
                  >
                    <button
                      type="button"
                      onClick={handleSaveAndExit}
                      disabled={isSavingAndExiting}
                      data-testid="review-desktop-save-exit-btn"
                      className="save-exit-btn w-full text-left px-4 py-2 text-sm transition-colors duration-200 flex items-center disabled:opacity-50"
                      style={{ color: 'var(--ink)', background: 'transparent', border: 0 }}
                    >
                      <span className="material-icons mr-2 text-sm">
                        {isSavingAndExiting ? 'hourglass_empty' : 'save'}
                      </span>
                      {isSavingAndExiting ? 'Saving...' : 'Save and Exit'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Tools - Icons only */}
            <div className="quiz-main-header__tools flex sm:hidden items-center space-x-3">
              {showMathTools ? (
                <>
                  <button
                    type="button"
                    onClick={toggleCalculatorOpen}
                    className="transition-colors duration-300"
                    style={{ color: calculatorOpen ? 'var(--accent)' : 'var(--ink-soft)', minWidth: 44, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                    aria-pressed={calculatorOpen}
                    aria-label="Calculator"
                  >
                    <span className="material-icons text-lg">calculate</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleReferenceOpen}
                    className="transition-colors duration-300"
                    style={{ color: referenceOpen ? 'var(--accent)' : 'var(--ink-soft)', minWidth: 44, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                    aria-pressed={referenceOpen}
                    aria-label="Reference"
                  >
                    <span className="material-icons text-lg">menu_book</span>
                  </button>
                </>
              ) : null}
              <div className="relative" ref={annotateAnchorMobileRef}>
                <button
                  type="button"
                  onClick={toggleAnnotateMode}
                  aria-pressed={annotateModeActive}
                  aria-expanded={annotateModeActive}
                  className="transition-colors duration-300"
                  style={{ color: annotateModeActive ? 'var(--accent)' : 'var(--ink-soft)', minWidth: 44, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <span className="material-icons text-lg">edit</span>
                </button>
                {annotateModeActive && renderAnnotatePopover()}
              </div>
              <div className="relative" ref={mobileMoreMenuRef}>
                <button 
                  type="button"
                  onClick={() => setShowMoreMenu(!showMoreMenu)}
                  className="transition-colors duration-300"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  <span className="material-icons text-lg">more_vert</span>
                </button>
                
                {/* Mobile Dropdown Menu */}
                {showMoreMenu && (
                  <div
                    className="absolute right-0 top-full mt-1 w-48 z-50"
                    style={{ background: 'var(--paper)', border: '1px solid var(--line)' }}
                  >
                    <button
                      type="button"
                      onClick={handleSaveAndExit}
                      disabled={isSavingAndExiting}
                      data-testid="review-mobile-save-exit-btn"
                      className="save-exit-btn w-full text-left px-4 py-2 text-sm transition-colors duration-200 flex items-center disabled:opacity-50"
                      style={{ color: 'var(--ink)', background: 'transparent', border: 0 }}
                    >
                      <span className="material-icons mr-2 text-sm">
                        {isSavingAndExiting ? 'hourglass_empty' : 'save'}
                      </span>
                      {isSavingAndExiting ? 'Saving...' : 'Save and Exit'}
                    </button>
                  </div>
                )}
              </div>
            </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-h-0">
        {/* Mobile Layout */}
        <div className="quiz-mobile-stack block md:hidden flex flex-col min-h-0">
          {/* Question Info Section - Top on mobile */}
          <div
            className="quiz-mobile-question-toolbar p-2 sm:p-4 flex-shrink-0"
            style={{ background: 'var(--paper)', borderBottom: '1px solid var(--line)' }}
          >
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
              <div className="flex items-center flex-wrap gap-y-2">
                <span
                  className="text-xs sm:text-sm font-semibold px-3 py-1.5 mr-3"
                  style={{
                    background: 'var(--ink)',
                    color: 'var(--paper)',
                    letterSpacing: '0.08em',
                    fontFamily: 'var(--font-display), Georgia, serif',
                  }}
                >
                  {currentQuestionIndex + 1}
                </span>
                <button
                  type="button"
                  onClick={handleFlagQuestion}
                  className="text-xs sm:text-sm flex items-center transition-colors duration-300"
                  style={{ color: flaggedQuestions.has(currentQuestion.id) ? 'var(--accent)' : 'var(--ink-soft)' }}
                >
                  <span className="material-icons text-base sm:text-lg mr-1">
                    {flaggedQuestions.has(currentQuestion.id) ? 'bookmark' : 'bookmark_border'}
                  </span>
                  <span>Mark for Review</span>
                </button>
                {!currentIsSpr ? (
                <button 
                  type="button"
                  onClick={toggleEliminationMode}
                  className="undo-btn text-xs sm:text-sm font-medium px-3 py-1 flex items-center justify-center relative ml-4"
                  style={{
                    minWidth: '38px',
                    minHeight: '26px',
                    height: '26px',
                    padding: '0 10px',
                    border: '1px solid var(--line)',
                    background: 'var(--paper)',
                    color: 'var(--ink)',
                  }}
                >
                  <span style={{ position: 'relative', zIndex: 1 }}>ABC</span>
                  <svg width="100%" height="100%" viewBox="0 0 38 26" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }}>
                    <line x1="2" y1="24" x2="36" y2="2" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="quiz-mobile-scroll flex-1 min-h-0 overflow-y-auto">
          {showSprDirectionsPanel ? (
          <div
            className="quiz-mobile-spr-directions p-4 sm:p-6 flex flex-col border-b"
            style={{ background: 'var(--paper)', borderColor: 'var(--line)' }}
          >
            <SprDirectionsPanel compact />
          </div>
          ) : null}
          {/* Passage Section */}
          {showPassagePanel ? (
          <div
            className="quiz-mobile-passage p-4 sm:p-6 flex flex-col border-b"
            style={{ background: 'var(--paper)', borderColor: 'var(--line)' }}
          >
            <div className="flex justify-between items-center mb-3 sm:mb-4 flex-shrink-0">
              <p className="text-xs app-eyebrow m-0" style={{ color: 'var(--muted)' }}>Passage</p>
              <button
                type="button"
                onClick={() => setPassageExpandOpen(true)}
                className="transition-colors duration-300"
                style={{ color: 'var(--muted)', minWidth: 44, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                aria-label="Expand passage"
              >
                <span className="material-icons">fullscreen</span>
              </button>
            </div>
            <div className={`min-h-[100px] ${annotateModeActive ? 'quiz-passage-annotate-active' : ''}`}>
              {renderPassageImage(
                'max-h-60 sm:max-h-80 rounded shadow border mb-2 mx-auto w-full object-contain cursor-pointer hover:opacity-90 transition-opacity duration-200',
              )}
              {renderPassageTextArea('text-base sm:text-base font-medium sm:font-normal', passageTextRefMobile)}
            </div>
          </div>
          ) : null}

          {/* Question and Choices Section */}
          <div
            className={`p-4 sm:p-6 flex flex-col w-full ${currentIsMath && !showSprDirectionsPanel ? 'mx-auto max-w-[720px]' : ''}`}
            style={{ background: 'var(--paper)' }}
          >
            {/* Question Text */}
            <div className="flex-shrink-0 mb-3 sm:mb-4">
              <div 
                ref={questionPromptRefMobile}
                role={mathStemFigureExpand ? 'button' : undefined}
                tabIndex={mathStemFigureExpand ? 0 : undefined}
                onKeyDown={mathStemFigureExpand ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    const figure =
                      e.currentTarget.querySelector('figure.image') ||
                      e.currentTarget.querySelector('figure') ||
                      e.currentTarget.querySelector('svg');
                    if (figure) {
                      e.preventDefault();
                      setStemFigureModal({ open: true, html: figure.outerHTML });
                    }
                  }
                } : undefined}
                className={`quiz-content-text text-sm sm:text-base transition-colors duration-300${mathMcqCompactPrompt ? ' quiz-math-mcq-prompt' : ''}`}
                style={{ color: 'var(--ink)' }}
                dangerouslySetInnerHTML={{
                  __html: questionPromptHtml,
                }}
              />
              {getSatQuestionId(currentQuestion) ? (
                <p
                  className="text-[10px] font-mono m-0 mt-2"
                  style={{ color: 'var(--muted)', letterSpacing: '0.02em' }}
                  title="SAT question ID"
                >
                  SAT ID: {getSatQuestionId(currentQuestion)}
                </p>
              ) : null}
            </div>
            
            {/* Answer Options / SPR input */}
            <div className="flex-1">
              {currentIsSpr ? (
                <div className="mt-2 space-y-3">
                  <SprMathInput
                    id={`spr-answer-${currentQuestion.id}`}
                    value={userAnswers[currentQuestion.id] ?? ''}
                    onChange={(val) => handleAnswerSelect(val)}
                    disabled={!isTestingMode && checkedQuestions.has(currentQuestion.id)}
                    placeholder="Enter your answer"
                    feedback={currentSprFeedback.status}
                  />
                  {currentSprFeedback.message ? (
                    <p
                      className="text-sm m-0"
                      style={{
                        color:
                          currentSprFeedback.status === 'correct'
                            ? '#3F5A2A'
                            : currentSprFeedback.status === 'incorrect'
                              ? '#8C2E1E'
                              : 'var(--muted)',
                      }}
                      role="status"
                    >
                      {currentSprFeedback.message}
                    </p>
                  ) : null}
                  {isPracticeMode &&
                    !checkedQuestions.has(currentQuestion.id) &&
                    userAnswers[currentQuestion.id] != null &&
                    userAnswers[currentQuestion.id] !== '' && (
                      <button
                        type="button"
                        onClick={handleCheckSelectedChoice}
                        className="app-btn-primary text-sm px-4 py-2"
                      >
                        Check answer
                      </button>
                    )}
                </div>
              ) : (
              <div className="space-y-2 sm:space-y-3 mt-2" style={{ overflow: 'visible' }}>
                {(currentQuestion.options || Object.values(currentQuestion.answerChoices || {})).map((option, index) => {
                  const cleanedOption = cleanAnswerChoice(option);
                  const optionLetter = String.fromCharCode(65 + index); // A, B, C, D
                  const isSelected = userAnswers[currentQuestion.id] === option;
                  const isEliminated = eliminationMode && eliminatedOptions[currentQuestion.id]?.includes(option);
                  const isFullyRevealed = isPracticeMode && checkedQuestions.has(currentQuestion.id);
                  const correctAnswerLetter = isFullyRevealed
                    ? getCorrectAnswerLetter(currentQuestion)
                    : null;
                  const isCorrectAnswer = isFullyRevealed && optionLetter === correctAnswerLetter;
                  const wrongList = wrongVerifiedOptions[currentQuestion.id] || [];
                  const wasVerifiedWrong = wrongList.includes(option);

                  let optionStyle = '';
                  if (isFullyRevealed) {
                    if (isSelected && isCorrectAnswer) {
                      optionStyle = 'selected correct-answer';
                    } else if (isSelected && !isCorrectAnswer) {
                      optionStyle = 'selected incorrect-answer';
                    } else if (!isSelected && isCorrectAnswer) {
                      optionStyle = 'correct-answer';
                    } else {
                      optionStyle = 'unselected-wrong';
                    }
                  } else {
                    optionStyle = isSelected ? 'selected' : '';
                    if (wasVerifiedWrong) optionStyle += ' incorrect-answer';
                    if (isEliminated) optionStyle += ' eliminated';
                  }

                  const choiceVerifiedWrong = wasVerifiedWrong && !isFullyRevealed;
                  const showInlineCheck =
                    isPracticeMode && isSelected && !isFullyRevealed && !wasVerifiedWrong;

                  return (
                    <div key={index} className="flex items-stretch gap-2" style={{ overflow: 'visible' }}>
                      <div
                        role="button"
                        tabIndex={choiceVerifiedWrong ? -1 : undefined}
                        aria-disabled={choiceVerifiedWrong ? true : undefined}
                        onClick={() => {
                          if (choiceVerifiedWrong) return;
                          handleAnswerSelect(option);
                        }}
                        className={`question-option min-w-0 flex-1 ${optionStyle}`}
                        style={{
                          padding: '0.5rem 0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          marginBottom: 0,
                        }}
                      >
                        <span className="option-letter" style={{ width: '1.5rem', height: '1.5rem', marginRight: '0.5rem', flexShrink: 0 }}>{optionLetter}</span>
                        <span
                          className="quiz-content-text text-sm sm:text-base"
                          style={{ flex: 1, minWidth: 0 }}
                          dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(cleanedOption) }}
                        />
                      </div>
                      {showInlineCheck && (
                        <button
                          type="button"
                          onClick={handleCheckSelectedChoice}
                          className="box-border flex min-h-10 shrink-0 items-center justify-center self-stretch rounded-lg border px-2.5 text-xs font-semibold leading-none transition-opacity hover:opacity-95"
                          style={{
                            borderColor: 'rgba(180, 95, 42, 0.45)',
                            color: 'var(--accent, #b1561f)',
                            background: 'rgba(180, 95, 42, 0.08)',
                            fontFamily: 'var(--font-ui, system-ui)',
                          }}
                        >
                          Check
                        </button>
                      )}
                      {eliminationMode && (
                        <button
                          type="button"
                          onClick={() => handleEliminateOption(option)}
                          className={`elimination-btn self-center rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all duration-200 flex-shrink-0 ${
                            isEliminated
                              ? 'bg-gray-400 border-gray-400 text-white px-2 py-1'
                              : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 w-6 h-6'
                          }`}
                        >
                          {isEliminated ? 'undo' : optionLetter}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              )}
              
              {/* Explanation Section */}
              {isPracticeMode && checkedQuestions.has(currentQuestion.id) && (currentQuestion.explanation || currentQuestion.explanationImage || toYoutubeWatchUrl(currentQuestion.explanationVideoUrl)) && (
                <div className="quiz-explanation-panel">
                  <div className="flex items-start gap-3">
                    <span className="material-icons mt-0.5 text-xl flex-shrink-0" aria-hidden="true">lightbulb</span>
                    <div className="flex-1 min-w-0">
                      <h4 className="quiz-explanation-panel__title">Explanation</h4>
                      {currentQuestion.explanationImage && (
                        <img 
                          src={currentQuestion.explanationImage} 
                          alt="Explanation" 
                          className="max-h-48 w-auto mb-3 border"
                          style={{ borderColor: 'var(--line)' }}
                        />
                      )}
                      {currentQuestion.explanation && (
                        <div 
                          className="quiz-content-text text-sm leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(currentQuestion.explanation) }}
                        />
                      )}
                      {toYoutubeWatchUrl(currentQuestion.explanationVideoUrl) && (
                        <div className="mt-4">
                          <VideoExplanationControl explanationVideoUrl={currentQuestion.explanationVideoUrl} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>
        </div>

        {/* Desktop Layout */}
        <div
          ref={splitContainerRef}
          className="hidden md:flex flex-row overflow-hidden min-h-0 h-full w-full"
        >
          {showLeftPanel ? (
          <>
          {/* Left panel — passage or SPR directions */}
          <div
            className="p-6 overflow-y-auto flex flex-col h-full min-h-0 min-w-0"
            style={{
              background: 'var(--paper)',
              borderRight: '1px solid var(--line)',
              flex: showSprDirectionsPanel ? '0 0 44%' : `0 0 ${passageSplitPercent}%`,
              maxWidth: showSprDirectionsPanel ? '48%' : '78%',
            }}
          >
            <div className="flex justify-between items-center mb-4 flex-shrink-0">
              {!showSprDirectionsPanel ? (
              <p className="text-sm app-eyebrow m-0" style={{ color: 'var(--muted)' }}>
                Passage
              </p>
              ) : (
              <span className="sr-only">Student-produced response directions</span>
              )}
              {!showSprDirectionsPanel ? (
              <button
                type="button"
                onClick={() => setPassageExpandOpen(true)}
                className="transition-colors duration-300"
                style={{ color: 'var(--muted)' }}
                aria-label="Expand passage"
              >
                <span className="material-icons">fullscreen</span>
              </button>
              ) : null}
            </div>
            <div className={`flex-1 overflow-y-auto min-h-0 ${annotateModeActive && !showSprDirectionsPanel ? 'quiz-passage-annotate-active' : ''}`}>
              {showSprDirectionsPanel ? (
                <SprDirectionsPanel />
              ) : (
                <>
              {renderPassageImage(
                'max-h-80 rounded shadow border mb-2 mx-auto w-full object-contain cursor-pointer hover:opacity-90 transition-opacity duration-200',
              )}
              {renderPassageTextArea('', passageTextRefDesktop)}
                </>
              )}
            </div>
          </div>

          {!showSprDirectionsPanel ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-valuenow={Math.round(passageSplitPercent)}
            aria-valuemin={22}
            aria-valuemax={78}
            className={`quiz-split-divider h-full ${splitDragging ? 'quiz-split-divider--active' : ''}`}
            onMouseDown={handleSplitMouseDown}
          />
          ) : (
          <div
            role="separator"
            aria-orientation="vertical"
            className="quiz-split-divider h-full"
            style={{ width: 1, flexShrink: 0 }}
          />
          )}
          </>
          ) : null}

          {/* Question Section */}
          <div
            className={`flex-1 min-w-0 overflow-y-auto flex flex-col h-full ${mathCenteredLayout ? 'items-center' : ''}`}
            style={{ background: 'var(--paper)' }}
          >
          <div className={`w-full flex flex-col flex-1 min-h-0 ${questionColumnClass}`}>
            {/* Question Info - Top section */}
            <div className="flex justify-between items-center mb-4 flex-shrink-0">
              <div className="flex items-center flex-wrap gap-y-2">
                <span
                  className="text-sm font-semibold px-3 py-1.5 mr-3"
                  style={{
                    background: 'var(--ink)',
                    color: 'var(--paper)',
                    letterSpacing: '0.08em',
                    fontFamily: 'var(--font-display), Georgia, serif',
                  }}
                >
                  {currentQuestionIndex + 1}
                </span>
                <button
                  type="button"
                  onClick={handleFlagQuestion}
                  className="text-sm flex items-center transition-colors duration-300"
                  style={{ color: flaggedQuestions.has(currentQuestion.id) ? 'var(--accent)' : 'var(--ink-soft)' }}
                >
                  <span className="material-icons text-lg mr-1">
                    {flaggedQuestions.has(currentQuestion.id) ? 'bookmark' : 'bookmark_border'}
                  </span>
                  <span>Mark for Review</span>
                </button>
                {!currentIsSpr ? (
                <button 
                  type="button"
                  onClick={toggleEliminationMode}
                  className="undo-btn text-sm font-medium px-3 py-1 flex items-center justify-center relative ml-4"
                  style={{
                    minWidth: '38px',
                    minHeight: '26px',
                    height: '26px',
                    padding: '0 10px',
                    border: '1px solid var(--line)',
                    background: 'var(--paper)',
                    color: 'var(--ink)',
                  }}
                >
                  <span style={{ position: 'relative', zIndex: 1 }}>ABC</span>
                  <svg width="100%" height="100%" viewBox="0 0 38 26" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }}>
                    <line x1="2" y1="24" x2="36" y2="2" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
                ) : null}
              </div>
            </div>
            
            {/* Question Text */}
            <div className="flex-shrink-0 mb-4">
              <div 
                ref={questionPromptRefDesktop}
                role={mathStemFigureExpand ? 'button' : undefined}
                tabIndex={mathStemFigureExpand ? 0 : undefined}
                onKeyDown={mathStemFigureExpand ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    const figure =
                      e.currentTarget.querySelector('figure.image') ||
                      e.currentTarget.querySelector('figure') ||
                      e.currentTarget.querySelector('svg');
                    if (figure) {
                      e.preventDefault();
                      setStemFigureModal({ open: true, html: figure.outerHTML });
                    }
                  }
                } : undefined}
                className={`quiz-content-text text-base transition-colors duration-300${mathMcqCompactPrompt ? ' quiz-math-mcq-prompt' : ''}`}
                style={{ color: 'var(--ink)' }}
                dangerouslySetInnerHTML={{
                  __html: questionPromptHtml,
                }}
              />
              {getSatQuestionId(currentQuestion) ? (
                <p
                  className="text-[10px] font-mono m-0 mt-2"
                  style={{ color: 'var(--muted)', letterSpacing: '0.02em' }}
                  title="SAT question ID"
                >
                  SAT ID: {getSatQuestionId(currentQuestion)}
                </p>
              ) : null}
            </div>
            
            {/* Answer Options / SPR input */}
            <div className="flex-1 overflow-y-auto">
              {currentIsSpr ? (
                <div className="mt-2 space-y-3">
                  <SprMathInput
                    id={`spr-answer-desktop-${currentQuestion.id}`}
                    value={userAnswers[currentQuestion.id] ?? ''}
                    onChange={(val) => handleAnswerSelect(val)}
                    disabled={!isTestingMode && checkedQuestions.has(currentQuestion.id)}
                    placeholder="Enter your answer"
                    feedback={currentSprFeedback.status}
                  />
                  {currentSprFeedback.message ? (
                    <p
                      className="text-sm m-0"
                      style={{
                        color:
                          currentSprFeedback.status === 'correct'
                            ? '#3F5A2A'
                            : currentSprFeedback.status === 'incorrect'
                              ? '#8C2E1E'
                              : 'var(--muted)',
                      }}
                      role="status"
                    >
                      {currentSprFeedback.message}
                    </p>
                  ) : null}
                  {isPracticeMode &&
                    !checkedQuestions.has(currentQuestion.id) &&
                    userAnswers[currentQuestion.id] != null &&
                    userAnswers[currentQuestion.id] !== '' && (
                      <button
                        type="button"
                        onClick={handleCheckSelectedChoice}
                        className="app-btn-primary text-sm px-4 py-2"
                      >
                        Check answer
                      </button>
                    )}
                </div>
              ) : (
              <div className="space-y-3 mt-2" style={{ overflow: 'visible' }}>
                {(currentQuestion.options || Object.values(currentQuestion.answerChoices || {})).map((option, index) => {
                  const cleanedOption = cleanAnswerChoice(option);
                  const optionLetter = String.fromCharCode(65 + index); // A, B, C, D
                  const isSelected = userAnswers[currentQuestion.id] === option;
                  const isEliminated = eliminationMode && eliminatedOptions[currentQuestion.id]?.includes(option);
                  const isFullyRevealed = isPracticeMode && checkedQuestions.has(currentQuestion.id);
                  const correctAnswerLetter = isFullyRevealed
                    ? getCorrectAnswerLetter(currentQuestion)
                    : null;
                  const isCorrectAnswer = isFullyRevealed && optionLetter === correctAnswerLetter;
                  const wrongList = wrongVerifiedOptions[currentQuestion.id] || [];
                  const wasVerifiedWrong = wrongList.includes(option);

                  let optionStyle = '';
                  if (isFullyRevealed) {
                    if (isSelected && isCorrectAnswer) {
                      optionStyle = 'selected correct-answer';
                    } else if (isSelected && !isCorrectAnswer) {
                      optionStyle = 'selected incorrect-answer';
                    } else if (!isSelected && isCorrectAnswer) {
                      optionStyle = 'correct-answer';
                    } else {
                      optionStyle = 'unselected-wrong';
                    }
                  } else {
                    optionStyle = isSelected ? 'selected' : '';
                    if (wasVerifiedWrong) optionStyle += ' incorrect-answer';
                    if (isEliminated) optionStyle += ' eliminated';
                  }

                  const choiceVerifiedWrong = wasVerifiedWrong && !isFullyRevealed;
                  const showInlineCheck =
                    isPracticeMode && isSelected && !isFullyRevealed && !wasVerifiedWrong;

                  return (
                    <div key={index} className="flex items-stretch gap-2" style={{ overflow: 'visible' }}>
                      <div
                        role="button"
                        tabIndex={choiceVerifiedWrong ? -1 : undefined}
                        aria-disabled={choiceVerifiedWrong ? true : undefined}
                        onClick={() => {
                          if (choiceVerifiedWrong) return;
                          handleAnswerSelect(option);
                        }}
                        className={`question-option min-w-0 flex-1 ${optionStyle}`}
                        style={{
                          padding: '0.75rem 1rem',
                          display: 'flex',
                          alignItems: 'center',
                          marginBottom: 0,
                        }}
                      >
                        <span className="option-letter" style={{ width: '1.75rem', height: '1.75rem', marginRight: '0.75rem', flexShrink: 0 }}>{optionLetter}</span>
                        <span
                          className="quiz-content-text text-base"
                          style={{ flex: 1, minWidth: 0 }}
                          dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(cleanedOption) }}
                        />
                      </div>
                      {showInlineCheck && (
                        <button
                          type="button"
                          onClick={handleCheckSelectedChoice}
                          className="box-border flex min-h-11 shrink-0 items-center justify-center self-stretch rounded-xl border px-3 text-sm font-semibold leading-none transition-opacity hover:opacity-95"
                          style={{
                            borderColor: 'rgba(180, 95, 42, 0.45)',
                            color: 'var(--accent, #b1561f)',
                            background: 'rgba(180, 95, 42, 0.08)',
                            fontFamily: 'var(--font-ui, system-ui)',
                          }}
                        >
                          Check
                        </button>
                      )}
                      {eliminationMode && (
                        <button
                          type="button"
                          onClick={() => handleEliminateOption(option)}
                          className={`elimination-btn self-center rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all duration-200 flex-shrink-0 ${
                            isEliminated
                              ? 'bg-gray-400 border-gray-400 text-white px-2 py-1'
                              : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 w-6 h-6'
                          }`}
                        >
                          {isEliminated ? 'undo' : optionLetter}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              )}
              
              {/* Explanation Section */}
              {isPracticeMode && checkedQuestions.has(currentQuestion.id) && (currentQuestion.explanation || currentQuestion.explanationImage || toYoutubeWatchUrl(currentQuestion.explanationVideoUrl)) && (
                <div className="quiz-explanation-panel">
                  <div className="flex items-start gap-3">
                    <span className="material-icons mt-0.5 text-xl flex-shrink-0" aria-hidden="true">lightbulb</span>
                    <div className="flex-1 min-w-0">
                      <h4 className="quiz-explanation-panel__title">Explanation</h4>
                      {currentQuestion.explanationImage && (
                        <img 
                          src={currentQuestion.explanationImage} 
                          alt="Explanation" 
                          className="max-h-48 w-auto mb-3 border"
                          style={{ borderColor: 'var(--line)' }}
                        />
                      )}
                      {currentQuestion.explanation && (
                        <div 
                          className="quiz-content-text text-sm leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(currentQuestion.explanation) }}
                        />
                      )}
                      {toYoutubeWatchUrl(currentQuestion.explanationVideoUrl) && (
                        <div className="mt-4">
                          <VideoExplanationControl explanationVideoUrl={currentQuestion.explanationVideoUrl} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Bottom Bar */}
      <div
        className="quiz-footer-bar flex flex-col sm:flex-row sm:justify-between sm:items-center flex-shrink-0 relative gap-2 sm:gap-4 p-3 sm:p-5"
        style={{
          background: 'var(--paper)',
          borderTop: '1px solid var(--line)',
        }}
      >
        <div
          className="hidden sm:block text-xs sm:text-sm text-center sm:text-left sm:flex-1"
          style={{ color: 'var(--muted)' }}
        >
          Welcome, {getUserDisplayName()}
        </div>

        <div className="quiz-footer-mobile flex flex-col w-full gap-2 sm:hidden">
          <div className="relative w-full">
            <button
              type="button"
              onClick={() => setShowQuestionNavigation(!showQuestionNavigation)}
              className="quiz-nav-pill-btn app-btn-primary w-full flex items-center justify-center gap-1"
              aria-expanded={showQuestionNavigation}
              aria-haspopup="dialog"
            >
              Question {currentQuestionIndex + 1} of {quizData.questions.length}
              <span className="material-icons text-base align-middle" aria-hidden="true">arrow_drop_down</span>
            </button>
            {showQuestionNavigation && (
              <div className="absolute bottom-full left-0 right-0 mb-2 z-50 w-full">
                <div
                  className="quiz-question-nav-modal p-3 max-h-[min(70dvh,480px)] overflow-y-auto overscroll-contain"
                  style={{
                    background: 'var(--paper)',
                    border: '1px solid var(--line)',
                    boxShadow: '0 12px 40px rgba(11, 11, 10, 0.12)',
                  }}
                  role="dialog"
                  aria-label="Question navigation"
                >
                  {renderQuestionNavModalContent()}
                </div>
              </div>
            )}
          </div>
          <div className="flex w-full gap-2">
            <button
              type="button"
              onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
              disabled={currentQuestionIndex === 0}
              className="quiz-nav-footer-btn app-btn-secondary flex-1"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentQuestionIndex === quizData.questions.length - 1) {
                  setShowReviewPage(true);
                } else {
                  setCurrentQuestionIndex(currentQuestionIndex + 1);
                }
              }}
              className="quiz-nav-footer-btn app-btn-primary flex-1"
            >
              Next
            </button>
          </div>
        </div>

        <div className="hidden sm:flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 relative sm:flex-1 sm:justify-center w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setShowQuestionNavigation(!showQuestionNavigation)}
            className="quiz-nav-pill-btn app-btn-primary w-full sm:w-auto flex items-center justify-center gap-1"
            style={{
              minHeight: 40,
              padding: '0 16px',
              fontSize: 12,
              letterSpacing: '0.04em',
            }}
            aria-expanded={showQuestionNavigation}
            aria-haspopup="dialog"
          >
            Question {currentQuestionIndex + 1} of {quizData.questions.length}
            <span className="material-icons text-base align-middle" aria-hidden="true">arrow_drop_down</span>
          </button>

          {showQuestionNavigation && (
            <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 z-50 w-[min(100vw-24px,380px)]">
              <div
                className="quiz-question-nav-modal p-3 sm:p-4 max-h-[min(82dvh,520px)] overflow-y-auto overscroll-contain"
                style={{
                  background: 'var(--paper)',
                  border: '1px solid var(--line)',
                  boxShadow: '0 12px 40px rgba(11, 11, 10, 0.12)',
                }}
                role="dialog"
                aria-label="Question navigation"
              >
                {renderQuestionNavModalContent()}
              </div>
            </div>
          )}
          
        </div>
        
        <div className="hidden sm:flex items-stretch sm:items-center gap-3 w-full sm:w-auto sm:flex-1 sm:justify-end sm:gap-2">
          <button
            type="button"
            onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
            disabled={currentQuestionIndex === 0}
            className="quiz-nav-footer-btn app-btn-secondary flex-1 sm:flex-initial min-h-[48px] sm:min-h-10 text-[15px] sm:text-[13px] font-semibold sm:font-medium py-3 sm:py-0 px-5 sm:px-[18px]"
            style={{ letterSpacing: '0.04em', touchAction: 'manipulation' }}
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => {
              if (currentQuestionIndex === quizData.questions.length - 1) {
                setShowReviewPage(true);
              } else {
                setCurrentQuestionIndex(currentQuestionIndex + 1);
              }
            }}
            className="quiz-nav-footer-btn app-btn-primary flex-1 sm:flex-initial min-h-[48px] sm:min-h-10 text-[15px] sm:text-[13px] font-semibold sm:font-medium py-3 sm:py-0 px-6 sm:px-5"
            style={{ letterSpacing: '0.04em', touchAction: 'manipulation' }}
          >
            Next
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex w-full flex-shrink-0">
        {quizData.questions.map((_, index) => (
          <div 
            key={index}
            className={`progress-bar-segment ${getProgressSegmentColor(index)}`}
          />
        ))}
      </div>

      {/* Points Animation */}
      {pointsAnimation.show && (
        <PointsAnimation
          pointsAwarded={pointsAnimation.points}
          actionType={pointsAnimation.action}
          onComplete={handlePointsAnimationComplete}
        />
      )}

      {/* Passage expand modal */}
      {passageExpandOpen && currentQuestion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md backdrop-saturate-150"
            aria-label="Close passage preview"
            onClick={() => setPassageExpandOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="passage-expand-title"
            className="app-modal relative flex w-full max-w-3xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.12)]"
          >
            <div
              className="flex flex-shrink-0 items-center justify-between gap-3 border-b px-5 py-4"
              style={{ borderColor: 'var(--line)' }}
            >
              <h2
                id="passage-expand-title"
                className="m-0 text-base"
                style={{ fontFamily: 'var(--font-display), Georgia, serif', fontWeight: 300, color: 'var(--ink)' }}
              >
                Passage
              </h2>
              <button
                type="button"
                onClick={() => setPassageExpandOpen(false)}
                className="app-btn-ghost flex items-center justify-center"
                style={{ width: 40, height: 40, padding: 0, color: 'var(--ink)' }}
                aria-label="Close"
              >
                <span className="material-icons" style={{ fontSize: 24 }}>close</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6">
              {currentQuestion.passageImage && (
                <img
                  src={currentQuestion.passageImage}
                  alt="Passage"
                  className="mb-4 w-full max-w-full rounded border object-contain"
                  style={{ borderColor: 'var(--line)', maxHeight: 'min(70vh, 640px)' }}
                />
              )}
              {(savedPassageHighlightHtml || basePassageHtml) && (
                <div
                  className="quiz-content-text text-base leading-relaxed"
                  style={{ color: 'var(--ink)', fontFamily: 'var(--font-display), Georgia, serif' }}
                  dangerouslySetInnerHTML={{
                    __html: savedPassageHighlightHtml || basePassageHtml,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Image Modal */}
      <ImageModal
        isOpen={imageModal.isOpen}
        imageSrc={imageModal.imageSrc}
        imageAlt={imageModal.imageAlt}
        onClose={handleCloseImageModal}
      />

      {stemFigureModal.open && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-[var(--ink)]/35 backdrop-blur-md"
            aria-label="Close figure preview"
            onClick={() => setStemFigureModal({ open: false, html: '' })}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Question figure"
            className="app-modal relative flex w-full max-w-4xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)] shadow-[0_24px_48px_rgba(11,11,10,0.12)]"
          >
            <div className="flex items-center justify-between gap-3 border-b px-5 py-3" style={{ borderColor: 'var(--line)' }}>
              <h2 className="m-0 text-sm app-eyebrow" style={{ color: 'var(--muted)' }}>Question figure</h2>
              <button
                type="button"
                className="app-btn-ghost"
                style={{ height: 32, padding: '0 12px' }}
                onClick={() => setStemFigureModal({ open: false, html: '' })}
              >
                Close
              </button>
            </div>
            <div
              className="overflow-auto p-5 quiz-content-text quiz-stem-figure-modal flex items-center justify-center"
              dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(stemFigureModal.html) }}
            />
          </div>
        </div>
      )}

      {showMathTools ? (
        <>
          <MathCalculatorModal
            open={calculatorOpen}
            onClose={() => {
              setCalculatorOpen(false);
              try {
                sessionStorage.setItem(`satlog:calc-open:${quizToolSessionKey}`, '0');
              } catch {
                /* ignore */
              }
            }}
            quizSessionKey={quizToolSessionKey}
          />
          <MathReferenceModal
            open={referenceOpen}
            onClose={() => {
              setReferenceOpen(false);
              try {
                sessionStorage.setItem(`satlog:ref-open:${quizToolSessionKey}`, '0');
              } catch {
                /* ignore */
              }
            }}
            quizSessionKey={quizToolSessionKey}
          />
        </>
      ) : null}
    </div>
  );
};

export default QuizPage; 
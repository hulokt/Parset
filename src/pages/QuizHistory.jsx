// Quiz list and results — /history/:quizId deep links, resume in-progress quizzes.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { routes } from '../app/routes';
import addedOrEditedNewQuestionSound from '../assets/audio/addedOrEditedNewQuestion.wav';
import deletedQuestionOrQuizSound from '../assets/audio/deltedQuestionOrQuiz.wav';
import { Button, EmptyState, Skeleton } from '../components/ui/controls';
import { Dialog } from '../components/ui/overlays';
import { useAuth } from '../contexts/AuthContext';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import { useUndo } from '../contexts/UndoContext';
import { questionOutcome, summarizeOutcomes } from '../features/analytics/studyPerformance';
import { usePerformanceRows } from '../features/analytics/usePerformanceRows';
import HistoryList, { modeLabel } from '../features/quiz/results/HistoryList';
import { COACHING_ERROR, requestCoaching } from '../features/quiz/coachingRequests';
import QuizResults from '../features/quiz/results/QuizResults';
import { dateMs, hasStoredAiAnalysis, quizDisplayDate } from '../lib/dataAccess/relationalMappers';
import { MCQ_LETTERS, normalizeMcqChoiceText, resolveMcqCorrectLetter } from '../lib/quiz/mcqAnswerMapping';
import { getQuizDeleteErrorMessage } from '../lib/quizDeleteErrors';
import { putQuizDetailCached } from '../lib/quizDetailCache';
import { clearQuizTerminalAction } from '../lib/quizTerminalAction';
import { evaluateSprCorrect, isSprQuestion } from '../lib/sprAnswerGrading';
import { awardPoints } from '../lib/userPoints';

function normalizeAnswerToLetter(question, answer) {
  if (answer == null || isSprQuestion(question)) return null;
  const value = String(answer).trim();
  if (!value) return null;
  const letter = value.toUpperCase();
  if (MCQ_LETTERS.includes(letter)) return letter;
  const text = normalizeMcqChoiceText(value);
  return MCQ_LETTERS.find((choice, index) => {
    const option = question.answerChoices?.[choice] ?? question.options?.[index];
    return question.answerChoiceIds?.[choice] === value || (option && normalizeMcqChoiceText(option) === text);
  }) ?? null;
}

const QuizHistory = ({
  onResumeQuiz,
  quizManager,
  allQuizzes,
  allQuizzesLoading,
  inProgressQuizzes: inProgressQuizzesRaw,
  completedQuizzes: completedQuizzesRaw,
}) => {
  const navigate = useNavigate();
  const { quizId: routeQuizId } = useParams();
  const { soundEnabled } = useSoundSettings();
  // Initial props and state
  const [editingQuiz, setEditingQuiz] = useState(null);
  const [editingAnswers, setEditingAnswers] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeletingQuiz, setIsDeletingQuiz] = useState(false);
  const [deleteAudio, setDeleteAudio] = useState(null);
  const [saveAudio, setSaveAudio] = useState(null);
  const [aiAnalysisGenerating, setAiAnalysisGenerating] = useState(false);
  const [aiAnalysisError, setAiAnalysisError] = useState(null);
  const [detailError, setDetailError] = useState(false);
  const [resumingQuizId, setResumingQuizId] = useState(null);

  const handleEditQuizRef = useRef(null);
  const editingQuizIdRef = useRef(null);

  // Get location to check for celebration state
  const location = useLocation();
  // /history/22#qv-question-ID and /history/22?question=4 both open that question.
  const jump = location.hash.replace(/^#(qv-question-)?/, '') || new URLSearchParams(location.search).get('question') || null;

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
      completedQuizzesForRoute.find(q => String(q.id) === String(routeQuizId) || String(q.relationalId ?? q.id) === String(routeQuizId)) ||
      optimisticCompletedQuiz ||
      null
    );
  }, [routeQuizId, completedQuizzesForRoute, optimisticCompletedQuiz]);
  const isDetailLoading = Boolean(routeQuizId) && allQuizzesLoading && !selectedQuiz;
  const detailNotFound = Boolean(routeQuizId) && !allQuizzesLoading && !selectedQuiz;

  // Local state for immediate UI updates
  const [localInProgressQuizzes, setLocalInProgressQuizzes] = useState([]);
  const [localCompletedQuizzes, setLocalCompletedQuizzes] = useState([]);
  useEffect(() => {
    setLocalInProgressQuizzes(Array.isArray(inProgressQuizzesRaw) ? inProgressQuizzesRaw : []);
    const completed = Array.isArray(completedQuizzesRaw) ? completedQuizzesRaw : [];
    const needsOptimisticQuiz = optimisticCompletedQuiz &&
      !completed.some(quiz => String(quiz.id) === String(optimisticCompletedQuiz.id));
    setLocalCompletedQuizzes(needsOptimisticQuiz ? [...completed, optimisticCompletedQuiz] : completed);
  }, [completedQuizzesRaw, inProgressQuizzesRaw, optimisticCompletedQuiz]);

  // Get user for points
  const { user } = useAuth();
  const { rows: performanceRows } = usePerformanceRows(user?.id);

  const runJsonAnalysisForQuiz = useCallback(
    async (quiz, { force = false } = {}) => {
      if (!quiz?.id || quiz.isInProgress) return;
      if (!force && hasStoredAiAnalysis(quiz.aiAnalysisJson)) return;
      const isOpen = () => String(editingQuizIdRef.current) === String(quiz.id);
      setAiAnalysisError(null);
      setAiAnalysisGenerating(true);
      try {
        const report = await requestCoaching(quiz, { force, userId: user?.id });
        if (isOpen()) setEditingQuiz(prev => prev && String(prev.id) === String(quiz.id) ? { ...prev, aiAnalysisJson: report } : prev);
      } catch (error) {
        if (isOpen()) setAiAnalysisError(error?.coachingMessage ?? COACHING_ERROR);
      } finally {
        if (isOpen()) setAiAnalysisGenerating(false);
      }
    },
    [user?.id],
  );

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

  const handleEditQuiz = async (quiz) => {
    // Only allow editing completed quizzes, not in-progress ones
    if (quiz.isInProgress) {
      return;
    }

    // Set before any await so useLayoutEffect can see hydration in-flight and avoid re-entrant
    // handleEditQuiz calls when ensureQuizDetail's setData updates selectedQuiz mid-await.
    editingQuizIdRef.current = String(quiz.id);
    setDetailError(false);
    try {
      const hydratedQuiz =
        (typeof quizManager?.ensureQuizDetail === 'function'
          ? await quizManager.ensureQuizDetail(quiz.id)
          : null) || quiz;
      if (String(editingQuizIdRef.current) !== String(quiz.id)) return;
      if (quiz.totalQuestions > 0 && !hydratedQuiz.questions?.length) throw new Error('Quiz question details unavailable');

      setAiAnalysisError(null);
      setAiAnalysisGenerating(false);
      setEditingQuiz(hydratedQuiz);
      setEditingAnswers({});
      // Request coaching when opening a completed quiz without a saved report.
      if (!hydratedQuiz.isInProgress && !hasStoredAiAnalysis(hydratedQuiz.aiAnalysisJson)) {
        void runJsonAnalysisForQuiz(hydratedQuiz);
      }
    } catch (err) {
      if (String(editingQuizIdRef.current) !== String(quiz.id)) return;
      setEditingQuiz(quiz);
      setDetailError(true);
    }
  };

  handleEditQuizRef.current = handleEditQuiz;

  // Open the results editor when the URL names a completed quiz.
  useLayoutEffect(() => {
    if (!routeQuizId) {
      editingQuizIdRef.current = null;
      setEditingQuiz(null);
      setEditingAnswers({});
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

  const handleDeleteQuiz = (quiz) => {
    setDeleteError('');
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
        setDeleteError('This quiz no longer exists. Refresh the page to update your list.');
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
      setDeleteError(error?.message || getQuizDeleteErrorMessage(error));
    } finally {
      setIsDeletingQuiz(false);
    }
  };

  const cancelDeleteQuiz = () => {
    setShowDeleteConfirm(null);
  };

  const getCorrectAnswerLetter = question => {
    const answer = resolveMcqCorrectLetter(question);
    return normalizeAnswerToLetter(question, answer);
  };

  const applyReviewAnswer = question => {
    if (!Object.hasOwn(editingAnswers, question.id)) return question;
    const raw = editingAnswers[question.id];
    const spr = isSprQuestion(question);
    const userAnswer = spr ? raw : normalizeAnswerToLetter(question, raw) ?? raw;
    const correctLetter = spr ? null : getCorrectAnswerLetter(question);
    const gradeable = spr ? question.correctAnswer != null && String(question.correctAnswer).trim() !== '' : Boolean(correctLetter);
    const isCorrect = gradeable && userAnswer != null && String(userAnswer).trim() !== ''
      ? spr ? evaluateSprCorrect(question, userAnswer) : userAnswer === correctLetter
      : null;
    return { ...question, userAnswer, isCorrect };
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
    setSaveError('');

    try {
      const updatedQuestions = editingQuiz.questions.map(applyReviewAnswer);
      // Calculate new statistics
      const { correct: correctCount, total: totalQuestions, score } = summarizeOutcomes(updatedQuestions, questionOutcome);

      // Create updated quiz
      const updatedQuiz = {
        ...editingQuiz,
        questions: updatedQuestions,
        userAnswers: Object.fromEntries(updatedQuestions.filter(q => q.userAnswer != null && String(q.userAnswer).trim()).map(q => [q.id, q.userAnswer])),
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

      if (hasChanges && user?.id) void awardPoints(user.id, 'EDIT_ANSWER').catch(() => {});

      // Keep the updated quiz open. Closing edit mode immediately can cause
      // the UI to rehydrate from stale cached props for a tick.
      setEditingQuiz(prev => prev ? { ...updatedQuiz, aiAnalysisJson: hasChanges ? null : updatedQuiz.aiAnalysisJson } : prev);
      setEditingAnswers({});
      editingQuizIdRef.current = String(updatedQuiz.id);

    } catch (error) {
      setSaveError('Your changes could not be saved. Try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const resume = quiz => {
    setResumingQuizId(String(quiz.id));
    Promise.resolve().then(() => onResumeQuiz(quiz)).catch(() => {}).finally(() => setResumingQuizId(null));
  };

  if (isDetailLoading) return <div className="ps-page" role="status"><span className="ps-sr">Loading your results</span><Skeleton width={240} height={40} /><div style={{ display: 'grid', gap: 20, marginTop: 40 }}><Skeleton height={148} radius={20} /><Skeleton height={320} radius={20} /></div></div>;
  if (detailNotFound) return <div className="ps-page"><EmptyState title="This quiz is not in your history" actions={<Button onClick={() => navigate(routes.history)}>Back to Quiz History</Button>}>It may have been deleted, or the link may be wrong.</EmptyState></div>;

  if (routeQuizId && selectedQuiz && selectedQuiz.questions) {
    const quiz = editingQuiz && String(editingQuiz.id) === String(selectedQuiz.id) ? editingQuiz : selectedQuiz;
    const date = dateMs(quizDisplayDate(quiz));
    const waiting = !editingQuiz && !quiz.questions.length && Number(quiz.totalQuestions) > 0;
    const dirty = quiz.questions.some(question => Object.hasOwn(editingAnswers, question.id)
      && normalizeAnswerToLetter(question, editingAnswers[question.id]) !== normalizeAnswerToLetter(question, question.userAnswer));
    return <QuizResults key={quiz.id} quiz={quiz} questions={quiz.questions.map(applyReviewAnswer)} history={performanceRows} jump={jump}
      date={date > 0 ? new Date(date).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : ''} mode={modeLabel(quiz)}
      coaching={{ report: quiz.aiAnalysisJson, generating: aiAnalysisGenerating || waiting, error: aiAnalysisError, onGenerate: user?.id && !detailError ? () => runJsonAnalysisForQuiz(quiz, { force: Boolean(quiz.aiAnalysisJson) }) : undefined }}
      dirty={dirty} saving={isSaving} saveError={saveError} onSave={handleSaveChanges} onDiscard={() => { setEditingAnswers({}); setSaveError(''); }}
      onAnswer={handleAnswerChange} getCorrectLetter={getCorrectAnswerLetter} loading={waiting && !detailError} detailError={detailError} onReload={() => handleEditQuiz(selectedQuiz)} />;
  }

  return <>
    <HistoryList completed={completedQuizzes} inProgress={inProgressQuizzes.map(quiz => ({ ...quiz, isInProgress: true }))} history={performanceRows} loading={allQuizzesLoading} resumingId={resumingQuizId} onResume={resume} onDelete={handleDeleteQuiz} />
    <Dialog open={Boolean(showDeleteConfirm)} onOpenChange={open => { if (!open && !isDeletingQuiz) cancelDeleteQuiz(); }} width={440} title={showDeleteConfirm?.isInProgress ? 'Delete this unfinished quiz?' : 'Delete this quiz?'}
      footer={<><Button onClick={cancelDeleteQuiz} disabled={isDeletingQuiz}>Cancel</Button><Button variant="danger" busy={isDeletingQuiz} onClick={confirmDeleteQuiz}>Delete quiz</Button></>}>
      <p className="ps-body" style={{ margin: 0 }}>{showDeleteConfirm?.isInProgress ? 'Your saved answers for this attempt will be removed.' : 'The quiz and your recorded answers will be removed from your history and analytics.'}</p>
      {deleteError && <p className="ps-notice ps-notice--error" role="alert">{deleteError}</p>}
    </Dialog>
  </>;
};

export default QuizHistory;

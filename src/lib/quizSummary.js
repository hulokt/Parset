import { questionOutcome, summarizeOutcomes } from '../features/analytics/studyPerformance';
/**
 * Shared quiz row summary fields derived from in-memory quiz runtime state.
 * Used by Save & Exit, Complete, and cache patches so counts stay consistent.
 */

function isAnsweredValue(value) {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim() !== '';
  return true;
}

/**
 * @param {Record<string, unknown>} userAnswers
 * @param {Array<{ id?: string | number; userAnswer?: unknown }>} [questions]
 */
// Count answers from both userAnswers map and per-question userAnswer (legacy shapes).
export function countAnsweredQuestions(userAnswers = {}, questions = []) {
  const ids = new Set();
  if (userAnswers && typeof userAnswers === 'object') {
    for (const [qid, ans] of Object.entries(userAnswers)) {
      if (isAnsweredValue(ans)) ids.add(String(qid));
    }
  }
  for (const q of Array.isArray(questions) ? questions : []) {
    if (q?.id == null) continue;
    if (isAnsweredValue(q.userAnswer)) ids.add(String(q.id));
  }
  return ids.size;
}

/**
 * Merge `userAnswers` onto question objects before persistence.
 * @param {Array<Record<string, unknown>>} questions
 * @param {Record<string, unknown>} userAnswers
 */
export function mergeUserAnswersOntoQuestions(questions, userAnswers = {}) {
  const answers = userAnswers && typeof userAnswers === 'object' ? userAnswers : {};
  return (Array.isArray(questions) ? questions : []).map((q) => {
    const id = q?.id != null ? String(q.id) : null;
    const fromMap = id != null ? answers[id] : undefined;
    const userAnswer = fromMap !== undefined ? fromMap : q?.userAnswer ?? null;
    return { ...q, userAnswer };
  });
}

/**
 * @param {Record<string, unknown>} quizState
 * @param {{ elapsedSeconds?: number }} [opts]
 */
export function buildQuizSummaryFromRuntimeState(quizState, opts = {}) {
  const questions = mergeUserAnswersOntoQuestions(
    quizState?.questions,
    quizState?.userAnswers,
  );
  const totalQuestions =
    typeof quizState?.totalQuestions === 'number' && quizState.totalQuestions > 0
      ? quizState.totalQuestions
      : questions.length;
  const answeredCount = countAnsweredQuestions(quizState?.userAnswers, questions);
  const outcomes = summarizeOutcomes(questions, questionOutcome);
  const correctCount = outcomes.correct;
  const elapsed =
    opts.elapsedSeconds != null
      ? Math.max(0, Math.round(Number(opts.elapsedSeconds)))
      : Number.isFinite(Number(quizState?.timeSpent))
        ? Math.round(Number(quizState.timeSpent))
        : 0;
  const now = new Date().toISOString();

  return {
    ...quizState,
    questions,
    totalQuestions,
    answeredCount,
    correctAnswers: correctCount,
    timeSpent: elapsed,
    lastUpdated: now,
    score:
      quizState?.status === 'completed' && questions.length === totalQuestions && totalQuestions > 0
        ? outcomes.score
        : quizState?.score ?? null,
  };
}

/**
 * Lightweight list-row patch for caches (no full question hydration).
 * @param {Record<string, unknown>} quiz
 */
export function toQuizListSummaryPatch(quiz) {
  const totalQuestions =
    typeof quiz?.totalQuestions === 'number'
      ? quiz.totalQuestions
      : Array.isArray(quiz?.questions)
        ? quiz.questions.length
        : null;
  const answeredCount =
    typeof quiz?.answeredCount === 'number'
      ? quiz.answeredCount
      : countAnsweredQuestions(quiz?.userAnswers, quiz?.questions);
  return {
    legacy_quiz_id: quiz?.id != null ? String(quiz.id) : null,
    quiz_number: quiz?.quizNumber ?? null,
    status:
      quiz?.status === 'in_progress'
        ? 'in_progress'
        : quiz?.status === 'completed'
          ? 'completed'
          : quiz?.status === 'planned'
            ? 'planned'
            : quiz?.status ?? null,
    total_questions: totalQuestions,
    answered_count: answeredCount,
    correct_count: quiz?.correctAnswers ?? null,
    score: quiz?.score ?? null,
    time_spent_seconds: quiz?.timeSpent ?? null,
    last_saved_at: quiz?.lastUpdated ?? null,
    updated_at: quiz?.lastUpdated ?? null,
    planned_for: quiz?.plannedDate ?? null,
    started_at: quiz?.startTime ?? null,
    completed_at: quiz?.endTime ?? null,
  };
}

// Load quiz + question snapshots for resume/start; hydrates from DB when list row is slim.
/**
 * Load a quiz with question snapshots for resume/start flows.
 * @param {import('../features/quiz/QuizManager').QuizManager | null} quizManager
 * @param {string | number} quizId
 * @param {{ force?: boolean, quizNumber?: number }} [opts]
 */
export async function loadQuizDetailForStart(quizManager, quizId, opts = {}) {
  if (!quizManager || quizId == null || quizId === '') {
    return { ok: false, record: null, reason: 'missing_quiz_manager' };
  }

  let record =
    quizManager.findQuizById(quizId) ||
    (opts.quizNumber != null ? quizManager.findQuizByNumber(opts.quizNumber) : null);

  // List rows often omit embedded questions; fetch full detail before starting.
  const needsHydration =
    !record ||
    !Array.isArray(record.questions) ||
    record.questions.length === 0 ||
    Boolean(opts.force);

  if (needsHydration && typeof quizManager.ensureQuizDetail === 'function') {
    record = await quizManager.ensureQuizDetail(quizId, { force: Boolean(opts.force) });
  }

  const questionCount = Array.isArray(record?.questions) ? record.questions.length : 0;
  const totalQuestions = Number(record?.totalQuestions) || questionCount;

  if (!record || totalQuestions === 0 || questionCount === 0) {
    return { ok: false, record, reason: 'missing_questions' };
  }

  return { ok: true, record, reason: null };
}

export const QUIZ_MISSING_QUESTIONS_MESSAGE =
  'This scheduled quiz is missing its questions. Please delete it and schedule again from the Question Bank.';

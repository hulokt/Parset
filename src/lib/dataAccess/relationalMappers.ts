// Map relational quiz rows + snapshots back to the legacy in-memory quiz shape the UI expects.
export const NO_DATE_LABEL = 'No date'

/** True when quiz row/detail already has persisted AI coaching JSON. */
export function hasStoredAiAnalysis(value: unknown): boolean {
  if (value == null) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (typeof value === 'object') return Object.keys(value as object).length > 0
  return false
}

export function validIsoOrNull(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function normalizeQuizDate(...values: unknown[]): string {
  for (const value of values) {
    const iso = validIsoOrNull(value)
    if (iso) return iso
  }
  return NO_DATE_LABEL
}

export function quizDisplayDate(quiz: any): string {
  if (!quiz) return NO_DATE_LABEL
  if (quiz.status === 'completed') {
    return normalizeQuizDate(
      quiz.endTime,
      quiz.completed_at,
      quiz.lastUpdated,
      quiz.last_saved_at,
      quiz.updated_at,
      quiz.createdAt,
      quiz.created_at
    )
  }
  return normalizeQuizDate(
    quiz.plannedDate,
    quiz.planned_for,
    quiz.startTime,
    quiz.started_at,
    quiz.lastUpdated,
    quiz.last_saved_at,
    quiz.updated_at,
    quiz.createdAt,
    quiz.created_at
  )
}

export function dateMs(value: unknown): number {
  const iso = validIsoOrNull(value)
  return iso ? new Date(iso).getTime() : 0
}

export function answerChoicesText(answerChoices: any): string {
  if (!answerChoices) return ''
  if (Array.isArray(answerChoices)) return answerChoices.filter(Boolean).join(' ')
  if (typeof answerChoices === 'object') {
    return Object.values(answerChoices).filter(Boolean).join(' ')
  }
  return String(answerChoices)
}

export function normalizeQuestionForSearch(question: any) {
  const answerChoices = question?.answerChoices ?? question?.answerchoices ?? {}
  return {
    ...question,
    id: question?.id,
    section: question?.section ?? '',
    domain: question?.domain ?? '',
    questionType: question?.questionType ?? question?.questiontype ?? '',
    questionText: question?.questionText ?? question?.questiontext ?? '',
    passageText: question?.passageText ?? question?.passagetext ?? '',
    answerChoices,
    answerChoicesText: answerChoicesText(answerChoices),
    correctAnswer: question?.correctAnswer ?? question?.correctanswer ?? '',
    difficulty: question?.difficulty ?? '',
    explanation: question?.explanation ?? '',
    questionBankItemId: String(
      question?.questionBankItemId ?? question?.question_bank_item_id ?? ''
    ).trim(),
  }
}

export function restoreQuestionReviewState(question: any, response: any, checkedIds: Set<string>, showExplanation: Record<string, boolean>) {
  const selectedAnswer = response?.user_answer ?? question?.userAnswer ?? null
  // Checked state can live on the response, metadata.checkedQuestions, or the question snapshot.
  const isChecked =
    checkedIds.has(String(question?.id)) ||
    Boolean(question?.hasCheckedAnswer) ||
    response?.is_correct !== undefined && response?.is_correct !== null
  const explanationShown = Boolean(showExplanation?.[question?.id] ?? question?.showExplanation ?? isChecked)
  return {
    ...question,
    userAnswer: selectedAnswer,
    answeredAt: response?.answered_at ?? question?.answeredAt ?? null,
    timeSpent: response?.time_spent_seconds ?? question?.timeSpent ?? question?.time_spent_seconds ?? null,
    isCorrect: typeof response?.is_correct === 'boolean' ? response.is_correct : question?.isCorrect ?? null,
    hasCheckedAnswer: isChecked,
    showExplanation: explanationShown,
    answerLocked: isChecked,
  }
}

export function mapRelationalQuizToLegacy(row: any, questions: any[] = []) {
  const status = row?.status === 'in_progress' ? 'in_progress' : row?.status
  const completedDate = normalizeQuizDate(row?.completed_at, row?.last_saved_at, row?.updated_at, row?.created_at)
  const activeDate = normalizeQuizDate(row?.planned_for, row?.started_at, row?.last_saved_at, row?.updated_at, row?.created_at)
  const displayDate = status === 'completed' ? completedDate : activeDate
  const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {}
  const checkedIds = new Set(
    (metadata.checkedQuestions ?? [])
      .map((id: unknown) => (id != null && typeof id !== 'object' ? String(id) : ''))
      .filter(Boolean),
  )
  const showExplanation = metadata.showExplanation ?? {}
  const restoredQuestions = questions.map((question) => {
    const isChecked =
      checkedIds.has(String(question?.id)) ||
      Boolean(question?.hasCheckedAnswer) ||
      question?.isCorrect !== undefined && question?.isCorrect !== null
    return {
      ...question,
      hasCheckedAnswer: isChecked,
      showExplanation: Boolean(showExplanation?.[question?.id] ?? question?.showExplanation ?? isChecked),
      answerLocked: Boolean(question?.answerLocked ?? isChecked),
    }
  })
  const userAnswers: Record<string, any> = {}
  for (const question of restoredQuestions) {
    if (question?.userAnswer !== undefined && question.userAnswer !== null) {
      userAnswers[question.id] = question.userAnswer
    }
  }
  return {
    id: row?.legacy_quiz_id ?? row?.id,
    /** Matches `quizzes.legacy_quiz_id` when set; used for Edge Functions keyed by legacy id. */
    legacyQuizId: row?.legacy_quiz_id ?? null,
    legacy_quiz_id: row?.legacy_quiz_id ?? null,
    relationalId: row?.id,
    quizNumber: row?.quiz_number,
    status,
    plannedDate: normalizeQuizDate(row?.planned_for, row?.created_at),
    startTime: normalizeQuizDate(row?.started_at, row?.created_at),
    endTime: status === 'completed' ? completedDate : null,
    lastUpdated: normalizeQuizDate(row?.last_saved_at, row?.updated_at, row?.created_at),
    createdAt: normalizeQuizDate(row?.created_at),
    date: displayDate,
    score: row?.score,
    totalQuestions: row?.total_questions ?? restoredQuestions.length,
    answeredCount:
      typeof row?.answered_count === 'number'
        ? row.answered_count
        : typeof metadata.answered_count === 'number'
          ? metadata.answered_count
          : Object.keys(metadata.userAnswers ?? userAnswers).length,
    correctAnswers: row?.correct_count ?? restoredQuestions.filter((q) => q?.isCorrect === true).length,
    timeSpent: row?.time_spent_seconds ?? 0,
    questions: restoredQuestions,
    userAnswers: metadata.userAnswers ?? userAnswers,
    currentQuestionIndex: metadata.currentQuestionIndex ?? 0,
    flaggedQuestions: metadata.flaggedQuestions ?? [],
    eliminatedOptions: metadata.eliminatedOptions ?? {},
    eliminationMode: metadata.eliminationMode ?? false,
    checkedQuestions: metadata.checkedQuestions ?? questions.filter((q) => q?.hasCheckedAnswer).map((q) => q.id),
    showExplanation:
      metadata.showExplanation ??
      questions.reduce((acc: Record<string, boolean>, q) => {
        if (q?.showExplanation) acc[q.id] = true
        return acc
      }, {}),
    categories: metadata.categories ?? {},
    quizTitle: metadata.quiz_title ?? null,
    quizType: metadata.quiz_type ?? null,
    quizMode: metadata.quiz_mode === 'testing' ? 'testing' : 'practice',
    timerType: metadata.timer_type === 'countdown' ? 'countdown' : 'stopwatch',
    durationMinutes:
      metadata.duration_minutes != null && Number.isFinite(Number(metadata.duration_minutes))
        ? Math.round(Number(metadata.duration_minutes))
        : null,
    startedFrom: metadata.started_from ?? null,
    timeLimitSeconds: metadata.time_limit_seconds ?? null,
    questionSourceProfile: metadata.question_source_profile ?? null,
    aiAnalysisJson: row?.ai_analysis_json ?? null,
  }
}


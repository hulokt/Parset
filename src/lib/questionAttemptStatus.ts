// Official practice status labels — New/Correct/Corrected/Wrong/Mixed from attempt history.
import { isCatalogAnalyticsSource } from './questionSourceUtils'

/** User-facing practice status for official Question Bank questions. */
export type OfficialPracticeStatus = 'New' | 'Correct' | 'Corrected' | 'Wrong' | 'Mixed'

export type AttemptCounts = {
  correctCount: number
  incorrectCount: number
}

export type LatestAttempt = {
  questionId: string
  isCorrect: boolean
  answeredAt: string
  userAnswer?: string | null
  correctAnswer?: string | null
}

const RESPONSE_COLUMNS = 'question_id, question_source, is_correct, answered_at, user_answer, correct_answer, quiz_id'

function answerTs(raw: unknown): number {
  const ts = new Date(String(raw ?? 0)).getTime()
  return Number.isFinite(ts) && ts > 0 ? ts : 0
}

/**
 * Latest graded official-practice attempt per question (catalog source, quiz required).
 */
export function buildLatestOfficialAttemptsByQuestion(
  responses: Array<Record<string, unknown>>,
): Map<string, LatestAttempt> {
  const latest = new Map<string, LatestAttempt>()
  for (const row of responses ?? []) {
    const qid = row?.question_id != null ? String(row.question_id) : ''
    if (!qid || row?.quiz_id == null) continue
    const src = String(row?.question_source ?? '')
    if (!isCatalogAnalyticsSource(src, null)) continue
    if (typeof row?.is_correct !== 'boolean') continue

    const answeredAt =
      row.answered_at != null
        ? String(row.answered_at)
        : row.answeredAt != null
          ? String(row.answeredAt)
          : ''
    const ts = answerTs(answeredAt)
    const prev = latest.get(qid)
    if (prev && answerTs(prev.answeredAt) >= ts) continue

    latest.set(qid, {
      questionId: qid,
      isCorrect: Boolean(row.is_correct),
      answeredAt,
      userAnswer: row.user_answer != null ? String(row.user_answer) : null,
      correctAnswer: row.correct_answer != null ? String(row.correct_answer) : null,
    })
  }
  return latest
}

/**
 * Status from latest attempt + attempt history counts.
 *
 * - New: no attempts
 * - Correct: latest correct, never wrong before
 * - Corrected: latest correct, had at least one wrong attempt before
 * - Wrong: latest wrong, never had a correct attempt
 * - Mixed: latest wrong, but had at least one correct attempt before
 */
export function deriveOfficialPracticeStatus(
  counts: AttemptCounts | null | undefined,
  latest: LatestAttempt | null | undefined,
): OfficialPracticeStatus {
  const correctCount = Number(counts?.correctCount) || 0
  const incorrectCount = Number(counts?.incorrectCount) || 0
  const total = correctCount + incorrectCount

  if (!latest && total === 0) return 'New'

  const latestCorrect = latest?.isCorrect === true
  const latestWrong = latest?.isCorrect === false

  if (latestCorrect) {
    return incorrectCount > 0 ? 'Corrected' : 'Correct'
  }

  if (latestWrong) {
    return correctCount > 0 ? 'Mixed' : 'Wrong'
  }

  if (correctCount > 0 && incorrectCount === 0) return 'Correct'
  if (incorrectCount > 0 && correctCount === 0) return 'Wrong'
  if (correctCount > 0 && incorrectCount > 0) return 'Mixed'
  return 'New'
}

/** Default Review Mistakes queue — only unresolved wrong (latest attempt incorrect). */
export function isUnresolvedOfficialMiss(
  counts: AttemptCounts | null | undefined,
  latest: LatestAttempt | null | undefined,
): boolean {
  return deriveOfficialPracticeStatus(counts, latest) === 'Wrong' || deriveOfficialPracticeStatus(counts, latest) === 'Mixed'
}

/** Question Bank filter values used by QuestionSelector. */
export type QuestionBankFilterStatus = 'not-attempted' | 'correct' | 'incorrect' | 'mixed'

export function officialStatusToBankFilter(
  status: OfficialPracticeStatus,
): QuestionBankFilterStatus {
  switch (status) {
    case 'New':
      return 'not-attempted'
    case 'Correct':
    case 'Corrected':
      return 'correct'
    case 'Wrong':
      return 'incorrect'
    case 'Mixed':
      return 'mixed'
    default:
      return 'not-attempted'
  }
}

export function deriveBankFilterStatus(
  counts: AttemptCounts | null | undefined,
  latest: LatestAttempt | null | undefined,
): QuestionBankFilterStatus {
  return officialStatusToBankFilter(deriveOfficialPracticeStatus(counts, latest))
}

export { RESPONSE_COLUMNS as OFFICIAL_PRACTICE_RESPONSE_COLUMNS }

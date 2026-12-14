// Per-question correct/incorrect totals for Question Bank status chips (invalidates with quiz responses).
import { getQuizResponsesRevision } from '../hooks/useRelationalData'

export type QuestionBankSummaryRow = {
  correctCount: number
  incorrectCount: number
  lastAnsweredAt: string | null
}

type SummaryCache = {
  userId: string
  revision: number
  data: Record<string, QuestionBankSummaryRow>
}

let summaryCache: SummaryCache | null = null

export function getQuestionBankSummaryCache(
  userId: string,
): Record<string, QuestionBankSummaryRow> | null {
  if (!summaryCache || summaryCache.userId !== userId) return null
  if (summaryCache.revision !== getQuizResponsesRevision(userId)) return null
  return summaryCache.data
}

export function setQuestionBankSummaryCache(
  userId: string,
  data: Record<string, QuestionBankSummaryRow>,
): void {
  summaryCache = {
    userId,
    revision: getQuizResponsesRevision(userId),
    data,
  }
}

export function clearQuestionBankSummaryCache(): void {
  summaryCache = null
}

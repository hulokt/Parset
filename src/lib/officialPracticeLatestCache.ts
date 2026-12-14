// Session cache for catalog quiz responses — latest attempt + cumulative counts per question.
import { supabase } from './supabaseClient'
import { getQuizResponsesRevision } from '../hooks/useRelationalData'
import { isLegacyOrphanResponse } from './quizResponseFilters'
import {
  buildLatestOfficialAttemptsByQuestion,
  OFFICIAL_PRACTICE_RESPONSE_COLUMNS,
  type LatestAttempt,
} from './questionAttemptStatus'
import {
  setQuestionBankSummaryCache,
  type QuestionBankSummaryRow,
} from './questionBankSummaryCache'

type CacheEntry = {
  userId: string
  revision: number
  byQuestionId: Map<string, LatestAttempt>
  summaryByQuestionId: Record<string, QuestionBankSummaryRow>
}

let cache: CacheEntry | null = null
let inFlight: Promise<OfficialPracticeData> | null = null

export type OfficialPracticeData = {
  latestAttempts: Map<string, LatestAttempt>
  summary: Record<string, QuestionBankSummaryRow>
}

export function clearOfficialPracticeLatestCache(): void {
  cache = null
  inFlight = null
}

export function getOfficialPracticeLatestCache(
  userId: string,
): Map<string, LatestAttempt> | null {
  if (!cache || cache.userId !== userId) return null
  if (cache.revision !== getQuizResponsesRevision(userId)) return null
  return cache.byQuestionId
}

export function getOfficialPracticeSummaryCache(
  userId: string,
): Record<string, QuestionBankSummaryRow> | null {
  if (!cache || cache.userId !== userId) return null
  if (cache.revision !== getQuizResponsesRevision(userId)) return null
  return cache.summaryByQuestionId
}

function buildSummaryFromResponses(
  responses: Array<Record<string, unknown>>,
): Record<string, QuestionBankSummaryRow> {
  const summary: Record<string, QuestionBankSummaryRow> = {}
  for (const row of responses ?? []) {
    if (isLegacyOrphanResponse(row as Record<string, unknown>)) continue
    const qid = row?.question_id != null ? String(row.question_id) : ''
    if (!qid || row?.quiz_id == null) continue
    if (typeof row?.is_correct !== 'boolean') continue
    const answeredAt =
      row.answered_at != null
        ? String(row.answered_at)
        : row.answeredAt != null
          ? String(row.answeredAt)
          : null
    const prev = summary[qid] ?? { correctCount: 0, incorrectCount: 0, lastAnsweredAt: null }
    if (row.is_correct) prev.correctCount += 1
    else prev.incorrectCount += 1
    if (answeredAt) {
      const prevTs = prev.lastAnsweredAt ? new Date(prev.lastAnsweredAt).getTime() : 0
      const nextTs = new Date(answeredAt).getTime()
      if (nextTs >= prevTs) prev.lastAnsweredAt = answeredAt
    }
    summary[qid] = prev
  }
  return summary
}

/** Merge freshly written catalog quiz responses into the session cache (avoids full refetch after one quiz). */
export function mergeOfficialPracticeRows(
  userId: string,
  newRows: Array<Record<string, unknown>>,
  revision: number,
): void {
  const catalogRows = (newRows ?? []).filter(
    (r) => r?.quiz_id != null && String(r?.question_source ?? '') === 'catalog',
  )
  if (!catalogRows.length) return

  const latest = new Map(cache?.userId === userId ? cache.byQuestionId : [])
  for (const row of catalogRows) {
    const qid = row?.question_id != null ? String(row.question_id) : ''
    if (!qid || typeof row?.is_correct !== 'boolean') continue
    const answeredAt = row.answered_at != null ? String(row.answered_at) : ''
    const prev = latest.get(qid)
    if (prev && new Date(prev.answeredAt).getTime() >= new Date(answeredAt).getTime()) continue
    latest.set(qid, {
      questionId: qid,
      isCorrect: Boolean(row.is_correct),
      answeredAt,
      userAnswer: row.user_answer != null ? String(row.user_answer) : null,
      correctAnswer: row.correct_answer != null ? String(row.correct_answer) : null,
    })
  }

  const summary: Record<string, QuestionBankSummaryRow> =
    cache?.userId === userId ? { ...cache.summaryByQuestionId } : {}
  for (const row of catalogRows) {
    const qid = row?.question_id != null ? String(row.question_id) : ''
    if (!qid || typeof row?.is_correct !== 'boolean') continue
    const answeredAt = row.answered_at != null ? String(row.answered_at) : null
    const prev = summary[qid] ?? { correctCount: 0, incorrectCount: 0, lastAnsweredAt: null }
    if (row.is_correct) prev.correctCount += 1
    else prev.incorrectCount += 1
    if (answeredAt) {
      const prevTs = prev.lastAnsweredAt ? new Date(prev.lastAnsweredAt).getTime() : 0
      const nextTs = new Date(answeredAt).getTime()
      if (nextTs >= prevTs) prev.lastAnsweredAt = answeredAt
    }
    summary[qid] = prev
  }

  cache = { userId, revision, byQuestionId: latest, summaryByQuestionId: summary }
  setQuestionBankSummaryCache(userId, summary)
}

export async function loadOfficialPracticeLatestAttempts(
  userId: string,
  opts?: { force?: boolean },
): Promise<Map<string, LatestAttempt>> {
  const data = await loadOfficialPracticeData(userId, opts)
  return data.latestAttempts
}

/** Single network fetch for latest attempt status + cumulative counts (replaces summary RPC). */
export async function loadOfficialPracticeData(
  userId: string,
  opts?: { force?: boolean },
): Promise<OfficialPracticeData> {
  const force = Boolean(opts?.force)
  const revision = getQuizResponsesRevision(userId)

  if (!force) {
    // Same revision = no new quiz responses since last fetch.
    if (cache && cache.userId === userId && cache.revision === revision) {
      return {
        latestAttempts: cache.byQuestionId,
        summary: cache.summaryByQuestionId,
      }
    }
    if (inFlight) return inFlight
  }

  inFlight = (async () => {
    const { data: rows, error } = await supabase
      .from('quiz_responses')
      .select(OFFICIAL_PRACTICE_RESPONSE_COLUMNS)
      .eq('user_id', userId)
      .eq('question_source', 'catalog')
      .not('quiz_id', 'is', null)
      .order('answered_at', { ascending: false })

    if (error) throw error

    const list = rows ?? []
    const byQuestionId = buildLatestOfficialAttemptsByQuestion(list)
    const summaryByQuestionId = buildSummaryFromResponses(list)
    cache = { userId, revision: getQuizResponsesRevision(userId), byQuestionId, summaryByQuestionId }
    return { latestAttempts: byQuestionId, summary: summaryByQuestionId }
  })()

  try {
    return await inFlight
  } finally {
    inFlight = null
  }
}

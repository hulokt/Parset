// @ts-nocheck
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { getCatalogSharedPreviews } from './useCatalogGlobal'
import { getUserQuestionsSharedPreviews } from './useUserQuestions'
import { getQuestionBankSummaryCache } from '../lib/questionBankSummaryCache'
import {
  clearReviewMistakesCaches,
  getReviewMistakesListCache,
  getWrongResponsesCache,
  setReviewMistakesListCache,
  setWrongResponsesCache,
  type ReviewMistakeRow,
} from '../lib/reviewMistakesCache'
import { getQuizResponsesRevision } from './useRelationalData'

export type { ReviewMistakeRow }

const WRONG_RESPONSE_COLUMNS =
  'question_id, question_source, user_answer, correct_answer, is_correct, answered_at, quiz_id'

const USER_PREVIEW_COLUMNS =
  'id, origin, section, domain, questiontype, difficulty, preview_text, hidden'

const CATALOG_PREVIEW_COLUMNS =
  'id, section, domain, questiontype, difficulty, preview_text, explanation_video_url'

function mapUserPreview(row: Record<string, unknown>): ReviewMistakeRow | null {
  const id = row?.id != null ? String(row.id) : ''
  if (!id) return null
  return {
    id,
    origin: 'user',
    section: String(row.section ?? ''),
    domain: String(row.domain ?? ''),
    questionType: String(row.questiontype ?? row.questionType ?? ''),
    difficulty: String(row.difficulty ?? 'Medium'),
    previewText: String(row.preview_text ?? row.previewText ?? ''),
    lastWrongAt: '',
    userAnswer: null,
    correctAnswer: null,
    status: 'Wrong',
    explanationVideoUrl: null,
    hidden: Boolean(row.hidden),
  }
}

function mapCatalogPreview(row: Record<string, unknown>): ReviewMistakeRow | null {
  const id = row?.id != null ? String(row.id) : ''
  if (!id) return null
  const video = row.explanation_video_url ?? row.explanationVideoUrl
  return {
    id,
    origin: 'catalog',
    section: String(row.section ?? ''),
    domain: String(row.domain ?? ''),
    questionType: String(row.questiontype ?? row.questionType ?? ''),
    difficulty: String(row.difficulty ?? 'Medium'),
    previewText: String(row.preview_text ?? row.previewText ?? ''),
    lastWrongAt: '',
    userAnswer: null,
    correctAnswer: null,
    status: 'Wrong',
    explanationVideoUrl: video != null && String(video).trim() ? String(video).trim() : null,
    hidden: false,
  }
}

function mapUserFromShared(q: {
  id: string
  section?: string
  domain?: string
  questionType?: string
  difficulty?: string
  previewText?: string
  hidden?: boolean
}): ReviewMistakeRow {
  return {
    id: String(q.id),
    origin: 'user',
    section: String(q.section ?? ''),
    domain: String(q.domain ?? ''),
    questionType: String(q.questionType ?? ''),
    difficulty: String(q.difficulty ?? 'Medium'),
    previewText: String(q.previewText ?? ''),
    lastWrongAt: '',
    userAnswer: null,
    correctAnswer: null,
    status: 'Wrong',
    explanationVideoUrl: null,
    hidden: Boolean(q.hidden),
  }
}

function mapCatalogFromShared(q: {
  id: string
  section?: string
  domain?: string
  questionType?: string
  difficulty?: string
  previewText?: string
  explanationVideoUrl?: string | null
}): ReviewMistakeRow {
  const video = q.explanationVideoUrl
  return {
    id: String(q.id),
    origin: 'catalog',
    section: String(q.section ?? ''),
    domain: String(q.domain ?? ''),
    questionType: String(q.questionType ?? ''),
    difficulty: String(q.difficulty ?? 'Medium'),
    previewText: String(q.previewText ?? ''),
    lastWrongAt: '',
    userAnswer: null,
    correctAnswer: null,
    status: 'Wrong',
    explanationVideoUrl: video != null && String(video).trim() ? String(video).trim() : null,
    hidden: false,
  }
}

type HookResult = {
  data: ReviewMistakeRow[] | null
  loading: boolean
  error: string | null
  refreshData: () => Promise<void>
}

export function useReviewMistakes(options?: { enabled?: boolean }): HookResult {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const [data, setData] = useState<ReviewMistakeRow[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadInFlightRef = useRef(false)

  const load = useCallback(
    async (opts?: { force?: boolean }) => {
      if (!userId || loadInFlightRef.current) return
      const force = Boolean(opts?.force)
      const revision = getQuizResponsesRevision(userId)

      if (force) {
        clearReviewMistakesCaches()
      } else {
        const listCached = getReviewMistakesListCache(userId)
        if (listCached) {
          setData(listCached)
          setLoading(false)
          setError(null)
          return
        }
      }

      loadInFlightRef.current = true
      setLoading(true)
      setError(null)

      try {
        let latestByQuestion = !force ? getWrongResponsesCache(userId) : null

        if (!latestByQuestion) {
          const { data: wrongRows, error: wrongErr } = await supabase
            .from('quiz_responses')
            .select(WRONG_RESPONSE_COLUMNS)
            .eq('user_id', userId)
            .eq('is_correct', false)
            .not('quiz_id', 'is', null)
            .order('answered_at', { ascending: false })

          if (wrongErr) {
            setError(wrongErr.message)
            setData([])
            setReviewMistakesListCache(userId, [])
            setLoading(false)
            return
          }

          latestByQuestion = new Map()
          for (const row of wrongRows ?? []) {
            const qid = row?.question_id != null ? String(row.question_id) : ''
            if (!qid || latestByQuestion.has(qid)) continue
            latestByQuestion.set(qid, {
              questionSource: String(row.question_source ?? ''),
              userAnswer: row.user_answer != null ? String(row.user_answer) : null,
              correctAnswer: row.correct_answer != null ? String(row.correct_answer) : null,
              answeredAt:
                row.answered_at != null ? String(row.answered_at) : new Date().toISOString(),
            })
          }
          setWrongResponsesCache(userId, latestByQuestion)
        }

        const questionIds = [...latestByQuestion.keys()]
        if (questionIds.length === 0) {
          setData([])
          setReviewMistakesListCache(userId, [])
          setLoading(false)
          return
        }

        const catalogIds: string[] = []
        const userIds: string[] = []
        for (const [qid, meta] of latestByQuestion.entries()) {
          const src = meta.questionSource.toLowerCase()
          if (src === 'catalog') catalogIds.push(qid)
          else userIds.push(qid)
        }

        const previewById = new Map<string, ReviewMistakeRow>()
        const catalogShared = getCatalogSharedPreviews()
        const userShared = getUserQuestionsSharedPreviews()

        if (catalogShared?.length) {
          const catalogById = new Map(catalogShared.map((q) => [String(q.id), q]))
          for (const id of catalogIds) {
            const row = catalogById.get(id)
            if (row) previewById.set(id, mapCatalogFromShared(row))
          }
        }
        if (userShared?.length) {
          const userById = new Map(userShared.map((q) => [String(q.id), q]))
          for (const id of userIds) {
            const row = userById.get(id)
            if (row) previewById.set(id, mapUserFromShared(row))
          }
        }

        const missingCatalogIds = catalogIds.filter((id) => !previewById.has(id))
        const missingUserIds = userIds.filter((id) => !previewById.has(id))

        const chunkSize = 120
        for (let i = 0; i < missingUserIds.length; i += chunkSize) {
          const chunk = missingUserIds.slice(i, i + chunkSize)
          const { data: rows } = await supabase
            .from('user_questions')
            .select(USER_PREVIEW_COLUMNS)
            .in('id', chunk)
          for (const row of rows ?? []) {
            const mapped = mapUserPreview(row as Record<string, unknown>)
            if (mapped) previewById.set(mapped.id, mapped)
          }
        }

        for (let i = 0; i < missingCatalogIds.length; i += chunkSize) {
          const chunk = missingCatalogIds.slice(i, i + chunkSize)
          const { data: rows } = await supabase
            .from('catalog_questions')
            .select(CATALOG_PREVIEW_COLUMNS)
            .in('id', chunk)
          for (const row of rows ?? []) {
            const mapped = mapCatalogPreview(row as Record<string, unknown>)
            if (mapped) previewById.set(mapped.id, mapped)
          }
        }

        let summaryById = getQuestionBankSummaryCache(userId)
        if (!summaryById) {
          const { data: summaryRows } = await supabase.rpc('question_bank_completed_answer_summary')
          summaryById = {}
          for (const r of summaryRows ?? []) {
            const qid = r?.question_id != null ? String(r.question_id) : ''
            if (!qid) continue
            summaryById[qid] = {
              correctCount: Number(r.correct_count) || 0,
              incorrectCount: Number(r.incorrect_count) || 0,
            }
          }
        }

        const merged: ReviewMistakeRow[] = []
        for (const [qid, attempt] of latestByQuestion.entries()) {
          const previewBase = previewById.get(qid)
          if (!previewBase) continue

          const preview: ReviewMistakeRow = {
            ...previewBase,
            lastWrongAt: attempt.answeredAt,
            userAnswer: attempt.userAnswer,
            correctAnswer: attempt.correctAnswer,
          }

          const summary = summaryById[qid]
          preview.status =
            summary && summary.correctCount > 0 && summary.incorrectCount > 0
              ? 'Needs Review'
              : 'Wrong'

          if (!preview.hidden) merged.push(preview)
        }

        merged.sort((a, b) => new Date(b.lastWrongAt).getTime() - new Date(a.lastWrongAt).getTime())

        setData(merged)
        setReviewMistakesListCache(userId, merged)
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load mistakes')
        setData([])
      } finally {
        loadInFlightRef.current = false
        setLoading(false)
      }
    },
    [userId],
  )

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    if (!userId) {
      setData(null)
      setLoading(false)
      return
    }

    const cached = getReviewMistakesListCache(userId)
    if (cached) {
      setData(cached)
      setLoading(false)
      setError(null)
      return
    }

    void load({ force: false })
  }, [enabled, userId, load])

  return {
    data,
    loading,
    error,
    refreshData: async () => {
      await load({ force: true })
    },
  }
}

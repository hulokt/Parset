// User-authored questions — preview list in memory, full rows on demand, shared with Review Mistakes.
import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { dbLogStart, dbLogSuccess, dbLogError } from '../lib/dbLogger'
import { useAuth } from '../contexts/AuthContext'
import { isQuestionImageStoragePath, questionImageBucket, uploadQuestionImage } from '../lib/questionImageStorage'
import {
  clearQuestionDataCachesOnLogout,
  deleteQuestionDetailCached,
  putQuestionDetailCached,
  setPreviewCacheUser,
} from '../lib/questionDataCache'
import { clearStudy } from '../features/study/studyStore'
import { clearPerformanceRows } from '../features/analytics/usePerformanceRows'
import { clearCalendarEvents } from './useRelationalData'
import { clearQuizDetailCacheOnLogout, setQuizDetailCacheUser } from '../lib/quizDetailCache'
import { clearQuestionBankSummaryCache } from '../lib/questionBankSummaryCache'
import { clearReviewMistakesCaches } from '../lib/reviewMistakesCache'
import { computePreviewTextClient } from '../lib/previewText'
import {
  bumpUserQuestionsRevision,
  clearUserQuestionsRevision,
} from '../lib/userQuestionsRevision'

interface UserQuestion {
  id: string
  user_id: string
  origin?: string
  section?: string
  domain?: string
  questionType?: string
  passageText?: string
  passageImage?: string | null
  passageImagePath?: string | null
  questionText?: string
  answerChoices?: Record<string, string>
  correctAnswer?: string
  explanation?: string
  explanationImage?: string | null
  explanationImagePath?: string | null
  difficulty?: string
  hidden?: boolean
  createdAt?: string
  lastUpdated?: string
  /** True when row was loaded via preview select (heavy fields intentionally absent until detail fetch). */
  isPreviewOnly?: boolean
  /** DB-generated short line for list cards */
  previewText?: string
}

export interface UseUserQuestionsOptions {
  /** When set with a positive number, loads only one page (offset + limit). */
  pageSize?: number
  pageOffset?: number
  sortAscending?: boolean
  /** @deprecated Preview load is always lightweight; unused. */
  lightweight?: boolean
  /** When false, skips fetching (for lazy-load / route gating). */
  enabled?: boolean
}

interface UseUserQuestionsResult {
  data: UserQuestion[] | null
  loading: boolean
  error: string | null
  addQuestion: (q: Omit<UserQuestion, 'id' | 'user_id' | 'createdAt' | 'lastUpdated'>) => Promise<boolean>
  bulkAddQuestions: (qs: Omit<UserQuestion, 'id' | 'user_id' | 'createdAt' | 'lastUpdated'>[]) => Promise<boolean>
  updateQuestion: (id: string, updates: Partial<UserQuestion>) => Promise<boolean>
  deleteQuestion: (id: string) => Promise<boolean>
  bulkDeleteQuestions: (ids: string[]) => Promise<boolean>
  deleteAllQuestions: () => Promise<boolean>
  refreshData: () => Promise<void>
}

const USER_PREVIEW_COLUMNS =
  'id, user_id, origin, section, domain, questiontype, difficulty, hidden, createdat, lastupdated, preview_text'

const fromPreviewDb = (row: any): UserQuestion => ({
  id: row.id,
  user_id: row.user_id,
  origin: row.origin ?? 'user',
  section: row.section,
  domain: row.domain,
  questionType: row.questiontype,
  difficulty: row.difficulty,
  hidden: Boolean(row.hidden),
  createdAt: row.createdat,
  lastUpdated: row.lastupdated,
  previewText: (row.preview_text as string | undefined) ?? '',
  isPreviewOnly: true,
})

function stripToPreviewRow(q: UserQuestion): UserQuestion {
  return {
    id: q.id,
    user_id: q.user_id,
    origin: q.origin ?? 'user',
    section: q.section,
    domain: q.domain,
    questionType: q.questionType,
    difficulty: q.difficulty,
    hidden: q.hidden ?? false,
    createdAt: q.createdAt,
    lastUpdated: q.lastUpdated,
    previewText: q.previewText ?? computePreviewTextClient(q.passageText, q.questionText),
    isPreviewOnly: true,
  }
}

export const userQuestionToPreview = stripToPreviewRow

type UserQuestionsSharedCache = {
  userId: string | null
  data: UserQuestion[] | null
  loadedOnce: boolean
}

const userQuestionsSharedCache: UserQuestionsSharedCache = {
  userId: null,
  data: null,
  loadedOnce: false,
}

/** Shared user-question previews (Review Mistakes logged tab, Mistake Log). */
export function getUserQuestionsSharedPreviews(): UserQuestion[] | null {
  return userQuestionsSharedCache.loadedOnce && userQuestionsSharedCache.data
    ? userQuestionsSharedCache.data
    : null
}

function commitUserQuestionsSharedCache(userId: string, questions: UserQuestion[]): void {
  userQuestionsSharedCache.userId = userId
  userQuestionsSharedCache.data = questions
  userQuestionsSharedCache.loadedOnce = true
  bumpUserQuestionsRevision(userId)
}

export { getUserQuestionsRevision, subscribeUserQuestionsRevision } from '../lib/userQuestionsRevision'

const toDb = (q: UserQuestion) => ({
  id: q.id,
  user_id: q.user_id,
  origin: q.origin ?? 'user',
  section: q.section ?? null,
  domain: q.domain ?? null,
  questiontype: q.questionType ?? null,
  passagetext: q.passageText ?? null,
  passage_image_path: q.passageImagePath ?? null,
  questiontext: q.questionText ?? null,
  answerchoices: q.answerChoices ?? null,
  correctanswer: q.correctAnswer ?? null,
  explanation: q.explanation ?? null,
  explanation_image_path: q.explanationImagePath ?? null,
  difficulty: q.difficulty ?? null,
  hidden: q.hidden ?? false,
  createdat: q.createdAt ?? new Date().toISOString(),
  lastupdated: q.lastUpdated ?? new Date().toISOString(),
})

const generateId = (index = 0) => `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}-${index}`

const removeIfUnused = async (path: string | null | undefined) => {
  if (!path || !isQuestionImageStoragePath(path)) return

  const [userCount, catalogCount] = await Promise.all([
    supabase
      .from('user_questions')
      .select('id', { count: 'exact', head: true })
      .or(`passage_image_path.eq.${path},explanation_image_path.eq.${path}`),
    supabase
      .from('catalog_questions')
      .select('id', { count: 'exact', head: true })
      .or(`passage_image_path.eq.${path},explanation_image_path.eq.${path}`),
  ])

  const refs = Number(userCount.count ?? 0) + Number(catalogCount.count ?? 0)
  if (refs > 0) return
  await supabase.storage.from(questionImageBucket).remove([path])
}

export function useUserQuestions(options?: UseUserQuestionsOptions): UseUserQuestionsResult {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const pageSize = options?.pageSize
  const pageOffset = options?.pageOffset ?? 0
  const sortAscending = options?.sortAscending ?? false
  const enabled = options?.enabled ?? true

  const [data, setData] = useState<UserQuestion[] | null>(null)
  const dataRef = useRef<UserQuestion[] | null>(null)
  const loadedForUserRef = useRef<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const isLoadingRef = useRef(false)

  useEffect(() => {
    dataRef.current = data
  }, [data])

  useEffect(() => {
    setPreviewCacheUser(userId ?? null)
    setQuizDetailCacheUser(userId ?? null)
    if (authLoading) return
    if (!userId) {
      clearQuestionDataCachesOnLogout()
      clearQuizDetailCacheOnLogout()
      clearCalendarEvents()
      clearPerformanceRows()
      clearStudy()
      clearQuestionBankSummaryCache()
      clearReviewMistakesCaches()
      userQuestionsSharedCache.userId = null
      userQuestionsSharedCache.data = null
      userQuestionsSharedCache.loadedOnce = false
      clearUserQuestionsRevision()
    }
  }, [userId, authLoading])

  const loadData = useCallback(async () => {
    if (!userId || isLoadingRef.current) return
    if (loadedForUserRef.current === userId && dataRef.current !== null) {
      setLoading(false)
      return
    }
    isLoadingRef.current = true
    setLoading(true)
    setError(null)

    const logId = dbLogStart('useUserQuestions.loadData', 'user_questions: select preview', { userId })
    try {
      let q = supabase
        .from('user_questions')
        .select(USER_PREVIEW_COLUMNS)
        .eq('user_id', userId)
        .order('createdat', { ascending: sortAscending })

      if (typeof pageSize === 'number' && pageSize > 0) {
        const end = pageOffset + pageSize - 1
        q = q.range(pageOffset, end)
      }

      const { data: rows, error: err } = await q

      if (err) throw err

      const questions = (rows ?? []).map((row: any) => fromPreviewDb(row))
      userQuestionsSharedCache.userId = userId
      userQuestionsSharedCache.data = questions
      userQuestionsSharedCache.loadedOnce = true
      setData(questions)
      dataRef.current = questions
      loadedForUserRef.current = userId
      dbLogSuccess('useUserQuestions.loadData', logId, { count: questions.length })
    } catch (err: any) {
      dbLogError('useUserQuestions.loadData', logId, err)
      setError(`Failed to load questions: ${err.message}`)
      setData([])
    } finally {
      isLoadingRef.current = false
      setLoading(false)
    }
  }, [userId, pageSize, pageOffset, sortAscending])

  const addQuestion = useCallback(
    async (question: Omit<UserQuestion, 'id' | 'user_id' | 'createdAt' | 'lastUpdated'>): Promise<boolean> => {
      if (!userId) return false

      const now = new Date().toISOString()
      const questionId = generateId()
      const passageImagePath = await uploadQuestionImage(question.passageImage ?? '', {
        scope: 'user',
        userId,
        questionId,
        kind: 'passage',
      })
      const explanationImagePath = await uploadQuestionImage(question.explanationImage ?? '', {
        scope: 'user',
        userId,
        questionId,
        kind: 'explanation',
      })
      const newQ: UserQuestion = {
        ...question,
        id: questionId,
        user_id: userId,
        passageImagePath: question.passageImagePath ?? passageImagePath ?? null,
        explanationImagePath: question.explanationImagePath ?? explanationImagePath ?? null,
        createdAt: now,
        lastUpdated: now,
        isPreviewOnly: false,
      }

      // Optimistic list update first; roll back if the Supabase insert fails.
      const logId = dbLogStart('useUserQuestions.addQuestion', 'user_questions: insert', { userId })
      const previewRow = stripToPreviewRow(newQ)
      let nextList: UserQuestion[] = []
      setData(prev => {
        nextList = prev ? [previewRow, ...prev] : [previewRow]
        dataRef.current = nextList
        return nextList
      })
      putQuestionDetailCached('user', questionId, { ...newQ })

      try {
        const { error: err } = await supabase.from('user_questions').insert([toDb(newQ)])
        if (err) throw err
        commitUserQuestionsSharedCache(userId, nextList)
        dbLogSuccess('useUserQuestions.addQuestion', logId)
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.addQuestion', logId, err)
        deleteQuestionDetailCached('user', questionId)
        setData(prev => (prev ? prev.filter(q => q.id !== newQ.id) : []))
        setError(`Failed to add question: ${err.message}`)
        return false
      }
    },
    [userId],
  )

  const bulkAddQuestions = useCallback(
    async (
      questions: Omit<UserQuestion, 'id' | 'user_id' | 'createdAt' | 'lastUpdated'>[],
    ): Promise<boolean> => {
      if (!userId || questions.length === 0) return false

      const now = new Date().toISOString()
      const newQs: UserQuestion[] = questions.map((q, i) => ({
        ...q,
        id: generateId(i),
        user_id: userId,
        createdAt: now,
        lastUpdated: now,
        isPreviewOnly: false,
      }))
      for (const q of newQs) {
        q.passageImagePath =
          q.passageImagePath ??
          (await uploadQuestionImage(q.passageImage ?? '', {
            scope: 'user',
            userId,
            questionId: q.id,
            kind: 'passage',
          }))
        q.explanationImagePath =
          q.explanationImagePath ??
          (await uploadQuestionImage(q.explanationImage ?? '', {
            scope: 'user',
            userId,
            questionId: q.id,
            kind: 'explanation',
          }))
      }

      const logId = dbLogStart('useUserQuestions.bulkAddQuestions', 'user_questions: insert many', {
        userId,
        count: newQs.length,
      })
      const previewRows = newQs.map(stripToPreviewRow)
      let nextList: UserQuestion[] = []
      setData(prev => {
        nextList = prev ? [...previewRows, ...prev] : previewRows
        dataRef.current = nextList
        return nextList
      })
      newQs.forEach(q => putQuestionDetailCached('user', q.id, q))

      try {
        const { error: err } = await supabase.from('user_questions').insert(newQs.map(toDb))
        if (err) throw err
        commitUserQuestionsSharedCache(userId, nextList)
        dbLogSuccess('useUserQuestions.bulkAddQuestions', logId, { inserted: newQs.length })
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.bulkAddQuestions', logId, err)
        const inserted = new Set(newQs.map(q => q.id))
        inserted.forEach(id => deleteQuestionDetailCached('user', id))
        setData(prev => (prev ? prev.filter(q => !inserted.has(q.id)) : []))
        setError(`Failed to add questions: ${err.message}`)
        return false
      }
    },
    [userId],
  )

  const updateQuestion = useCallback(
    async (id: string, updates: Partial<UserQuestion>): Promise<boolean> => {
      if (!userId) return false

      const now = new Date().toISOString()
      const patch = { ...updates, lastUpdated: now }

      const logId = dbLogStart('useUserQuestions.updateQuestion', 'user_questions: update', { id, userId })

      let nextList: UserQuestion[] = []
      setData(prev => {
        nextList = prev
          ? prev.map(q => {
              if (q.id !== id) return q
              const merged = { ...q, ...patch } as UserQuestion
              return stripToPreviewRow(merged)
            })
          : []
        dataRef.current = nextList
        return nextList
      })

      try {
        const { data: existingRow } = await supabase
          .from('user_questions')
          .select('passage_image_path, explanation_image_path')
          .eq('id', id)
          .eq('user_id', userId)
          .maybeSingle()
        const nextPassagePath =
          updates.passageImage === null
            ? null
            : (updates.passageImagePath ??
              (await uploadQuestionImage(updates.passageImage ?? '', {
                scope: 'user',
                userId,
                questionId: id,
                kind: 'passage',
              })) ??
              existingRow?.passage_image_path ??
              null)
        const nextExplanationPath =
          updates.explanationImage === null
            ? null
            : (updates.explanationImagePath ??
              (await uploadQuestionImage(updates.explanationImage ?? '', {
                scope: 'user',
                userId,
                questionId: id,
                kind: 'explanation',
              })) ??
              existingRow?.explanation_image_path ??
              null)
        const { error: err } = await supabase
          .from('user_questions')
          .update({
            origin: updates.origin,
            section: updates.section,
            domain: updates.domain,
            questiontype: updates.questionType,
            passagetext: updates.passageText,
            passage_image_path: nextPassagePath,
            questiontext: updates.questionText,
            answerchoices: updates.answerChoices,
            correctanswer: updates.correctAnswer,
            explanation: updates.explanation,
            explanation_image_path: nextExplanationPath,
            difficulty: updates.difficulty,
            hidden: updates.hidden,
            lastupdated: now,
          })
          .eq('id', id)
          .eq('user_id', userId)
        if (err) throw err
        if (existingRow?.passage_image_path && existingRow.passage_image_path !== nextPassagePath) {
          await removeIfUnused(existingRow.passage_image_path)
        }
        if (existingRow?.explanation_image_path && existingRow.explanation_image_path !== nextExplanationPath) {
          await removeIfUnused(existingRow.explanation_image_path)
        }

        deleteQuestionDetailCached('user', id)
        commitUserQuestionsSharedCache(userId, nextList)
        dbLogSuccess('useUserQuestions.updateQuestion', logId)
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.updateQuestion', logId, err)
        await loadData()
        setError(`Failed to update question: ${err.message}`)
        return false
      }
    },
    [userId, loadData],
  )

  const deleteQuestion = useCallback(
    async (id: string): Promise<boolean> => {
      if (!userId) return false

      const logId = dbLogStart('useUserQuestions.deleteQuestion', 'user_questions: delete', { id, userId })
      let nextList: UserQuestion[] = []
      setData(prev => {
        nextList = prev ? prev.filter(q => q.id !== id) : []
        dataRef.current = nextList
        return nextList
      })
      deleteQuestionDetailCached('user', id)

      try {
        const { data: existingRow } = await supabase
          .from('user_questions')
          .select('passage_image_path, explanation_image_path')
          .eq('id', id)
          .eq('user_id', userId)
          .maybeSingle()
        const { error: err } = await supabase.from('user_questions').delete().eq('id', id).eq('user_id', userId)
        if (err) throw err
        await removeIfUnused(existingRow?.passage_image_path)
        await removeIfUnused(existingRow?.explanation_image_path)
        commitUserQuestionsSharedCache(userId, nextList)
        dbLogSuccess('useUserQuestions.deleteQuestion', logId)
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.deleteQuestion', logId, err)
        await loadData()
        setError(`Failed to delete question: ${err.message}`)
        return false
      }
    },
    [userId, loadData],
  )

  const bulkDeleteQuestions = useCallback(
    async (ids: string[]): Promise<boolean> => {
      if (!userId || ids.length === 0) return false

      const logId = dbLogStart('useUserQuestions.bulkDeleteQuestions', 'user_questions: delete many', {
        count: ids.length,
        userId,
      })
      let nextList: UserQuestion[] = []
      setData(prev => {
        nextList = prev ? prev.filter(q => !ids.includes(q.id)) : []
        dataRef.current = nextList
        return nextList
      })
      ids.forEach(id => deleteQuestionDetailCached('user', id))

      try {
        const { error: err } = await supabase
          .from('user_questions')
          .delete()
          .in('id', ids)
          .eq('user_id', userId)
        if (err) throw err
        commitUserQuestionsSharedCache(userId, nextList)
        dbLogSuccess('useUserQuestions.bulkDeleteQuestions', logId, { deleted: ids.length })
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.bulkDeleteQuestions', logId, err)
        await loadData()
        setError(`Failed to delete questions: ${err.message}`)
        return false
      }
    },
    [userId, loadData],
  )

  const deleteAllQuestions = useCallback(async (): Promise<boolean> => {
    if (!userId) return false

    const logId = dbLogStart('useUserQuestions.deleteAllQuestions', 'user_questions: delete all', { userId })
    const snap = dataRef.current ?? []
    snap.forEach(q => deleteQuestionDetailCached('user', q.id))
    setData([])

    try {
      const { error: err } = await supabase.from('user_questions').delete().eq('user_id', userId)
      if (err) throw err
      commitUserQuestionsSharedCache(userId, [])
      dbLogSuccess('useUserQuestions.deleteAllQuestions', logId)
      return true
    } catch (err: any) {
      dbLogError('useUserQuestions.deleteAllQuestions', logId, err)
      await loadData()
      setError(`Failed to delete all questions: ${err.message}`)
      return false
    }
  }, [userId, loadData])

  const refreshData = useCallback(async () => {
    loadedForUserRef.current = null
    await loadData()
  }, [loadData])

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    if (userId) {
      const t = setTimeout(loadData, 0)
      return () => clearTimeout(t)
    } else {
      setData(null)
      loadedForUserRef.current = null
      setLoading(false)
      setError(null)
    }
  }, [userId, loadData, enabled])

  return {
    data,
    loading,
    error,
    addQuestion,
    bulkAddQuestions,
    updateQuestion,
    deleteQuestion,
    bulkDeleteQuestions,
    deleteAllQuestions,
    refreshData,
  }
}

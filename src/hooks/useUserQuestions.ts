/**
 * useUserQuestions
 *
 * Single-source-of-truth hook for the user's personal question bank.
 * All reads and writes go directly to the `user_questions` table.
 *
 * The user_questions table is the active storage
 * path since deployment; the JSONB path was dead code triggered only on
 * table errors. Removing it eliminates dual-write complexity, reduces
 * storage duplication, and makes every operation predictable.
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { dbLogStart, dbLogSuccess, dbLogError } from '../lib/dbLogger'
import { useAuth } from '../contexts/AuthContext'

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserQuestion {
  id: string
  user_id: string
  origin?: string
  section?: string
  domain?: string
  questionType?: string
  passageText?: string
  passageImage?: string | null
  questionText?: string
  answerChoices?: Record<string, string>
  correctAnswer?: string
  explanation?: string
  explanationImage?: string | null
  difficulty?: string
  hidden?: boolean
  createdAt?: string
  lastUpdated?: string
}

export interface UseUserQuestionsOptions {
  /** When set with a positive number, loads only one page (offset + limit). */
  pageSize?: number
  pageOffset?: number
  sortAscending?: boolean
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

// ─── DB <→ App field mapping ───────────────────────────────────────────────

const SELECTED_COLUMNS =
  'id, user_id, origin, section, domain, questiontype, passagetext, passageimage, ' +
  'questiontext, answerchoices, correctanswer, explanation, explanationimage, ' +
  'difficulty, hidden, createdat, lastupdated'

const fromDb = (row: any): UserQuestion => ({
  id: row.id,
  user_id: row.user_id,
  origin: row.origin,
  section: row.section,
  domain: row.domain,
  questionType: row.questiontype,
  passageText: row.passagetext,
  passageImage: row.passageimage,
  questionText: row.questiontext,
  answerChoices: row.answerchoices,
  correctAnswer: row.correctanswer,
  explanation: row.explanation,
  explanationImage: row.explanationimage,
  difficulty: row.difficulty,
  hidden: row.hidden,
  createdAt: row.createdat,
  lastUpdated: row.lastupdated,
})

const toDb = (q: UserQuestion) => ({
  id: q.id,
  user_id: q.user_id,
  origin: q.origin ?? 'user',
  section: q.section ?? null,
  domain: q.domain ?? null,
  questiontype: q.questionType ?? null,
  passagetext: q.passageText ?? null,
  passageimage: q.passageImage ?? null,
  questiontext: q.questionText ?? null,
  answerchoices: q.answerChoices ?? null,
  correctanswer: q.correctAnswer ?? null,
  explanation: q.explanation ?? null,
  explanationimage: q.explanationImage ?? null,
  difficulty: q.difficulty ?? null,
  hidden: q.hidden ?? false,
  createdat: q.createdAt ?? new Date().toISOString(),
  lastupdated: q.lastUpdated ?? new Date().toISOString(),
})

const generateId = (index = 0) =>
  `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}-${index}`

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useUserQuestions(options?: UseUserQuestionsOptions): UseUserQuestionsResult {
  const { user } = useAuth()
  const userId = user?.id
  const pageSize = options?.pageSize
  const pageOffset = options?.pageOffset ?? 0
  const sortAscending = options?.sortAscending ?? false

  const [data, setData] = useState<UserQuestion[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const isLoadingRef = useRef(false)

  // ── Load ────────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    if (!userId || isLoadingRef.current) return
    isLoadingRef.current = true
    setLoading(true)
    setError(null)

    const logId = dbLogStart(
      'useUserQuestions.loadData',
      'user_questions: select',
      { userId }
    )
    try {
      let q = supabase
        .from('user_questions')
        .select(SELECTED_COLUMNS)
        .eq('user_id', userId)
        .order('createdat', { ascending: sortAscending })

      if (typeof pageSize === 'number' && pageSize > 0) {
        const end = pageOffset + pageSize - 1
        q = q.range(pageOffset, end)
      }

      const { data: rows, error: err } = await q

      if (err) throw err

      const questions = (rows ?? []).map(fromDb)
      setData(questions)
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

  // ── Add single question ─────────────────────────────────────────────────

  const addQuestion = useCallback(
    async (
      question: Omit<UserQuestion, 'id' | 'user_id' | 'createdAt' | 'lastUpdated'>
    ): Promise<boolean> => {
      if (!userId) return false

      const now = new Date().toISOString()
      const newQ: UserQuestion = {
        ...question,
        id: generateId(),
        user_id: userId,
        createdAt: now,
        lastUpdated: now,
      }

      const logId = dbLogStart(
        'useUserQuestions.addQuestion',
        'user_questions: insert',
        { userId }
      )
      // Optimistic update
      setData(prev => (prev ? [newQ, ...prev] : [newQ]))

      try {
        const { error: err } = await supabase
          .from('user_questions')
          .insert([toDb(newQ)])
        if (err) throw err
        dbLogSuccess('useUserQuestions.addQuestion', logId)
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.addQuestion', logId, err)
        // Revert optimistic update
        setData(prev => (prev ? prev.filter(q => q.id !== newQ.id) : []))
        setError(`Failed to add question: ${err.message}`)
        return false
      }
    },
    [userId]
  )

  // ── Bulk add ────────────────────────────────────────────────────────────

  const bulkAddQuestions = useCallback(
    async (
      questions: Omit<UserQuestion, 'id' | 'user_id' | 'createdAt' | 'lastUpdated'>[]
    ): Promise<boolean> => {
      if (!userId || questions.length === 0) return false

      const now = new Date().toISOString()
      const newQs: UserQuestion[] = questions.map((q, i) => ({
        ...q,
        id: generateId(i),
        user_id: userId,
        createdAt: now,
        lastUpdated: now,
      }))

      const logId = dbLogStart(
        'useUserQuestions.bulkAddQuestions',
        'user_questions: insert many',
        { userId, count: newQs.length }
      )
      setData(prev => (prev ? [...newQs, ...prev] : newQs))

      try {
        const { error: err } = await supabase
          .from('user_questions')
          .insert(newQs.map(toDb))
        if (err) throw err
        dbLogSuccess('useUserQuestions.bulkAddQuestions', logId, {
          inserted: newQs.length,
        })
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.bulkAddQuestions', logId, err)
        const inserted = new Set(newQs.map(q => q.id))
        setData(prev => (prev ? prev.filter(q => !inserted.has(q.id)) : []))
        setError(`Failed to add questions: ${err.message}`)
        return false
      }
    },
    [userId]
  )

  // ── Update ──────────────────────────────────────────────────────────────

  const updateQuestion = useCallback(
    async (id: string, updates: Partial<UserQuestion>): Promise<boolean> => {
      if (!userId) return false

      const now = new Date().toISOString()
      const patch = { ...updates, lastUpdated: now }

      const logId = dbLogStart(
        'useUserQuestions.updateQuestion',
        'user_questions: update',
        { id, userId }
      )
      setData(prev => (prev ? prev.map(q => (q.id === id ? { ...q, ...patch } : q)) : []))

      try {
        const { error: err } = await supabase
          .from('user_questions')
          .update({
            origin: updates.origin,
            section: updates.section,
            domain: updates.domain,
            questiontype: updates.questionType,
            passagetext: updates.passageText,
            passageimage: updates.passageImage,
            questiontext: updates.questionText,
            answerchoices: updates.answerChoices,
            correctanswer: updates.correctAnswer,
            explanation: updates.explanation,
            explanationimage: updates.explanationImage,
            difficulty: updates.difficulty,
            hidden: updates.hidden,
            lastupdated: now,
          })
          .eq('id', id)
          .eq('user_id', userId)
        if (err) throw err
        dbLogSuccess('useUserQuestions.updateQuestion', logId)
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.updateQuestion', logId, err)
        await loadData() // Revert optimistic update
        setError(`Failed to update question: ${err.message}`)
        return false
      }
    },
    [userId, loadData]
  )

  // ── Delete single ───────────────────────────────────────────────────────

  const deleteQuestion = useCallback(
    async (id: string): Promise<boolean> => {
      if (!userId) return false

      const logId = dbLogStart(
        'useUserQuestions.deleteQuestion',
        'user_questions: delete',
        { id, userId }
      )
      setData(prev => (prev ? prev.filter(q => q.id !== id) : []))

      try {
        const { error: err } = await supabase
          .from('user_questions')
          .delete()
          .eq('id', id)
          .eq('user_id', userId)
        if (err) throw err
        dbLogSuccess('useUserQuestions.deleteQuestion', logId)
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.deleteQuestion', logId, err)
        await loadData()
        setError(`Failed to delete question: ${err.message}`)
        return false
      }
    },
    [userId, loadData]
  )

  // ── Bulk delete ─────────────────────────────────────────────────────────

  const bulkDeleteQuestions = useCallback(
    async (ids: string[]): Promise<boolean> => {
      if (!userId || ids.length === 0) return false

      const logId = dbLogStart(
        'useUserQuestions.bulkDeleteQuestions',
        'user_questions: delete many',
        { count: ids.length, userId }
      )
      setData(prev => (prev ? prev.filter(q => !ids.includes(q.id)) : []))

      try {
        const { error: err } = await supabase
          .from('user_questions')
          .delete()
          .in('id', ids)
          .eq('user_id', userId)
        if (err) throw err
        dbLogSuccess('useUserQuestions.bulkDeleteQuestions', logId, {
          deleted: ids.length,
        })
        return true
      } catch (err: any) {
        dbLogError('useUserQuestions.bulkDeleteQuestions', logId, err)
        await loadData()
        setError(`Failed to delete questions: ${err.message}`)
        return false
      }
    },
    [userId, loadData]
  )

  // ── Delete all ──────────────────────────────────────────────────────────

  const deleteAllQuestions = useCallback(async (): Promise<boolean> => {
    if (!userId) return false

    const logId = dbLogStart(
      'useUserQuestions.deleteAllQuestions',
      'user_questions: delete all',
      { userId }
    )
    setData([])

    try {
      const { error: err } = await supabase
        .from('user_questions')
        .delete()
        .eq('user_id', userId)
      if (err) throw err
      dbLogSuccess('useUserQuestions.deleteAllQuestions', logId)
      return true
    } catch (err: any) {
      dbLogError('useUserQuestions.deleteAllQuestions', logId, err)
      await loadData()
      setError(`Failed to delete all questions: ${err.message}`)
      return false
    }
  }, [userId, loadData])

  // ── Refresh ─────────────────────────────────────────────────────────────

  const refreshData = useCallback(async () => {
    await loadData()
  }, [loadData])

  // ── Initial load ────────────────────────────────────────────────────────

  useEffect(() => {
    if (userId) {
      const t = setTimeout(loadData, 0)
      return () => clearTimeout(t)
    } else {
      setData(null)
      setLoading(false)
      setError(null)
    }
  }, [userId, loadData])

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

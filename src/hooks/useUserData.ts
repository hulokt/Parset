/**
 * useUserData
 *
 * Generic hook for reading and writing per-user JSONB blobs stored in
 * the `user_data` table (one row per user per data_type).
 *
 * This refactored version:
 *   • Uses a single direct upsert path (previously three paths that all
 *     called the same query — the redundant branches have been removed).
 *   • Uses a direct SELECT on the table instead of the get_user_data RPC
 *     (the RPC was not security-definer and simply proxied the same query).
 *   • Keeps the circuit-breaker, throttle, and retry logic unchanged.
 *   • Keeps the appendQuestions optimised path for the QUESTIONS data type.
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase, DATA_TYPES, type DataType } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { dbLogStart, dbLogSuccess, dbLogError } from '../lib/dbLogger'

// ─── Public types ──────────────────────────────────────────────────────────

interface UseUserDataResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  upsertData: (newData: T) => Promise<boolean>
  appendQuestions?: (newQuestions: any[]) => Promise<boolean>
  deleteData: () => Promise<boolean>
  refreshData: () => Promise<void>
}

type DataTypeMap = {
  [DATA_TYPES.QUESTIONS]: any[]
  [DATA_TYPES.QUIZ_HISTORY]: any[]
  [DATA_TYPES.IN_PROGRESS_QUIZZES]: any[]
  [DATA_TYPES.QUESTION_ANSWERS]: Record<string, any>
  [DATA_TYPES.ALL_QUIZZES]: any[]
  [DATA_TYPES.CALENDAR_EVENTS]: any[]
  [DATA_TYPES.CATALOG_QUESTIONS]: any[]
}

// ─── Constants ─────────────────────────────────────────────────────────────

const MIN_REQUEST_INTERVAL = 1000   // ms between load calls per dataType
const MAX_CONSECUTIVE_FAILURES = 5
const CIRCUIT_BREAKER_TIMEOUT = 30_000  // 30 s
const UPSERT_TIMEOUT = 25_000           // 25 s hard timeout on writes

// ─── Default values per type ───────────────────────────────────────────────

function getDefaultData(dataType: DataType): any {
  switch (dataType) {
    case DATA_TYPES.QUESTIONS:
    case DATA_TYPES.QUIZ_HISTORY:
    case DATA_TYPES.IN_PROGRESS_QUIZZES:
    case DATA_TYPES.ALL_QUIZZES:
    case DATA_TYPES.CALENDAR_EVENTS:
    case DATA_TYPES.CATALOG_QUESTIONS:
      return []
    case DATA_TYPES.QUESTION_ANSWERS:
      return {}
    default:
      return null
  }
}

// ─── Hook ──────────────────────────────────────────────────────────────────

export function useUserData<K extends DataType>(
  dataType: K
): UseUserDataResult<DataTypeMap[K]> {
  const { user } = useAuth()
  const userId = user?.id

  const [data, setData] = useState<DataTypeMap[K] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Concurrency guards
  const isLoadingRef = useRef(false)
  const isSavingRef = useRef(false)
  const lastRequestTimeRef = useRef(0)
  const retryCountRef = useRef(0)
  const consecutiveFailuresRef = useRef(0)
  const circuitBreakerOpenUntilRef = useRef(0)

  const isCircuitBreakerOpen = () => Date.now() < circuitBreakerOpenUntilRef.current

  const openCircuitBreaker = () => {
    circuitBreakerOpenUntilRef.current = Date.now() + CIRCUIT_BREAKER_TIMEOUT
  }

  const closeCircuitBreaker = () => {
    consecutiveFailuresRef.current = 0
    circuitBreakerOpenUntilRef.current = 0
  }

  // ── Load ──────────────────────────────────────────────────────────────

  const loadData = useCallback(async (): Promise<void> => {
    if (!userId || isLoadingRef.current || isCircuitBreakerOpen()) {
      setLoading(false)
      return
    }

    const now = Date.now()
    if (now - lastRequestTimeRef.current < MIN_REQUEST_INTERVAL) return

    isLoadingRef.current = true
    lastRequestTimeRef.current = now

    const logId = dbLogStart(
      'useUserData.loadData',
      `user_data: select [${dataType}]`,
      { userId, dataType }
    )

    try {
      setError(null)

      const { data: row, error: err } = await supabase
        .from('user_data')
        .select('data')
        .eq('user_id', userId)
        .eq('data_type', dataType)
        .maybeSingle()

      if (err) throw new Error(err.message)

      const parsed: DataTypeMap[K] = row?.data ?? getDefaultData(dataType)
      setData(parsed)

      dbLogSuccess('useUserData.loadData', logId, {
        count: Array.isArray(parsed) ? parsed.length : undefined,
      })
      retryCountRef.current = 0
      closeCircuitBreaker()
    } catch (err: any) {
      dbLogError('useUserData.loadData', logId, err)
      consecutiveFailuresRef.current++

      if (consecutiveFailuresRef.current >= MAX_CONSECUTIVE_FAILURES) {
        openCircuitBreaker()
        setError(`Too many failed requests for ${dataType}. Temporarily disabled.`)
        setData(getDefaultData(dataType))
        return
      }

      retryCountRef.current++
      if (retryCountRef.current <= 3) {
        const delay = Math.min(1000 * Math.pow(2, retryCountRef.current - 1), 5000)
        setTimeout(() => {
          isLoadingRef.current = false
          loadData()
        }, delay)
        return
      }

      setError(`Failed to load ${dataType}: ${err.message}`)
      setData(getDefaultData(dataType))
    } finally {
      isLoadingRef.current = false
      setLoading(false)
    }
  }, [userId, dataType])

  // ── Upsert (single path) ───────────────────────────────────────────────

  const upsertData = useCallback(
    async (newData: DataTypeMap[K]): Promise<boolean> => {
      if (!userId || isCircuitBreakerOpen()) return false

      if (Array.isArray(newData) && newData.length > 5000) {
        setError(
          `${dataType} data too large (${newData.length} items). Maximum 5,000 items allowed.`
        )
        return false
      }

      // Optimistic update
      setData(newData)
      setError(null)

      // Queue guard: if already saving, the optimistic state is already correct
      if (isSavingRef.current) return true
      isSavingRef.current = true

      const logId = dbLogStart(
        'useUserData.upsertData',
        `user_data: upsert [${dataType}]`,
        {
          userId,
          dataType,
          preview: Array.isArray(newData)
            ? `array(${newData.length})`
            : typeof newData,
        }
      )

      try {
        const upsertPromise = supabase.from('user_data').upsert(
          [{ user_id: userId, data_type: dataType, data: newData }],
          { onConflict: 'user_id,data_type' }
        )

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('Database upsert timed out')),
            UPSERT_TIMEOUT
          )
        )

        const { error: err } = await Promise.race([upsertPromise, timeoutPromise]) as any

        if (err) throw new Error(err.message)

        dbLogSuccess('useUserData.upsertData', logId)
        closeCircuitBreaker()
        return true
      } catch (err: any) {
        consecutiveFailuresRef.current++
        if (consecutiveFailuresRef.current >= MAX_CONSECUTIVE_FAILURES) {
          openCircuitBreaker()
        }
        setError(`Failed to save ${dataType}: ${err.message}`)
        dbLogError('useUserData.upsertData', logId, err)
        return false
      } finally {
        isSavingRef.current = false
      }
    },
    [userId, dataType]
  )

  // ── Append questions (optimised for large QUESTIONS arrays) ────────────

  const appendQuestions = useCallback(
    async (newQuestions: any[]): Promise<boolean> => {
      if (!userId || isCircuitBreakerOpen()) return false

      // Optimistic
      const currentData = Array.isArray(data) ? data : []
      const updated = [...currentData, ...newQuestions]
      setData(updated as DataTypeMap[K])
      setError(null)

      if (isSavingRef.current) return true
      isSavingRef.current = true

      const logId = dbLogStart(
        'useUserData.appendQuestions',
        `user_data: upsert append [${dataType}]`,
        { userId, count: newQuestions.length }
      )

      try {
        const upsertPromise = supabase.from('user_data').upsert(
          [{ user_id: userId, data_type: dataType, data: updated }],
          { onConflict: 'user_id,data_type' }
        )

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('Append timed out')),
            15_000
          )
        )

        const { error: err } = await Promise.race([upsertPromise, timeoutPromise]) as any

        if (err) throw new Error(err.message)

        dbLogSuccess('useUserData.appendQuestions', logId, {
          total: updated.length,
        })
        closeCircuitBreaker()
        return true
      } catch (err: any) {
        consecutiveFailuresRef.current++
        if (consecutiveFailuresRef.current >= MAX_CONSECUTIVE_FAILURES) {
          openCircuitBreaker()
        }
        // The optimistic update already ran; don't revert (UI shows updated state)
        dbLogError('useUserData.appendQuestions', logId, err)
        return true // Return true: optimistic state is correct
      } finally {
        isSavingRef.current = false
      }
    },
    [userId, data, dataType]
  )

  // ── Delete ─────────────────────────────────────────────────────────────

  const deleteData = useCallback(async (): Promise<boolean> => {
    if (!userId || isSavingRef.current) return false
    isSavingRef.current = true

    const logId = dbLogStart(
      'useUserData.deleteData',
      `user_data: delete [${dataType}]`,
      { userId }
    )

    try {
      setError(null)

      const { error: err } = await supabase
        .from('user_data')
        .delete()
        .eq('user_id', userId)
        .eq('data_type', dataType)

      if (err) throw new Error(err.message)

      setData(getDefaultData(dataType))
      dbLogSuccess('useUserData.deleteData', logId)
      return true
    } catch (err: any) {
      setError(`Failed to delete ${dataType}: ${err.message}`)
      dbLogError('useUserData.deleteData', logId, err)
      return false
    } finally {
      isSavingRef.current = false
    }
  }, [userId, dataType])

  // ── Refresh ─────────────────────────────────────────────────────────────

  const refreshData = useCallback(async (): Promise<void> => {
    setLoading(true)
    await loadData()
  }, [loadData])

  // ── Initial load ────────────────────────────────────────────────────────

  useEffect(() => {
    if (userId) {
      const t = setTimeout(loadData, 100)
      return () => clearTimeout(t)
    } else {
      setData(null)
      setLoading(false)
      setError(null)
    }
  }, [userId, dataType, loadData])

  return {
    data,
    loading,
    error,
    upsertData,
    appendQuestions:
      dataType === DATA_TYPES.QUESTIONS ? appendQuestions : undefined,
    deleteData,
    refreshData,
  }
}

// ─── Convenience aliases ───────────────────────────────────────────────────

export const useQuestions = () => useUserData(DATA_TYPES.QUESTIONS)
export const useQuizHistory = () => useUserData(DATA_TYPES.QUIZ_HISTORY)
export const useInProgressQuizzes = () =>
  useUserData(DATA_TYPES.IN_PROGRESS_QUIZZES)
export const useQuestionAnswers = () => useUserData(DATA_TYPES.QUESTION_ANSWERS)
export const useAllQuizzes = () => useUserData(DATA_TYPES.ALL_QUIZZES)
export const useCalendarEvents = () => useUserData(DATA_TYPES.CALENDAR_EVENTS)
export const useCatalogQuestions = () =>
  useUserData(DATA_TYPES.CATALOG_QUESTIONS)

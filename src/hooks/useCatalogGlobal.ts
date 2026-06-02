import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { isQuestionImageStoragePath, questionImageBucket, uploadQuestionImage } from '../lib/questionImageStorage'
import { clearSearchPreviewCache } from '../lib/questionSearchRpc'
import { deleteQuestionDetailCached, setPreviewCacheUser } from '../lib/questionDataCache'
import { invalidateDetailAfterCatalogWrite } from '../lib/questionDetailFetch'
import { computePreviewTextClient } from '../lib/previewText'

export const CATALOG_PREVIEW_COLUMNS =
  'id, section, domain, questiontype, difficulty, question_bank_item_id, is_bluebook, createdat, lastupdated, preview_text'

type CatalogCacheEntry = {
  data: CatalogQuestion[] | null
  loadedOnce: boolean
  inFlight: Promise<CatalogQuestion[]> | null
  lastSyncAt?: number
}

/** Single shared in-memory catalog (preview-shaped rows only). */
const catalogSharedCache: CatalogCacheEntry = {
  data: null,
  loadedOnce: false,
  inFlight: null,
  lastSyncAt: 0,
}

/** Shared catalog previews (Question Bank, Review Mistakes, Drills). */
export function getCatalogSharedPreviews(): CatalogQuestion[] | null {
  return catalogSharedCache.loadedOnce && catalogSharedCache.data ? catalogSharedCache.data : null
}

export interface CatalogQuestion {
  id: string
  origin?: string
  section?: string
  domain?: string
  questionType?: string
  passageText?: string
  passageImage?: string | null
  passageImagePath?: string | null
  questionText?: string
  answerChoices?: { A?: string; B?: string; C?: string; D?: string }
  correctAnswer?: string
  explanation?: string
  explanationImage?: string | null
  explanationImagePath?: string | null
  difficulty?: string
  questionBankItemId?: string | null
  explanationVideoUrl?: string | null
  isBluebook?: boolean
  hidden?: boolean
  createdAt?: string
  lastUpdated?: string
  isPreviewOnly?: boolean
  /** Short line from DB generated column; cards should prefer this over passage/question body. */
  previewText?: string
}

type UseGlobalCatalogResult = {
  data: CatalogQuestion[] | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  addQuestions: (q: CatalogQuestion | CatalogQuestion[]) => Promise<boolean>
  updateQuestion: (id: string, patch: Partial<CatalogQuestion>) => Promise<boolean>
  deleteQuestion: (id: string) => Promise<boolean>
  bulkDeleteQuestions: (ids: string[]) => Promise<boolean>
}

export type CatalogMode = 'preview' | 'admin'

type UseGlobalCatalogOptions = {
  /** Preview for question bank/analytics; full rows for admin editor. */
  catalogMode?: CatalogMode
  /** @deprecated Ignored — use catalogMode preview instead. */
  lightweight?: boolean
  enableRealtime?: boolean
  enabled?: boolean
}

type RealtimeSubscriber = (payload: any) => void
type RealtimeBus = {
  channel: any | null
  refCount: number
  subscribers: Set<RealtimeSubscriber>
  closeTimer: any | null
}

const catalogRealtimeBus: RealtimeBus = {
  channel: null,
  refCount: 0,
  subscribers: new Set(),
  closeTimer: null,
}

function previewFromDbRow(r: any): CatalogQuestion {
  return {
    id: String(r.id),
    origin: 'catalog',
    section: r.section,
    domain: r.domain,
    questionType: r.questiontype,
    difficulty: r.difficulty,
    questionBankItemId: r.question_bank_item_id ?? null,
    isBluebook: Boolean(r.is_bluebook),
    hidden: false,
    createdAt: r.createdat,
    lastUpdated: r.lastupdated,
    previewText: (r.preview_text as string | undefined) ?? '',
    isPreviewOnly: true,
  }
}

function previewFromRealtimePayload(record: Record<string, unknown> | null | undefined): CatalogQuestion | null {
  if (!record) return null
  return previewFromDbRow(record)
}

function mergePreview(patch: Partial<CatalogQuestion>, existing?: CatalogQuestion): CatalogQuestion {
  const id = patch.id ?? existing?.id
  if (!id) {
    return { ...(existing as CatalogQuestion), ...patch, origin: 'catalog', hidden: false, isPreviewOnly: true }
  }
  const base =
    existing ??
    ({
      id,
      origin: 'catalog' as const,
      isPreviewOnly: true,
    } as CatalogQuestion)
  return {
    ...base,
    ...patch,
    id,
    origin: 'catalog',
    hidden: false,
    isPreviewOnly: true,
  }
}

/** Strip a full-ish row down to preview for shared student cache. */
export function catalogQuestionToPreview(q: CatalogQuestion): CatalogQuestion {
  return previewFromDbRow({
    id: q.id,
    section: q.section,
    domain: q.domain,
    questiontype: q.questionType,
    difficulty: q.difficulty,
    question_bank_item_id: q.questionBankItemId,
    is_bluebook: q.isBluebook,
    createdat: q.createdAt,
    lastupdated: q.lastUpdated,
    preview_text: q.previewText ?? computePreviewTextClient(q.passageText, q.questionText),
  })
}

export function useGlobalCatalogQuestions(options?: UseGlobalCatalogOptions): UseGlobalCatalogResult {
  const removeIfUnused = useCallback(async (path?: string | null) => {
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
  }, [])

  const { user, loading: authLoading } = useAuth()
  void options?.catalogMode
  const [data, setData] = useState<CatalogQuestion[] | null>(null)
  const dataRef = useRef<CatalogQuestion[] | null>(null)
  const loadedOnceRef = useRef(false)
  const prevAuthUserRef = useRef<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const emptyHydrationRetryRef = useRef(false)
  const realtimeDisabledRef = useRef(false)
  const enableRealtime = options?.enableRealtime ?? true
  const enabled = options?.enabled ?? true

  const commitToSharedCache = useCallback((next: CatalogQuestion[] | null, reason = 'commit') => {
    catalogSharedCache.data = next
    catalogSharedCache.loadedOnce = next !== null
    catalogSharedCache.inFlight = null
    catalogSharedCache.lastSyncAt = Date.now()
    void reason
  }, [])

  const toDb = (q: Partial<CatalogQuestion>) => ({
    id: q.id,
    section: q.section,
    domain: q.domain,
    questiontype: q.questionType,
    passagetext: q.passageText,
    passage_image_path: q.passageImagePath ?? null,
    questiontext: q.questionText,
    answerchoices: q.answerChoices as any,
    correctanswer: q.correctAnswer,
    explanation: q.explanation,
    explanation_image_path: q.explanationImagePath ?? null,
    difficulty: q.difficulty,
    question_bank_item_id: q.questionBankItemId?.trim() ? q.questionBankItemId.trim() : null,
    explanation_video_url: q.explanationVideoUrl?.trim() ? q.explanationVideoUrl.trim() : null,
    is_bluebook: q.isBluebook ?? false,
  })

  const load = useCallback(
    async (opts?: { force?: boolean; reason?: string }) => {
      const force = Boolean(opts?.force)
      if (!enabled) {
        setLoading(false)
        return
      }

      const shared = catalogSharedCache
      if (!force && shared.loadedOnce && shared.data !== null) {
        loadedOnceRef.current = true
        dataRef.current = shared.data
        setData(shared.data)
        setLoading(false)
        return
      }
      if (!force && loadedOnceRef.current && dataRef.current !== null) {
        setLoading(false)
        return
      }
      if (authLoading) {
        setLoading(true)
        return
      }

      setLoading(true)
      setError(null)

      if (!shared.inFlight) {
        shared.inFlight = (async () => {
          const { data: rows, error: err } = await supabase
            .from('catalog_questions')
            .select(CATALOG_PREVIEW_COLUMNS)
            .order('createdat', { ascending: false })
          if (err) throw err
          return (rows || []).map((row: any) => previewFromDbRow(row))
        })()
      }

      try {
        const mapped = await shared.inFlight
        catalogSharedCache.data = mapped
        catalogSharedCache.loadedOnce = true
        catalogSharedCache.inFlight = null
        catalogSharedCache.lastSyncAt = Date.now()
        setData(mapped)
        loadedOnceRef.current = true
        dataRef.current = mapped
        if (user?.id && mapped.length === 0 && !emptyHydrationRetryRef.current) {
          emptyHydrationRetryRef.current = true
          window.setTimeout(() => {
            setRetryTick((value) => value + 1)
          }, 350)
        }
      } catch (err: any) {
        shared.inFlight = null
        setError(err?.message || 'Catalog fetch failed')
        setData([])
      }
      setLoading(false)
    },
    [authLoading, user?.id, enabled],
  )

  useEffect(() => {
    setPreviewCacheUser(user?.id ?? null)
    const uid = user?.id ?? null
    const prev = prevAuthUserRef.current
    prevAuthUserRef.current = uid
    if ((prev && uid && prev !== uid) || (!uid && prev)) {
      catalogSharedCache.data = null
      catalogSharedCache.loadedOnce = false
      catalogSharedCache.inFlight = null
      catalogSharedCache.lastSyncAt = 0
      clearSearchPreviewCache()
      loadedOnceRef.current = false
      setData(null)
      dataRef.current = null
    }
  }, [user?.id])

  useEffect(() => {
    if (!enabled) return
    const shared = catalogSharedCache
    if (!shared.loadedOnce || !shared.data) return
    const ageMs = Date.now() - Number(shared.lastSyncAt || 0)
    if (ageMs < 60_000) return
    void load({ force: true, reason: 'stale-preview-refresh' })
  }, [enabled, load])

  useEffect(() => {
    dataRef.current = data
  }, [data])

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    load()
  }, [load, retryTick, enabled])

  useEffect(() => {
    if (!enabled) return
    if (!enableRealtime || realtimeDisabledRef.current) return

    const bus = catalogRealtimeBus
    const subscriber: RealtimeSubscriber = (payload) => {
      const slimNew = previewFromRealtimePayload(payload?.new)
      const slimOld = previewFromRealtimePayload(payload?.old)
      const eventType = payload?.eventType

      const applyChange = (prev: CatalogQuestion[] | null) => {
        const current = Array.isArray(prev) ? [...prev] : []
        const id = (slimNew?.id ?? slimOld?.id) as string | null
        if (!id) return current

        if (eventType === 'INSERT' && slimNew) {
          const idx = current.findIndex((q) => q.id === id)
          if (idx >= 0) current[idx] = mergePreview(slimNew, current[idx])
          else current.unshift(slimNew)
        } else if (eventType === 'UPDATE' && slimNew) {
          const idx = current.findIndex((q) => q.id === id)
          if (idx >= 0) current[idx] = mergePreview({ ...current[idx], ...slimNew }, current[idx])
          else current.unshift(slimNew)
        } else if (eventType === 'DELETE') {
          const idx = current.findIndex((q) => q.id === id)
          if (idx >= 0) current.splice(idx, 1)
        }
        return current
      }

      const changedId = String(slimNew?.id ?? slimOld?.id ?? '')
      if (changedId) invalidateDetailAfterCatalogWrite(changedId)

      setData((prev) => {
        const updated = applyChange(prev)
        dataRef.current = updated
        catalogSharedCache.data = updated
        catalogSharedCache.loadedOnce = true
        catalogSharedCache.lastSyncAt = Date.now()
        return updated
      })

      clearSearchPreviewCache()
    }

    bus.subscribers.add(subscriber)
    bus.refCount += 1

    if (!bus.channel) {
      const channel = supabase
        .channel('catalog_questions_changes_shared')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'catalog_questions' }, (payload) => {
          bus.subscribers.forEach((fn) => fn(payload))
        })
      channel.subscribe((status: string) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          realtimeDisabledRef.current = true
          setError('Catalog live sync unavailable; showing latest loaded data.')
          try {
            supabase.removeChannel(channel)
          } catch {
            /* ignore */
          }
          bus.channel = null
        }
      })
      bus.channel = channel
    } else if (bus.closeTimer) {
      clearTimeout(bus.closeTimer)
      bus.closeTimer = null
    }

    return () => {
      bus.subscribers.delete(subscriber)
      bus.refCount = Math.max(0, bus.refCount - 1)
      if (bus.refCount === 0 && bus.channel) {
        if (bus.closeTimer) clearTimeout(bus.closeTimer)
        bus.closeTimer = setTimeout(() => {
          if (bus.refCount === 0 && bus.channel) {
            try {
              supabase.removeChannel(bus.channel)
            } catch {
              /* ignore */
            }
            bus.channel = null
          }
          bus.closeTimer = null
        }, 1500)
      }
    }
  }, [enabled, enableRealtime])

  const ensureId = (q: Partial<CatalogQuestion>, index = 0): string =>
    q.id || `catalog-${Date.now()}-${Math.floor(Math.random() * 1000000)}-${index}`

  const addQuestions = useCallback<UseGlobalCatalogResult['addQuestions']>(
    async (q) => {
      const incoming = Array.isArray(q) ? q : [q]
      const normalized = await Promise.all(
        incoming.map(async (it, i) => {
          const id = ensureId(it, i)
          return {
            ...it,
            id,
            passageImagePath:
              it.passageImagePath ??
              (await uploadQuestionImage(it.passageImage ?? '', {
                scope: 'catalog',
                questionId: id,
                kind: 'passage',
              })),
            explanationImagePath:
              it.explanationImagePath ??
              (await uploadQuestionImage(it.explanationImage ?? '', {
                scope: 'catalog',
                questionId: id,
                kind: 'explanation',
              })),
          }
        }),
      )
      const rows = normalized.map((it) => toDb(it))

      const { data: insertedRows, error: err } = await supabase
        .from('catalog_questions')
        .upsert(rows, { onConflict: 'id' })
        .select(CATALOG_PREVIEW_COLUMNS)

      if (err) {
        setError(
          err.message.includes('violates row-level security')
            ? 'Admin access required to add catalog questions.'
            : err.message,
        )
        return false
      }

      normalized.forEach((nq) => deleteQuestionDetailCached('catalog', String(nq.id)))

      setData((prev) => {
        const current = Array.isArray(prev) ? [...prev] : []
        const map = new Map<string, CatalogQuestion>()
        current.forEach((r) => map.set(r.id, r))
        const mappedList =
          Array.isArray(insertedRows) && insertedRows.length > 0
            ? insertedRows.map((row: any) => previewFromDbRow(row))
            : normalized.map((it) => catalogQuestionToPreview(it as CatalogQuestion))
        mappedList.forEach((mapped) => map.set(String(mapped.id), mapped))
        const next = Array.from(map.values()).sort(
          (a, b) =>
            new Date(b.lastUpdated || '').getTime() - new Date(a.lastUpdated || '').getTime(),
        )
        dataRef.current = next
        commitToSharedCache(next, 'addQuestions')
        return next
      })
      clearSearchPreviewCache()
      return true
    },
    [commitToSharedCache],
  )

  const updateQuestion = useCallback<UseGlobalCatalogResult['updateQuestion']>(
    async (id, patch) => {
      const { data: existingRow } = await supabase
        .from('catalog_questions')
        .select('passage_image_path, explanation_image_path')
        .eq('id', id)
        .maybeSingle()
      const dbPatch = toDb({
        ...patch,
        id,
        passageImagePath:
          patch.passageImage === null
            ? null
            : (patch.passageImagePath ??
              (await uploadQuestionImage(patch.passageImage ?? '', {
                scope: 'catalog',
                questionId: id,
                kind: 'passage',
              }))),
        explanationImagePath:
          patch.explanationImage === null
            ? null
            : (patch.explanationImagePath ??
              (await uploadQuestionImage(patch.explanationImage ?? '', {
                scope: 'catalog',
                questionId: id,
                kind: 'explanation',
              }))),
      })
      const { error: err } = await supabase.from('catalog_questions').update(dbPatch).eq('id', id)

      if (err) {
        setError(
          err.message.includes('violates row-level security')
            ? 'Admin access required to update catalog questions.'
            : err.message,
        )
        return false
      }
      if (existingRow?.passage_image_path && existingRow.passage_image_path !== dbPatch.passage_image_path) {
        await removeIfUnused(existingRow.passage_image_path)
      }
      if (
        existingRow?.explanation_image_path &&
        existingRow.explanation_image_path !== dbPatch.explanation_image_path
      ) {
        await removeIfUnused(existingRow.explanation_image_path)
      }
      invalidateDetailAfterCatalogWrite(id)
      setData((prev) => {
        const current = Array.isArray(prev) ? [...prev] : []
        const idx = current.findIndex((q) => q.id === id)
        if (idx >= 0) {
          current[idx] = catalogQuestionToPreview({
            ...current[idx],
            ...patch,
            id,
            origin: 'catalog',
            lastUpdated: new Date().toISOString(),
          } as CatalogQuestion)
        }
        dataRef.current = current
        commitToSharedCache(current, 'updateQuestion')
        return current
      })
      clearSearchPreviewCache()
      return true
    },
    [removeIfUnused, commitToSharedCache],
  )

  const deleteQuestion = useCallback<UseGlobalCatalogResult['deleteQuestion']>(
    async (id) => {
      const { data: existingRow } = await supabase
        .from('catalog_questions')
        .select('passage_image_path, explanation_image_path')
        .eq('id', id)
        .maybeSingle()
      const { error: err } = await supabase.from('catalog_questions').delete().eq('id', id)
      if (err) {
        setError(
          err.message.includes('violates row-level security')
            ? 'Admin access required to delete catalog questions.'
            : err.message,
        )
        return false
      }
      await removeIfUnused(existingRow?.passage_image_path)
      await removeIfUnused(existingRow?.explanation_image_path)
      deleteQuestionDetailCached('catalog', id)
      setData((prev) => {
        const next = Array.isArray(prev) ? prev.filter((q) => q.id !== id) : prev
        dataRef.current = next
        commitToSharedCache(next, 'deleteQuestion')
        return next
      })
      clearSearchPreviewCache()
      return true
    },
    [removeIfUnused, commitToSharedCache],
  )

  const bulkDeleteQuestions = useCallback<UseGlobalCatalogResult['bulkDeleteQuestions']>(
    async (ids) => {
      if (!ids || ids.length === 0) return true
      const { error: err } = await supabase.from('catalog_questions').delete().in('id', ids)
      if (err) {
        setError(
          err.message.includes('violates row-level security')
            ? 'Admin access required to delete catalog questions.'
            : err.message,
        )
        return false
      }
      const idSet = new Set(ids)
      idSet.forEach((cid) => deleteQuestionDetailCached('catalog', String(cid)))
      setData((prev) => {
        const next = Array.isArray(prev) ? prev.filter((q) => !idSet.has(q.id)) : prev
        dataRef.current = next
        commitToSharedCache(next, 'bulkDeleteQuestions')
        return next
      })
      clearSearchPreviewCache()
      return true
    },
    [commitToSharedCache],
  )

  return {
    data,
    loading,
    error,
    refresh: () => load({ force: true, reason: 'manual-refresh' }),
    addQuestions,
    updateQuestion,
    deleteQuestion,
    bulkDeleteQuestions,
  }
}

export function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const { user } = useAuth()

  const adminCacheRef = useRef(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const userId = user?.id ?? null
        if (!userId) {
          setIsAdmin(false)
          setLoading(false)
          return
        }

        const g: any = globalThis as any
        if (!g.__satlogAdminCache) {
          g.__satlogAdminCache = { userId: null, value: null, inFlight: null }
        }
        const cache = g.__satlogAdminCache as {
          userId: string | null
          value: boolean | null
          inFlight: Promise<boolean> | null
        }

        if (cache.userId === userId && cache.value !== null) {
          setIsAdmin(Boolean(cache.value))
          setLoading(false)
          return
        }

        setLoading(true)

        if (!cache.inFlight || cache.userId !== userId) {
          cache.userId = userId
          cache.inFlight = (async () => {
            const { data, error: err } = await supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle()
            if (err) throw err
            return Boolean(data)
          })()
        }

        const value = await cache.inFlight
        if (!active) return
        cache.value = value
        cache.inFlight = null
        setIsAdmin(Boolean(value))
      } catch (e: any) {
        if (active) {
          setError(e.message)
          setIsAdmin(false)
        }
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [user?.id])

  void adminCacheRef
  return { isAdmin, loading, error }
}

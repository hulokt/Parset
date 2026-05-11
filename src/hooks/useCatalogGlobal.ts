import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { getQuestionImageSignedUrl, isQuestionImageStoragePath, questionImageBucket, uploadQuestionImage } from '../lib/questionImageStorage'

const CATALOG_SELECT_COLUMNS =
  'id, section, domain, questiontype, passagetext, passage_image_path, questiontext, answerchoices, correctanswer, explanation, explanation_image_path, difficulty, question_bank_item_id, explanation_video_url, is_bluebook, createdat, lastupdated'
const CATALOG_LIGHT_COLUMNS =
  'id, section, domain, questiontype, difficulty, question_bank_item_id, is_bluebook, createdat, lastupdated'

type CatalogCacheEntry = {
  data: CatalogQuestion[] | null
  loadedOnce: boolean
  inFlight: Promise<CatalogQuestion[]> | null
  lastSyncAt?: number
}

// Module-level cache so multiple pages don't refetch the same catalog.
// Keyed by lightweight mode because payload differs.
const catalogCache: Record<'light' | 'full', CatalogCacheEntry> = {
  light: { data: null, loadedOnce: false, inFlight: null, lastSyncAt: 0 },
  full: { data: null, loadedOnce: false, inFlight: null, lastSyncAt: 0 },
}

export interface CatalogQuestion {
  id: string
  /** Always `catalog` in the app; not stored in the database. */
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
  /** College Board / SAT question bank item id (external id). */
  questionBankItemId?: string | null
  /** Optional link (e.g. YouTube) for a video explanation. */
  explanationVideoUrl?: string | null
  /** Whether this item appears in Bluebook. */
  isBluebook?: boolean
  /** Catalog rows are always visible; kept for unified question list typing. */
  hidden?: boolean
  createdAt?: string
  lastUpdated?: string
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
type UseGlobalCatalogOptions = {
  lightweight?: boolean
  enableRealtime?: boolean
  /** When false, skips fetching (for lazy-load / route gating). */
  enabled?: boolean
}

type RealtimeSubscriber = (payload: any) => void
type RealtimeBus = {
  channel: any | null
  refCount: number
  subscribers: Set<RealtimeSubscriber>
  closeTimer: any | null
}

const catalogRealtimeBus: Record<'light' | 'full', RealtimeBus> = {
  light: { channel: null, refCount: 0, subscribers: new Set(), closeTimer: null },
  full: { channel: null, refCount: 0, subscribers: new Set(), closeTimer: null },
}

function devLog(_label: string, _details: any) {
  // debug logging removed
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
  const [data, setData] = useState<CatalogQuestion[] | null>(null)
  const dataRef = useRef<CatalogQuestion[] | null>(null)
  const loadedOnceRef = useRef(false)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const emptyHydrationRetryRef = useRef(false)
  const realtimeDisabledRef = useRef(false)
  const lightweight = options?.lightweight ?? false
  const enableRealtime = options?.enableRealtime ?? true
  const enabled = options?.enabled ?? true
  const cacheKey: 'light' | 'full' = lightweight ? 'light' : 'full'

  const commitToSharedCache = useCallback((next: CatalogQuestion[] | null, reason = 'commit') => {
    const shared = catalogCache[cacheKey]
    catalogCache[cacheKey] = {
      ...shared,
      data: next,
      loadedOnce: next !== null,
      inFlight: null,
      lastSyncAt: Date.now(),
    }
    devLog('[Catalog Cache Updated]', {
      cacheKey,
      reason,
      size: Array.isArray(next) ? next.length : 0,
    })
  }, [cacheKey])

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

  const fromDb = (r: any): CatalogQuestion => ({
    id: r.id,
    origin: 'catalog',
    section: r.section,
    domain: r.domain,
    questionType: r.questiontype,
    passageText: r.passagetext,
    passageImage: r.passage_image_path,
    passageImagePath: r.passage_image_path ?? null,
    questionText: r.questiontext,
    answerChoices: r.answerchoices,
    correctAnswer: r.correctanswer,
    explanation: r.explanation,
    explanationImage: r.explanation_image_path,
    explanationImagePath: r.explanation_image_path ?? null,
    difficulty: r.difficulty,
    questionBankItemId: r.question_bank_item_id ?? null,
    explanationVideoUrl: r.explanation_video_url ?? null,
    isBluebook: Boolean(r.is_bluebook),
    hidden: false,
    createdAt: r.createdat,
    lastUpdated: r.lastupdated,
  })

  const load = useCallback(async (opts?: { force?: boolean; reason?: string }) => {
    const force = Boolean(opts?.force)
    if (!enabled) {
      setLoading(false)
      return
    }
    // Shared cache: if another page already loaded this mode, reuse it.
    const shared = catalogCache[cacheKey]
    if (!force && shared.loadedOnce && shared.data !== null) {
      loadedOnceRef.current = true
      dataRef.current = shared.data
      setData(shared.data)
      setLoading(false)
      return
    }
    // Cache guard: catalog is global; avoid refetching on route re-entry.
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
    // (debug logs removed)
    // Deduplicate concurrent loads across pages.
    if (!shared.inFlight) {
      shared.inFlight = (async () => {
        const { data: rows, error: err } = await supabase
          .from('catalog_questions')
          .select(lightweight ? CATALOG_LIGHT_COLUMNS : CATALOG_SELECT_COLUMNS)
          .order('createdat', { ascending: false })
        if (err) throw err
        const mapped = await Promise.all((rows || []).map(async (row: any) => {
          const mappedRow = fromDb(row)
          if (lightweight) return mappedRow
          const passageImage = mappedRow.passageImagePath
            ? await getQuestionImageSignedUrl(mappedRow.passageImagePath)
            : mappedRow.passageImage ?? null
          const explanationImage = mappedRow.explanationImagePath
            ? await getQuestionImageSignedUrl(mappedRow.explanationImagePath)
            : mappedRow.explanationImage ?? null
          return { ...mappedRow, passageImage, explanationImage }
        }))
        return mapped
      })()
    }

    try {
      const mapped = await shared.inFlight
      catalogCache[cacheKey] = { data: mapped, loadedOnce: true, inFlight: null, lastSyncAt: Date.now() }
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
  }, [authLoading, user?.id, lightweight, enabled, cacheKey])

  // If the user navigates away while unsubscribed, they can miss changes.
  // On next mount, do ONE refresh if the cache is stale (time-based).
  useEffect(() => {
    if (!enabled) return
    const shared = catalogCache[cacheKey]
    if (!shared.loadedOnce || !shared.data) return
    const ageMs = Date.now() - Number(shared.lastSyncAt || 0)
    if (ageMs < 60_000) return
    // (debug logs removed)
    void load({ force: true, reason: 'stale-refresh' })
  }, [enabled, cacheKey, load])

  useEffect(() => {
    dataRef.current = data
  }, [data])

  useEffect(() => {
    load()
  }, [load, retryTick])

  // Realtime sync
  const imageHydrateTimersRef = useRef<Record<string, any>>({})
  useEffect(() => {
    if (!enabled) return
    if (!enableRealtime || realtimeDisabledRef.current) return

    const bus = catalogRealtimeBus[cacheKey]
    const subscriber: RealtimeSubscriber = (payload) => {
      const nextRow = payload?.new ? fromDb(payload.new) : null
      const oldRow = payload?.old ? fromDb(payload.old) : null
      const eventType = payload?.eventType

      devLog('[Catalog Realtime Event]', {
        table: 'catalog_questions',
        cacheKey,
        eventType,
        id: nextRow?.id ?? oldRow?.id ?? null,
      })

      const applyChange = (prev: CatalogQuestion[] | null) => {
        const current = Array.isArray(prev) ? [...prev] : []
        const id = nextRow?.id ?? oldRow?.id ?? null
        if (!id) return current
        if (eventType === 'INSERT') {
          if (nextRow) {
            const idx = current.findIndex((q) => q.id === id)
            if (idx >= 0) current[idx] = nextRow
            else current.unshift(nextRow)
          }
        } else if (eventType === 'UPDATE') {
          if (nextRow) {
            const idx = current.findIndex((q) => q.id === id)
            if (idx >= 0) current[idx] = { ...current[idx], ...nextRow }
          }
        } else if (eventType === 'DELETE') {
          const idx = current.findIndex((q) => q.id === id)
          if (idx >= 0) current.splice(idx, 1)
        }
        return current
      }

      setData((prev) => {
        const updated = applyChange(prev)
        dataRef.current = updated
        const shared = catalogCache[cacheKey]
        catalogCache[cacheKey] = { ...shared, data: updated, loadedOnce: true, lastSyncAt: Date.now() }
        devLog('[Catalog Cache Updated]', { cacheKey, size: updated.length, reason: 'realtime' })
        return updated
      })

      // For full mode, hydrate signed image URLs for the changed row without refetching the whole catalog.
      if (!lightweight && nextRow?.id) {
        const id = nextRow.id
        if (imageHydrateTimersRef.current[id]) {
          clearTimeout(imageHydrateTimersRef.current[id])
        }
        imageHydrateTimersRef.current[id] = setTimeout(async () => {
          try {
            const p = nextRow.passageImagePath
            const e = nextRow.explanationImagePath
            const [passageImage, explanationImage] = await Promise.all([
              p ? getQuestionImageSignedUrl(p) : Promise.resolve(null),
              e ? getQuestionImageSignedUrl(e) : Promise.resolve(null),
            ])
            setData((prev) => {
              const list = Array.isArray(prev) ? [...prev] : []
              const idx = list.findIndex((q) => q.id === id)
              if (idx < 0) return prev
              list[idx] = { ...list[idx], passageImage, explanationImage }
              dataRef.current = list
              const shared = catalogCache[cacheKey]
              catalogCache[cacheKey] = { ...shared, data: list, loadedOnce: true }
              return list
            })
          } catch {
            // ignore image hydrate errors
          }
        }, 250)
      }
    }

    bus.subscribers.add(subscriber)
    bus.refCount += 1

    // Create the channel once per cacheKey for the whole session.
    if (!bus.channel) {
      const channelName = `catalog_questions_changes_${cacheKey}`
      devLog('[Catalog Realtime Subscribe]', { channelName, table: 'catalog_questions', cacheKey })
      const channel = supabase
        .channel(channelName)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'catalog_questions' }, (payload) => {
          bus.subscribers.forEach((fn) => fn(payload))
        })
      channel.subscribe((status: string) => {
        devLog('[Catalog Realtime Status]', { channelName, status })
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          realtimeDisabledRef.current = true
          setError('Catalog live sync unavailable; showing latest loaded data.')
          try { supabase.removeChannel(channel) } catch {}
          bus.channel = null
        }
      })
      bus.channel = channel
    } else if (bus.closeTimer) {
      // If we were about to close the channel (dev StrictMode / fast remount),
      // cancel that and keep it alive.
      clearTimeout(bus.closeTimer)
      bus.closeTimer = null
    }

    return () => {
      bus.subscribers.delete(subscriber)
      bus.refCount = Math.max(0, bus.refCount - 1)
      if (bus.refCount === 0 && bus.channel) {
        // Grace period prevents subscribe/unsubscribe flapping in dev (React 18 StrictMode)
        // and quick route transitions.
        devLog('[Catalog Realtime Unsubscribe]', { cacheKey, reason: 'refCount=0 (grace)' })
        if (bus.closeTimer) clearTimeout(bus.closeTimer)
        bus.closeTimer = setTimeout(() => {
          if (bus.refCount === 0 && bus.channel) {
            devLog('[Catalog Realtime Close]', { cacheKey })
            try { supabase.removeChannel(bus.channel) } catch {}
            bus.channel = null
          }
          bus.closeTimer = null
        }, 1500)
      }
    }
  }, [enabled, enableRealtime, cacheKey, lightweight])

  const ensureId = (q: Partial<CatalogQuestion>, index = 0): string => {
    return q.id || `catalog-${Date.now()}-${Math.floor(Math.random() * 1000000)}-${index}`
  }

  // ── Catalog mutation helpers ─────────────────────────────────────────────
  //
  // All write operations on catalog_questions are admin-only (enforced by
  // RLS: see migration 20260307_security_refactor.sql).  If a non-admin
  // somehow reaches these functions the RLS policy will reject the request
  // with a permission error, which is surfaced via setError().
  //
  // The client-side isAdmin() check in useIsAdmin() below provides a fast
  // UX guard — hiding admin UI from non-admins before any request is made.
  // It is NOT a substitute for server-side RLS.

  const addQuestions = useCallback<UseGlobalCatalogResult['addQuestions']>(async (q) => {
    const incoming = Array.isArray(q) ? q : [q]
    const normalized = await Promise.all(incoming.map(async (it, i) => {
      const id = ensureId(it, i)
      return {
        ...it,
        id,
        passageImagePath: it.passageImagePath ?? await uploadQuestionImage(it.passageImage ?? '', { scope: 'catalog', questionId: id, kind: 'passage' }),
        explanationImagePath: it.explanationImagePath ?? await uploadQuestionImage(it.explanationImage ?? '', { scope: 'catalog', questionId: id, kind: 'explanation' }),
      }
    }))
    const rows = normalized.map((it) => toDb(it))

    const { error: err } = await supabase
      .from('catalog_questions')
      .upsert(rows, { onConflict: 'id' })

    if (err) {
      setError(
        err.message.includes('violates row-level security')
          ? 'Admin access required to add catalog questions.'
          : err.message
      )
      return false
    }
    // Optimistic local update (realtime will also fire, but this keeps
    // the UI snappy when realtime latency is high)
    setData(prev => {
      const current = Array.isArray(prev) ? [...prev] : []
      const map = new Map<string, CatalogQuestion>()
      current.forEach(r => map.set(r.id, r))
      const nowIso = new Date().toISOString()
      rows.forEach(rdb => {
        const r = fromDb({ ...rdb, createdat: nowIso, lastupdated: nowIso })
        map.set(r.id, r)
      })
      const next = Array.from(map.values()).sort((a, b) =>
        new Date(b.lastUpdated || '').getTime() - new Date(a.lastUpdated || '').getTime()
      )
      dataRef.current = next
      commitToSharedCache(next, 'addQuestions')
      return next
    })
    return true
  }, [commitToSharedCache])

  const updateQuestion = useCallback<UseGlobalCatalogResult['updateQuestion']>(async (id, patch) => {
    const { data: existingRow } = await supabase
      .from('catalog_questions')
      .select('passage_image_path, explanation_image_path')
      .eq('id', id)
      .maybeSingle()
    const dbPatch = toDb({
      ...patch,
      id,
      passageImagePath: patch.passageImage === null
        ? null
        : (patch.passageImagePath ?? await uploadQuestionImage(patch.passageImage ?? '', { scope: 'catalog', questionId: id, kind: 'passage' })),
      explanationImagePath: patch.explanationImage === null
        ? null
        : (patch.explanationImagePath ?? await uploadQuestionImage(patch.explanationImage ?? '', { scope: 'catalog', questionId: id, kind: 'explanation' })),
    })
    const { error: err } = await supabase
      .from('catalog_questions')
      .update(dbPatch)
      .eq('id', id)

    if (err) {
      setError(
        err.message.includes('violates row-level security')
          ? 'Admin access required to update catalog questions.'
          : err.message
      )
      return false
    }
    if (existingRow?.passage_image_path && existingRow.passage_image_path !== dbPatch.passage_image_path) {
      await removeIfUnused(existingRow.passage_image_path)
    }
    if (existingRow?.explanation_image_path && existingRow.explanation_image_path !== dbPatch.explanation_image_path) {
      await removeIfUnused(existingRow.explanation_image_path)
    }
    setData(prev => {
      const current = Array.isArray(prev) ? [...prev] : []
      const idx = current.findIndex(q => q.id === id)
      if (idx >= 0) {
        current[idx] = {
          ...current[idx],
          ...patch,
          origin: 'catalog',
          lastUpdated: new Date().toISOString(),
        }
      }
      dataRef.current = current
      commitToSharedCache(current, 'updateQuestion')
      return current
    })
    return true
  }, [removeIfUnused])

  const deleteQuestion = useCallback<UseGlobalCatalogResult['deleteQuestion']>(async (id) => {
    const { data: existingRow } = await supabase
      .from('catalog_questions')
      .select('passage_image_path, explanation_image_path')
      .eq('id', id)
      .maybeSingle()
    const { error: err } = await supabase
      .from('catalog_questions')
      .delete()
      .eq('id', id)
    if (err) {
      setError(
        err.message.includes('violates row-level security')
          ? 'Admin access required to delete catalog questions.'
          : err.message
      )
      return false
    }
    await removeIfUnused(existingRow?.passage_image_path)
    await removeIfUnused(existingRow?.explanation_image_path)
    setData(prev => {
      const next = (Array.isArray(prev) ? prev.filter(q => q.id !== id) : prev)
      dataRef.current = next
      commitToSharedCache(next, 'deleteQuestion')
      return next
    })
    return true
  }, [removeIfUnused])

  const bulkDeleteQuestions = useCallback<UseGlobalCatalogResult['bulkDeleteQuestions']>(async (ids) => {
    if (!ids || ids.length === 0) return true
    const { error: err } = await supabase
      .from('catalog_questions')
      .delete()
      .in('id', ids)
    if (err) {
      setError(
        err.message.includes('violates row-level security')
          ? 'Admin access required to delete catalog questions.'
          : err.message
      )
      return false
    }
    const idSet = new Set(ids)
    setData(prev => {
      const next = (Array.isArray(prev) ? prev.filter(q => !idSet.has(q.id)) : prev)
      dataRef.current = next
      commitToSharedCache(next, 'bulkDeleteQuestions')
      return next
    })
    return true
  }, [commitToSharedCache])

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

// Simple admin check hook: returns true if current user exists in admin list
export function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const { user } = useAuth()

  // Session-scoped cache (module-level) so page switches don't refetch.
  // Keyed by userId; cleared naturally when userId becomes null on sign-out.
  // (Per-hook `useRef` was not sufficient because the hook remounts across routes.)
  // eslint-disable-next-line react-hooks/rules-of-hooks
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

        // Module-level storage
        const g: any = globalThis as any
        if (!g.__satlogAdminCache) {
          g.__satlogAdminCache = { userId: null, value: null, inFlight: null }
        }
        const cache = g.__satlogAdminCache as { userId: string | null; value: boolean | null; inFlight: Promise<boolean> | null }

        // Cache hit
        if (cache.userId === userId && cache.value !== null) {
          // (debug logs removed)
          setIsAdmin(Boolean(cache.value))
          setLoading(false)
          return
        }

        setLoading(true)
        // (debug logs removed)

        // Deduplicate concurrent checks
        if (!cache.inFlight || cache.userId !== userId) {
          cache.userId = userId
          cache.inFlight = (async () => {
            const { data, error: err } = await supabase
              .from('admins')
              .select('user_id')
              .eq('user_id', userId)
              .maybeSingle()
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
    return () => { active = false }
  }, [user?.id])

  return { isAdmin, loading, error }
}



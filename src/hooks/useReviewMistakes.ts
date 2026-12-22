// @ts-nocheck
// Review Mistakes data — official misses from practice stats plus logged user_questions rows.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { getCatalogSharedPreviews } from './useCatalogGlobal'
import { getCatalogPreview } from '../lib/localCatalog'
import { getUserQuestionsSharedPreviews, subscribeUserQuestionsRevision } from './useUserQuestions'
import {
  getQuestionBankSummaryCache,
  setQuestionBankSummaryCache,
} from '../lib/questionBankSummaryCache'
import {
  loadOfficialPracticeData,
  getOfficialPracticeLatestCache,
} from '../lib/officialPracticeLatestCache'
import {
  deriveOfficialPracticeStatus,
  isUnresolvedOfficialMiss,
  type OfficialPracticeStatus,
} from '../lib/questionAttemptStatus'
import {
  clearAllReviewMistakesCaches,
  getCatalogMissesCache,
  getLoggedMistakesCache,
  getLoggedMistakesCountCache,
  loadLoggedMistakesCountDeduped,
  setCatalogMissesCache,
  setLoggedMistakesCache,
  setLoggedMistakesCountCache,
  type ReviewMistakeRow,
} from '../lib/reviewMistakesCache'
import { getQuizResponsesRevision } from './useRelationalData'

export type { ReviewMistakeRow }

const USER_PREVIEW_COLUMNS =
  'id, origin, section, domain, questiontype, difficulty, preview_text, hidden, createdat, lastupdated'

function isVisibleLoggedRow(hidden: unknown): boolean {
  return hidden !== true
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

function mapLoggedMistakeFromPreview(row: {
  id: string
  section?: string
  domain?: string
  questionType?: string
  difficulty?: string
  previewText?: string
  createdAt?: string
  lastUpdated?: string
  hidden?: boolean
}): ReviewMistakeRow {
  const created = row.createdAt || row.lastUpdated || ''
  return {
    id: String(row.id),
    origin: 'user',
    section: String(row.section ?? ''),
    domain: String(row.domain ?? ''),
    questionType: String(row.questionType ?? ''),
    difficulty: String(row.difficulty ?? 'Medium'),
    previewText: String(row.previewText ?? ''),
    lastWrongAt: created ? String(created) : '',
    userAnswer: null,
    correctAnswer: null,
    status: 'Logged',
    explanationVideoUrl: null,
    hidden: Boolean(row.hidden),
    mistakeKind: 'logged',
  }
}

type HookResult = {
  data: ReviewMistakeRow[] | null
  catalogMisses: ReviewMistakeRow[] | null
  loggedMistakes: ReviewMistakeRow[] | null
  loggedCount: number | null
  loading: boolean
  error: string | null
  refreshData: () => Promise<void>
}

function fetchLoggedMistakesCountFromDb(userId: string): Promise<number> {
  return supabase
    .from('user_questions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .or('hidden.is.null,hidden.eq.false')
    .then(({ count, error }) => (error ? 0 : count ?? 0))
}

function mapLoggedFromShared(): ReviewMistakeRow[] {
  const userShared = getUserQuestionsSharedPreviews()
  if (!userShared?.length) return []
  return userShared
    .filter((q) => isVisibleLoggedRow(q.hidden))
    .map((q) =>
      mapLoggedMistakeFromPreview({
        id: String(q.id),
        section: q.section,
        domain: q.domain,
        questionType: q.questionType,
        difficulty: q.difficulty,
        previewText: q.previewText,
        createdAt: q.createdAt,
        lastUpdated: q.lastUpdated,
        hidden: q.hidden,
      }),
    )
    .sort((a, b) => new Date(b.lastWrongAt || 0).getTime() - new Date(a.lastWrongAt || 0).getTime())
}

async function fetchLoggedMistakesFromDb(userId: string): Promise<ReviewMistakeRow[]> {
  const { data: userRows, error } = await supabase
    .from('user_questions')
    .select(USER_PREVIEW_COLUMNS)
    .eq('user_id', userId)
    .order('lastupdated', { ascending: false })
  if (error) throw error
  return (userRows ?? [])
    .filter((row) => isVisibleLoggedRow(row.hidden))
    .map((row) =>
      mapLoggedMistakeFromPreview({
        id: String(row.id),
        section: row.section,
        domain: row.domain,
        questionType: row.questiontype,
        difficulty: row.difficulty,
        previewText: row.preview_text,
        createdAt: row.createdat,
        lastUpdated: row.lastupdated,
        hidden: row.hidden,
      }),
    )
    .sort((a, b) => new Date(b.lastWrongAt || 0).getTime() - new Date(a.lastWrongAt || 0).getTime())
}

async function resolveLoggedMistakes(userId: string): Promise<ReviewMistakeRow[]> {
  const cached = getLoggedMistakesCache(userId)
  if (cached) return cached
  const fromShared = mapLoggedFromShared()
  if (fromShared.length) {
    setLoggedMistakesCache(userId, fromShared)
    return fromShared
  }
  const fromDb = await fetchLoggedMistakesFromDb(userId)
  setLoggedMistakesCache(userId, fromDb)
  return fromDb
}

function statusForReviewRow(
  counts: { correctCount: number; incorrectCount: number } | undefined,
  latest: { isCorrect: boolean } | undefined,
): OfficialPracticeStatus {
  return deriveOfficialPracticeStatus(counts, latest as any)
}

// Join practice summary + latest attempt to find catalog questions still marked wrong.
async function buildCatalogMisses(userId: string): Promise<ReviewMistakeRow[]> {
  let summaryById = getQuestionBankSummaryCache(userId)
  let latestMap = getOfficialPracticeLatestCache(userId)
  if (!summaryById || !latestMap) {
    const practice = await loadOfficialPracticeData(userId)
    summaryById = practice.summary
    latestMap = practice.latestAttempts
    setQuestionBankSummaryCache(userId, summaryById)
  }

  const unresolvedIds: string[] = []
  for (const [qid, latest] of latestMap.entries()) {
    const counts = summaryById[qid]
    if (isUnresolvedOfficialMiss(counts, latest)) {
      unresolvedIds.push(qid)
    }
  }

  const previewById = new Map<string, ReviewMistakeRow>()
  const catalogShared = getCatalogSharedPreviews()
  if (catalogShared?.length) {
    const catalogById = new Map(catalogShared.map((q) => [String(q.id), q]))
    for (const id of unresolvedIds) {
      const row = catalogById.get(id)
      if (row) previewById.set(id, mapCatalogFromShared(row))
    }
  }

  const missingCatalogIds = unresolvedIds.filter((id) => !previewById.has(id))
  for (const id of missingCatalogIds) {
    const preview = getCatalogPreview(id)
    if (preview) {
      previewById.set(id, mapCatalogFromShared(preview as any))
    }
  }

  const catalogMerged: ReviewMistakeRow[] = []
  for (const qid of unresolvedIds) {
    const previewBase = previewById.get(qid)
    const latest = latestMap.get(qid)
    if (!previewBase || !latest) continue

    const counts = summaryById[qid]
    const status = statusForReviewRow(counts, latest) as ReviewMistakeRow['status']

    catalogMerged.push({
      ...previewBase,
      lastWrongAt: latest.answeredAt,
      userAnswer: latest.userAnswer ?? null,
      correctAnswer: latest.correctAnswer ?? null,
      mistakeKind: 'catalog_miss',
      status: status === 'Mixed' ? 'Mixed' : 'Wrong',
      timesMissed: Number(counts?.incorrectCount) || 1,
    })
  }

  catalogMerged.sort(
    (a, b) => new Date(b.lastWrongAt).getTime() - new Date(a.lastWrongAt).getTime(),
  )
  return catalogMerged
}

export function useReviewMistakes(options?: {
  enabled?: boolean
  loadLoggedMistakes?: boolean
}): HookResult {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const loadLoggedMistakes = options?.loadLoggedMistakes ?? false
  const [data, setData] = useState<ReviewMistakeRow[] | null>(null)
  const [catalogMisses, setCatalogMisses] = useState<ReviewMistakeRow[] | null>(null)
  const [loggedMistakes, setLoggedMistakes] = useState<ReviewMistakeRow[] | null>(null)
  const [loggedCount, setLoggedCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const catalogLoadInFlightRef = useRef(false)
  const loggedLoadInFlightRef = useRef(false)
  const loggedMistakesRef = useRef<ReviewMistakeRow[] | null>(null)
  const catalogMissesRef = useRef<ReviewMistakeRow[] | null>(null)

  useEffect(() => {
    loggedMistakesRef.current = loggedMistakes
  }, [loggedMistakes])

  useEffect(() => {
    catalogMissesRef.current = catalogMisses
  }, [catalogMisses])

  const mergeData = useCallback((logged: ReviewMistakeRow[] | null, catalog: ReviewMistakeRow[] | null) => {
    setData([...(logged ?? []), ...(catalog ?? [])])
  }, [])

  const applyCatalog = useCallback(
    (catalog: ReviewMistakeRow[]) => {
      setCatalogMisses(catalog)
      mergeData(loggedMistakesRef.current, catalog)
    },
    [mergeData],
  )

  const applyLogged = useCallback(
    (logged: ReviewMistakeRow[], catalog: ReviewMistakeRow[] | null) => {
      setLoggedMistakes(logged)
      loggedMistakesRef.current = logged
      setLoggedCount(logged.length)
      setLoggedMistakesCountCache(userId!, logged.length)
      mergeData(logged, catalog)
    },
    [mergeData, userId],
  )

  useLayoutEffect(() => {
    if (!enabled || !userId) return
    const countCached = getLoggedMistakesCountCache(userId)
    if (countCached != null) setLoggedCount(countCached)
    const loggedCached = getLoggedMistakesCache(userId)
    if (loggedCached) {
      setLoggedMistakes(loggedCached)
      loggedMistakesRef.current = loggedCached
      setLoggedCount(loggedCached.length)
    }
    const catalogCached = getCatalogMissesCache(userId)
    if (catalogCached) {
      setCatalogMisses(catalogCached)
      mergeData(loggedCached ?? loggedMistakesRef.current, catalogCached)
      setLoading(false)
    }
  }, [enabled, userId, mergeData])

  const ensureLoggedCount = useCallback(async () => {
    if (!userId) return
    const shared = getUserQuestionsSharedPreviews()
    if (shared) {
      const visible = shared.filter((q) => isVisibleLoggedRow(q.hidden)).length
      setLoggedCount(visible)
      setLoggedMistakesCountCache(userId, visible)
      return
    }
    const count = await loadLoggedMistakesCountDeduped(userId, () =>
      fetchLoggedMistakesCountFromDb(userId),
    )
    setLoggedCount(count)
  }, [userId])

  const loadCatalog = useCallback(
    async (opts?: { force?: boolean }) => {
      if (!userId || catalogLoadInFlightRef.current) return
      const force = Boolean(opts?.force)
      if (force) clearAllReviewMistakesCaches()
      if (!force) {
        const catalogCached = getCatalogMissesCache(userId)
        if (catalogCached) {
          applyCatalog(catalogCached)
          setLoading(false)
          return
        }
      }
      catalogLoadInFlightRef.current = true
      setError(null)
      try {
        const catalogRows = await buildCatalogMisses(userId)
        setCatalogMissesCache(userId, catalogRows)
        applyCatalog(catalogRows)
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load mistakes')
        applyCatalog([])
      } finally {
        catalogLoadInFlightRef.current = false
        setLoading(false)
      }
    },
    [userId, applyCatalog],
  )

  const loadLoggedDetails = useCallback(
    async (opts?: { force?: boolean }) => {
      if (!userId || loggedLoadInFlightRef.current) return
      const force = Boolean(opts?.force)
      const catalogSnapshot = getCatalogMissesCache(userId) ?? catalogMissesRef.current ?? []
      if (!force) {
        const loggedCached = getLoggedMistakesCache(userId)
        if (loggedCached) {
          applyLogged(loggedCached, catalogSnapshot)
          return
        }
        const fromShared = mapLoggedFromShared()
        if (fromShared.length) {
          setLoggedMistakesCache(userId, fromShared)
          applyLogged(fromShared, catalogSnapshot)
          return
        }
      }
      loggedLoadInFlightRef.current = true
      setError(null)
      try {
        const loggedRows = await resolveLoggedMistakes(userId)
        setLoggedMistakesCache(userId, loggedRows)
        applyLogged(loggedRows, catalogSnapshot)
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load logged mistakes')
      } finally {
        loggedLoadInFlightRef.current = false
      }
    },
    [userId, applyLogged],
  )

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    if (!userId) {
      setData(null)
      setCatalogMisses(null)
      setLoggedMistakes(null)
      setLoggedCount(null)
      setLoading(false)
      return
    }
    void getQuizResponsesRevision(userId)
    setLoading(true)
    void (async () => {
      await Promise.all([loadCatalog({ force: false }), ensureLoggedCount()])
    })()
  }, [enabled, userId, loadCatalog, ensureLoggedCount])

  // Logged mistake rows load only when the Review Mistakes logged tab is open.
  useEffect(() => {
    if (!enabled || !userId || !loadLoggedMistakes) return
    void loadLoggedDetails({ force: false })
  }, [enabled, userId, loadLoggedMistakes, loadLoggedDetails])

  useEffect(() => {
    if (!enabled || !userId) return
    return subscribeUserQuestionsRevision((uid) => {
      if (uid !== userId) return
      const fromShared = mapLoggedFromShared()
      setLoggedMistakesCache(userId, fromShared)
      const catalogSnapshot = getCatalogMissesCache(userId) ?? catalogMissesRef.current ?? []
      applyLogged(fromShared, catalogSnapshot)
    })
  }, [enabled, userId, applyLogged])

  return {
    data,
    catalogMisses,
    loggedMistakes,
    loggedCount,
    loading,
    error,
    refreshData: async () => {
      clearAllReviewMistakesCaches()
      setLoading(true)
      await loadCatalog({ force: true })
      await ensureLoggedCount()
      if (loadLoggedMistakes) {
        await loadLoggedDetails({ force: true })
      }
    },
  }
}

// @ts-nocheck
// Supabase data layer for quizzes, answers, calendar events, and question-bank summaries.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  clearQuestionBankSummaryCache,
  getQuestionBankSummaryCache,
  setQuestionBankSummaryCache,
  type QuestionBankSummaryRow,
} from '../lib/questionBankSummaryCache'
import {
  clearOfficialPracticeLatestCache,
  loadOfficialPracticeData,
  mergeOfficialPracticeRows,
} from '../lib/officialPracticeLatestCache'
import {
  ANALYTICS_RESPONSE_SELECT_COLUMNS,
  isLegacyOrphanResponse,
} from '../lib/quizResponseFilters'
import type { LatestAttempt } from '../lib/questionAttemptStatus'
import { clearReviewMistakesCaches } from '../lib/reviewMistakesCache'
import { logSupabasePayload, supabase } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import {
  hasStoredAiAnalysis,
  mapRelationalQuizToLegacy,
  restoreQuestionReviewState,
  validIsoOrNull,
} from '../lib/dataAccess/relationalMappers'
import { getQuestionImageSignedUrl } from '../lib/questionImageStorage'
import {
  clearAllQuizDetailCacheEntries,
  deleteQuizDetailCached,
  getCoachingCached,
  getQuizDetailCached,
  putQuizDetailCached,
} from '../lib/quizDetailCache'
import { computeQuestionSourceProfile, questionSourceFromQuestion } from '../lib/questionSourceUtils'
import {
  clearQuizListCache,
  fetchQuizListDeduped,
  getCachedQuizListRows,
  type QuizListScope,
} from '../lib/quizListCache'
import {
  buildQuizSummaryFromRuntimeState,
  mergeUserAnswersOntoQuestions,
} from '../lib/quizSummary'
import { upsertQuizSummaryIntoCaches } from '../lib/quizCacheSync'
import { normalizeQuizNumber } from '../lib/quizNumbering'
import {
  CATALOG_VERSION,
  canonicalCatalogIdForWrite,
  getCatalogQuestions,
} from '../lib/localCatalog'
import { normalizeToAppQuestion } from '../lib/canonicalQuestion'
const QUIZ_SELECT_COLUMNS =
  'id,user_id,legacy_quiz_id,quiz_number,status,planned_for,started_at,completed_at,last_saved_at,score,total_questions,correct_count,time_spent_seconds,metadata,created_at,updated_at,ai_analysis_json'
// Default list payload: keep only fields needed to render quiz rows.
// Heavy JSON (`metadata`) and AI-coaching JSON (`ai_analysis_json`) are
// fetched only for quiz details via `ensureDetail`.
const QUIZ_LIST_SELECT_COLUMNS =
  'id,user_id,legacy_quiz_id,quiz_number,status,planned_for,started_at,completed_at,last_saved_at,score,total_questions,correct_count,time_spent_seconds,created_at,updated_at'
/** History list includes metadata so in-progress answered counts work without a dedicated column. */
const QUIZ_HISTORY_LIST_SELECT_COLUMNS = `${QUIZ_LIST_SELECT_COLUMNS},metadata`
/** Active/resume list includes metadata in one query — no separate metadata fetch. */
const QUIZ_ACTIVE_LIST_SELECT_COLUMNS = `${QUIZ_LIST_SELECT_COLUMNS},metadata`
const QUIZ_QUESTION_SELECT_COLUMNS =
  'id,quiz_id,user_id,question_id,question_source,position,question_snapshot,catalog_version,created_at'
const QUIZ_RESPONSE_SELECT_COLUMNS =
  'id,user_id,quiz_id,quiz_question_id,question_id,question_source,user_answer,correct_answer,is_correct,answered_at,time_spent_seconds,metadata'
const QUIZ_LEGACY_ID_SELECT_COLUMNS = 'id,legacy_quiz_id'
const CALENDAR_SELECT_COLUMNS =
  'id,user_id,legacy_event_id,title,event_type,start_at,end_at,linked_quiz_id,metadata,created_at,updated_at,quizzes(id,user_id,legacy_quiz_id,quiz_number,status,total_questions,metadata)'

// Quiz history answer freshness invalidation.
// `useRelationalQuestionAnswers` keeps an in-memory cache; this revision map
// tells it when quiz_responses were updated meaningfully (e.g. quiz completion).
const quizResponsesRevisionByUserId = new Map<string, number>()
export function getQuizResponsesRevision(userId: string): number {
  return quizResponsesRevisionByUserId.get(userId) ?? 0
}
function bumpQuizResponsesRevision(
  userId: string,
  opts?: { clearOfficialPractice?: boolean },
): number {
  const next = getQuizResponsesRevision(userId) + 1
  quizResponsesRevisionByUserId.set(userId, next)
  clearReviewMistakesCaches()
  if (opts?.clearOfficialPractice !== false) {
    clearQuestionBankSummaryCache()
    clearOfficialPracticeLatestCache()
  }
  return next
}

async function fetchLegacyQuizIdMap(userId: string): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const cached = getCachedQuizListRows(userId, 'all')
  if (cached?.length) {
    for (const row of cached) {
      if (row?.id && row?.legacy_quiz_id) {
        map.set(String(row.id), String(row.legacy_quiz_id))
      }
    }
    if (map.size) return map
  }
  const { data, error } = await supabase
    .from('quizzes')
    .select(QUIZ_LEGACY_ID_SELECT_COLUMNS)
    .eq('user_id', userId)
  if (error) return map
  for (const row of data ?? []) {
    if (row?.id && row?.legacy_quiz_id) {
      map.set(String(row.id), String(row.legacy_quiz_id))
    }
  }
  return map
}

type HookResult<T> = {
  data: T | null
  loading: boolean
  error: string | null
  /** Persists data; throws on failure. */
  upsertData: (newData: T, options?: { deleteMissing?: boolean }) => Promise<void>
  /** Deletes one quiz row; throws on failure. Updates in-memory quiz list on success. */
  deleteOneQuiz: (quizId: string | number) => Promise<void>
  /** Bulk-deletes all quiz rows for the signed-in user; throws on failure. */
  deleteData: () => Promise<void>
  refreshData: () => Promise<void>
  ensureDetail?: (quizId: string | number, opts?: { force?: boolean }) => Promise<any | null>
}

const isLocalDev =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

const statusToDb = (status: string | undefined) => {
  if (status === 'in-progress') return 'in_progress'
  if (status === 'in_progress') return 'in_progress'
  if (status === 'completed') return 'completed'
  if (status === 'planned') return 'planned'
  return 'abandoned'
}

const statusFromDb = (status: string | undefined) =>
  status === 'in_progress' ? 'in_progress' : status

const isoOrNull = validIsoOrNull

/** Cached result: does `public.quizzes.answered_count` exist? Probed once per session. */
let answeredCountColumnAvailable: boolean | null = null
let answeredCountColumnProbe: Promise<boolean> | null = null

async function quizAnsweredCountColumnSupported(): Promise<boolean> {
  if (answeredCountColumnAvailable !== null) {
    return answeredCountColumnAvailable
  }
  if (!answeredCountColumnProbe) {
    answeredCountColumnProbe = supabase
      .from('quizzes')
      .select('answered_count')
      .limit(1)
      .then(({ error }) => {
        if (!error) {
          answeredCountColumnAvailable = true
          return true
        }
        const msg = String(error.message ?? '')
        if (
          msg.includes('answered_count') ||
          /column.*does not exist/i.test(msg) ||
          msg.includes('PGRST204')
        ) {
          answeredCountColumnAvailable = false
          return false
        }
        answeredCountColumnAvailable = false
        return false
      })
      .catch(() => {
        answeredCountColumnAvailable = false
        return false
      })
  }
  return answeredCountColumnProbe
}

/** Compact fingerprint for change detection — avoids JSON.stringify of full question snapshots (passages, etc.). */
function quizPersistenceFingerprint(quiz: any): string {
  const qs = Array.isArray(quiz.questions) ? quiz.questions : []
  const qBits = qs
    .map((q: any) =>
      [
        q?.id,
        q?.userAnswer,
        q?.isCorrect,
        q?.hasCheckedAnswer,
        q?.showExplanation,
        q?.answerLocked,
      ].join(':'),
    )
    .join('|')
  return JSON.stringify({
    n: quiz.quizNumber,
    st: quiz.status,
    cat: quiz.categories,
    pd: quiz.plannedDate,
    stt: quiz.startTime,
    en: quiz.endTime,
    lu: quiz.lastUpdated,
    sc: quiz.score,
    tq: quiz.totalQuestions,
    ac: quiz.answeredCount,
    ca: quiz.correctAnswers,
    ts: quiz.timeSpent,
    ix: quiz.currentQuestionIndex,
    fg: quiz.flaggedQuestions,
    el: quiz.eliminatedOptions,
    em: quiz.eliminationMode,
    ck: quiz.checkedQuestions,
    se: quiz.showExplanation,
    ua: quiz.userAnswers,
    qt: quiz.quizTitle,
    qy: quiz.quizType,
    tl: quiz.timeLimitSeconds,
    qb: qBits,
    ql: qs.length,
  })
}

function questionSource(q: any): 'user' | 'catalog' | 'snapshot' | 'unknown' {
  return questionSourceFromQuestion(q)
}

const isActiveQuizStatus = (status: unknown) => {
  const normalized = String(status ?? '')
  return normalized === 'in_progress' || normalized === 'planned'
}

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

async function mergeQuizAiAnalysisFromDb(userId: string, relationalId: string, quiz: any) {
  if (!quiz || !relationalId || hasStoredAiAnalysis(quiz?.aiAnalysisJson)) {
    return quiz
  }
  const completedLike =
    quiz?.status === 'completed' || (quiz?.score != null && quiz?.endTime != null)
  if (!completedLike) return quiz
  const known = getCoachingCached(userId, relationalId)
  if (known) return { ...quiz, aiAnalysisJson: known }

  const { data: aiRow } = await supabase
    .from('quizzes')
    .select('ai_analysis_json')
    .eq('id', relationalId)
    .eq('user_id', userId)
    .maybeSingle()
  if (!hasStoredAiAnalysis(aiRow?.ai_analysis_json)) return quiz
  return { ...quiz, aiAnalysisJson: aiRow.ai_analysis_json }
}

function patchQuizInListState(userId: string, merged: any, setData: (value: any) => void) {
  const rid = merged?.relationalId != null ? String(merged.relationalId) : null
  if (rid) putQuizDetailCached(userId, rid, merged)
  setData((prev) => {
    const list = Array.isArray(prev) ? [...prev] : []
    const idx = list.findIndex(
      (q: any) =>
        String(q?.id) === String(merged.id) ||
        String(q?.relationalId) === String(merged.relationalId),
    )
    if (idx >= 0) {
      const existing = list[idx]
      if (existing?.aiAnalysisJson === merged.aiAnalysisJson) return prev
      list[idx] = merged
    } else {
      list.push(merged)
    }
    return list
  })
}

const BASE64_RASTER_IMAGE_PREFIX = /^data:image\/(png|jpeg|jpg|webp);base64,/i

function isBase64RasterImage(value: unknown): boolean {
  return typeof value === 'string' && BASE64_RASTER_IMAGE_PREFIX.test(value)
}

function isSignedStorageUrl(value: unknown): boolean {
  return typeof value === 'string' && value.includes('/object/sign/question-images/')
}

function stableImagePathForSnapshot(value: unknown): string | null {
  if (value == null || value === '') return null
  const s = String(value)
  if (isBase64RasterImage(s) || isSignedStorageUrl(s) || /^https?:\/\//i.test(s)) return null
  return s
}

function shouldPersistInlineSnapshotImage(value: unknown): boolean {
  if (typeof value !== 'string' || !value) return false
  if (isBase64RasterImage(value) || isSignedStorageUrl(value)) return false
  if (/^data:image\/svg\+xml/i.test(value)) return true
  if (/^https?:\/\//i.test(value)) return true
  return false
}

function snapshotHasQuestionContent(snapshot: Record<string, unknown> | null | undefined): boolean {
  if (!snapshot || typeof snapshot !== 'object') return false
  const qt = snapshot.questionText ?? snapshot.questiontext
  const pt = snapshot.passageText ?? snapshot.passagetext
  return Boolean(
    (typeof qt === 'string' && qt.trim()) || (typeof pt === 'string' && pt.trim()),
  )
}

function compactQuestionSnapshot(question: any, checkedIds: string[], showExplanation: Record<string, boolean>) {
  const id = String(question?.id ?? '')
  const hasChecked = checkedIds.includes(id)
  const origin = String(question?.origin ?? question?.source ?? '').toLowerCase()

  if (origin === 'catalog') {
    return {
      id: canonicalCatalogIdForWrite(id),
      origin: 'catalog',
      catalogVersion: CATALOG_VERSION,
      section: question?.section ?? null,
      domain: question?.domain ?? null,
      questionType: question?.questionType ?? question?.questiontype ?? null,
      difficulty: question?.difficulty ?? null,
      questionBankItemId: question?.questionBankItemId ?? question?.question_bank_item_id ?? null,
      userAnswer: question?.userAnswer ?? null,
      isCorrect: typeof question?.isCorrect === 'boolean' ? question.isCorrect : null,
      hasCheckedAnswer: hasChecked,
      showExplanation: Boolean(showExplanation?.[id]),
      answerLocked: hasChecked,
    }
  }

  const slim: Record<string, any> = {
    id: question?.id ?? null,
    origin: question?.origin ?? question?.source ?? null,
    section: question?.section ?? null,
    domain: question?.domain ?? null,
    questionType: question?.questionType ?? question?.questiontype ?? null,
    passageText: question?.passageText ?? question?.passagetext ?? null,
    passageImagePath: stableImagePathForSnapshot(question?.passageImagePath),
    questionText: question?.questionText ?? question?.questiontext ?? null,
    answerChoices: question?.answerChoices ?? question?.answerchoices ?? null,
    correctAnswer: question?.correctAnswer ?? question?.correctanswer ?? null,
    explanation: question?.explanation ?? null,
    explanationImagePath: stableImagePathForSnapshot(question?.explanationImagePath),
    questionBankItemId: question?.questionBankItemId ?? question?.question_bank_item_id ?? null,
    explanationVideoUrl: question?.explanationVideoUrl ?? question?.explanation_video_url ?? null,
    difficulty: question?.difficulty ?? null,
    hidden: Boolean(question?.hidden),
    userAnswer: question?.userAnswer ?? null,
    isCorrect: typeof question?.isCorrect === 'boolean' ? question.isCorrect : null,
    hasCheckedAnswer: hasChecked,
    showExplanation: Boolean(showExplanation?.[id]),
    answerLocked: hasChecked,
  }
  if (shouldPersistInlineSnapshotImage(question?.passageImage)) {
    slim.passageImage = question.passageImage
  }
  if (shouldPersistInlineSnapshotImage(question?.explanationImage)) {
    slim.explanationImage = question.explanationImage
  }
  return slim
}

export function useRelationalAllQuizzes(options?: {
  enabled?: boolean
  /**
   * `none` (default): quiz list rows + metadata for active/planned quizzes only.
   * Full `question_snapshot` hydration is always via `ensureDetail(quizId)`.
   * @deprecated `full` — treated the same as `none`; batch snapshot load was removed.
   */
  activeHydration?: 'full' | 'none'
  /** `active` loads only in-progress/planned quizzes (Question Bank). `all` loads full history. */
  listScope?: 'active' | 'all'
}): HookResult<any[]> {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const listScope = options?.listScope ?? 'all'
  const optionsRef = useRef(options)
  optionsRef.current = options
  const [data, setData] = useState<any[] | null>(null)
  const dataRef = useRef<any[] | null>(null)
  const loadedForUserRef = useRef<string | null>(null)
  const loadedListScopeRef = useRef<'active' | 'all' | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadingRef = useRef(false)
  const mutationUserIdRef = useRef<string | null>(null)

  const resolveMutationUserId = useCallback(async () => {
    if (userId) return userId
    if (mutationUserIdRef.current) return mutationUserIdRef.current
    const { data, error } = await supabase.auth.getUser()
    const uid = data?.user?.id ?? null
    if (!uid || error) {
      throw new Error('Not authenticated')
    }
    mutationUserIdRef.current = uid
    return uid
  }, [userId])

  useEffect(() => {
    dataRef.current = data
  }, [data])

  const buildQuizWithDetail = useCallback(
    async (
      quizRow: any,
      quizQuestions: any[],
      quizResponses: any[],
      trigger: 'list-active' | 'detail',
    ) => {
      const responsesByQuestion = new Map<string, any>()
      for (const r of quizResponses ?? []) {
        const key = `${r.quiz_id}:${r.quiz_question_id ?? r.question_id}`
        responsesByQuestion.set(key, r)
      }
      const metadata = quizRow?.metadata && typeof quizRow.metadata === 'object' ? quizRow.metadata : {}
      const checkedIds: Set<string> = new Set((metadata.checkedQuestions ?? []).map((id: any) => String(id)))
      const showExplanation = metadata.showExplanation ?? {}

      const catalogIdsNeedingLocal: string[] = []
      for (const qq of quizQuestions ?? []) {
        const snap =
          qq.question_snapshot && typeof qq.question_snapshot === 'object'
            ? qq.question_snapshot
            : null
        const src = String(qq.question_source ?? '').toLowerCase()
        if (
          (src === 'catalog' || src === 'snapshot' || src === 'unknown' || !src) &&
          !snapshotHasQuestionContent(snap)
        ) {
          catalogIdsNeedingLocal.push(String(qq.question_id))
        }
      }
      const localCatalogMap = catalogIdsNeedingLocal.length
        ? await getCatalogQuestions(catalogIdsNeedingLocal)
        : new Map()

      const questions: any[] = []
      for (const qq of quizQuestions ?? []) {
        const r =
          responsesByQuestion.get(`${qq.quiz_id}:${qq.id}`) ??
          responsesByQuestion.get(`${qq.quiz_id}:${qq.question_id}`)
        const snap =
          qq.question_snapshot && typeof qq.question_snapshot === 'object'
            ? qq.question_snapshot
            : {}
        let base: Record<string, unknown> = { ...snap, id: qq.question_id }
        if (!snapshotHasQuestionContent(snap)) {
          const local = localCatalogMap.get(String(qq.question_id))
          if (local) base = { ...local, id: qq.question_id }
        }
        const restored = restoreQuestionReviewState({
          ...base,
          id: qq.question_id,
          correctAnswer: r?.correct_answer ?? base.correctAnswer ?? base.correctanswer ?? null,
        }, r, checkedIds, showExplanation)

        const appQuestion =
          normalizeToAppQuestion(restored as Record<string, unknown>, {
            preserveId: String(qq.question_id),
          }) ?? restored

        const snapVideo =
          appQuestion.explanationVideoUrl ?? restored.explanation_video_url ?? null
        const explanationVideoUrl =
          snapVideo != null && String(snapVideo).trim() ? String(snapVideo).trim() : null

        questions.push({
          ...appQuestion,
          explanationVideoUrl,
          passageImage: appQuestion?.passageImagePath
            ? await getQuestionImageSignedUrl(String(appQuestion.passageImagePath))
            : (appQuestion?.passageImage ?? null),
          explanationImage: appQuestion?.explanationImagePath
            ? await getQuestionImageSignedUrl(String(appQuestion.explanationImagePath))
            : (appQuestion?.explanationImage ?? null),
        })
      }
      logSupabasePayload(
        'quizzes',
        'quiz_questions',
        trigger,
        'hydrate',
        quizQuestions,
        { heavyFieldsIncluded: true },
      )
      return mapRelationalQuizToLegacy({ ...quizRow, status: statusFromDb(quizRow.status) }, questions)
    },
    [],
  )

  const mapListRows = useCallback((quizzes: any[]) => {
    const mappedLight: any[] = []
    for (const row of quizzes ?? []) {
      const rowMeta = row?.metadata && typeof row.metadata === 'object' ? row.metadata : undefined
      const meta = isActiveQuizStatus(row.status) && rowMeta ? rowMeta : undefined
      mappedLight.push(
        mapRelationalQuizToLegacy(
          {
            ...row,
            status: statusFromDb(row.status),
            metadata: meta,
          },
          [],
        ),
      )
    }
    return mappedLight
  }, [])

  const load = useCallback(async (opts?: { force?: boolean; reason?: string }) => {
    if (!userId || loadingRef.current) return
    const force = Boolean(opts?.force)
    const listScope = (optionsRef.current?.listScope ?? 'all') as QuizListScope
    if (force) {
      clearAllQuizDetailCacheEntries()
      clearQuizListCache(userId)
    }
    if (!force) {
      const sessionCached = getCachedQuizListRows(userId, listScope)
      if (sessionCached) {
        const mappedLight = mapListRows(sessionCached)
        setData(mappedLight)
        dataRef.current = mappedLight
        loadedForUserRef.current = userId
        loadedListScopeRef.current = listScope
        setLoading(false)
        return
      }
      if (
        loadedForUserRef.current === userId &&
        loadedListScopeRef.current === listScope &&
        dataRef.current !== null
      ) {
        setLoading(false)
        return
      }
    }
    loadingRef.current = true
    setLoading(true)
    setError(null)
    try {
      const quizzes = await fetchQuizListDeduped(userId, listScope, async () => {
        let quizQuery = supabase
          .from('quizzes')
          .select(
            listScope === 'active'
              ? QUIZ_ACTIVE_LIST_SELECT_COLUMNS
              : QUIZ_HISTORY_LIST_SELECT_COLUMNS,
          )
          .eq('user_id', userId)
        if (listScope === 'active') {
          quizQuery = quizQuery.in('status', ['in_progress', 'planned'])
        }
        const { data, error: qErr } = await quizQuery
          .order('quiz_number', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: true })
        if (qErr) throw qErr
        logSupabasePayload('quizzes', 'quizzes', 'list', 'initial-load', data, { heavyFieldsIncluded: false })
        return data ?? []
      })

      const mappedLight = mapListRows(quizzes)
      setData(mappedLight)
      dataRef.current = mappedLight
      loadedForUserRef.current = userId
      loadedListScopeRef.current = listScope
    } catch (e: any) {
      setError(e.message)
      setData([])
      dataRef.current = []
      clearQuizListCache(userId)
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [mapListRows, userId])

  // List rows are light; full question snapshots load on demand via ensureDetail.
  const ensureDetail = useCallback(
    async (quizId: string | number, opts?: { force?: boolean }) => {
      if (!userId) return null
      const lookup = String(quizId)
      const force = Boolean(opts?.force)

      let target = (dataRef.current ?? []).find(
        (q: any) => String(q?.id) === lookup || String(q?.relationalId) === lookup,
      )
      if (
        !force &&
        target &&
        Array.isArray(target.questions) &&
        target.questions.length > 0
      ) {
        let rid =
          target.relationalId != null
            ? String(target.relationalId)
            : isUuid(lookup)
              ? lookup
              : null
        if (!rid && target.id != null) {
          const { data: idRow } = await supabase
            .from('quizzes')
            .select('id')
            .eq('user_id', userId)
            .eq('legacy_quiz_id', String(target.id))
            .maybeSingle()
          rid = idRow?.id != null ? String(idRow.id) : null
        }
        if (rid) {
          const merged = await mergeQuizAiAnalysisFromDb(userId, rid, target)
          if (merged !== target) {
            patchQuizInListState(userId, merged, setData)
          }
          return merged
        }
        return target
      }
      let relationalId = target?.relationalId ?? null
      if (!relationalId) {
        const query = supabase.from('quizzes').select(QUIZ_SELECT_COLUMNS).eq('user_id', userId)
        const { data: row, error: rowErr } = isUuid(lookup)
          ? await query.eq('id', lookup).maybeSingle()
          : await query.eq('legacy_quiz_id', lookup).maybeSingle()
        if (rowErr || !row?.id) return target ?? null
        relationalId = row.id
        target = mapRelationalQuizToLegacy({ ...row, status: statusFromDb(row.status) }, [])
      }

      const rid = String(relationalId)
      if (!force) {
        const cached = getQuizDetailCached(userId, rid) as any
        if (cached) {
          let mergedCached = cached
          const ridForAi = String(relationalId)
          if (!hasStoredAiAnalysis(cached?.aiAnalysisJson)) {
            mergedCached = await mergeQuizAiAnalysisFromDb(userId, ridForAi, cached)
            if (mergedCached !== cached) {
              patchQuizInListState(userId, mergedCached, setData)
              return mergedCached
            }
          }

          const detailed = mergedCached
          setData((prev) => {
            const list = Array.isArray(prev) ? [...prev] : []
            const idx = list.findIndex(
              (q: any) =>
                String(q?.id) === String(detailed.id) ||
                String(q?.relationalId) === String(detailed.relationalId),
            )
            if (idx >= 0) {
              const existing = list[idx]
              const existingLen = Array.isArray(existing?.questions) ? existing.questions.length : 0
              const detailedLen = Array.isArray(detailed?.questions) ? detailed.questions.length : 0
              if (existing === detailed || (existingLen > 0 && existingLen === detailedLen)) {
                return prev
              }
              list[idx] = detailed
            } else {
              list.push(detailed)
            }
            return list
          })
          return detailed
        }
      }

      const [{ data: qqRows, error: qqErr }, { data: responseRows, error: rErr }, { data: qRow, error: qRowErr }] =
        await Promise.all([
          supabase
            .from('quiz_questions')
            .select(QUIZ_QUESTION_SELECT_COLUMNS)
            .eq('quiz_id', rid)
            .order('position', { ascending: true }),
          supabase
            .from('quiz_responses')
            .select(QUIZ_RESPONSE_SELECT_COLUMNS)
            .eq('quiz_id', rid)
            .order('answered_at', { ascending: true }),
          supabase.from('quizzes').select(QUIZ_SELECT_COLUMNS).eq('id', rid).maybeSingle(),
        ])
      if (qqErr || rErr || qRowErr || !qRow) return target ?? null
      const detailed = await buildQuizWithDetail(qRow, qqRows ?? [], responseRows ?? [], 'detail')
      putQuizDetailCached(userId, rid, detailed)
      setData((prev) => {
        const list = Array.isArray(prev) ? [...prev] : []
        const idx = list.findIndex(
          (q: any) =>
            String(q?.id) === String(detailed.id) ||
            String(q?.relationalId) === String(detailed.relationalId),
        )
        if (idx >= 0) {
          const existing = list[idx]
          const existingLen = Array.isArray(existing?.questions) ? existing.questions.length : 0
          const detailedLen = Array.isArray(detailed?.questions) ? detailed.questions.length : 0
          if (existing === detailed || (existingLen > 0 && existingLen === detailedLen)) {
            return prev
          }
          list[idx] = detailed
        } else {
          list.push(detailed)
        }
        return list
      })
      return detailed
    },
    [buildQuizWithDetail, userId],
  )

  const upsertData = useCallback(async (nextQuizzes: any[], options?: { deleteMissing?: boolean }) => {
    const uid = await resolveMutationUserId()
    const previousSnapshot = dataRef.current
    // Keep the ref in sync immediately (before React commits state),
    // otherwise route-driven cache-hit guards can serve stale data.
    dataRef.current = nextQuizzes
    setData(nextQuizzes)
    try {
      const nextList = Array.isArray(nextQuizzes) ? nextQuizzes : []
      const previousById = new Map(
        (previousSnapshot ?? []).map((quiz: any) => [String(quiz.id), quiz]),
      )
      const seen = new Set<string>()
      const changedQuizzes = nextList.filter((quiz) => {
        const legacyId = String(quiz.id)
        seen.add(legacyId)
        const previous = previousById.get(legacyId)
        if (!previous) return true
        return quizPersistenceFingerprint(previous) !== quizPersistenceFingerprint(quiz)
      })
      // Invalidate the quiz-responses read model used by `useRelationalQuestionAnswers`
      // only when quiz history is meaningfully changed (quiz completion or deletion),
      // avoiding constant refetches during in-quiz autosaves.
      let shouldInvalidateQuestionAnswers = false
      const completionResponseRows: Array<Record<string, unknown>> = []
      const includeAnsweredCountColumn = await quizAnsweredCountColumnSupported()

      for (const quiz of changedQuizzes) {
        const summarized = buildQuizSummaryFromRuntimeState(quiz)
        const legacyId =
          summarized.id != null && typeof summarized.id !== 'object'
            ? String(summarized.id)
            : ''
        if (!legacyId) {
          throw new Error('Quiz id is required for persistence')
        }
        const checkedQuestionIds = (Array.isArray(summarized.checkedQuestions)
          ? summarized.checkedQuestions
          : (summarized.questions ?? []).filter((q: any) => q?.hasCheckedAnswer).map((q: any) => q.id)
        ).map((id: unknown) => (id != null && typeof id !== 'object' ? String(id) : '')).filter(Boolean)
        const showExplanation = summarized.showExplanation ??
          (summarized.questions ?? []).reduce((acc: Record<string, boolean>, q: any) => {
            if (q?.showExplanation) acc[q.id] = true
            return acc
          }, {})
        const questions = mergeUserAnswersOntoQuestions(
          Array.isArray(summarized.questions) ? summarized.questions : [],
          summarized.userAnswers ?? {},
        )
        const totalQuestions =
          typeof summarized.totalQuestions === 'number' && summarized.totalQuestions > 0
            ? summarized.totalQuestions
            : questions.length
        const answeredCount =
          typeof summarized.answeredCount === 'number'
            ? summarized.answeredCount
            : 0

        if (
          (summarized.status === 'planned' || summarized.status === 'in_progress') &&
          totalQuestions === 0
        ) {
          throw new Error(`Quiz ${legacyId} cannot be saved without questions`)
        }

        const payload = {
          user_id: uid,
          legacy_quiz_id: legacyId,
          quiz_number: normalizeQuizNumber(summarized.quizNumber),
          status: statusToDb(summarized.status),
          planned_for: isoOrNull(summarized.plannedDate),
          started_at: isoOrNull(summarized.startTime),
          completed_at: isoOrNull(summarized.endTime),
          last_saved_at: isoOrNull(summarized.lastUpdated) ?? new Date().toISOString(),
          score: summarized.score != null && Number.isFinite(Number(summarized.score)) ? Number(summarized.score) : null,
          total_questions: totalQuestions > 0 ? totalQuestions : null,
          correct_count: questions.filter((q: any) => q?.isCorrect === true).length || null,
          time_spent_seconds: Number.isFinite(Number(summarized.timeSpent)) ? Math.round(Number(summarized.timeSpent)) : null,
          metadata: {
            categories: summarized.categories ?? null,
            currentQuestionIndex: summarized.currentQuestionIndex ?? 0,
            flaggedQuestions: summarized.flaggedQuestions ?? [],
            eliminatedOptions: summarized.eliminatedOptions ?? {},
            eliminationMode: Boolean(summarized.eliminationMode),
            checkedQuestions: checkedQuestionIds,
            showExplanation,
            userAnswers: summarized.userAnswers ?? {},
            answered_count: answeredCount,
            app_source: summarized.quizType === 'drill' ? 'drill' : 'relational',
            quiz_type: summarized.quizType ?? 'practice',
            quiz_title: summarized.quizTitle ?? null,
            quiz_mode: summarized.quizMode === 'testing' ? 'testing' : 'practice',
            timer_type: summarized.timerType === 'countdown' ? 'countdown' : 'stopwatch',
            duration_minutes:
              summarized.durationMinutes != null && Number.isFinite(Number(summarized.durationMinutes))
                ? Math.round(Number(summarized.durationMinutes))
                : null,
            started_from: summarized.startedFrom ?? null,
            time_limit_seconds: Number.isFinite(Number(summarized.timeLimitSeconds))
              ? Math.round(Number(summarized.timeLimitSeconds))
              : null,
            question_source_profile: computeQuestionSourceProfile(questions),
            question_ids: questions.map((q: any) => String(q?.id ?? '')).filter(Boolean),
          },
        }
        if (payload.status === 'completed') {
          shouldInvalidateQuestionAnswers = true
        }
        const { data: existing } = await supabase
          .from('quizzes')
          .select('id')
          .eq('user_id', uid)
          .eq('legacy_quiz_id', legacyId)
          .maybeSingle()
        const writePayload = includeAnsweredCountColumn
          ? { ...payload, answered_count: answeredCount }
          : payload
        const { data: saved, error: saveErr } = existing?.id
          ? await supabase.from('quizzes').update(writePayload).eq('id', existing.id).select('id').maybeSingle()
          : await supabase.from('quizzes').insert(writePayload).select('id').maybeSingle()
        if (saveErr) throw saveErr
        const quizId = saved!.id
        if (questions.length > 0) {
          await supabase.from('quiz_questions').delete().eq('quiz_id', quizId)
          const { data: insertedQuestions, error: qqErr } = await supabase
            .from('quiz_questions')
            .insert(
              questions.map((q: any, position: number) => {
                const src = questionSource(q)
                const qid =
                  src === 'catalog'
                    ? canonicalCatalogIdForWrite(String(q?.id ?? `${legacyId}-${position}`))
                    : String(q?.id ?? `${legacyId}-${position}`)
                return {
                  quiz_id: quizId,
                  user_id: uid,
                  question_id: qid,
                  question_source: src,
                  position,
                  catalog_version: src === 'catalog' ? CATALOG_VERSION : null,
                  question_snapshot: compactQuestionSnapshot(q, checkedQuestionIds, showExplanation),
                }
              }),
            )
            .select('id,position,question_id')
          if (qqErr) throw qqErr
          await supabase.from('quiz_responses').delete().eq('quiz_id', quizId)
          const responseTimestamp =
            isoOrNull(summarized.endTime) ??
            isoOrNull(summarized.lastUpdated) ??
            new Date().toISOString()
          const responses = (insertedQuestions ?? []).flatMap((qq: any) => {
            const q = questions[qq.position]
            const answer = q?.userAnswer ?? summarized.userAnswers?.[q?.id]
            const hasAnswer = answer != null && String(answer).trim() !== ''
            const timeSpent = Number(q?.timeSpent ?? q?.time_spent_seconds ?? 0)
            const recordedSeconds = Number.isFinite(timeSpent) && timeSpent > 0 ? Math.round(timeSpent) : null
            if (answer == null && typeof q?.isCorrect !== 'boolean' && recordedSeconds == null) return []
            return [{
              user_id: uid,
              quiz_id: quizId,
              quiz_question_id: qq.id,
              question_id: qq.question_id,
              question_source: questionSource(q),
              user_answer: hasAnswer ? String(answer) : null,
              correct_answer: q?.correctAnswer ?? null,
              is_correct: hasAnswer && typeof q?.isCorrect === 'boolean' ? q.isCorrect : null,
              answered_at: (hasAnswer ? isoOrNull(q?.answeredAt) : null) ?? responseTimestamp,
              time_spent_seconds: recordedSeconds,
              metadata: { app_source: 'relational', draft: payload.status !== 'completed' },
            }]
          })
          if (responses.length) {
            const { error: rErr } = await supabase.from('quiz_responses').insert(responses)
            if (rErr) throw rErr
            if (payload.status === 'completed') {
              completionResponseRows.push(...responses)
            }
          }
        }
        deleteQuizDetailCached(uid, String(quizId))
        upsertQuizSummaryIntoCaches(uid, {
          ...summarized,
          relationalId: quizId,
        })
      }
      if (options?.deleteMissing === true) {
        const { data: existingRows } = await supabase
          .from('quizzes')
          .select('id,legacy_quiz_id')
          .eq('user_id', uid)
        const removeIds = (existingRows ?? [])
          .filter((q: any) => q.legacy_quiz_id && !seen.has(q.legacy_quiz_id))
          .map((q: any) => q.id)
        if (removeIds.length) {
          const { error: delErr } = await supabase.from('quizzes').delete().in('id', removeIds)
          if (delErr) throw delErr
          shouldInvalidateQuestionAnswers = true
          for (const rid of removeIds) {
            deleteQuizDetailCached(uid, String(rid))
          }
        }
      }
      invalidateCalendarEvents(uid)
      if (shouldInvalidateQuestionAnswers) {
        const nextRev = bumpQuizResponsesRevision(uid, { clearOfficialPractice: false })
        if (completionResponseRows.length) {
          mergeOfficialPracticeRows(uid, completionResponseRows, nextRev)
        } else {
          clearQuestionBankSummaryCache()
          clearOfficialPracticeLatestCache()
        }
        clearQuizListCache(uid)
      }
      // Do not call load() here: a full refetch of every quiz, quiz_question, and quiz_response
      // scaled with account size and caused 15–20s saves. Local state is already set via setData(nextQuizzes).
      return
    } catch (e: any) {
      setError(e.message)
      // Force refresh to recover from a failed write; cache guards may
      // otherwise keep serving stale state.
      await load({ force: true, reason: 'upsert-failed' })
      throw e
    }
  }, [load, userId])

  const deleteOneQuiz = useCallback(
    async (quizId: string | number) => {
      const uid = await resolveMutationUserId()
      if (!uid) throw new Error('Not signed in')

      const lookup = String(quizId ?? '').trim()
      if (!lookup) throw new Error('Invalid quiz id')

      let relationalId: string | null = null
      if (isUuid(lookup)) {
        relationalId = lookup
      } else {
        const { data: row, error: rowErr } = await supabase
          .from('quizzes')
          .select('id')
          .eq('user_id', uid)
          .eq('legacy_quiz_id', lookup)
          .maybeSingle()
        if (rowErr) throw rowErr
        relationalId = row?.id ?? null
      }

      if (!relationalId) {
        setData((prev) => {
          const list = Array.isArray(prev) ? prev : []
          return list.filter(
            (q: any) =>
              String(q?.id) !== lookup &&
              String(q?.relationalId) !== lookup &&
              String(q?.legacy_quiz_id) !== lookup,
          )
        })
        return
      }

      const { error: delErr } = await supabase
        .from('quizzes')
        .delete()
        .eq('id', relationalId)
        .eq('user_id', uid)
      if (delErr) {
        setError(delErr.message)
        throw delErr
      }

      deleteQuizDetailCached(uid, String(relationalId))
      invalidateCalendarEvents(uid)
      bumpQuizResponsesRevision(uid)
      clearQuizListCache(uid)
      setData((prev) => {
        const list = Array.isArray(prev) ? prev : []
        return list.filter(
          (q: any) =>
            String(q?.relationalId) !== String(relationalId) &&
            String(q?.id) !== lookup &&
            String(q?.legacy_quiz_id) !== lookup,
        )
      })
    },
    [resolveMutationUserId],
  )

  const deleteData = useCallback(async () => {
    const uid = await resolveMutationUserId()
    if (!uid) throw new Error('Not signed in')
    const { error } = await supabase.from('quizzes').delete().eq('user_id', uid)
    if (error) {
      setError(error.message)
      throw error
    }
    setData([])
    dataRef.current = []
    invalidateCalendarEvents(uid)
    bumpQuizResponsesRevision(uid)
    clearAllQuizDetailCacheEntries()
    clearQuizListCache(uid)
  }, [resolveMutationUserId])

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    if (userId) load()
    else {
      setData(null)
      loadedForUserRef.current = null
      setLoading(false)
    }
  }, [load, userId, enabled, listScope])

  return {
    data,
    loading,
    error,
    upsertData,
    deleteOneQuiz,
    deleteData,
    refreshData: () => load({ force: true, reason: 'manual-refresh' }),
    ensureDetail,
  }
}

export type QuestionBankAnswerSummaryRow = {
  correctCount: number
  incorrectCount: number
  lastAnsweredAt: string | null
}

type QuestionBankSummaryHookResult = {
  data: Record<string, QuestionBankAnswerSummaryRow> | null
  latestAttempts: Map<string, LatestAttempt> | null
  loading: boolean
  error: string | null
  refreshData: () => Promise<void>
}

/** Per-question aggregates for completed quizzes only (Question Bank status + answered-at sort). */
export function useQuestionBankAnswerSummary(options?: { enabled?: boolean }): QuestionBankSummaryHookResult {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const [data, setData] = useState<Record<string, QuestionBankAnswerSummaryRow> | null>(null)
  const [latestAttempts, setLatestAttempts] = useState<Map<string, LatestAttempt> | null>(null)
  const dataRef = useRef<Record<string, QuestionBankAnswerSummaryRow> | null>(null)
  const latestRef = useRef<Map<string, LatestAttempt> | null>(null)
  const loadedForUserRef = useRef<string | null>(null)
  const lastLoadedRevisionRef = useRef<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    dataRef.current = data
  }, [data])

  const load = useCallback(
    async (opts?: { force?: boolean }) => {
      if (!userId) return
      const force = Boolean(opts?.force)
      const revision = getQuizResponsesRevision(userId)
      if (
        !force &&
        loadedForUserRef.current === userId &&
        dataRef.current !== null &&
        lastLoadedRevisionRef.current === revision
      ) {
        if (!latestRef.current) {
          try {
            const practice = await loadOfficialPracticeData(userId)
            latestRef.current = practice.latestAttempts
            setLatestAttempts(practice.latestAttempts)
          } catch {
            /* non-fatal */
          }
        }
        setLoading(false)
        return
      }
      const cached = getQuestionBankSummaryCache(userId)
      if (!force && cached) {
        setData(cached)
        loadedForUserRef.current = userId
        lastLoadedRevisionRef.current = revision
        try {
          const practice = await loadOfficialPracticeData(userId)
          latestRef.current = practice.latestAttempts
          setLatestAttempts(practice.latestAttempts)
        } catch {
          /* non-fatal */
        }
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      try {
        const practice = await loadOfficialPracticeData(userId, { force })
        const next = practice.summary as Record<string, QuestionBankAnswerSummaryRow>
        setQuestionBankSummaryCache(userId, next as Record<string, QuestionBankSummaryRow>)
        setData(next)
        latestRef.current = practice.latestAttempts
        setLatestAttempts(practice.latestAttempts)
        loadedForUserRef.current = userId
        lastLoadedRevisionRef.current = getQuizResponsesRevision(userId)
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load practice summary')
        setData({})
        setLatestAttempts(new Map())
      }
      setLoading(false)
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
      setLatestAttempts(null)
      loadedForUserRef.current = null
      lastLoadedRevisionRef.current = null
      setLoading(false)
      return
    }
    const hasCache = loadedForUserRef.current === userId && dataRef.current !== null
    const revisionChanged = lastLoadedRevisionRef.current !== getQuizResponsesRevision(userId)
    void load({ force: !hasCache || revisionChanged })
  }, [enabled, userId, load])

  return {
    data,
    latestAttempts,
    loading,
    error,
    refreshData: async () => {
      await load({ force: true })
    },
  }
}

export function useRelationalQuestionAnswers(options?: { enabled?: boolean }): HookResult<Record<string, any[]>> {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const [data, setData] = useState<Record<string, any[]> | null>(null)
  const dataRef = useRef<Record<string, any[]> | null>(null)
  const loadedForUserRef = useRef<string | null>(null)
  const lastLoadedRevisionRef = useRef<number | null>(null)
  /** Tracks prior `enabled` so we refetch after quiz (hook off on `/quiz/...`) without a full page reload. */
  const prevEnabledRef = useRef<boolean | null>(null)
  const mutationUserIdRef = useRef<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const resolveMutationUserId = useCallback(async () => {
    if (userId) return userId
    if (mutationUserIdRef.current) return mutationUserIdRef.current
    const { data, error } = await supabase.auth.getUser()
    const uid = data?.user?.id ?? null
    if (!uid || error) throw new Error('Not authenticated')
    mutationUserIdRef.current = uid
    return uid
  }, [userId])

  useEffect(() => {
    dataRef.current = data
  }, [data])

  const load = useCallback(async (opts?: { force?: boolean; reason?: string }) => {
    if (!userId) return
    const force = Boolean(opts?.force)
    const revision = getQuizResponsesRevision(userId)
    if (
      !force &&
      loadedForUserRef.current === userId &&
      dataRef.current !== null &&
      lastLoadedRevisionRef.current === revision
    ) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const legacyQuizIdByRelationalId = await fetchLegacyQuizIdMap(userId)
      const { data: rows, error: err } = await supabase
        .from('quiz_responses')
        .select(ANALYTICS_RESPONSE_SELECT_COLUMNS)
        .eq('user_id', userId)
        .eq('question_source', 'catalog')
        .not('quiz_id', 'is', null)
        .order('answered_at', { ascending: true })
      if (err) throw err

      const grouped: Record<string, any[]> = {}
      for (const r of rows ?? []) {
        if (isLegacyOrphanResponse(r as Record<string, unknown>)) continue
        const legacyQuizId = legacyQuizIdByRelationalId.get(String(r.quiz_id)) ?? null
        if (!legacyQuizId) continue
        const arr = grouped[r.question_id] ?? []
        arr.push({
          quizId: legacyQuizId,
          relationalQuizId: r.quiz_id,
          questionSource: r.question_source ?? 'catalog',
          userAnswer: r.user_answer,
          answer: r.user_answer,
          correctAnswer: r.correct_answer,
          isCorrect: r.is_correct,
          answeredAt: r.answered_at,
          date: r.answered_at,
        })
        grouped[r.question_id] = arr
      }
      setData(grouped)
      loadedForUserRef.current = userId
      lastLoadedRevisionRef.current = getQuizResponsesRevision(userId)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load analytics responses')
      setData({})
    }
    setLoading(false)
  }, [userId])

  /** @deprecated Legacy question_answers_hook sync — relational quiz writes own `quiz_responses`. */
  const upsertData = useCallback(async (answers: Record<string, any[]>) => {
    const uid = await resolveMutationUserId()
    dataRef.current = answers
    setData(answers)
    const { error: delErr } = await supabase
      .from('quiz_responses')
      .delete()
      .eq('user_id', uid)
      .filter('metadata->>app_source', 'eq', 'question_answers_hook')
    if (delErr) {
      setError(delErr.message)
      throw delErr
    }
    const rows = Object.entries(answers ?? {}).flatMap(([questionId, events]) =>
      (Array.isArray(events) ? events : []).map((event) => ({
        user_id: uid,
        question_id: questionId,
        question_source: 'unknown',
        user_answer: event?.userAnswer == null ? null : String(event.userAnswer),
        correct_answer: event?.correctAnswer == null ? null : String(event.correctAnswer),
        is_correct: typeof event?.isCorrect === 'boolean' ? event.isCorrect : null,
        answered_at: isoOrNull(event?.answeredAt) ?? new Date().toISOString(),
        metadata: {
          app_source: 'question_answers_hook',
          legacy_quiz_id: event?.quizId ?? null,
        },
      }))
    )
    if (rows.length) {
      const { error: insErr } = await supabase.from('quiz_responses').insert(rows)
      if (insErr) {
        setError(insErr.message)
        throw insErr
      }
    }
    // Invalidate freshness for the question-answers model.
    const nextRev = bumpQuizResponsesRevision(uid)
    lastLoadedRevisionRef.current = nextRev
    loadedForUserRef.current = uid
    return
  }, [load, userId])

  const deleteData = useCallback(async () => {
    if (!userId) return false
    const { error } = await supabase.from('quiz_responses').delete().eq('user_id', userId)
    if (error) {
      setError(error.message)
      return false
    }
    setData({})
    const nextRev = bumpQuizResponsesRevision(userId)
    lastLoadedRevisionRef.current = nextRev
    loadedForUserRef.current = userId
    return true
  }, [userId])

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      prevEnabledRef.current = false
      return
    }
    if (!userId) {
      setData(null)
      loadedForUserRef.current = null
      lastLoadedRevisionRef.current = null
      setLoading(false)
      prevEnabledRef.current = null
      return
    }

    const hasCache = loadedForUserRef.current === userId && dataRef.current !== null
    const revisionChanged = lastLoadedRevisionRef.current !== getQuizResponsesRevision(userId)
    // Refresh on re-enable when:
    // - we have no cached data, or
    // - quiz_responses changed since the last load (completion / deletion / history edits).
    // Otherwise preserve the in-memory cache to avoid constant refetches.
    const shouldForce = !hasCache || revisionChanged
    prevEnabledRef.current = true
    void load({ force: shouldForce, reason: shouldForce ? 'became-enabled-or-revised' : 'initial' })
  }, [load, userId, enabled])

  return {
    data,
    loading,
    error,
    upsertData,
    deleteData,
    refreshData: () => load({ force: true, reason: 'manual-refresh' }),
  }
}

/* Calendar events are held once for the whole app. The calendar page and the question bank
   both read this copy, so a quiz scheduled in one appears in the other without a refetch.
   A quiz change marks the copy stale, because each event carries its quiz's status. */
type CalendarStore = { userId: string | null; data: any[] | null; stale: boolean; error: string | null; loading: boolean }
const EMPTY_CALENDAR: CalendarStore = { userId: null, data: null, stale: true, error: null, loading: false }
let calendarStore: CalendarStore = EMPTY_CALENDAR
let calendarRequest: { userId: string; promise: Promise<void> } | null = null
const calendarListeners = new Set<() => void>()
const readCalendar = () => calendarStore
const subscribeCalendar = (listener: () => void) => {
  calendarListeners.add(listener)
  return () => calendarListeners.delete(listener)
}
function publishCalendar(patch: Partial<CalendarStore>) {
  calendarStore = { ...calendarStore, ...patch }
  calendarListeners.forEach((listener) => listener())
}
function invalidateCalendarEvents(userId: string) {
  if (calendarStore.userId === userId) calendarStore = { ...calendarStore, stale: true }
}
export function clearCalendarEvents() {
  calendarRequest = null
  publishCalendar(EMPTY_CALENDAR)
}

export function useRelationalCalendarEvents(options?: { enabled?: boolean }): HookResult<any[]> {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const store = useSyncExternalStore(subscribeCalendar, readCalendar, readCalendar)
  const mutationUserIdRef = useRef<string | null>(null)
  const setData = useCallback((next: any) => {
    publishCalendar({ data: typeof next === 'function' ? next(calendarStore.data) : next })
  }, [])
  const setError = useCallback((message: string) => publishCalendar({ error: message }), [])

  const resolveMutationUserId = useCallback(async () => {
    if (userId) return userId
    if (mutationUserIdRef.current) return mutationUserIdRef.current
    const { data, error } = await supabase.auth.getUser()
    const uid = data?.user?.id ?? null
    if (!uid || error) throw new Error('Not authenticated')
    mutationUserIdRef.current = uid
    return uid
  }, [userId])

  const load = useCallback((opts?: { force?: boolean; reason?: string }): Promise<void> => {
    if (!userId) return Promise.resolve()
    if (calendarStore.userId !== userId) publishCalendar({ ...EMPTY_CALENDAR, userId })
    if (!opts?.force) {
      if (calendarRequest?.userId === userId) return calendarRequest.promise
      if (calendarStore.data !== null && !calendarStore.stale) return Promise.resolve()
    }
    const request = { userId, promise: Promise.resolve() }
    calendarRequest = request
    publishCalendar({ loading: calendarStore.data === null, stale: false })
    request.promise = (async () => {
    const { data: rows, error: err } = await supabase
      .from('calendar_events')
      .select(CALENDAR_SELECT_COLUMNS)
      .eq('user_id', userId)
      .order('start_at', { ascending: true })
    // A newer request, or a different account, owns the store now.
    if (calendarRequest !== request) return
    calendarRequest = null
    if (err) {
      publishCalendar({ error: err.message, loading: false, stale: true, data: calendarStore.data ?? [] })
    } else {
      publishCalendar({ error: null, loading: false, data: (rows ?? []).map((r: any) => {
        const quiz = r.quizzes?.user_id === userId ? r.quizzes : null
        return {
          id: r.legacy_event_id ?? r.id,
          relationalId: r.id,
          type: r.metadata?.type ?? r.event_type,
          title: r.title,
          date: r.metadata?.date ?? r.start_at?.slice(0, 10),
          startAt: r.start_at,
          endAt: r.end_at,
          quizId: quiz?.legacy_quiz_id ?? quiz?.id ?? null,
          legacyQuizId: r.metadata?.legacy_quiz_id ?? r.metadata?.quizId ?? null,
          quizNumber: normalizeQuizNumber(quiz?.quiz_number) ?? normalizeQuizNumber(r.metadata?.quiz_number),
          quizTitle: quiz?.metadata?.quiz_title ?? null,
          status: quiz?.status === 'in_progress' ? 'in-progress' : quiz?.status ?? r.metadata?.status ?? null,
          linkedQuizId: quiz?.id ?? null,
          allDay: r.metadata?.all_day === true,
          recurrence: r.metadata?.recurrence ?? null,
          totalQuestions: quiz?.total_questions ?? r.metadata?.total_questions ?? null,
          content: r.metadata?.content ?? '',
          metadata: r.metadata ?? null,
          lastUpdated: r.updated_at,
        }
      }) })
    }
    })()
    return request.promise
  }, [userId])

  const upsertData = useCallback(async (events: any[]) => {
    const uid = await resolveMutationUserId()
    setData(events)
    const seen = new Set<string>()
    try {
      for (const event of Array.isArray(events) ? events : []) {
        const legacyId = String(event.id)
        seen.add(legacyId)
        let linkedQuizId = null
        if (event.quizId) {
          const { data: quiz } = await supabase
            .from('quizzes')
            .select('id')
            .eq('user_id', userId)
            .eq('legacy_quiz_id', String(event.quizId))
            .maybeSingle()
          linkedQuizId = quiz?.id ?? null
        }
        const payload = {
          user_id: userId,
          legacy_event_id: legacyId,
          title: event.title ?? (event.type === 'notes' ? 'Daily Notes' : 'Calendar event'),
          event_type: event.type === 'planned' || event.type === 'quiz' ? 'quiz' : event.type === 'reminder' ? 'reminder' : event.type === 'custom' || event.type === 'notes' ? 'custom' : 'study',
          start_at: isoOrNull(event.startAt) ?? isoOrNull(event.date) ?? new Date().toISOString(),
          end_at: isoOrNull(event.endAt),
          linked_quiz_id: linkedQuizId,
          metadata: {
            app_source: 'relational',
            type: event.type ?? null,
            status: event.status ?? null,
            legacy_quiz_id: event.quizId ?? null,
            quiz_number: event.quizNumber ?? event.metadata?.quizNumber ?? null,
            total_questions:
              typeof event.totalQuestions === 'number'
                ? event.totalQuestions
                : Array.isArray(event.questions)
                  ? event.questions.length
                  : event.metadata?.totalQuestions ?? event.metadata?.total_questions ?? null,
            content: typeof event.content === 'string' ? event.content : null,
            content_length: typeof event.content === 'string' ? event.content.length : null,
          },
        }
        const { data: existing } = await supabase
          .from('calendar_events')
          .select('id')
          .eq('user_id', uid)
          .eq('legacy_event_id', legacyId)
          .maybeSingle()
        const { error: saveErr } = existing?.id
          ? await supabase.from('calendar_events').update(payload).eq('id', existing.id)
          : await supabase.from('calendar_events').insert(payload)
        if (saveErr) throw saveErr
      }
      const { data: existingRows } = await supabase
        .from('calendar_events')
        .select('id,legacy_event_id')
        .eq('user_id', uid)
      const removeIds = (existingRows ?? [])
        .filter((r: any) => r.legacy_event_id && !seen.has(r.legacy_event_id))
        .map((r: any) => r.id)
      if (removeIds.length) {
        const { error: delErr } = await supabase.from('calendar_events').delete().in('id', removeIds)
        if (delErr) throw delErr
      }
      return
    } catch (e: any) {
      setError(e.message)
      await load({ force: true, reason: 'upsert-failed' })
      throw e
    }
  }, [load, userId])

  // Targeted single-event upsert (no sweep/delete of other rows).
  // Used for autosaving notes so we don't write every calendar row on each keystroke.
  const upsertOne = useCallback(async (event: any) => {
    const uid = await resolveMutationUserId()
    if (!event) return
    const legacyId = String(event.id)
    let linkedQuizId = null
    if (event.linkedQuizId || event.quizId) {
      const { data: quiz } = await supabase
        .from('quizzes')
        .select('id')
        .eq('user_id', uid)
        .eq(event.linkedQuizId ? 'id' : 'legacy_quiz_id', String(event.linkedQuizId ?? event.quizId))
        .maybeSingle()
      linkedQuizId = quiz?.id ?? null
    }

    const payload = {
      user_id: uid,
      legacy_event_id: legacyId,
      title: event.title ?? (event.type === 'notes' ? 'Daily Notes' : 'Calendar event'),
      event_type:
        event.type === 'planned' || event.type === 'quiz'
          ? 'quiz'
          : event.type === 'reminder'
            ? 'reminder'
            : event.type === 'custom' || event.type === 'notes'
              ? 'custom'
              : 'study',
      start_at: isoOrNull(event.startAt) ?? isoOrNull(event.date) ?? new Date().toISOString(),
      end_at: isoOrNull(event.endAt),
      linked_quiz_id: linkedQuizId,
      metadata: {
        app_source: 'relational',
        type: event.type ?? null,
        status: event.status ?? null,
        legacy_quiz_id: event.quizId ?? null,
        quiz_number: event.quizNumber ?? event.metadata?.quizNumber ?? null,
        total_questions:
          typeof event.totalQuestions === 'number'
            ? event.totalQuestions
            : Array.isArray(event.questions)
              ? event.questions.length
              : event.metadata?.totalQuestions ?? event.metadata?.total_questions ?? null,
        content: typeof event.content === 'string' ? event.content : null,
        content_length: typeof event.content === 'string' ? event.content.length : null,
        date: event.date ?? null,
        all_day: event.allDay === true,
        recurrence: event.recurrence ?? null,
      },
    }

    // Avoid PostgREST `on_conflict` requirements by doing a targeted update/insert.
    // This is still 1-row scoped and prevents the prior "save everything" loops.
    const { data: existing, error: lookupErr } = await supabase
      .from('calendar_events')
      .select('id')
      .eq('user_id', uid)
      .eq('legacy_event_id', legacyId)
      .maybeSingle()
    if (lookupErr) {
      setError(lookupErr.message)
      throw lookupErr
    }
    const { data: saved, error: saveErr } = existing?.id
      ? await supabase.from('calendar_events').update(payload).eq('id', existing.id).eq('user_id', uid).select('id').single()
      : await supabase.from('calendar_events').insert(payload).select('id').single()
    if (saveErr) {
      setError(saveErr.message)
      throw saveErr
    }
    // Scheduling before the list has ever loaded: leave it empty so the first visit fetches everything.
    if (calendarStore.data !== null) setData(prev => {
      const list = Array.isArray(prev) ? [...prev] : []
      const index = list.findIndex(item => String(item.id) === legacyId)
      const next = { ...list[index], ...event, id: legacyId, relationalId: saved.id, linkedQuizId, lastUpdated: new Date().toISOString() }
      if (index < 0) list.push(next)
      else list[index] = next
      return list
    })
    return saved.id
  }, [resolveMutationUserId])

  /** Single-row delete by `legacy_event_id` (matches UI `event.id`). No list sweep. */
  const deleteOne = useCallback(
    async (legacyEventId: string | number) => {
      const uid = await resolveMutationUserId()
      const id = String(legacyEventId)
      const { error } = await supabase
        .from('calendar_events')
        .delete()
        .eq('user_id', uid)
        .eq('legacy_event_id', id)
      if (error) {
        setError(error.message)
        throw error
      }
      setData((prev) => {
        return Array.isArray(prev) ? prev.filter((e) => String(e?.id) !== id) : prev
      })
    },
    [resolveMutationUserId],
  )

  const deleteData = useCallback(async () => {
    if (!userId) return false
    const { error } = await supabase.from('calendar_events').delete().eq('user_id', userId)
    if (error) {
      setError(error.message)
      return false
    }
    setData([])
    return true
  }, [userId])

  useEffect(() => {
    if (enabled && userId) void load()
  }, [load, userId, enabled])

  const current = store.userId === userId ? store : EMPTY_CALENDAR
  return {
    data: current.data,
    loading: enabled && (current.loading || (current.data === null && !current.error)),
    error: current.error,
    upsertData,
    upsertOne,
    deleteOne,
    deleteData,
    refreshData: () => load({ force: true, reason: 'manual-refresh' }),
  }
}


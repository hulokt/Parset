// @ts-nocheck
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getQuestionBankSummaryCache,
  setQuestionBankSummaryCache,
  type QuestionBankSummaryRow,
} from '../lib/questionBankSummaryCache'
import { clearReviewMistakesCaches } from '../lib/reviewMistakesCache'
import { logSupabasePayload, supabase } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import {
  mapRelationalQuizToLegacy,
  restoreQuestionReviewState,
  validIsoOrNull,
} from '../lib/dataAccess/relationalMappers'
import { getQuestionImageSignedUrl } from '../lib/questionImageStorage'
import {
  clearAllQuizDetailCacheEntries,
  deleteQuizDetailCached,
  getQuizDetailCached,
  putQuizDetailCached,
} from '../lib/quizDetailCache'
const QUIZ_SELECT_COLUMNS =
  'id,user_id,legacy_quiz_id,quiz_number,status,planned_for,started_at,completed_at,last_saved_at,score,total_questions,correct_count,time_spent_seconds,metadata,created_at,updated_at,ai_analysis_json'
// Default list payload: keep only fields needed to render quiz rows.
// Heavy JSON (`metadata`) and AI-coaching JSON (`ai_analysis_json`) are
// fetched only for quiz details via `ensureDetail`.
const QUIZ_LIST_SELECT_COLUMNS =
  'id,user_id,legacy_quiz_id,quiz_number,status,planned_for,started_at,completed_at,last_saved_at,score,total_questions,correct_count,time_spent_seconds,created_at,updated_at'
const QUIZ_QUESTION_SELECT_COLUMNS =
  'id,quiz_id,user_id,question_id,question_source,position,question_snapshot,created_at'
const QUIZ_RESPONSE_SELECT_COLUMNS =
  'id,user_id,quiz_id,quiz_question_id,question_id,question_source,user_answer,correct_answer,is_correct,answered_at,time_spent_seconds,metadata'
const ANSWER_SELECT_COLUMNS =
  'id,quiz_id,quiz_question_id,question_id,user_answer,correct_answer,is_correct,answered_at,quizzes(legacy_quiz_id)'
const CALENDAR_SELECT_COLUMNS =
  'id,user_id,legacy_event_id,title,event_type,start_at,end_at,linked_quiz_id,metadata,created_at,updated_at,quizzes(legacy_quiz_id)'

// Quiz history answer freshness invalidation.
// `useRelationalQuestionAnswers` keeps an in-memory cache; this revision map
// tells it when quiz_responses were updated meaningfully (e.g. quiz completion).
const quizResponsesRevisionByUserId = new Map<string, number>()
export function getQuizResponsesRevision(userId: string): number {
  return quizResponsesRevisionByUserId.get(userId) ?? 0
}
function bumpQuizResponsesRevision(userId: string): number {
  const next = getQuizResponsesRevision(userId) + 1
  quizResponsesRevisionByUserId.set(userId, next)
  clearReviewMistakesCaches()
  return next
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
  const v = String(q?.origin ?? q?.source ?? '').toLowerCase()
  if (v === 'catalog') return 'catalog'
  if (v === 'user') return 'user'
  if (v) return 'snapshot'
  return 'unknown'
}

const isActiveQuizStatus = (status: unknown) => {
  const normalized = String(status ?? '')
  return normalized === 'in_progress' || normalized === 'planned'
}

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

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

function compactQuestionSnapshot(question: any, checkedIds: string[], showExplanation: Record<string, boolean>) {
  const id = String(question?.id ?? '')
  const hasChecked = checkedIds.includes(id)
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
}): HookResult<any[]> {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const optionsRef = useRef(options)
  optionsRef.current = options
  const [data, setData] = useState<any[] | null>(null)
  const dataRef = useRef<any[] | null>(null)
  const loadedForUserRef = useRef<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadingRef = useRef(false)
  const mutationUserIdRef = useRef<string | null>(null)

  const resolveMutationUserId = useCallback(async () => {
    if (userId) return userId
    if (mutationUserIdRef.current) return mutationUserIdRef.current
    // Fallback for rare timing cases where AuthContext hasn't populated yet,
    // but the Supabase client still has a valid session in storage.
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

      const quizQuestionIds = [
        ...new Set(
          (quizQuestions ?? [])
            .map((qq) => String(qq?.question_id ?? '').trim())
            .filter(Boolean),
        ),
      ]
      const catalogVideoById = new Map<string, string | null>()
      if (quizQuestionIds.length) {
        const { data: catRows } = await supabase
          .from('catalog_questions')
          .select('id, explanation_video_url')
          .in('id', quizQuestionIds)
        for (const row of catRows ?? []) {
          const v = row?.explanation_video_url
          const trimmed = v != null && String(v).trim() ? String(v).trim() : null
          catalogVideoById.set(String(row.id), trimmed)
        }
      }

      const questions: any[] = []
      for (const qq of quizQuestions ?? []) {
        const r =
          responsesByQuestion.get(`${qq.quiz_id}:${qq.id}`) ??
          responsesByQuestion.get(`${qq.quiz_id}:${qq.question_id}`)
        const snap = qq.question_snapshot && typeof qq.question_snapshot === 'object'
          ? qq.question_snapshot
          : {}
        const restored = restoreQuestionReviewState({
          ...snap,
          id: qq.question_id,
          correctAnswer: r?.correct_answer ?? snap.correctAnswer ?? snap.correctanswer ?? null,
        }, r, checkedIds, showExplanation)

        const snapVideo =
          restored.explanationVideoUrl ?? restored.explanation_video_url ?? null
        const snapVideoTrimmed =
          snapVideo != null && String(snapVideo).trim() ? String(snapVideo).trim() : null
        const catalogVideo =
          catalogVideoById.get(String(qq.question_id ?? '').trim()) ?? null
        const explanationVideoUrl =
          (catalogVideo && catalogVideo.length ? catalogVideo : null) ?? snapVideoTrimmed ?? null

        questions.push({
          ...restored,
          explanationVideoUrl,
          passageImage: restored?.passageImagePath
            ? await getQuestionImageSignedUrl(restored.passageImagePath)
            : (restored?.passageImage ?? null),
          explanationImage: restored?.explanationImagePath
            ? await getQuestionImageSignedUrl(restored.explanationImagePath)
            : (restored?.explanationImage ?? null),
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

  const load = useCallback(async (opts?: { force?: boolean; reason?: string }) => {
    if (!userId || loadingRef.current) return
    const force = Boolean(opts?.force)
    if (force) {
      clearAllQuizDetailCacheEntries()
    }
    if (!force && loadedForUserRef.current === userId && dataRef.current !== null) {
      setLoading(false)
      return
    }
    loadingRef.current = true
    setLoading(true)
    setError(null)
    // (debug logs removed)
    try {
      const { data: quizzes, error: qErr } = await supabase
        .from('quizzes')
        .select(QUIZ_LIST_SELECT_COLUMNS)
        .eq('user_id', userId)
        .order('quiz_number', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: true })
      if (qErr) throw qErr
      logSupabasePayload('quizzes', 'quizzes', 'list', 'initial-load', quizzes, { heavyFieldsIncluded: false })
      const activeRows = (quizzes ?? []).filter((q: any) => isActiveQuizStatus(q.status))
      const activeQuizIds = activeRows.map((q: any) => q.id).filter(Boolean)
      const quizMetadataById = new Map<string, any>()
      if (activeQuizIds.length) {
        const { data: metaRows, error: metaErr } = await supabase
          .from('quizzes')
          .select('id,metadata')
          .in('id', activeQuizIds)
        if (metaErr) throw metaErr
        for (const r of metaRows ?? []) {
          quizMetadataById.set(String(r.id), r.metadata)
        }
      }

      const mappedLight: any[] = []
      for (const row of quizzes ?? []) {
        const meta = isActiveQuizStatus(row.status)
          ? quizMetadataById.get(String(row.id))
          : undefined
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
      setData(mappedLight)
      loadedForUserRef.current = userId
    } catch (e: any) {
      setError(e.message)
      setData([])
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [buildQuizWithDetail, userId])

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
          const completedLike =
            cached?.status === 'completed' ||
            (cached?.score != null && cached?.endTime != null)
          const aiMissing =
            cached?.aiAnalysisJson == null ||
            (typeof cached?.aiAnalysisJson === 'string' && !String(cached.aiAnalysisJson).trim())

          // Stale cache: completed quiz in memory without AI, but DB may already have `ai_analysis_json`
          // (e.g. cache saved before analysis existed). Merge a cheap column read so History does not
          // re-fire the edge function on every View.
          if (completedLike && aiMissing) {
            const { data: aiRow } = await supabase
              .from('quizzes')
              .select('ai_analysis_json')
              .eq('id', rid)
              .eq('user_id', userId)
              .maybeSingle()
            if (aiRow?.ai_analysis_json != null) {
              const merged = { ...cached, aiAnalysisJson: aiRow.ai_analysis_json }
              putQuizDetailCached(userId, rid, merged)
              setData((prev) => {
                const list = Array.isArray(prev) ? [...prev] : []
                const idx = list.findIndex(
                  (q: any) =>
                    String(q?.id) === String(merged.id) ||
                    String(q?.relationalId) === String(merged.relationalId),
                )
                if (idx >= 0) list[idx] = merged
                else list.push(merged)
                return list
              })
              return merged
            }
          }

          const detailed = cached
          setData((prev) => {
            const list = Array.isArray(prev) ? [...prev] : []
            const idx = list.findIndex(
              (q: any) =>
                String(q?.id) === String(detailed.id) ||
                String(q?.relationalId) === String(detailed.relationalId),
            )
            if (idx >= 0) list[idx] = detailed
            else list.push(detailed)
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
        if (idx >= 0) list[idx] = detailed
        else list.push(detailed)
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

      for (const quiz of changedQuizzes) {
        const legacyId = String(quiz.id)
        const checkedQuestions = Array.isArray(quiz.checkedQuestions)
          ? quiz.checkedQuestions
          : (quiz.questions ?? []).filter((q: any) => q?.hasCheckedAnswer).map((q: any) => q.id)
        const showExplanation = quiz.showExplanation ??
          (quiz.questions ?? []).reduce((acc: Record<string, boolean>, q: any) => {
            if (q?.showExplanation) acc[q.id] = true
            return acc
          }, {})
        const payload = {
          user_id: uid,
          legacy_quiz_id: legacyId,
          quiz_number: Number.isFinite(Number(quiz.quizNumber)) ? Number(quiz.quizNumber) : null,
          status: statusToDb(quiz.status),
          planned_for: isoOrNull(quiz.plannedDate),
          started_at: isoOrNull(quiz.startTime),
          completed_at: isoOrNull(quiz.endTime),
          last_saved_at: isoOrNull(quiz.lastUpdated) ?? new Date().toISOString(),
          score: Number.isFinite(Number(quiz.score)) ? Number(quiz.score) : null,
          total_questions: Array.isArray(quiz.questions) ? quiz.questions.length : null,
          correct_count: Array.isArray(quiz.questions)
            ? quiz.questions.filter((q: any) => q?.isCorrect === true).length
            : null,
          time_spent_seconds: Number.isFinite(Number(quiz.timeSpent)) ? Math.round(Number(quiz.timeSpent)) : null,
          metadata: {
            categories: quiz.categories ?? null,
            currentQuestionIndex: quiz.currentQuestionIndex ?? 0,
            flaggedQuestions: quiz.flaggedQuestions ?? [],
            eliminatedOptions: quiz.eliminatedOptions ?? {},
            eliminationMode: Boolean(quiz.eliminationMode),
            checkedQuestions,
            showExplanation,
            userAnswers: quiz.userAnswers ?? {},
            app_source: quiz.quizType === 'drill' ? 'drill' : 'relational',
            quiz_type: quiz.quizType ?? 'practice',
            quiz_title: quiz.quizTitle ?? null,
            quiz_mode: quiz.quizMode === 'testing' ? 'testing' : 'practice',
            timer_type: quiz.timerType === 'countdown' ? 'countdown' : 'stopwatch',
            duration_minutes:
              quiz.durationMinutes != null && Number.isFinite(Number(quiz.durationMinutes))
                ? Math.round(Number(quiz.durationMinutes))
                : null,
            started_from: quiz.startedFrom ?? null,
            time_limit_seconds: Number.isFinite(Number(quiz.timeLimitSeconds))
              ? Math.round(Number(quiz.timeLimitSeconds))
              : null,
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
        const { data: saved, error: saveErr } = existing?.id
          ? await supabase.from('quizzes').update(payload).eq('id', existing.id).select('id').single()
          : await supabase.from('quizzes').insert(payload).select('id').single()
        if (saveErr) throw saveErr
        const quizId = saved!.id
        await supabase.from('quiz_questions').delete().eq('quiz_id', quizId)
        const questions = Array.isArray(quiz.questions) ? quiz.questions : []
        if (questions.length) {
          const { data: insertedQuestions, error: qqErr } = await supabase
            .from('quiz_questions')
            .insert(
              questions.map((q: any, position: number) => ({
                quiz_id: quizId,
                user_id: uid,
                question_id: String(q?.id ?? `${legacyId}-${position}`),
                question_source: questionSource(q),
                position,
                question_snapshot: compactQuestionSnapshot(q, checkedQuestions.map(String), showExplanation),
              }))
            )
            .select('id,position,question_id')
          if (qqErr) throw qqErr
          await supabase.from('quiz_responses').delete().eq('quiz_id', quizId)
          const responses = (insertedQuestions ?? []).flatMap((qq: any) => {
            const q = questions[qq.position]
            const answer = q?.userAnswer ?? quiz.userAnswers?.[q?.id]
            if (answer == null && typeof q?.isCorrect !== 'boolean') return []
            return [{
              user_id: uid,
              quiz_id: quizId,
              quiz_question_id: qq.id,
              question_id: qq.question_id,
              question_source: questionSource(q),
              user_answer: answer == null ? null : String(answer),
              correct_answer: q?.correctAnswer ?? null,
              is_correct: typeof q?.isCorrect === 'boolean' ? q.isCorrect : null,
              answered_at: isoOrNull(quiz.endTime) ?? isoOrNull(quiz.lastUpdated) ?? new Date().toISOString(),
              metadata: { app_source: 'relational' },
            }]
          })
          if (responses.length) {
            const { error: rErr } = await supabase.from('quiz_responses').insert(responses)
            if (rErr) throw rErr
          }
        }
        deleteQuizDetailCached(uid, String(quizId))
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
      if (shouldInvalidateQuestionAnswers) {
        bumpQuizResponsesRevision(uid)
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
      bumpQuizResponsesRevision(uid)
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
    bumpQuizResponsesRevision(uid)
    clearAllQuizDetailCacheEntries()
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
  }, [load, userId, enabled])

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
  const dataRef = useRef<Record<string, QuestionBankAnswerSummaryRow> | null>(null)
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
        setLoading(false)
        return
      }
      const cached = getQuestionBankSummaryCache(userId)
      if (!force && cached) {
        setData(cached)
        loadedForUserRef.current = userId
        lastLoadedRevisionRef.current = revision
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      const { data: rows, error: err } = await supabase.rpc('question_bank_completed_answer_summary')
      if (err) {
        setError(err.message)
        setData({})
        loadedForUserRef.current = userId
        lastLoadedRevisionRef.current = revision
      } else {
        const next: Record<string, QuestionBankAnswerSummaryRow> = {}
        for (const r of rows ?? []) {
          const qid = r?.question_id != null ? String(r.question_id) : ''
          if (!qid) continue
          next[qid] = {
            correctCount: Number(r.correct_count) || 0,
            incorrectCount: Number(r.incorrect_count) || 0,
            lastAnsweredAt: r.last_answered_at != null ? String(r.last_answered_at) : null,
          }
        }
        setQuestionBankSummaryCache(userId, next as Record<string, QuestionBankSummaryRow>)
        setData(next)
        loadedForUserRef.current = userId
        lastLoadedRevisionRef.current = getQuizResponsesRevision(userId)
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
    if (!force && loadedForUserRef.current === userId && dataRef.current !== null) {
      setLoading(false)
      return
    }
    setLoading(true)
    // (debug logs removed)
    const { data: rows, error: err } = await supabase
      .from('quiz_responses')
      .select(ANSWER_SELECT_COLUMNS)
      .eq('user_id', userId)
      .order('answered_at', { ascending: true })
    if (err) {
      setError(err.message)
      setData({})
    } else {
      const grouped: Record<string, any[]> = {}
      for (const r of rows ?? []) {
        const linked =
          Array.isArray((r as any).quizzes) ? (r as any).quizzes?.[0] : (r as any).quizzes
        const legacyQuizId = linked?.legacy_quiz_id ?? null
        if (!r.quiz_id || !legacyQuizId) continue
        const arr = grouped[r.question_id] ?? []
        arr.push({
          quizId: legacyQuizId ?? r.quiz_id,
          relationalQuizId: r.quiz_id,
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
    }
    setLoading(false)
  }, [userId])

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

export function useRelationalCalendarEvents(options?: { enabled?: boolean }): HookResult<any[]> {
  const { user } = useAuth()
  const userId = user?.id
  const enabled = options?.enabled ?? true
  const [data, setData] = useState<any[] | null>(null)
  const dataRef = useRef<any[] | null>(null)
  const loadedForUserRef = useRef<string | null>(null)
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
    if (!force && loadedForUserRef.current === userId && dataRef.current !== null) {
      setLoading(false)
      return
    }
    setLoading(true)
    // (debug logs removed)
    const { data: rows, error: err } = await supabase
      .from('calendar_events')
      .select(CALENDAR_SELECT_COLUMNS)
      .eq('user_id', userId)
      .order('start_at', { ascending: true })
    if (err) {
      setError(err.message)
      setData([])
    } else {
      setData((rows ?? []).map((r: any) => ({
        id: r.legacy_event_id ?? r.id,
        relationalId: r.id,
        type: r.metadata?.type ?? (r.event_type === 'quiz' ? 'quiz' : r.event_type),
        title: r.title,
        date: r.start_at?.slice(0, 10),
        startAt: r.start_at,
        endAt: r.end_at,
        quizId: r.quizzes?.legacy_quiz_id ?? r.metadata?.legacy_quiz_id ?? null,
        status: r.metadata?.status ?? null,
        content: r.metadata?.content ?? '',
        lastUpdated: r.updated_at,
      })))
      loadedForUserRef.current = userId
    }
    setLoading(false)
  }, [userId])

  const upsertData = useCallback(async (events: any[]) => {
    const uid = await resolveMutationUserId()
    dataRef.current = events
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
    // Optimistic local update first (prevents UI flicker)
    setData((prev) => {
      const list = Array.isArray(prev) ? [...prev] : []
      const idx = list.findIndex((e) => String(e?.id) === legacyId)
      const next = {
        ...(idx >= 0 ? list[idx] : {}),
        ...event,
        id: legacyId,
        lastUpdated: event.lastUpdated ?? new Date().toISOString(),
      }
      if (idx >= 0) list[idx] = next
      else list.push(next)
      dataRef.current = list
      return list
    })

    let linkedQuizId = null
    if (event.quizId) {
      const { data: quiz } = await supabase
        .from('quizzes')
        .select('id')
        .eq('user_id', uid)
        .eq('legacy_quiz_id', String(event.quizId))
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
        content: typeof event.content === 'string' ? event.content : null,
        content_length: typeof event.content === 'string' ? event.content.length : null,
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
    const { error: saveErr } = existing?.id
      ? await supabase.from('calendar_events').update(payload).eq('id', existing.id)
      : await supabase.from('calendar_events').insert(payload)
    if (saveErr) {
      setError(saveErr.message)
      throw saveErr
    }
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
        const list = Array.isArray(prev) ? prev.filter((e) => String(e?.id) !== id) : []
        dataRef.current = list
        return list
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
    if (!enabled) {
      // Route-scoped hook (e.g. Calendar page off): drop the load guard so the next
      // enable refetches `calendar_events` — otherwise scheduling from Question Bank
      // (different hook instance) never appears until a full browser refresh.
      loadedForUserRef.current = null
      setLoading(false)
      return
    }
    if (userId) void load()
    else {
      setData(null)
      loadedForUserRef.current = null
      setLoading(false)
    }
  }, [load, userId, enabled])

  return {
    data,
    loading,
    error,
    upsertData,
    upsertOne,
    deleteOne,
    deleteData,
    refreshData: () => load({ force: true, reason: 'manual-refresh' }),
  }
}


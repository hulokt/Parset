import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import {
  mapRelationalQuizToLegacy,
  restoreQuestionReviewState,
  validIsoOrNull,
} from '../lib/dataAccess/relationalMappers'

type HookResult<T> = {
  data: T | null
  loading: boolean
  error: string | null
  upsertData: (newData: T) => Promise<boolean>
  deleteData: () => Promise<boolean>
  refreshData: () => Promise<void>
}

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

function questionSource(q: any): 'user' | 'catalog' | 'snapshot' | 'unknown' {
  const v = String(q?.origin ?? q?.source ?? '').toLowerCase()
  if (v === 'catalog') return 'catalog'
  if (v === 'user') return 'user'
  if (v) return 'snapshot'
  return 'unknown'
}

export function useRelationalAllQuizzes(): HookResult<any[]> {
  const { user } = useAuth()
  const userId = user?.id
  const [data, setData] = useState<any[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadingRef = useRef(false)

  const load = useCallback(async () => {
    if (!userId || loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError(null)
    try {
      const { data: quizzes, error: qErr } = await supabase
        .from('quizzes')
        .select('*')
        .eq('user_id', userId)
        .order('quiz_number', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: true })
      if (qErr) throw qErr
      const quizIds = (quizzes ?? []).map((q: any) => q.id)
      const [{ data: qqRows, error: qqErr }, { data: responseRows, error: rErr }] =
        quizIds.length
          ? await Promise.all([
              supabase
                .from('quiz_questions')
                .select('*')
                .in('quiz_id', quizIds)
                .order('position', { ascending: true }),
              supabase
                .from('quiz_responses')
                .select('*')
                .in('quiz_id', quizIds)
                .order('answered_at', { ascending: true }),
            ])
          : [{ data: [], error: null }, { data: [], error: null }]
      if (qqErr) throw qqErr
      if (rErr) throw rErr
      const responsesByQuestion = new Map<string, any>()
      for (const r of responseRows ?? []) {
        const key = `${r.quiz_id}:${r.quiz_question_id ?? r.question_id}`
        responsesByQuestion.set(key, r)
      }
      const quizById = new Map((quizzes ?? []).map((q: any) => [q.id, q]))
      const questionsByQuiz = new Map<string, any[]>()
      for (const qq of qqRows ?? []) {
        const quizRow: any = quizById.get(qq.quiz_id) ?? {}
        const metadata = quizRow?.metadata && typeof quizRow.metadata === 'object' ? quizRow.metadata : {}
        const checkedIds = new Set((metadata.checkedQuestions ?? []).map((id: any) => String(id)))
        const showExplanation = metadata.showExplanation ?? {}
        const r =
          responsesByQuestion.get(`${qq.quiz_id}:${qq.id}`) ??
          responsesByQuestion.get(`${qq.quiz_id}:${qq.question_id}`)
        const snap = qq.question_snapshot && typeof qq.question_snapshot === 'object'
          ? qq.question_snapshot
          : {}
        const question = restoreQuestionReviewState({
          ...snap,
          id: qq.question_id,
          correctAnswer: r?.correct_answer ?? snap.correctAnswer ?? snap.correctanswer ?? null,
        }, r, checkedIds, showExplanation)
        const list = questionsByQuiz.get(qq.quiz_id) ?? []
        list.push(question)
        questionsByQuiz.set(qq.quiz_id, list)
      }
      const mapped = (quizzes ?? []).map((q: any) => {
        const questions = questionsByQuiz.get(q.id) ?? []
        return mapRelationalQuizToLegacy({ ...q, status: statusFromDb(q.status) }, questions)
      })
      setData(mapped)
    } catch (e: any) {
      setError(e.message)
      setData([])
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [userId])

  const upsertData = useCallback(async (nextQuizzes: any[]) => {
    if (!userId) return false
    setData(nextQuizzes)
    try {
      const nextList = Array.isArray(nextQuizzes) ? nextQuizzes : []
      const previousById = new Map((data ?? []).map((quiz: any) => [String(quiz.id), quiz]))
      const seen = new Set<string>()
      const changedQuizzes = nextList.filter((quiz) => {
        const legacyId = String(quiz.id)
        seen.add(legacyId)
        const previous = previousById.get(legacyId)
        if (!previous) return true
        return JSON.stringify({
          quizNumber: previous.quizNumber,
          status: previous.status,
          plannedDate: previous.plannedDate,
          startTime: previous.startTime,
          endTime: previous.endTime,
          lastUpdated: previous.lastUpdated,
          score: previous.score,
          totalQuestions: previous.totalQuestions,
          correctAnswers: previous.correctAnswers,
          timeSpent: previous.timeSpent,
          questions: previous.questions,
          userAnswers: previous.userAnswers,
          currentQuestionIndex: previous.currentQuestionIndex,
          flaggedQuestions: previous.flaggedQuestions,
          eliminatedOptions: previous.eliminatedOptions,
          checkedQuestions: previous.checkedQuestions,
          showExplanation: previous.showExplanation,
        }) !== JSON.stringify({
          quizNumber: quiz.quizNumber,
          status: quiz.status,
          plannedDate: quiz.plannedDate,
          startTime: quiz.startTime,
          endTime: quiz.endTime,
          lastUpdated: quiz.lastUpdated,
          score: quiz.score,
          totalQuestions: quiz.totalQuestions,
          correctAnswers: quiz.correctAnswers,
          timeSpent: quiz.timeSpent,
          questions: quiz.questions,
          userAnswers: quiz.userAnswers,
          currentQuestionIndex: quiz.currentQuestionIndex,
          flaggedQuestions: quiz.flaggedQuestions,
          eliminatedOptions: quiz.eliminatedOptions,
          checkedQuestions: quiz.checkedQuestions,
          showExplanation: quiz.showExplanation,
        })
      })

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
          user_id: userId,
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
            app_source: 'relational',
          },
        }
        const { data: existing } = await supabase
          .from('quizzes')
          .select('id')
          .eq('user_id', userId)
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
                user_id: userId,
                question_id: String(q?.id ?? `${legacyId}-${position}`),
                question_source: questionSource(q),
                position,
                question_snapshot: {
                  ...q,
                  hasCheckedAnswer: checkedQuestions.map(String).includes(String(q?.id)),
                  showExplanation: Boolean(showExplanation?.[q?.id]),
                  answerLocked: checkedQuestions.map(String).includes(String(q?.id)),
                },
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
              user_id: userId,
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
      }
      const { data: existingRows } = await supabase
        .from('quizzes')
        .select('id,legacy_quiz_id')
        .eq('user_id', userId)
      const removeIds = (existingRows ?? [])
        .filter((q: any) => q.legacy_quiz_id && !seen.has(q.legacy_quiz_id))
        .map((q: any) => q.id)
      if (removeIds.length) {
        const { error: delErr } = await supabase.from('quizzes').delete().in('id', removeIds)
        if (delErr) throw delErr
      }
      if (changedQuizzes.length > 0 || removeIds.length > 0) {
        load().catch(() => {})
      }
      return true
    } catch (e: any) {
      setError(e.message)
      await load()
      return false
    }
  }, [data, load, userId])

  const deleteData = useCallback(async () => {
    if (!userId) return false
    const { error } = await supabase.from('quizzes').delete().eq('user_id', userId)
    if (error) {
      setError(error.message)
      return false
    }
    setData([])
    return true
  }, [userId])

  useEffect(() => {
    if (userId) load()
    else {
      setData(null)
      setLoading(false)
    }
  }, [load, userId])

  return { data, loading, error, upsertData, deleteData, refreshData: load }
}

export function useRelationalQuestionAnswers(): HookResult<Record<string, any[]>> {
  const { user } = useAuth()
  const userId = user?.id
  const [data, setData] = useState<Record<string, any[]> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    const { data: rows, error: err } = await supabase
      .from('quiz_responses')
      .select('*, quizzes(legacy_quiz_id)')
      .eq('user_id', userId)
      .order('answered_at', { ascending: true })
    if (err) {
      setError(err.message)
      setData({})
    } else {
      const grouped: Record<string, any[]> = {}
      for (const r of rows ?? []) {
        if (!r.quiz_id || !r.quizzes?.legacy_quiz_id) continue
        const arr = grouped[r.question_id] ?? []
        arr.push({
          quizId: r.quizzes?.legacy_quiz_id ?? r.quiz_id,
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
    }
    setLoading(false)
  }, [userId])

  const upsertData = useCallback(async (answers: Record<string, any[]>) => {
    if (!userId) return false
    setData(answers)
    const { error: delErr } = await supabase
      .from('quiz_responses')
      .delete()
      .eq('user_id', userId)
      .filter('metadata->>app_source', 'eq', 'question_answers_hook')
    if (delErr) {
      setError(delErr.message)
      return false
    }
    const rows = Object.entries(answers ?? {}).flatMap(([questionId, events]) =>
      (Array.isArray(events) ? events : []).map((event) => ({
        user_id: userId,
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
        return false
      }
    }
    await load()
    return true
  }, [load, userId])

  const deleteData = useCallback(async () => {
    if (!userId) return false
    const { error } = await supabase.from('quiz_responses').delete().eq('user_id', userId)
    if (error) {
      setError(error.message)
      return false
    }
    setData({})
    return true
  }, [userId])

  useEffect(() => {
    if (userId) load()
    else {
      setData(null)
      setLoading(false)
    }
  }, [load, userId])

  return { data, loading, error, upsertData, deleteData, refreshData: load }
}

export function useRelationalCalendarEvents(): HookResult<any[]> {
  const { user } = useAuth()
  const userId = user?.id
  const [data, setData] = useState<any[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    const { data: rows, error: err } = await supabase
      .from('calendar_events')
      .select('*, quizzes(legacy_quiz_id)')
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
    }
    setLoading(false)
  }, [userId])

  const upsertData = useCallback(async (events: any[]) => {
    if (!userId) return false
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
          .eq('user_id', userId)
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
        .eq('user_id', userId)
      const removeIds = (existingRows ?? [])
        .filter((r: any) => r.legacy_event_id && !seen.has(r.legacy_event_id))
        .map((r: any) => r.id)
      if (removeIds.length) {
        const { error: delErr } = await supabase.from('calendar_events').delete().in('id', removeIds)
        if (delErr) throw delErr
      }
      await load()
      return true
    } catch (e: any) {
      setError(e.message)
      await load()
      return false
    }
  }, [load, userId])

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
    if (userId) load()
    else {
      setData(null)
      setLoading(false)
    }
  }, [load, userId])

  return { data, loading, error, upsertData, deleteData, refreshData: load }
}


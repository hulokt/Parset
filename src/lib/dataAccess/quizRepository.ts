import type { SupabaseClient } from '@supabase/supabase-js'

type AnyQuiz = Record<string, any>
const QUIZ_COLUMNS =
  'id,user_id,legacy_quiz_id,quiz_number,status,planned_for,started_at,completed_at,last_saved_at,score,total_questions,correct_count,time_spent_seconds,metadata,created_at,updated_at,ai_analysis_json'

export async function listQuizzes(
  client: SupabaseClient,
  userId: string
): Promise<AnyQuiz[]> {
  const { data, error } = await client
    .from('quizzes')
    .select(QUIZ_COLUMNS)
    .eq('user_id', userId)
    .order('last_saved_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as AnyQuiz[]
}

export async function getQuiz(
  client: SupabaseClient,
  userId: string,
  quizId: string
): Promise<AnyQuiz | null> {
  const { data, error } = await client
    .from('quizzes')
    .select(QUIZ_COLUMNS)
    .eq('user_id', userId)
    .eq('legacy_quiz_id', String(quizId))
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as AnyQuiz | null) ?? null
}

export async function createQuiz(): Promise<null> {
  return null
}

export async function updateQuiz(): Promise<null> {
  return null
}

export async function deleteQuiz(): Promise<null> {
  return null
}

export async function listQuizQuestions(): Promise<null> {
  return null
}

export async function saveQuizQuestions(): Promise<null> {
  return null
}

export async function saveQuizResponse(): Promise<null> {
  return null
}

export async function completeQuiz(): Promise<null> {
  return null
}


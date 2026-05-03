import type { SupabaseClient } from '@supabase/supabase-js'

type AnyQuiz = Record<string, any>

export async function listQuizzes(
  client: SupabaseClient,
  userId: string
): Promise<AnyQuiz[]> {
  const { data, error } = await client
    .from('quizzes')
    .select('*')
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
    .select('*')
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


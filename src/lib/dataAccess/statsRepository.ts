import { supabase } from '../supabaseClient'

export async function fetchRelationalStats(userId: string) {
  const [{ count: questionsCount, error: qErr }, { data: quizzes, error: quizErr }] =
    await Promise.all([
      supabase
        .from('user_questions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId),
      supabase
        .from('quizzes')
        .select('id,status,created_at,updated_at,last_saved_at,completed_at')
        .eq('user_id', userId),
    ])
  if (qErr || quizErr) return { error: qErr ?? quizErr }
  const metaRows = (quizzes ?? []).map((q) => ({
    data_type: 'quizzes',
    created_at: q.created_at,
    updated_at: q.updated_at ?? q.last_saved_at ?? q.completed_at,
  }))
  return {
    error: null,
    questionsCount: questionsCount ?? 0,
    quizzesCompleted: (quizzes ?? []).filter((q) => q.status === 'completed').length,
    metaRows,
  }
}

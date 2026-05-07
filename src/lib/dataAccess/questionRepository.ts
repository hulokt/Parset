import { supabase } from '../supabaseClient'

export async function fetchUserQuestionsPage(
  userId: string,
  opts: { limit: number; offset: number; ascending?: boolean }
): Promise<{ rows: unknown[]; error: Error | null }> {
  const ascending = opts.ascending ?? false
  const end = opts.offset + opts.limit - 1
  const { data, error } = await supabase
    .from('user_questions')
    .select(
      'id, user_id, origin, section, domain, questiontype, passagetext, passage_image_path, questiontext, answerchoices, correctanswer, explanation, explanation_image_path, difficulty, hidden, createdat, lastupdated'
    )
    .eq('user_id', userId)
    .order('createdat', { ascending })
    .range(opts.offset, end)
  return { rows: data ?? [], error: error ? new Error(error.message) : null }
}

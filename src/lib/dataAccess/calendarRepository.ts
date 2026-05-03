import type { SupabaseClient } from '@supabase/supabase-js'

export async function listCalendarEvents(
  client: SupabaseClient,
  userId: string
): Promise<unknown[]> {
  const { data, error } = await client
    .from('calendar_events')
    .select('*')
    .eq('user_id', userId)
    .order('start_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data ?? []
}


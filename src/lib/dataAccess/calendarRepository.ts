import type { SupabaseClient } from '@supabase/supabase-js'

export async function listCalendarEvents(
  client: SupabaseClient,
  userId: string
): Promise<unknown[]> {
  const CALENDAR_COLUMNS =
    'id,user_id,legacy_event_id,title,event_type,start_at,end_at,linked_quiz_id,metadata,created_at,updated_at'
  const { data, error } = await client
    .from('calendar_events')
    .select(CALENDAR_COLUMNS)
    .eq('user_id', userId)
    .order('start_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data ?? []
}


// Loads points, rank, and streak stats from Supabase for profile and leaderboard UI.
import { supabase } from './supabaseClient'

const USER_STATS_COLUMNS =
  'user_id,points,rank,questions_added,quizzes_completed,edits,high_scores,daily_logins,streak_days,last_login,created_at'

export type RankStats = {
  name: string
  avatar: string
  points: number
  rank: number
  rank_position: number
  questions_added: number
  quizzes_completed: number
  edits: number
  high_scores: number
  daily_logins: number
  streak_days: number
  last_login: string | null
  progressToNext: number
  nextRankPoints: number
}

type CacheEntry = {
  userId: string
  value: RankStats
}

let cache: CacheEntry | null = null
let inFlight: Promise<RankStats | null> | null = null

export function clearUserStatsCache(userId?: string): void {
  if (!userId || cache?.userId === userId) {
    cache = null
    inFlight = null
  }
}

function mapRow(row: Record<string, unknown>, userName: string): RankStats {
  const points = Number(row.points) || 0
  const rankFromPoints = Math.floor(points / 100) + 1
  const rank = Number(row.rank) || rankFromPoints
  return {
    name: userName,
    avatar: (userName?.charAt(0) || 'U').toUpperCase(),
    points,
    rank,
    rank_position: rank,
    questions_added: Number(row.questions_added) || 0,
    quizzes_completed: Number(row.quizzes_completed) || 0,
    edits: Number(row.edits) || 0,
    high_scores: Number(row.high_scores) || 0,
    daily_logins: Number(row.daily_logins) || 0,
    streak_days: Number(row.streak_days) || 0,
    last_login: row.last_login != null ? String(row.last_login) : null,
    progressToNext: points % 100,
    nextRankPoints: Math.floor(points / 100 + 1) * 100,
  }
}

/** One read-only user_stats fetch for My Rank — no upsert, no user_questions/quizzes scans. */
export async function loadUserStatsForRank(
  userId: string,
  opts?: { userName?: string; email?: string; force?: boolean },
): Promise<RankStats | null> {
  if (!userId) return null
  const force = Boolean(opts?.force)
  const userName =
    opts?.userName?.trim() ||
    opts?.email?.split('@')?.[0]?.trim() ||
    'SAT User'

  if (!force && cache?.userId === userId) return cache.value
  if (!force && inFlight) return inFlight

  inFlight = (async () => {
    const { data: row, error } = await supabase
      .from('user_stats')
      .select(USER_STATS_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle()

    if (error) return null
    if (!row) return null

    const value = mapRow(row as Record<string, unknown>, userName)
    cache = { userId, value }
    return value
  })()

  try {
    return await inFlight
  } finally {
    inFlight = null
  }
}

// One profiles row per user — session cache avoids repeat reads across nav and chat.
import { supabase } from './supabaseClient'
import { getProviderAvatarUrl } from './syncProviderProfile'
import { notifyProfileAvatarUpdated, resolveProfileAvatarUrl } from './profileAvatarStorage'

export const CURRENT_PROFILE_COLUMNS =
  'user_id, display_name, avatar_url, bio, settings, updated_at'

export type CurrentProfile = {
  user_id: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  settings: Record<string, unknown> | null
  updated_at: string | null
  /** Resolved URL for rendering (external or storage). */
  avatarPreviewUrl: string | null
}

type CacheEntry = {
  userId: string
  profile: CurrentProfile
}

let cache: CacheEntry | null = null
let inFlight: Promise<CurrentProfile | null> | null = null
const listeners = new Set<(profile: CurrentProfile | null) => void>()

function mapRow(row: Record<string, unknown> | null, authUser: { id: string; user_metadata?: Record<string, unknown> } | null): CurrentProfile | null {
  if (!authUser?.id) return null
  const avatarRaw =
    (row?.avatar_url != null && String(row.avatar_url).trim()
      ? String(row.avatar_url).trim()
      : null) ?? getProviderAvatarUrl(authUser)
  const updatedAt = row?.updated_at != null ? String(row.updated_at) : null
  return {
    user_id: authUser.id,
    display_name:
      (row?.display_name != null && String(row.display_name).trim()
        ? String(row.display_name).trim()
        : null) ?? null,
    avatar_url: avatarRaw,
    bio: row?.bio != null ? String(row.bio) : null,
    settings:
      row?.settings && typeof row.settings === 'object'
        ? (row.settings as Record<string, unknown>)
        : null,
    updated_at: updatedAt,
    avatarPreviewUrl: avatarRaw ? resolveProfileAvatarUrl(avatarRaw, updatedAt) : null,
  }
}

export function getCurrentProfileCache(userId?: string | null): CurrentProfile | null {
  if (!userId || !cache || cache.userId !== userId) return null
  return cache.profile
}

export function clearCurrentProfileCache(): void {
  cache = null
  inFlight = null
  listeners.forEach((fn) => fn(null))
}

export function subscribeCurrentProfile(listener: (profile: CurrentProfile | null) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notify(profile: CurrentProfile | null): void {
  listeners.forEach((fn) => fn(profile))
}

export function patchCurrentProfileCache(
  userId: string,
  patch: Partial<Omit<CurrentProfile, 'user_id' | 'avatarPreviewUrl'>> & { avatar_url?: string | null },
  authUser?: { id: string; user_metadata?: Record<string, unknown> } | null,
): CurrentProfile | null {
  const base = cache?.userId === userId ? cache.profile : null
  if (!base && !authUser?.id) return null
  const merged = mapRow(
    {
      user_id: userId,
      display_name: patch.display_name ?? base?.display_name ?? null,
      avatar_url: patch.avatar_url !== undefined ? patch.avatar_url : base?.avatar_url ?? null,
      bio: patch.bio !== undefined ? patch.bio : base?.bio ?? null,
      settings: patch.settings !== undefined ? patch.settings : base?.settings ?? null,
      updated_at: patch.updated_at ?? base?.updated_at ?? new Date().toISOString(),
    },
    authUser ?? { id: userId },
  )
  if (!merged) return null
  cache = { userId, profile: merged }
  notify(merged)
  if (patch.avatar_url !== undefined) {
    notifyProfileAvatarUpdated({
      userId,
      avatarPath: patch.avatar_url,
      avatarPreviewUrl: merged.avatarPreviewUrl,
    })
  }
  return merged
}

export async function loadCurrentProfile(
  authUser: { id: string; user_metadata?: Record<string, unknown>; email?: string | null } | null,
  opts?: { force?: boolean },
): Promise<CurrentProfile | null> {
  if (!authUser?.id) {
    clearCurrentProfileCache()
    return null
  }
  const userId = authUser.id
  const force = Boolean(opts?.force)

  if (!force) {
    const hit = getCurrentProfileCache(userId)
    if (hit) return hit
    if (inFlight) return inFlight
  }

  inFlight = (async () => {
    const { data: row, error } = await supabase
      .from('profiles')
      .select(CURRENT_PROFILE_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error
    const profile = mapRow(row as Record<string, unknown> | null, authUser)
    if (profile) {
      cache = { userId, profile }
      notify(profile)
    }
    return profile
  })()

  try {
    return await inFlight
  } finally {
    inFlight = null
  }
}

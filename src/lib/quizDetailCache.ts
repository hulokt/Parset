/**
 * In-memory hydrated quiz detail (per browser tab). User-scoped; cleared on logout / account switch.
 * Keys: `${userId}::${relationalQuizUuid}` — matches relational `quizzes.id` used by detail queries.
 */

const quizDetailByKey = new Map<string, unknown>()
/** Coaching reports read or written in this tab, so opening a result again never asks for its report twice. */
const coachingByKey = new Map<string, unknown>()
let lastNonNullQuizDetailUserId: string | null = null

export function quizDetailCacheKey(userId: string, relationalQuizId: string): string {
  return `${String(userId)}::${String(relationalQuizId)}`
}

/** Same semantics as `setPreviewCacheUser`: ignore null; clear only on real user id switch. */
export function setQuizDetailCacheUser(userId: string | null): void {
  if (!userId) return
  if (userId === lastNonNullQuizDetailUserId) return
  const prev = lastNonNullQuizDetailUserId
  lastNonNullQuizDetailUserId = userId
  if (prev != null && prev !== userId) {
    quizDetailByKey.clear()
    coachingByKey.clear()
  }
}

export function clearQuizDetailCacheOnLogout(): void {
  lastNonNullQuizDetailUserId = null
  quizDetailByKey.clear()
  coachingByKey.clear()
}

/** Drop all cached quiz details for the current user session (e.g. manual history refresh). */
export function clearAllQuizDetailCacheEntries(): void {
  quizDetailByKey.clear()
}

function cloneForCache<T>(value: T): T {
  if (value == null) return value
  try {
    if (typeof structuredClone === 'function') {
      return structuredClone(value)
    }
  } catch {
    /* ignore */
  }
  try {
    return JSON.parse(JSON.stringify(value))
  } catch {
    return value
  }
}

export function getQuizDetailCached(userId: string, relationalQuizId: string): unknown | null {
  const raw = quizDetailByKey.get(quizDetailCacheKey(userId, relationalQuizId))
  if (raw == null) return null
  return cloneForCache(raw)
}

export function putQuizDetailCached(userId: string, relationalQuizId: string, detail: unknown): void {
  quizDetailByKey.set(quizDetailCacheKey(userId, relationalQuizId), cloneForCache(detail))
}

export function deleteQuizDetailCached(userId: string, relationalQuizId: string): void {
  quizDetailByKey.delete(quizDetailCacheKey(userId, relationalQuizId))
  // Saving a quiz can change its answers, which makes its report out of date.
  coachingByKey.delete(quizDetailCacheKey(userId, relationalQuizId))
}

/** After AI generation, merge into cached detail so reopening History does not miss `aiAnalysisJson`. */
export function patchQuizDetailCachedAi(
  userId: string,
  relationalQuizId: string,
  aiAnalysisJson: unknown,
): void {
  coachingByKey.set(quizDetailCacheKey(userId, relationalQuizId), aiAnalysisJson)
  const cur = getQuizDetailCached(userId, relationalQuizId) as Record<string, unknown> | null
  if (cur == null) return
  putQuizDetailCached(userId, relationalQuizId, { ...cur, aiAnalysisJson })
}

export function getCoachingCached(userId: string, relationalQuizId: string): unknown | null {
  return coachingByKey.get(quizDetailCacheKey(userId, relationalQuizId)) ?? null
}

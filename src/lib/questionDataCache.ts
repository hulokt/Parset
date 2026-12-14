/** Client-side caches for preview/detail/search (per browser session). signedUrl cache stays in questionImageStorage. */

export type DetailSource = 'user' | 'catalog'

export function detailCacheKey(source: DetailSource, id: string): string {
  return `${source}:${String(id)}`
}

const questionDetailCache = new Map<string, unknown>()
const searchPreviewCache = new Map<
  string,
  { fetchedAt: number; rows: unknown[] }
>()
const SEARCH_CACHE_TTL_MS = 20_000
const SEARCH_CACHE_MAX_ENTRIES = 48

/**
 * Last non-null auth user id seen by `setPreviewCacheUser`.
 * Used only to detect a real account switch (Alice → Bob). Transient `null` from auth must not clear caches.
 */
let lastNonNullPreviewUserId: string | null = null

/**
 * Notify cache layer of the current signed-in user id.
 * No-op on `null` so transient unauthenticated moments do not wipe detail/search caches.
 * Clears detail + search only when switching from one user id to a different non-null id.
 */
export function setPreviewCacheUser(userId: string | null): void {
  if (!userId) return
  if (userId === lastNonNullPreviewUserId) return
  const prev = lastNonNullPreviewUserId
  lastNonNullPreviewUserId = userId
  if (prev != null && prev !== userId) {
    questionDetailCache.clear()
    searchPreviewCache.clear()
  }
}

/** Call on sign-out (or when auth finishes with no user) to drop caches and user tracking. */
export function clearQuestionDataCachesOnLogout(): void {
  lastNonNullPreviewUserId = null
  questionDetailCache.clear()
  searchPreviewCache.clear()
}

export function getQuestionDetailCached(source: DetailSource, id: string): unknown | null {
  return questionDetailCache.get(detailCacheKey(source, id)) ?? null
}

export function putQuestionDetailCached(source: DetailSource, id: string, detail: unknown): void {
  questionDetailCache.set(detailCacheKey(source, id), detail)
}

export function deleteQuestionDetailCached(source: DetailSource, id: string): void {
  questionDetailCache.delete(detailCacheKey(source, id))
}

export function clearQuestionDetailCache(): void {
  questionDetailCache.clear()
}

export function pruneSearchPreviewCache(): void {
  const now = Date.now()
  for (const [k, v] of searchPreviewCache.entries()) {
    if (now - v.fetchedAt > SEARCH_CACHE_TTL_MS * 4) searchPreviewCache.delete(k)
  }
}

export function getSearchPreviewCached(key: string): unknown[] | null {
  pruneSearchPreviewCache()
  const v = searchPreviewCache.get(key)
  if (!v) return null
  if (Date.now() - v.fetchedAt > SEARCH_CACHE_TTL_MS) return null
  return v.rows
}

export function putSearchPreviewCached(key: string, rows: unknown[]): void {
  if (searchPreviewCache.size >= SEARCH_CACHE_MAX_ENTRIES) {
    const first = searchPreviewCache.keys().next().value
    if (first != null) searchPreviewCache.delete(first)
  }
  searchPreviewCache.set(key, { fetchedAt: Date.now(), rows })
}

export function clearSearchPreviewCache(): void {
  searchPreviewCache.clear()
}

export function clearAllQuestionDataCaches(): void {
  lastNonNullPreviewUserId = null
  questionDetailCache.clear()
  searchPreviewCache.clear()
}

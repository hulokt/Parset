/** Session-scoped quiz list + active metadata cache (dedupes route / scope switches). */

export type QuizListScope = 'active' | 'all'

type RawQuizRow = Record<string, unknown>

const listCache = new Map<string, RawQuizRow[]>()
const listInFlight = new Map<string, Promise<RawQuizRow[]>>()

const metadataByUser = new Map<string, Map<string, unknown>>()
const metadataInFlight = new Map<string, Promise<void>>()

function listKey(userId: string, scope: QuizListScope): string {
  return `${userId}:${scope}`
}

function isActiveDbStatus(status: unknown): boolean {
  const normalized = String(status ?? '')
  return normalized === 'in_progress' || normalized === 'planned'
}

function filterActiveRows(rows: RawQuizRow[]): RawQuizRow[] {
  return rows.filter((row) => isActiveDbStatus(row.status))
}

export function getCachedQuizListRows(
  userId: string,
  scope: QuizListScope,
): RawQuizRow[] | null {
  const direct = listCache.get(listKey(userId, scope))
  if (direct) return direct
  if (scope === 'active') {
    const all = listCache.get(listKey(userId, 'all'))
    if (all) {
      const active = filterActiveRows(all)
      listCache.set(listKey(userId, 'active'), active)
      return active
    }
  }
  return null
}

export function setCachedQuizListRows(
  userId: string,
  scope: QuizListScope,
  rows: RawQuizRow[],
): void {
  listCache.set(listKey(userId, scope), rows)
  if (scope === 'all') {
    listCache.set(listKey(userId, 'active'), filterActiveRows(rows))
  }
}

export function clearQuizListCache(userId?: string, scope?: QuizListScope): void {
  if (!userId) {
    listCache.clear()
    listInFlight.clear()
    metadataByUser.clear()
    metadataInFlight.clear()
    return
  }
  if (scope) {
    listCache.delete(listKey(userId, scope))
    listInFlight.delete(listKey(userId, scope))
  } else {
    for (const key of [...listCache.keys()]) {
      if (key.startsWith(`${userId}:`)) listCache.delete(key)
    }
    for (const key of [...listInFlight.keys()]) {
      if (key.startsWith(`${userId}:`)) listInFlight.delete(key)
    }
    metadataByUser.delete(userId)
    for (const key of [...metadataInFlight.keys()]) {
      if (key.startsWith(`${userId}:`)) metadataInFlight.delete(key)
    }
  }
}

export async function fetchQuizListDeduped(
  userId: string,
  scope: QuizListScope,
  fetcher: () => Promise<RawQuizRow[]>,
): Promise<RawQuizRow[]> {
  const cached = getCachedQuizListRows(userId, scope)
  if (cached) return cached

  const key = listKey(userId, scope)
  const existing = listInFlight.get(key)
  if (existing) return existing

  const task = fetcher()
    .then((rows) => {
      setCachedQuizListRows(userId, scope, rows)
      return rows
    })
    .finally(() => {
      listInFlight.delete(key)
    })

  listInFlight.set(key, task)
  return task
}

export function getCachedQuizMetadata(
  userId: string,
  quizId: string,
): unknown | undefined {
  return metadataByUser.get(userId)?.get(String(quizId))
}

export async function fetchActiveQuizMetadataDeduped(
  userId: string,
  activeQuizIds: string[],
  fetcher: (missingIds: string[]) => Promise<Array<{ id: string; metadata: unknown }>>,
): Promise<Map<string, unknown>> {
  const userMeta = metadataByUser.get(userId) ?? new Map<string, unknown>()
  metadataByUser.set(userId, userMeta)

  const missing: string[] = []
  for (const id of activeQuizIds) {
    const sid = String(id)
    if (!userMeta.has(sid)) missing.push(sid)
  }

  if (missing.length) {
    const metaFlightKey = `${userId}:${[...missing].sort().join(',')}`
    if (!metadataInFlight.has(metaFlightKey)) {
      const task = fetcher(missing)
        .then((rows) => {
          for (const row of rows) {
            userMeta.set(String(row.id), row.metadata)
          }
        })
        .finally(() => {
          metadataInFlight.delete(metaFlightKey)
        })
      metadataInFlight.set(metaFlightKey, task)
    }
    await metadataInFlight.get(metaFlightKey)
  }

  const result = new Map<string, unknown>()
  for (const id of activeQuizIds) {
    const sid = String(id)
    if (userMeta.has(sid)) result.set(sid, userMeta.get(sid))
  }
  return result
}

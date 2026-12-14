// Bump counter when user_questions change — hooks refetch logged-mistake caches on revision.
import {
  clearLoggedMistakesCache,
  clearLoggedMistakesCountCache,
} from './reviewMistakesCache'

const revisionByUserId = new Map<string, number>()
const listeners = new Set<(userId: string, revision: number) => void>()

export function getUserQuestionsRevision(userId: string): number {
  return revisionByUserId.get(userId) ?? 0
}

export function bumpUserQuestionsRevision(userId: string): number {
  const next = getUserQuestionsRevision(userId) + 1
  revisionByUserId.set(userId, next)
  clearLoggedMistakesCache()
  clearLoggedMistakesCountCache()
  for (const listener of listeners) {
    try {
      listener(userId, next)
    } catch {
      /* ignore subscriber errors */
    }
  }
  return next
}

export function subscribeUserQuestionsRevision(
  listener: (userId: string, revision: number) => void,
): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function clearUserQuestionsRevision(userId?: string): void {
  if (!userId) {
    revisionByUserId.clear()
    return
  }
  revisionByUserId.delete(userId)
}

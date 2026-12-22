// Review Mistakes list caches — split logged user_questions from catalog quiz misses.
import { getQuizResponsesRevision } from '../hooks/useRelationalData'
import { getUserQuestionsRevision } from './userQuestionsRevision'



export type ReviewMistakeRow = {

  id: string

  origin: 'catalog' | 'user'

  section: string

  domain: string

  questionType: string

  difficulty: string

  previewText: string

  lastWrongAt: string

  userAnswer: string | null

  correctAnswer: string | null

  status: 'Wrong' | 'Needs Review' | 'Logged' | 'Correct' | 'Mixed'

  explanationVideoUrl: string | null

  hidden?: boolean

  /** `logged` = user_questions row; `catalog_miss` = wrong catalog attempt in a quiz */

  /** Times this question was answered incorrectly, for catalog misses. */
  timesMissed?: number

  mistakeKind?: 'logged' | 'catalog_miss'

}



type CatalogMissesCache = {

  userId: string

  revision: number

  data: ReviewMistakeRow[]

}



type LoggedMistakesCache = {

  userId: string

  revision: number

  data: ReviewMistakeRow[]

}



type WrongAttemptMeta = {

  questionSource: string

  userAnswer: string | null

  correctAnswer: string | null

  answeredAt: string

}



type WrongResponsesCache = {

  userId: string

  revision: number

  byQuestionId: Map<string, WrongAttemptMeta>

}



let catalogMissesCache: CatalogMissesCache | null = null

let loggedMistakesCache: LoggedMistakesCache | null = null

let loggedMistakesCountCache: { userId: string; revision: number; count: number } | null = null

let loggedMistakesCountInFlight: Promise<number> | null = null

let wrongResponsesCache: WrongResponsesCache | null = null



export function getCatalogMissesCache(userId: string): ReviewMistakeRow[] | null {

  if (!catalogMissesCache || catalogMissesCache.userId !== userId) return null

  if (catalogMissesCache.revision !== getQuizResponsesRevision(userId)) return null

  return catalogMissesCache.data

}



export function setCatalogMissesCache(userId: string, data: ReviewMistakeRow[]): void {

  catalogMissesCache = {

    userId,

    revision: getQuizResponsesRevision(userId),

    data,

  }

}



export function getLoggedMistakesCache(userId: string): ReviewMistakeRow[] | null {

  if (!loggedMistakesCache || loggedMistakesCache.userId !== userId) return null

  if (loggedMistakesCache.revision !== getUserQuestionsRevision(userId)) return null

  return loggedMistakesCache.data

}



export function setLoggedMistakesCache(userId: string, data: ReviewMistakeRow[]): void {

  loggedMistakesCache = { userId, revision: getUserQuestionsRevision(userId), data }

}



/** @deprecated Use getCatalogMissesCache + getLoggedMistakesCache */

export function getReviewMistakesListCache(userId: string): ReviewMistakeRow[] | null {

  const logged = getLoggedMistakesCache(userId) ?? []

  const catalog = getCatalogMissesCache(userId)

  if (!catalog && !logged.length) return null

  return [...logged, ...(catalog ?? [])]

}



/** @deprecated Use setCatalogMissesCache + setLoggedMistakesCache */

export function setReviewMistakesListCache(userId: string, data: ReviewMistakeRow[]): void {

  const logged = data.filter((r) => r.mistakeKind === 'logged')

  const catalog = data.filter((r) => r.mistakeKind !== 'logged')

  setLoggedMistakesCache(userId, logged)

  setCatalogMissesCache(userId, catalog)

}



export function getWrongResponsesCache(userId: string): Map<string, WrongAttemptMeta> | null {

  if (!wrongResponsesCache || wrongResponsesCache.userId !== userId) return null

  if (wrongResponsesCache.revision !== getQuizResponsesRevision(userId)) return null

  return wrongResponsesCache.byQuestionId

}



export function setWrongResponsesCache(

  userId: string,

  byQuestionId: Map<string, WrongAttemptMeta>,

): void {

  wrongResponsesCache = {

    userId,

    revision: getQuizResponsesRevision(userId),

    byQuestionId,

  }

}



export function clearReviewMistakesCaches(): void {

  catalogMissesCache = null

  wrongResponsesCache = null

}



export function clearLoggedMistakesCache(): void {

  loggedMistakesCache = null

}



export function getLoggedMistakesCountCache(userId: string): number | null {

  if (!loggedMistakesCountCache || loggedMistakesCountCache.userId !== userId) return null

  if (loggedMistakesCountCache.revision !== getUserQuestionsRevision(userId)) return null

  return loggedMistakesCountCache.count

}



export function setLoggedMistakesCountCache(userId: string, count: number): void {

  loggedMistakesCountCache = { userId, revision: getUserQuestionsRevision(userId), count }

}



export function clearLoggedMistakesCountCache(): void {

  loggedMistakesCountCache = null

  loggedMistakesCountInFlight = null

}



/** One head-count request per session — shared across tab switches. */

export async function loadLoggedMistakesCountDeduped(

  userId: string,

  fetcher: () => Promise<number>,

): Promise<number> {

  const hit = getLoggedMistakesCountCache(userId)

  if (hit != null) return hit

  if (loggedMistakesCountInFlight) return loggedMistakesCountInFlight

  loggedMistakesCountInFlight = fetcher()

    .then((count) => {

      setLoggedMistakesCountCache(userId, count)

      return count

    })

    .finally(() => {

      loggedMistakesCountInFlight = null

    })

  return loggedMistakesCountInFlight

}



export function clearAllReviewMistakesCaches(): void {

  clearReviewMistakesCaches()

  clearLoggedMistakesCache()

  clearLoggedMistakesCountCache()

}



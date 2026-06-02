import { getQuizResponsesRevision } from '../hooks/useRelationalData'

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
  status: 'Wrong' | 'Needs Review'
  explanationVideoUrl: string | null
  hidden?: boolean
}

type MistakesListCache = {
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

let mistakesListCache: MistakesListCache | null = null
let wrongResponsesCache: WrongResponsesCache | null = null

export function getReviewMistakesListCache(userId: string): ReviewMistakeRow[] | null {
  if (!mistakesListCache || mistakesListCache.userId !== userId) return null
  if (mistakesListCache.revision !== getQuizResponsesRevision(userId)) return null
  return mistakesListCache.data
}

export function setReviewMistakesListCache(userId: string, data: ReviewMistakeRow[]): void {
  mistakesListCache = {
    userId,
    revision: getQuizResponsesRevision(userId),
    data,
  }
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
  mistakesListCache = null
  wrongResponsesCache = null
}

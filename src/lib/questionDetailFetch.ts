/**
 * Full-question reads (batch-capable). No signed URLs here — hydrate via hydrateQuestionImagesForQuestion().
 */
import { supabase } from './supabaseClient'
import type { DetailSource } from './questionDataCache'
import { deleteQuestionDetailCached, getQuestionDetailCached, putQuestionDetailCached } from './questionDataCache'
import { getCatalogQuestion, getCatalogQuestions } from './localCatalog'
import { normalizeToAppQuestion } from './canonicalQuestion'
import { getQuestionImageSignedUrl, isQuestionImageStoragePath } from './questionImageStorage'

const FULL_USER_COLUMNS =
  'id, user_id, origin, section, domain, questiontype, passagetext, passage_image_path, ' +
  'questiontext, answerchoices, correctanswer, explanation, explanation_image_path, ' +
  'difficulty, hidden, createdat, lastupdated'

const FULL_CATALOG_COLUMNS =
  'id, section, domain, questiontype, passagetext, passage_image_path, questiontext, answerchoices, correctanswer, ' +
  'explanation, explanation_image_path, difficulty, question_bank_item_id, explanation_video_url, is_bluebook, createdat, lastupdated'

function fromUserDb(row: Record<string, unknown>) {
  return normalizeToAppQuestion(fromUserDbRaw(row) as Record<string, unknown>)!
}

function fromUserDbRaw(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    origin: (row.origin as string) ?? 'user',
    section: row.section as string | undefined,
    domain: row.domain as string | undefined,
    questionType: row.questiontype as string | undefined,
    passageText: row.passagetext as string | undefined,
    passageImage: row.passage_image_path ?? null,
    passageImagePath: (row.passage_image_path ?? null) as string | null,
    questionText: row.questiontext as string | undefined,
    answerChoices: row.answerchoices as Record<string, string> | undefined,
    correctAnswer: row.correctanswer as string | undefined,
    explanation: row.explanation as string | undefined,
    explanationImage: row.explanation_image_path ?? null,
    explanationImagePath: (row.explanation_image_path ?? null) as string | null,
    difficulty: row.difficulty as string | undefined,
    hidden: Boolean(row.hidden),
    createdAt: row.createdat as string | undefined,
    lastUpdated: row.lastupdated as string | undefined,
    isCatalogPreview: false,
  }
}

function fromCatalogDb(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    origin: 'catalog' as const,
    section: row.section as string | undefined,
    domain: row.domain as string | undefined,
    questionType: row.questiontype as string | undefined,
    passageText: row.passagetext as string | undefined,
    passageImage: row.passage_image_path ?? null,
    passageImagePath: (row.passage_image_path ?? null) as string | null,
    questionText: row.questiontext as string | undefined,
    answerChoices: row.answerchoices as Record<string, string> | undefined,
    correctAnswer: row.correctanswer as string | undefined,
    explanation: row.explanation as string | undefined,
    explanationImage: row.explanation_image_path ?? null,
    explanationImagePath: (row.explanation_image_path ?? null) as string | null,
    difficulty: row.difficulty as string | undefined,
    questionBankItemId: (row.question_bank_item_id ?? null) as string | null,
    explanationVideoUrl: (row.explanation_video_url ?? null) as string | null,
    isBluebook: Boolean(row.is_bluebook),
    hidden: false,
    createdAt: row.createdat as string | undefined,
    lastUpdated: row.lastupdated as string | undefined,
    isCatalogPreview: false,
  }
}

export async function getAuthedUserId(): Promise<string | null> {
  const { data, error } = await supabase.auth.getUser()
  if (error) return null
  return data?.user?.id ?? null
}

async function resolveStorageImageField(pathOrUrl: string | null): Promise<string | null> {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return null
  if (!isQuestionImageStoragePath(pathOrUrl.trim())) return pathOrUrl
  return getQuestionImageSignedUrl(pathOrUrl.trim())
}

/** Sign storage paths only (keeps HTTP/data URLs unchanged). */
export async function hydrateQuestionImagesForQuestion<T extends Record<string, unknown>>(q: T): Promise<T & { passageImage: unknown; explanationImage: unknown }> {
  const passageImg = await resolveStorageImageField(q.passageImagePath != null ? String(q.passageImagePath) : (q.passageImage as string | null))
  const explImg = await resolveStorageImageField(
    q.explanationImagePath != null ? String(q.explanationImagePath) : (q.explanationImage as string | null),
  )
  return { ...q, passageImage: passageImg ?? q.passageImage ?? null, explanationImage: explImg ?? q.explanationImage ?? null }
}

export async function hydrateQuestionImagesForQuestions<T extends Record<string, unknown>>(qs: T[]): Promise<Array<T & { passageImage: unknown; explanationImage: unknown }>> {
  return Promise.all(qs.map((x) => hydrateQuestionImagesForQuestion(x)))
}

export async function fetchUserQuestionDetail(
  questionId: string,
  opts?: { skipCache?: boolean; userId?: string | null },
): Promise<Record<string, unknown> | null> {
  const id = String(questionId)
  if (!opts?.skipCache) {
    const cached = getQuestionDetailCached('user', id) as Record<string, unknown> | null
    if (cached) return cached
  }
  const uid = opts?.userId ?? (await getAuthedUserId())
  if (!uid) return null
  const { data: row, error } = await supabase
    .from('user_questions')
    .select(FULL_USER_COLUMNS)
    .eq('user_id', uid)
    .eq('id', id)
    .maybeSingle()
  if (error || !row) return null
  const mapped = fromUserDb(row as Record<string, unknown>)
  putQuestionDetailCached('user', id, mapped)
  return mapped
}

export async function fetchUserQuestionDetails(
  questionIds: string[],
  opts?: { userId?: string | null },
): Promise<Map<string, Record<string, unknown>>> {
  const out = new Map<string, Record<string, unknown>>()
  if (questionIds.length === 0) return out

  const unique = [...new Set(questionIds.map(String))]
  const missing: string[] = []
  for (const id of unique) {
    const cached = getQuestionDetailCached('user', id) as Record<string, unknown> | null
    if (cached) out.set(id, cached)
    else missing.push(id)
  }

  if (missing.length === 0) return out

  const uid = opts?.userId ?? (await getAuthedUserId())
  if (!uid) return out

  // PostgREST URL length — batch `.in()` to stay under limits.
  const chunkSize = 120
  for (let i = 0; i < missing.length; i += chunkSize) {
    const chunk = missing.slice(i, i + chunkSize)
    const { data: rows, error } = await supabase
      .from('user_questions')
      .select(FULL_USER_COLUMNS)
      .eq('user_id', uid)
      .in('id', chunk)
    if (error || !rows) continue
    for (const row of rows) {
      const m = fromUserDb(row as Record<string, unknown>)
      putQuestionDetailCached('user', String(m.id), m)
      out.set(String(m.id), m)
    }
  }
  return out
}

export async function fetchCatalogQuestionDetail(questionId: string, opts?: { skipCache?: boolean }): Promise<Record<string, unknown> | null> {
  if (!opts?.skipCache) {
    const cached = getQuestionDetailCached('catalog', questionId) as Record<string, unknown> | null
    if (cached) return cached
  }
  const local = await getCatalogQuestion(questionId)
  if (!local) return null
  const mapped = normalizeToAppQuestion(
    { ...local, origin: 'catalog' },
    { preserveId: questionId },
  )
  if (!mapped) return null
  putQuestionDetailCached('catalog', questionId, mapped)
  return mapped
}

export async function fetchCatalogQuestionDetails(questionIds: string[]): Promise<Map<string, Record<string, unknown>>> {
  const out = new Map<string, Record<string, unknown>>()
  if (questionIds.length === 0) return out

  const unique = [...new Set(questionIds.map(String))]
  const missing: string[] = []
  for (const id of unique) {
    const cached = getQuestionDetailCached('catalog', id) as Record<string, unknown> | null
    if (cached) out.set(id, cached)
    else missing.push(id)
  }

  if (missing.length === 0) return out

  const localMap = await getCatalogQuestions(missing)
  for (const id of missing) {
    const q = localMap.get(id)
    if (!q) continue
    const mapped = normalizeToAppQuestion({ ...q, origin: 'catalog' }, { preserveId: id })
    if (!mapped) continue
    putQuestionDetailCached('catalog', id, mapped)
    out.set(id, mapped)
  }
  return out
}

/** Merge catalogs + hydrate images; preserves selection order via orderedIds. */
export async function hydrateFullQuestionsInOrderForQuiz(
  orderedPreviews: Array<{ id: string; origin?: string }>,
): Promise<Record<string, unknown>[]> {
  const catIds = orderedPreviews.filter((p) => (p.origin || '') === 'catalog').map((p) => String(p.id))
  const userIds = orderedPreviews.filter((p) => (p.origin || '') !== 'catalog').map((p) => String(p.id))
  const [um, cm] = await Promise.all([
    fetchUserQuestionDetails(userIds),
    fetchCatalogQuestionDetails(catIds),
  ])

  const built: Record<string, unknown>[] = []
  for (const q of orderedPreviews) {
    const id = String(q.id)
    // Walk selection order — maps are unordered.
    const full = q.origin === 'catalog' ? cm.get(id) : um.get(id)
    if (full) {
      const normalized = normalizeToAppQuestion(full as Record<string, unknown>, { preserveId: id })
      if (normalized) built.push(normalized)
    }
  }
  return hydrateQuestionImagesForQuestions(built)
}

export function invalidateDetailAfterUserWrite(id: string): void {
  deleteQuestionDetailCached('user', id)
}

export function invalidateDetailAfterCatalogWrite(id: string): void {
  if (!id) return
  deleteQuestionDetailCached('catalog', id)
}

export function isCatalogOrigin(origin: unknown): boolean {
  return String(origin || '').toLowerCase() === 'catalog'
}

export function detailSourceForPreview(p: { origin?: string }): DetailSource {
  return isCatalogOrigin(p.origin) ? 'catalog' : 'user'
}

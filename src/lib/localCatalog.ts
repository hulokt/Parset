// Loads official SAT questions from the local generated catalog (preview list + lazy full bodies).
import { catalogPreviewIndex } from '../data/catalog/previewIndex'
import { catalogIdAliases } from '../data/catalog/idAliases'
import { CATALOG_VERSION } from '../data/catalog/catalogVersion'
import { filterPreviewsByLocalNeedle } from './previewText'
import { normalizeToAppQuestion } from './canonicalQuestion'
import type { CatalogPreviewRow, CatalogSearchFilters, LocalCatalogQuestion } from './localCatalogTypes'

export { CATALOG_VERSION }
export type { CatalogPreviewRow, LocalCatalogQuestion, CatalogSearchFilters }

// Preview rows load up front so the Question Bank can search without pulling in every full question.
const previewById = new Map<string, CatalogPreviewRow>(
  catalogPreviewIndex.map((p) => [String(p.id), p]),
)

const fullCache = new Map<string, LocalCatalogQuestion>()
let mathChunk: Record<string, LocalCatalogQuestion> | null = null
let rwChunk: Record<string, LocalCatalogQuestion> | null = null

// Old quizzes and Supabase rows may use different ids for the same question.
function resolveCanonicalId(id: string): string | null {
  if (!id) return null
  const s = String(id)
  if (previewById.has(s)) return s
  const aliased = catalogIdAliases[s]
  if (aliased && previewById.has(String(aliased))) return String(aliased)
  return null
}

function sectionForId(canonicalId: string): string | undefined {
  return previewById.get(canonicalId)?.section
}

// Full question bodies load on demand — math and reading/writing are separate big files.
async function loadChunk(section: string | undefined): Promise<Record<string, LocalCatalogQuestion>> {
  if (section === 'Math') {
    if (!mathChunk) {
      const mod = await import('../data/catalog/questions/math.ts')
      mathChunk = mod.mathQuestions
    }
    return mathChunk!
  }
  if (!rwChunk) {
    const mod = await import('../data/catalog/questions/readingWriting.ts')
    rwChunk = mod.readingWritingQuestions
  }
  return rwChunk!
}

function snapshotHasContent(snapshot: Record<string, unknown> | null | undefined): boolean {
  if (!snapshot || typeof snapshot !== 'object') return false
  const qt = snapshot.questionText ?? snapshot.questiontext
  const pt = snapshot.passageText ?? snapshot.passagetext
  return Boolean(
    (typeof qt === 'string' && qt.trim()) || (typeof pt === 'string' && pt.trim()),
  )
}

function questionFromSnapshot(snapshot: Record<string, unknown>): LocalCatalogQuestion {
  return {
    id: String(snapshot.id ?? ''),
    origin: 'catalog',
    section: String(snapshot.section ?? ''),
    domain: String(snapshot.domain ?? ''),
    questionType: String(snapshot.questionType ?? snapshot.questiontype ?? ''),
    difficulty: String(snapshot.difficulty ?? 'Medium'),
    passageText: (snapshot.passageText ?? snapshot.passagetext) as string | undefined,
    questionText: String(snapshot.questionText ?? snapshot.questiontext ?? ''),
    answerChoices: (snapshot.answerChoices ?? snapshot.answerchoices) as Record<string, string> | undefined,
    correctAnswer: String(snapshot.correctAnswer ?? snapshot.correctanswer ?? ''),
    explanation: String(snapshot.explanation ?? ''),
    questionBankItemId: (snapshot.questionBankItemId ?? snapshot.question_bank_item_id ?? null) as string | null,
    explanationVideoUrl: (snapshot.explanationVideoUrl ?? snapshot.explanation_video_url ?? null) as string | null,
    isBluebook: Boolean(snapshot.isBluebook ?? snapshot.is_bluebook ?? true),
    passageImagePath: (snapshot.passageImagePath ?? null) as string | null,
    explanationImagePath: (snapshot.explanationImagePath ?? null) as string | null,
    passageImage: snapshot.passageImage as string | null | undefined,
    explanationImage: snapshot.explanationImage as string | null | undefined,
    previewText: undefined,
    isPreviewOnly: false,
  }
}

export function getAllCatalogPreviews(): CatalogPreviewRow[] {
  return catalogPreviewIndex
}

export function getCatalogPreview(id: string): CatalogPreviewRow | null {
  const canonical = resolveCanonicalId(id)
  if (!canonical) return null
  return previewById.get(canonical) ?? null
}

export function hasCatalogQuestion(id: string): boolean {
  return resolveCanonicalId(id) != null
}

export async function getCatalogQuestion(id: string): Promise<LocalCatalogQuestion | null> {
  const canonical = resolveCanonicalId(id)
  if (!canonical) return null
  const cached = fullCache.get(canonical)
  if (cached) return cached

  const section = sectionForId(canonical)
  const chunk = await loadChunk(section)
  const q = chunk[canonical]
  if (!q) return null
  const normalized = normalizeToAppQuestion({ ...q, origin: 'catalog' }, { preserveId: canonical })
  if (!normalized) return null
  fullCache.set(canonical, normalized as LocalCatalogQuestion)
  return normalized as LocalCatalogQuestion
}

export async function getCatalogQuestions(ids: string[]): Promise<Map<string, LocalCatalogQuestion>> {
  const out = new Map<string, LocalCatalogQuestion>()
  const unique = [...new Set(ids.map(String))]
  const bySection = new Map<string, string[]>()

  for (const raw of unique) {
    const canonical = resolveCanonicalId(raw)
    if (!canonical) continue
    const sec = sectionForId(canonical) ?? 'Reading & Writing'
    const list = bySection.get(sec) ?? []
    list.push(canonical)
    bySection.set(sec, list)
  }

  for (const [section, canonicalIds] of bySection.entries()) {
    const chunk = await loadChunk(section)
    for (const cid of canonicalIds) {
      const cached = fullCache.get(cid)
      if (cached) {
        out.set(cid, cached)
        continue
      }
      const q = chunk[cid]
      if (q) {
        const normalized = normalizeToAppQuestion({ ...q, origin: 'catalog' }, { preserveId: cid })
        if (normalized) {
          fullCache.set(cid, normalized as LocalCatalogQuestion)
          out.set(cid, normalized as LocalCatalogQuestion)
        }
      }
    }
  }

  // preserve caller order / original id keys where possible
  const ordered = new Map<string, LocalCatalogQuestion>()
  for (const raw of unique) {
    const canonical = resolveCanonicalId(raw)
    if (!canonical) continue
    const q = out.get(canonical)
    if (q) ordered.set(raw, q)
  }
  return ordered
}

export function searchCatalogPreviews(
  query: string,
  filters: CatalogSearchFilters = {},
): CatalogPreviewRow[] {
  let rows = catalogPreviewIndex
  const section = filters.section
  const domain = filters.domain
  const questionType = filters.questionType
  const difficulty = filters.difficulty

  if (section && section !== 'All') rows = rows.filter((r) => r.section === section)
  if (domain && domain !== 'All') rows = rows.filter((r) => r.domain === domain)
  if (questionType && questionType !== 'All') rows = rows.filter((r) => r.questionType === questionType)
  if (difficulty && difficulty !== 'All') rows = rows.filter((r) => r.difficulty === difficulty)

  const q = (query ?? '').trim()
  if (q.length >= 1) rows = filterPreviewsByLocalNeedle(rows as Record<string, unknown>[], q) as CatalogPreviewRow[]

  const offset = Math.max(0, filters.offset ?? 0)
  const limit = Math.max(1, filters.limit ?? 500)
  return rows.slice(offset, offset + limit)
}

// Try local catalog first, then fall back to the snapshot saved with the quiz.
export async function resolveQuestionForQuiz(
  questionId: string,
  questionSource: string,
  snapshot?: Record<string, unknown> | null,
): Promise<LocalCatalogQuestion | Record<string, unknown> | null> {
  const src = String(questionSource ?? '').toLowerCase()
  if (src === 'user') return null
  if (snapshotHasContent(snapshot)) {
    const fromSnap = normalizeToAppQuestion(questionFromSnapshot(snapshot!), { preserveId: questionId })
    if (fromSnap) return fromSnap
  }
  if (src === 'catalog' || src === 'snapshot' || src === 'unknown' || !src) {
    const local = await getCatalogQuestion(questionId)
    if (local) return local
    if (snapshot && typeof snapshot === 'object') {
      const fromSnap = normalizeToAppQuestion(questionFromSnapshot(snapshot), { preserveId: questionId })
      if (fromSnap) return fromSnap
    }
  }
  return null
}

/** Normalize catalog question id for new quiz writes (canonical questionId). */
export function canonicalCatalogIdForWrite(questionId: string): string {
  return resolveCanonicalId(questionId) ?? String(questionId)
}

export function warmCatalogPreviewCache(): CatalogPreviewRow[] {
  return getAllCatalogPreviews()
}

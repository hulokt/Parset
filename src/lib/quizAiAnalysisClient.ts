/**
 * Prepare quiz questions for AI analysis: hydrate catalog misses from local chunks.
 */
import { getCatalogQuestions } from './localCatalog'
import {
  buildCompactAiResolvedQuestions,
  type CompactAiResolvedQuestion,
} from './quizAiAnalysisPayload'

function isCatalogOrigin(origin: unknown): boolean {
  return String(origin ?? '').toLowerCase() === 'catalog'
}

function questionHasStem(q: Record<string, unknown>): boolean {
  const stem = q.questionText ?? q.questiontext
  return typeof stem === 'string' && stem.trim().length > 0
}

/** Ensure catalog rows have stem/passage for AI payload building. */
export async function hydrateQuizQuestionsForAiAnalysis(
  questions: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  if (!Array.isArray(questions) || questions.length === 0) return []

  const missingIds = questions
    .filter((q) => isCatalogOrigin(q.origin ?? q.source) && !questionHasStem(q))
    .map((q) => String(q.id))

  if (missingIds.length === 0) return questions

  const localMap = await getCatalogQuestions(missingIds)
  return questions.map((q) => {
    const local = localMap.get(String(q.id))
    if (!local) return q
    return { ...q, ...local, id: q.id ?? local.id }
  })
}

export async function buildAiAnalysisRequestPayload(
  questions: Array<Record<string, unknown>>,
): Promise<{ resolved_questions: CompactAiResolvedQuestion[] }> {
  const hydrated = await hydrateQuizQuestionsForAiAnalysis(questions)
  return { resolved_questions: buildCompactAiResolvedQuestions(hydrated) }
}

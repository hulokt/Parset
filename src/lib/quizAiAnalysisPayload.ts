/**
 * Compact question excerpts for quiz-ai-analysis when DB snapshots are slim.
 * Only catalog-origin rows with resolvable stem text are included.
 */

const STEM_CLIP = 400
const STIMULUS_CLIP = 400
const RATIONALE_CLIP = 400
const CHOICE_CLIP = 120

export type CompactAiAnswerOption = {
  id: string
  label?: string
  content: string
}

export type CompactAiResolvedQuestion = {
  question_id: string
  position: number
  section: string
  domain: string
  skill?: string
  difficulty?: string
  type: string
  stimulus?: string | null
  stem: string
  answerOptions?: CompactAiAnswerOption[]
  correctAnswer?: string[]
  rationale?: string
}

function stripHtml(raw: unknown): string {
  if (raw == null) return ''
  return String(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function clip(text: string, max: number): string {
  if (!text) return ''
  return text.length <= max ? text : `${text.slice(0, max)}…`
}

function isCatalogOrigin(origin: unknown): boolean {
  return String(origin ?? '').toLowerCase() === 'catalog'
}

function mapAnswerOptions(raw: unknown): CompactAiAnswerOption[] | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out: CompactAiAnswerOption[] = []
  for (const [id, content] of Object.entries(raw as Record<string, unknown>)) {
    const piece = clip(stripHtml(content), CHOICE_CLIP)
    if (piece) out.push({ id, content: piece })
  }
  return out.length ? out : undefined
}

/** Build compact resolved rows for one quiz (catalog only, clipped). */
export function buildCompactAiResolvedQuestions(
  questions: Array<Record<string, unknown>>,
): CompactAiResolvedQuestion[] {
  if (!Array.isArray(questions) || questions.length === 0) return []

  return questions
    .map((q, index) => {
      if (!isCatalogOrigin(q.origin ?? q.source)) return null

      const stem = clip(stripHtml(q.questionText ?? q.questiontext ?? ''), STEM_CLIP)
      if (!stem) return null

      const passage = q.passageText ?? q.passagetext
      const answerOptions = mapAnswerOptions(q.answerChoices ?? q.answerchoices)
      const correctRaw = q.correctAnswer ?? q.correctanswer
      const correctAnswer =
        correctRaw != null && String(correctRaw).trim() !== '' ? [String(correctRaw)] : undefined
      const itemType = String(q.itemType ?? q.questionType ?? q.questiontype ?? '')
      const type =
        itemType.toLowerCase() === 'spr' || !answerOptions?.length ? 'spr' : 'mcq'

      return {
        question_id: String(q.id ?? ''),
        position: typeof q.position === 'number' ? q.position + 1 : index + 1,
        section: String(q.section ?? ''),
        domain: String(q.domain ?? ''),
        skill: String(q.questionType ?? q.questiontype ?? '') || undefined,
        difficulty: String(q.difficulty ?? '') || undefined,
        type,
        stimulus: passage ? clip(stripHtml(passage), STIMULUS_CLIP) : null,
        stem,
        answerOptions,
        correctAnswer,
        rationale: q.explanation
          ? clip(stripHtml(q.explanation), RATIONALE_CLIP)
          : undefined,
      } satisfies CompactAiResolvedQuestion
    })
    .filter(Boolean) as CompactAiResolvedQuestion[]
}

export function snapshotHasFullQuestionContent(snapshot: unknown): boolean {
  if (!snapshot || typeof snapshot !== 'object') return false
  const s = snapshot as Record<string, unknown>
  const qt = s.questionText ?? s.questiontext ?? s.stem
  const pt = s.passageText ?? s.passagetext ?? s.stimulus
  return Boolean(
    (typeof qt === 'string' && qt.trim()) || (typeof pt === 'string' && pt.trim()),
  )
}

/** True when any catalog row in the quiz likely needs client-resolved excerpts. */
export function quizNeedsAiResolvedQuestions(
  questions: Array<Record<string, unknown>>,
  snapshots?: Array<{ question_id?: string; question_snapshot?: unknown }>,
): boolean {
  if (!Array.isArray(questions) || questions.length === 0) return false

  const snapById = new Map<string, unknown>()
  for (const row of snapshots ?? []) {
    if (row?.question_id != null) snapById.set(String(row.question_id), row.question_snapshot)
  }

  for (const q of questions) {
    if (!isCatalogOrigin(q.origin ?? q.source)) continue
    const snap = snapById.get(String(q.id))
    if (snap !== undefined && snapshotHasFullQuestionContent(snap)) continue
    const stem = q.questionText ?? q.questiontext
    if (typeof stem === 'string' && stem.trim()) return true
  }
  return false
}

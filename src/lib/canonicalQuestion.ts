// Turns catalog rows, quiz snapshots, and user questions into one app question shape.
import { catalogIdAliases } from '../data/catalog/idAliases'
import { mcqOptionsFromChoices, resolveMcqCorrectLetter } from './quiz/mcqAnswerMapping'
import { computePreviewTextClient, extractPlainPreviewFromHtml } from './previewText'

export type AppQuestion = {
  id: string
  origin: string
  section: string
  domain: string
  questionType: string
  difficulty: string
  passageText?: string
  questionText: string
  answerChoices?: Record<string, string>
  answerChoiceIds?: Record<string, string>
  correctOptionId?: string
  options?: string[]
  correctAnswer: string
  explanation: string
  itemType: 'mcq' | 'spr' | string
  questionBankItemId?: string | null
  explanationVideoUrl?: string | null
  isBluebook?: boolean
  hidden?: boolean
  previewText?: string
  passageImage?: string | null
  passageImagePath?: string | null
  explanationImage?: string | null
  explanationImagePath?: string | null
  userAnswer?: unknown
  isCorrect?: boolean | null
  [key: string]: unknown
}

function str(v: unknown, fallback = ''): string {
  if (v == null) return fallback
  return String(v)
}

function isMathSection(section: unknown): boolean {
  return /math/i.test(str(section))
}

function normalizeAnswerChoices(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const letter = str(k).trim().toUpperCase()
    const key = ['A', 'B', 'C', 'D'].includes(letter) ? letter : str(k)
    const text = str(v).trim()
    if (text) out[key] = text
  }
  return Object.keys(out).length ? out : undefined
}

function normalizeCorrectAnswer(
  raw: unknown,
  choices?: Record<string, string>,
  answerChoiceIds?: Record<string, string>,
  correctOptionId?: string,
): string {
  return resolveMcqCorrectLetter({
    answerChoices: choices,
    answerChoiceIds,
    correctOptionId,
    correctAnswer: str(raw).trim(),
  })
}

function inferItemType(raw: Record<string, unknown>, choices?: Record<string, string>): 'mcq' | 'spr' {
  const t = str(raw.itemType ?? raw.item_type ?? raw.type ?? '').toLowerCase()
  if (t === 'spr') return 'spr'
  if (t === 'mcq') return 'mcq'
  if (choices && Object.keys(choices).length > 0) return 'mcq'
  return 'spr'
}

// Quiz snapshots use messy key names — normalize them but keep HTML content as-is.
function decodeSnapshotFields(raw: Record<string, unknown>) {
  return {
    id: str(raw.id ?? raw.question_id ?? ''),
    origin: str(raw.origin ?? raw.source ?? 'unknown').toLowerCase() || 'unknown',
    section: str(raw.section ?? raw.Section ?? ''),
    domain: str(raw.domain ?? raw.Domain ?? ''),
    questionType: str(raw.questionType ?? raw.questiontype ?? raw.question_type ?? raw.skill ?? ''),
    difficulty: str(raw.difficulty ?? raw.Difficulty ?? 'Medium') || 'Medium',
    passageText: str(raw.passageText ?? raw.passagetext ?? raw.stimulus ?? '').trim() || undefined,
    questionText: str(raw.questionText ?? raw.questiontext ?? raw.stem ?? '').trim(),
    answerChoices: normalizeAnswerChoices(raw.answerChoices ?? raw.answerchoices ?? raw.answerOptions),
    answerChoiceIds: raw.answerChoiceIds ?? raw.answer_choice_ids,
    correctOptionId: raw.correctOptionId ?? raw.correct_option_id,
    correctAnswer: raw.correctAnswer ?? raw.correctanswer ?? raw.correct_answer ?? raw.keys,
    explanation: str(raw.explanation ?? raw.rationale ?? '').trim(),
    itemType: raw.itemType ?? raw.item_type ?? raw.type,
    questionBankItemId: raw.questionBankItemId ?? raw.question_bank_item_id ?? null,
    explanationVideoUrl: raw.explanationVideoUrl ?? raw.explanation_video_url ?? null,
    isBluebook: raw.isBluebook ?? raw.is_bluebook,
    hidden: raw.hidden,
    previewText: raw.previewText ?? raw.preview_text,
    passageImage: raw.passageImage ?? null,
    passageImagePath: raw.passageImagePath ?? raw.passage_image_path ?? null,
    explanationImage: raw.explanationImage ?? null,
    explanationImagePath: raw.explanationImagePath ?? raw.explanation_image_path ?? null,
    userAnswer: raw.userAnswer ?? raw.user_answer,
    isCorrect: raw.isCorrect ?? raw.is_correct,
  }
}

/** Map legacy / alias catalog ids to canonical questionId when known. */
export function resolveCanonicalCatalogId(id: string): string {
  const s = str(id)
  if (!s) return s
  return catalogIdAliases[s] ?? s
}

export function normalizeToAppQuestion(
  raw: Record<string, unknown> | null | undefined,
  opts?: { preserveId?: string },
): AppQuestion | null {
  if (!raw || typeof raw !== 'object') return null

  const f = decodeSnapshotFields(raw)
  const id = str(opts?.preserveId ?? f.id)
  if (!id) return null

  const origin =
    f.origin === 'catalog' || f.origin === 'user'
      ? f.origin
      : f.origin === 'unknown' && f.questionBankItemId
        ? 'catalog'
        : f.origin

  let passageText = f.passageText
  let questionText = f.questionText
  const section = f.section

  // Old RW imports sometimes stuffed the whole passage into questionText with no separate passage field.
  // Skip this for Math and catalog rows — it breaks MathML stems.
  if (
    !passageText &&
    questionText.length > 200 &&
    !isMathSection(section) &&
    origin !== 'catalog' &&
    /reading|writing/i.test(section)
  ) {
    passageText = questionText
    questionText =
      'Which choice completes the text with the most logical and precise word or phrase?'
  }

  const answerChoices = f.answerChoices
  const answerChoiceIds =
    f.answerChoiceIds && typeof f.answerChoiceIds === 'object' && !Array.isArray(f.answerChoiceIds)
      ? (f.answerChoiceIds as Record<string, string>)
      : undefined
  const correctOptionId =
    f.correctOptionId != null ? str(f.correctOptionId) : undefined
  const itemType = inferItemType({ ...raw, itemType: f.itemType }, answerChoices)
  const correctAnswer = normalizeCorrectAnswer(
    f.correctAnswer,
    answerChoices,
    answerChoiceIds,
    correctOptionId,
  )
  const options = answerChoices
    ? mcqOptionsFromChoices(answerChoices)
    : Array.isArray(raw.options) && raw.options.length
      ? (raw.options as unknown[]).map((o) => str(o))
      : undefined

  const previewText =
    str(f.previewText).trim() ||
    computePreviewTextClient(passageText, questionText, section)

  return {
    ...raw,
    id,
    origin,
    section: section || 'Unknown',
    domain: f.domain || 'Unknown',
    questionType: f.questionType || 'Unknown',
    difficulty: f.difficulty || 'Medium',
    passageText,
    questionText: questionText || '',
    answerChoices,
    answerChoiceIds,
    correctOptionId,
    options,
    correctAnswer,
    explanation: f.explanation || '',
    itemType,
    questionBankItemId: f.questionBankItemId != null ? str(f.questionBankItemId) : id,
    explanationVideoUrl: f.explanationVideoUrl != null ? str(f.explanationVideoUrl) : null,
    isBluebook: Boolean(f.isBluebook ?? true),
    hidden: Boolean(f.hidden),
    previewText,
    passageImage: f.passageImage as string | null | undefined,
    passageImagePath: f.passageImagePath as string | null | undefined,
    explanationImage: f.explanationImage as string | null | undefined,
    explanationImagePath: f.explanationImagePath as string | null | undefined,
    userAnswer: f.userAnswer,
    isCorrect: typeof f.isCorrect === 'boolean' ? f.isCorrect : null,
  }
}

export function normalizeQuestionsList(
  rows: Array<Record<string, unknown>>,
  opts?: { preserveIds?: boolean },
): AppQuestion[] {
  return rows
    .map((r, i) =>
      normalizeToAppQuestion(r, {
        preserveId: opts?.preserveIds ? str(r.id ?? i) : undefined,
      }),
    )
    .filter(Boolean) as AppQuestion[]
}

/** Build catalog preview lookup keyed by canonical id and all known aliases. */
export function buildCatalogPreviewLookup<T extends { id: string }>(
  previews: T[],
): Map<string, T> {
  const byCanonical = new Map(previews.map((p) => [str(p.id), p]))
  const out = new Map(byCanonical)
  for (const [alias, canonical] of Object.entries(catalogIdAliases)) {
    const row = byCanonical.get(str(canonical))
    if (row && !out.has(alias)) out.set(alias, row)
  }
  for (const p of previews) {
    const bankId = (p as Record<string, unknown>).questionBankItemId
    if (bankId != null) {
      const k = str(bankId)
      if (!out.has(k)) out.set(k, p)
    }
  }
  return out
}

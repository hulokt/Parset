// Preview text and local search for question rows.
import { computePreviewText } from './previewCore'

export { cleanPreviewText, decodeHtmlEntities } from './previewCore'

export function computePreviewTextClient(
  passage?: string | null,
  questionText?: string | null,
  section?: string | null,
): string {
  return computePreviewText(passage, questionText, section)
}

export function localPreviewTextMatches(row: Record<string, unknown>, needle: string): boolean {
  const n = needle.trim().toLowerCase()
  if (!n) return true
  const haystack = [
    row.previewText,
    row.preview_text,
    row.id,
    row.section,
    row.domain,
    row.questionType,
    row.questiontype,
    row.questionBankItemId,
    row.question_bank_item_id,
  ]
    .filter((x) => x != null && String(x).length > 0)
    .map((x) => String(x).toLowerCase())
    .join(' ')
  return haystack.indexOf(n) >= 0
}

export function filterPreviewsByLocalNeedle<T extends Record<string, unknown>>(rows: T[], needle: string): T[] {
  const t = needle.trim()
  if (!t) return rows
  return rows.filter((r) => localPreviewTextMatches(r, t))
}


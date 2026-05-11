/**
 * Client-side preview line for optimistic UI. Must stay aligned with
 * `public.compute_question_preview_text` in the database (first sentence ≈ split on '.', HTML stripped, max 160).
 */
export function stripHtmlLoose(raw: string | null | undefined): string {
  if (raw == null) return ''
  return String(raw)
    .replace(/<[^>]+>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function computePreviewTextClient(passage?: string | null, questionText?: string | null): string {
  const p = stripHtmlLoose(passage)
  const q = stripHtmlLoose(questionText)
  const base = p.length > 0 ? p : q
  if (!base) return ''
  const first = base.split('.')[0]?.trim() ?? base
  return first.length > 160 ? first.slice(0, 160) : first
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

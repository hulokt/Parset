/**
 * Canonical SAT / College Board question id for official catalog items.
 * Prefer questionBankItemId, then catalog question id when origin is catalog.
 */
export function getSatQuestionId(question: Record<string, unknown> | null | undefined): string | null {
  if (!question) return null
  const origin = String(question.origin ?? '').toLowerCase()
  const bankId = question.questionBankItemId ?? question.question_bank_item_id
  if (bankId != null && String(bankId).trim()) return String(bankId).trim()
  if (origin === 'catalog' && question.id != null && String(question.id).trim()) {
    return String(question.id).trim()
  }
  return null
}

export function isOfficialCatalogQuestion(question: Record<string, unknown> | null | undefined): boolean {
  if (!question) return false
  if (String(question.origin ?? '').toLowerCase() === 'catalog') return true
  return Boolean(getSatQuestionId(question))
}

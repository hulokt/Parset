/** Shared rules for excluding legacy orphan `quiz_responses` rows from normal loaders. */

export const LEGACY_RESPONSE_APP_SOURCE = 'question_answers_hook'

/** Legacy rows written by the old question-answers hook (no quiz link, unknown source). */
export function isLegacyOrphanResponse(row: {
  quiz_id?: unknown
  question_source?: unknown
  metadata?: { app_source?: unknown } | null
}): boolean {
  if (row.quiz_id == null) return true
  const source = String(row.question_source ?? '')
  if (source === 'unknown') return true
  const appSource =
    row.metadata && typeof row.metadata === 'object'
      ? String((row.metadata as { app_source?: unknown }).app_source ?? '')
      : ''
  return appSource === LEGACY_RESPONSE_APP_SOURCE
}

/** Minimal columns for Analytics aggregation (no embedded quiz join). */
export const ANALYTICS_RESPONSE_SELECT_COLUMNS =
  'question_id,quiz_id,question_source,user_answer,correct_answer,is_correct,answered_at'

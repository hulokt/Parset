// Keep quiz list + detail session caches in sync after save/complete without a full refetch.
import { setCachedQuizListRows, getCachedQuizListRows } from './quizListCache';
import { putQuizDetailCached } from './quizDetailCache';
import { toQuizListSummaryPatch } from './quizSummary';

/**
 * Replace or insert a quiz summary in session list caches (active + all scopes).
 * @param {string} userId
 * @param {Record<string, unknown>} quizSummary legacy quiz object or DB row patch
 */
export function upsertQuizSummaryIntoCaches(userId, quizSummary) {
  if (!userId || !quizSummary) return;

  const legacyId =
    quizSummary.id != null
      ? String(quizSummary.id)
      : quizSummary.legacy_quiz_id != null
        ? String(quizSummary.legacy_quiz_id)
        : null;
  if (!legacyId) return;

  const patch = toQuizListSummaryPatch(quizSummary);
  const relationalId = quizSummary.relationalId ?? quizSummary.relational_id ?? null;

  for (const scope of ['all', 'active']) {
    const cached = getCachedQuizListRows(userId, scope);
    if (!cached) continue;

    let found = false;
    const next = cached.map((row) => {
      const rowLegacy = row?.legacy_quiz_id != null ? String(row.legacy_quiz_id) : null;
      const rowId = row?.id != null ? String(row.id) : null;
      if (rowLegacy === legacyId || (relationalId && rowId === String(relationalId))) {
        found = true;
        return {
          ...row,
          ...patch,
          id: row.id,
          legacy_quiz_id: legacyId,
          // In-progress UI state lives in metadata; merge so resume picks up answers/flags.
          metadata:
            quizSummary.userAnswers || quizSummary.metadata
              ? {
                  ...(row.metadata && typeof row.metadata === 'object' ? row.metadata : {}),
                  ...(quizSummary.metadata && typeof quizSummary.metadata === 'object'
                    ? quizSummary.metadata
                    : {}),
                  userAnswers: quizSummary.userAnswers ?? row.metadata?.userAnswers,
                  currentQuestionIndex: quizSummary.currentQuestionIndex,
                  flaggedQuestions: quizSummary.flaggedQuestions,
                  checkedQuestions: quizSummary.checkedQuestions,
                  showExplanation: quizSummary.showExplanation,
                }
              : row.metadata,
        };
      }
      return row;
    });

    if (!found && scope === 'all') {
      next.push({
        id: relationalId ?? legacyId,
        legacy_quiz_id: legacyId,
        user_id: userId,
        ...patch,
        metadata: quizSummary.userAnswers
          ? { userAnswers: quizSummary.userAnswers }
          : null,
        created_at: quizSummary.createdAt ?? new Date().toISOString(),
      });
    }

    setCachedQuizListRows(userId, scope, next);
  }

  if (relationalId) {
    putQuizDetailCached(userId, String(relationalId), quizSummary);
  }
}

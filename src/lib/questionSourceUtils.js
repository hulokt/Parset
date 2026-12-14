// Catalog vs user-logged question source — mirrors quiz_questions.question_source at read time.
/**

 * Catalog vs user-logged question source helpers.

 * `quiz_questions.question_source` is the DB source of truth; these helpers mirror that at save/read time.

 */



/** @typedef {'catalog' | 'user' | 'snapshot' | 'unknown'} QuestionSource */



/**

 * @param {Record<string, unknown> | null | undefined} q

 * @returns {QuestionSource}

 */

export function questionSourceFromQuestion(q) {

  const v = String(q?.origin ?? q?.source ?? '').toLowerCase();

  if (v === 'catalog') return 'catalog';

  if (v === 'user') return 'user';

  if (v) return 'snapshot';

  return 'unknown';

}



/**

 * @param {string | null | undefined} source

 * @param {string | null | undefined} [snapshotOrigin]

 */

export function isCatalogAnalyticsSource(source, snapshotOrigin) {

  const s = String(source ?? '').toLowerCase();

  if (s === 'catalog') return true;

  if (s === 'user' || s === 'unknown') return false;

  if (s === 'snapshot') {

    return String(snapshotOrigin ?? '').toLowerCase() === 'catalog';

  }

  return false;

}



/**

 * @param {Record<string, unknown> | null | undefined} preview

 */

export function isCatalogQuestionPreview(preview) {

  return String(preview?.origin ?? 'catalog').toLowerCase() === 'catalog';

}



/**

 * @param {unknown[]} questions

 * @returns {'catalog' | 'user' | 'mixed' | 'unknown'}

 */

export function computeQuestionSourceProfile(questions) {

  const list = Array.isArray(questions) ? questions : [];

  if (!list.length) return 'unknown';

  let hasCatalog = false;

  let hasUser = false;

  let hasOther = false;

  for (const q of list) {

    const src = questionSourceFromQuestion(q);

    if (src === 'catalog') hasCatalog = true;

    else if (src === 'user') hasUser = true;

    else hasOther = true;

  }

  if (hasCatalog && !hasUser && !hasOther) return 'catalog';

  if (hasUser && !hasCatalog && !hasOther) return 'user';

  if (hasCatalog && hasUser) return 'mixed';

  return 'unknown';

}



// Every graded response in the quiz must be catalog-sourced (mixed quizzes are excluded).
export function buildCatalogOnlyQuizIdSetFromAnswers(questionAnswersObj) {

  /** @type {Map<string, { catalog: number, other: number }>} */

  const byQuiz = new Map();

  for (const answers of Object.values(questionAnswersObj || {})) {

    if (!Array.isArray(answers)) continue;

    for (const a of answers) {

      const quizId = a?.quizId != null ? String(a.quizId) : '';

      if (!quizId) continue;

      const row = byQuiz.get(quizId) ?? { catalog: 0, other: 0 };

      const src = String(a?.questionSource ?? '').toLowerCase();

      if (isCatalogAnalyticsSource(src, a?.snapshotOrigin)) row.catalog += 1;

      else row.other += 1;

      byQuiz.set(quizId, row);

    }

  }

  const out = new Set();

  for (const [quizId, counts] of byQuiz.entries()) {

    if (counts.catalog > 0 && counts.other === 0) out.add(quizId);

  }

  return out;

}



/**

 * Quiz ids that have at least one catalog-sourced graded response.

 * @param {Record<string, unknown[]>} questionAnswersObj

 */

export function buildQuizIdsWithCatalogResponses(questionAnswersObj) {

  const out = new Set();

  for (const answers of Object.values(questionAnswersObj || {})) {

    if (!Array.isArray(answers)) continue;

    for (const a of answers) {

      const quizId = a?.quizId != null ? String(a.quizId) : '';

      if (!quizId) continue;

      if (isCatalogAnalyticsSource(a?.questionSource, a?.snapshotOrigin)) {

        out.add(quizId);

      }

    }

  }

  return out;

}



/**

 * Keep only catalog analytics responses (by response source, not quiz metadata).

 * @param {Record<string, unknown[]>} questionAnswersObj

 */

export function filterQuestionAnswersByCatalogSource(questionAnswersObj) {

  const out = {};

  for (const [qid, answers] of Object.entries(questionAnswersObj || {})) {

    if (!Array.isArray(answers)) continue;

    const filtered = answers.filter((a) =>

      isCatalogAnalyticsSource(a?.questionSource, a?.snapshotOrigin),

    );

    if (filtered.length) out[qid] = filtered;

  }

  return out;

}



/**

 * @deprecated Prefer filterQuestionAnswersByCatalogSource for analytics.

 * @param {Record<string, unknown[]>} questionAnswersObj

 * @param {Set<string>} catalogOnlyQuizIds

 */

export function filterQuestionAnswersForCatalogAnalytics(questionAnswersObj, catalogOnlyQuizIds) {

  const out = {};

  for (const [qid, answers] of Object.entries(questionAnswersObj || {})) {

    if (!Array.isArray(answers)) continue;

    const filtered = answers.filter((a) => {

      const quizId = a?.quizId != null ? String(a.quizId) : '';

      if (!quizId || !catalogOnlyQuizIds.has(quizId)) return false;

      return isCatalogAnalyticsSource(a?.questionSource, a?.snapshotOrigin);

    });

    if (filtered.length) out[qid] = filtered;

  }

  return out;

}



/**

 * User-facing quiz history label — only for review-mistakes launches.

 * @param {Record<string, unknown>} quiz

 * @returns {'Mistake Review' | null}

 */

export function getQuizHistoryUserLabel(quiz) {

  if (!quiz) return null;

  const startedFrom = quiz.startedFrom ?? quiz.metadata?.started_from ?? null;

  const startedFromCamel = quiz.metadata?.startedFrom ?? null;

  const quizType = quiz.quizType ?? quiz.metadata?.quiz_type ?? null;

  const quizTypeCamel = quiz.metadata?.quizType ?? null;



  if (

    startedFrom === 'review_mistakes' ||

    startedFromCamel === 'review_mistakes' ||

    quizType === 'mistake_review' ||

    quizTypeCamel === 'mistake_review'

  ) {

    return 'Mistake Review';

  }

  return null;

}



/** @deprecated Use getQuizHistoryUserLabel — returns null for normal quizzes. */

export function getQuizSourceDisplayLabel(quiz) {
  return getQuizHistoryUserLabel(quiz);
}



// Builds the analytics snapshot shared by the dashboard and PDF export.
import {
  SAT_SECTIONS,
  MATH_DOMAINS,
  READING_WRITING_DOMAINS,
  getQuestionTypeOptions,
} from '../../lib/constants/satDomains';
import {
  buildCatalogOnlyQuizIdSetFromAnswers,
  buildQuizIdsWithCatalogResponses,
  filterQuestionAnswersByCatalogSource,
  isCatalogAnalyticsSource,
  isCatalogQuestionPreview,
} from '../../lib/questionSourceUtils';
import { buildCatalogPreviewLookup } from '../../lib/canonicalQuestion';

/** Formats completed-quiz study time (stored as minutes) for display. */
export function formatStudyTimeDisplay(totalMinutes) {
  const m = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

/** Math first, then Reading & Writing, then other section names. */
export function sortSectionPerformanceEntries(entries) {
  const rank = (name) => {
    const s = (name || '').toLowerCase().trim();
    if (s === 'math') return 0;
    if (s.includes('reading') && s.includes('writing')) return 1;
    return 2;
  };
  return [...entries].sort(
    (a, b) => rank(a[0]) - rank(b[0]) || String(a[0]).localeCompare(String(b[0])),
  );
}

export function quizIsCompletedRecord(quiz) {
  if (!quiz) return false;
  return (
    (quiz.score !== undefined &&
      quiz.score !== null &&
      quiz.endTime !== undefined &&
      quiz.endTime !== null) ||
    quiz.status === 'completed'
  );
}

function completionTs(quiz) {
  return new Date(quiz.endTime || quiz.date || quiz.lastUpdated || 0).getTime();
}

export function filterQuestionsLikeAnalyticsPage(rawQuestions) {
  const raw = Array.isArray(rawQuestions) ? rawQuestions : [];
  const normalize = (value) => (value ?? '').toString().trim().toLowerCase();
  const isWordsInContext = (value) => normalize(value) === 'words in context';
  // Skip math rows mis-tagged as Words in Context so section stats stay accurate.
  return raw.filter((q) => {
    const section = normalize(q.section);
    const domain = normalize(q.domain);
    const type = normalize(q.questionType);
    if (section === 'math' && (isWordsInContext(domain) || isWordsInContext(type))) {
      return false;
    }
    return true;
  });
}

/**
 * Aggregates performance from completed quizzes using graded outcomes only (isCorrect true|false).
 * questionTypeStats entries include bySection: { [sectionName]: { attempted, correct } }.
 */
export function aggregateGradedPerformanceFromCompletedQuizzes(
  completedQuizzesArray,
  questionAnswersByQuestionId = {},
  questionBankById = new Map(),
) {
  const bankMap =
    questionBankById instanceof Map
      ? questionBankById
      : new Map(
          Array.isArray(questionBankById)
            ? questionBankById.map((q) => [String(q.id), q])
            : [],
        );

  const sectionStats = {};
  const domainStats = {};
  const questionTypeStats = {};
  const difficultyStats = {
    Easy: { total: 0, correct: 0 },
    Medium: { total: 0, correct: 0 },
    Hard: { total: 0, correct: 0 },
  };

  const quizzes = Array.isArray(completedQuizzesArray) ? completedQuizzesArray : [];

  const ingestRow = (meta, isCorrect) => {
    const section = meta.section || 'Unknown';
    const domain = meta.domain || 'Unknown';
    const qType = meta.questionType || meta.questiontype || 'Unknown';
    const diffRaw = meta.difficulty || 'Medium';
    const difficulty = difficultyStats[diffRaw] ? diffRaw : 'Medium';

    if (!sectionStats[section]) {
      sectionStats[section] = { total: 0, correct: 0, attempted: 0 };
    }
    sectionStats[section].total += 1;
    sectionStats[section].attempted += 1;
    if (isCorrect) sectionStats[section].correct += 1;

    if (!domainStats[domain]) {
      domainStats[domain] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
    }
    domainStats[domain].total += 1;
    domainStats[domain].attempted += 1;
    if (isCorrect) domainStats[domain].correct += 1;
    else domainStats[domain].wrong += 1;

    if (!questionTypeStats[qType]) {
      questionTypeStats[qType] = {
        total: 0,
        attempted: 0,
        correct: 0,
        wrong: 0,
        bySection: {},
      };
    }
    const qt = questionTypeStats[qType];
    qt.total += 1;
    qt.attempted += 1;
    if (isCorrect) qt.correct += 1;
    else qt.wrong += 1;
    if (!qt.bySection[section]) {
      qt.bySection[section] = { attempted: 0, correct: 0 };
    }
    qt.bySection[section].attempted += 1;
    if (isCorrect) qt.bySection[section].correct += 1;

    difficultyStats[difficulty].total += 1;
    if (isCorrect) difficultyStats[difficulty].correct += 1;
  };

  for (const quiz of quizzes) {
    if (!quizIsCompletedRecord(quiz)) continue;
    const quizLegacyId = String(quiz.id);
    const ql = quiz.questions;

    if (Array.isArray(ql) && ql.length > 0) {
      for (const q of ql) {
        if (q?.hidden) continue;
        if (typeof q?.isCorrect !== 'boolean') continue;
        ingestRow(q, q.isCorrect);
      }
      continue;
    }

    const qa = questionAnswersByQuestionId || {};
    for (const [qid, answers] of Object.entries(qa)) {
      const list = Array.isArray(answers) ? answers : [];
      for (const a of list) {
        if (String(a.quizId) !== quizLegacyId) continue;
        if (typeof a?.isCorrect !== 'boolean') continue;
        const bank = bankMap.get(String(qid));
        if (!bank) continue;
        if (bank.hidden) continue;
        ingestRow({ ...bank }, a.isCorrect);
      }
    }
  }

  return { sectionStats, domainStats, questionTypeStats, difficultyStats };
}

function answerTimestamp(a) {
  const raw = a?.answeredAt ?? a?.answered_at ?? a?.date ?? 0;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) && ts > 0 ? ts : 0;
}

/**
 * One graded catalog answer per question — the most recent attempt wins.
 */
export function collapseToLatestGradedAnswerPerQuestion(questionAnswersObj) {
  const out = {};
  for (const [qid, answers] of Object.entries(questionAnswersObj || {})) {
    if (!Array.isArray(answers)) continue;
    let best = null;
    let bestTs = -1;
    for (const a of answers) {
      if (typeof a?.isCorrect !== 'boolean') continue;
      if (!isCatalogAnalyticsSource(a?.questionSource, a?.snapshotOrigin)) continue;
      const ts = answerTimestamp(a);
      if (!best || ts >= bestTs) {
        best = a;
        bestTs = ts;
      }
    }
    if (best) out[qid] = [best];
  }
  return out;
}

/**
 * Aggregates graded performance from catalog-sourced responses only.
 * Expects at most one graded answer per question (use collapseToLatestGradedAnswerPerQuestion).
 */
export function aggregateGradedPerformanceFromCatalogAnswers(
  questionAnswersByQuestionId = {},
  questionBankById = new Map(),
) {
  const bankMap =
    questionBankById instanceof Map
      ? questionBankById
      : new Map(
          Array.isArray(questionBankById)
            ? questionBankById.map((q) => [String(q.id), q])
            : [],
        );

  const sectionStats = {};
  const domainStats = {};
  const questionTypeStats = {};
  const difficultyStats = {
    Easy: { total: 0, correct: 0 },
    Medium: { total: 0, correct: 0 },
    Hard: { total: 0, correct: 0 },
  };

  const ingestRow = (meta, isCorrect) => {
    const section = meta.section || 'Unknown';
    const domain = meta.domain || 'Unknown';
    const qType = meta.questionType || meta.questiontype || 'Unknown';
    const diffRaw = meta.difficulty || 'Medium';
    const difficulty = difficultyStats[diffRaw] ? diffRaw : 'Medium';

    if (!sectionStats[section]) {
      sectionStats[section] = { total: 0, correct: 0, attempted: 0 };
    }
    sectionStats[section].total += 1;
    sectionStats[section].attempted += 1;
    if (isCorrect) sectionStats[section].correct += 1;

    if (!domainStats[domain]) {
      domainStats[domain] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
    }
    domainStats[domain].total += 1;
    domainStats[domain].attempted += 1;
    if (isCorrect) domainStats[domain].correct += 1;
    else domainStats[domain].wrong += 1;

    if (!questionTypeStats[qType]) {
      questionTypeStats[qType] = {
        total: 0,
        attempted: 0,
        correct: 0,
        wrong: 0,
        bySection: {},
      };
    }
    const qt = questionTypeStats[qType];
    qt.total += 1;
    qt.attempted += 1;
    if (isCorrect) qt.correct += 1;
    else qt.wrong += 1;
    if (!qt.bySection[section]) {
      qt.bySection[section] = { attempted: 0, correct: 0 };
    }
    qt.bySection[section].attempted += 1;
    if (isCorrect) qt.bySection[section].correct += 1;

    difficultyStats[difficulty].total += 1;
    if (isCorrect) difficultyStats[difficulty].correct += 1;
  };

  const qa = questionAnswersByQuestionId || {};
  for (const [qid, answers] of Object.entries(qa)) {
    const list = Array.isArray(answers) ? answers : [];
    const bank = bankMap.get(String(qid));
    if (!bank || bank.hidden) continue;
    for (const a of list) {
      if (typeof a?.isCorrect !== 'boolean') continue;
      if (!isCatalogAnalyticsSource(a?.questionSource, a?.snapshotOrigin)) continue;
      ingestRow({ ...bank }, a.isCorrect);
    }
  }

  return { sectionStats, domainStats, questionTypeStats, difficultyStats };
}

const MATH_DOMAIN_SET = new Set(Object.values(MATH_DOMAINS));
const RW_DOMAIN_SET = new Set(Object.values(READING_WRITING_DOMAINS));
const MATH_TYPE_SET = new Set(getQuestionTypeOptions(SAT_SECTIONS.MATH));
const RW_TYPE_SET = new Set(getQuestionTypeOptions(SAT_SECTIONS.READING_WRITING));

export function inferQuestionTypeBucket(type, stats) {
  if (MATH_TYPE_SET.has(type)) return 'math';
  if (RW_TYPE_SET.has(type)) return 'rw';
  const bs = stats?.bySection || {};
  let m = 0;
  let rw = 0;
  for (const [sec, row] of Object.entries(bs)) {
    const n = row?.attempted || 0;
    const sl = (sec || '').toLowerCase();
    if (sl.includes('math') && !sl.includes('reading')) m += n;
    else rw += n;
  }
  if (m === 0 && rw === 0) return 'rw';
  return m >= rw ? 'math' : 'rw';
}

/** `timeRange`: only `all` or `last7` (7-day window). */
function filterQuizzesByRange(completedArr, inProgressArr, timeRange, now = Date.now()) {
  const rangeCutoffTs = timeRange === 'all' ? null : now - 7 * 24 * 60 * 60 * 1000;

  const inWindow = (quiz, useEndForCompleted) => {
    if (timeRange === 'all') return true;
    const ts = new Date(
      useEndForCompleted
        ? quiz.endTime || quiz.date || quiz.lastUpdated || 0
        : quiz.date || quiz.lastUpdated || quiz.startTime || quiz.endTime || 0,
    ).getTime();
    return ts >= rangeCutoffTs && ts > 0;
  };

  const completedQuizzesArray =
    timeRange === 'all'
      ? completedArr
      : completedArr.filter((q) => inWindow(q, true));

  const inProgressQuizzesArray =
    timeRange === 'all'
      ? inProgressArr
      : inProgressArr.filter((q) => inWindow(q, false));

  return { completedQuizzesArray, inProgressQuizzesArray, rangeCutoffTs };
}

function filterQuestionAnswersForQuizzes(questionAnswersObj, quizIdSet) {
  const out = {};
  Object.entries(questionAnswersObj || {}).forEach(([qId, answers]) => {
    if (!Array.isArray(answers)) return;
    const filtered = answers.filter((ans) => quizIdSet.has(String(ans.quizId)));
    if (filtered.length) out[qId] = filtered;
  });
  return out;
}

function buildRangeLabel(timeRange) {
  if (timeRange === 'all') return 'All Time';
  return 'Last 7 Days';
}

function startOfWeekSunday(d) {
  const x = new Date(d);
  const day = x.getDay();
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** @param {ReturnType<typeof aggregateGradedPerformanceFromCompletedQuizzes>['questionTypeStats']} qtStats */
function questionTypeTableFromStats(qtStats, bucketFilter) {
  const rows = [];
  for (const [qType, stats] of Object.entries(qtStats || {})) {
    if ((stats.attempted || 0) < 1) continue;
    const bucket = inferQuestionTypeBucket(qType, stats);
    if (bucketFilter && bucket !== bucketFilter) continue;
    const acc =
      stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
    const sectionHint =
      Object.entries(stats.bySection || {}).sort(
        (a, b) => (b[1].attempted || 0) - (a[1].attempted || 0),
      )[0]?.[0] || (bucket === 'math' ? 'Math' : 'Reading & Writing');
    rows.push({
      questionType: qType,
      section: sectionHint,
      attempted: stats.attempted,
      correct: stats.correct,
      incorrect: stats.wrong,
      accuracy: acc,
    });
  }
  return rows.sort(
    (a, b) => a.accuracy - b.accuracy || (b.attempted || 0) - (a.attempted || 0),
  );
}

function pickMostMissedAndBest(rows) {
  const withAttempts = rows.filter((r) => r.attempted > 0);
  if (!withAttempts.length) return { mostMissed: null, best: null };
  const byMiss = [...withAttempts].sort(
    (a, b) => b.incorrect - a.incorrect || a.accuracy - b.accuracy,
  );
  const mostMissed = byMiss[0]?.incorrect > 0 ? byMiss[0] : null;
  const reliable = withAttempts.filter((r) => r.attempted >= 2);
  const pool = reliable.length ? reliable : withAttempts;
  const best = [...pool].sort(
    (a, b) => b.accuracy - a.accuracy || b.attempted - a.attempted,
  )[0];
  return {
    mostMissed: mostMissed
      ? { questionType: mostMissed.questionType, incorrect: mostMissed.incorrect }
      : null,
    best: best
      ? {
          questionType: best.questionType,
          accuracy: best.accuracy,
          lowSample: best.attempted < 2,
        }
      : null,
  };
}

function computeWeeklyBreakdown(
  completedQuizzesScopedToDashboardRange,
  questionBankByIdMap,
  questionAnswersObj,
) {
  const completed = (
    Array.isArray(completedQuizzesScopedToDashboardRange)
      ? completedQuizzesScopedToDashboardRange
      : []
  ).filter(quizIsCompletedRecord);
  if (!completed.length) return [];

  const scoped = completed.filter((q) => completionTs(q) > 0);
  if (!scoped.length) return [];

  let minTs = Infinity;
  let maxTs = -Infinity;
  for (const q of scoped) {
    const t = completionTs(q);
    minTs = Math.min(minTs, t);
    maxTs = Math.max(maxTs, t);
  }

  const weekStarts = [];
  let cursor = startOfWeekSunday(new Date(minTs));
  const lastWeekStart = startOfWeekSunday(new Date(maxTs));
  while (cursor.getTime() <= lastWeekStart.getTime()) {
    weekStarts.push(new Date(cursor));
    cursor = addDays(cursor, 7);
  }

  return weekStarts.map((ws, idx) => {
    const we = addDays(ws, 6);
    we.setHours(23, 59, 59, 999);

    const weekQuizzes = scoped.filter((q) => {
      const t = completionTs(q);
      return t >= ws.getTime() && t <= we.getTime();
    });

    if (!weekQuizzes.length) return null;

    const weekQuizIdSet = new Set(weekQuizzes.map((q) => String(q.id)));
    const qa = collapseToLatestGradedAnswerPerQuestion(
      filterQuestionAnswersForQuizzes(questionAnswersObj, weekQuizIdSet),
    );
    const { sectionStats, domainStats, questionTypeStats, difficultyStats } =
      aggregateGradedPerformanceFromCatalogAnswers(qa, questionBankByIdMap);

    const gradedAttempts = Object.values(sectionStats).reduce(
      (sum, s) => sum + (s.attempted || 0),
      0,
    );

    const avgScore =
      weekQuizzes.length > 0
        ? Math.round(
            weekQuizzes.reduce((sum, q) => sum + (q.score || 0), 0) / weekQuizzes.length,
          )
        : 0;

    const studyMinutes = Math.round(
      weekQuizzes.reduce((sum, q) => sum + (q.timeSpent || 0), 0) / 60,
    );

    const qtRowsAll = questionTypeTableFromStats(questionTypeStats, null);

    const { mostMissed, best } = pickMostMissedAndBest(qtRowsAll);

    return {
      index: idx + 1,
      startDate: new Date(ws),
      endDate: new Date(we),
      label: `${ws.toLocaleDateString()} – ${we.toLocaleDateString()}`,
      questionsAttempted: gradedAttempts,
      averageScore: avgScore,
      studyTimeMinutes: studyMinutes,
      completedQuizzes: weekQuizzes.length,
      mostMissedQuestionType: mostMissed,
      bestQuestionType: best,
      questionTypeRows: qtRowsAll,
      sectionStats,
      domainStats,
      difficultyStats,
    };
  }).filter(Boolean);
}

function scoreTrendFromRecent(recentQuizzesChronological, averageScore, completedQuizzesCount) {
  if (!recentQuizzesChronological.length) return '0%';
  const recent = recentQuizzesChronological.slice(-3);
  const recentAvg = Math.round(
    recent.reduce((s, q) => s + q.score, 0) / recent.length,
  );
  let comparison;
  if (recentQuizzesChronological.length <= 3) {
    comparison = recentQuizzesChronological[0]?.score || 0;
  } else {
    const older = recentQuizzesChronological.slice(0, -3);
    comparison =
      older.length > 0
        ? Math.round(older.reduce((s, q) => s + q.score, 0) / older.length)
        : averageScore;
  }
  const trend = recentAvg - comparison;
  return trend > 0 ? `+${trend}%` : `${trend}%`;
}

/**
 * Single source of truth for the Analytics dashboard and PDF export.
 */
export function buildAnalyticsSnapshot({
  questions: questionsProp,
  questionAnswers: questionAnswersProp,
  completedQuizzes: completedQuizzesProp,
  inProgressQuizzes: inProgressQuizzesProp,
  timeRange,
  now = Date.now(),
}) {
  const questionsArray = filterQuestionsLikeAnalyticsPage(
    Array.isArray(questionsProp) ? questionsProp : [],
  ).filter(isCatalogQuestionPreview);
  const questionAnswersRaw =
    questionAnswersProp && typeof questionAnswersProp === 'object' ? questionAnswersProp : {};
  const allCompleted = Array.isArray(completedQuizzesProp) ? completedQuizzesProp : [];
  const allInProgress = Array.isArray(inProgressQuizzesProp) ? inProgressQuizzesProp : [];

  const questionAnswersObj = filterQuestionAnswersByCatalogSource(questionAnswersRaw);
  const quizIdsWithCatalogResponses = buildQuizIdsWithCatalogResponses(questionAnswersObj);
  const catalogOnlyQuizIds = buildCatalogOnlyQuizIdSetFromAnswers(questionAnswersObj);
  const catalogCompleted = allCompleted.filter((q) =>
    quizIdsWithCatalogResponses.has(String(q.id)),
  );
  const catalogInProgress = allInProgress.filter((q) =>
    quizIdsWithCatalogResponses.has(String(q.id)),
  );

  const customAgoTs =
    timeRange === 'all' ? null : now - 7 * 24 * 60 * 60 * 1000;

  const questionsInRange =
    timeRange === 'all'
      ? questionsArray
      : questionsArray.filter((q) => {
          const questionDate = new Date(q.date || q.lastUpdated || q.createdAt || 0).getTime();
          return questionDate >= customAgoTs && questionDate > 0;
        });

  const { completedQuizzesArray, inProgressQuizzesArray, rangeCutoffTs } = filterQuizzesByRange(
    catalogCompleted,
    catalogInProgress,
    timeRange,
    now,
  );

  const completedQuizById = new Map(
    completedQuizzesArray.map((q) => [String(q.id), q]),
  );

  const questionAnswersObjFiltered = {};
  Object.entries(questionAnswersObj).forEach(([qId, answers]) => {
    if (!Array.isArray(answers)) return;
    questionAnswersObjFiltered[qId] = answers.filter((ans) => {
      const parentQuiz = completedQuizById.get(String(ans.quizId));
      if (!parentQuiz) return false;
      if (timeRange === 'all') return true;
      const quizDate = new Date(
        parentQuiz.endTime ||
          parentQuiz.date ||
          parentQuiz.lastUpdated ||
          parentQuiz.startTime ||
          0,
      ).getTime();
      return quizDate >= rangeCutoffTs && quizDate > 0;
    });
  });

  const questionAnswersLatest = collapseToLatestGradedAnswerPerQuestion(
    questionAnswersObjFiltered,
  );

  const totalQuizzes = completedQuizzesArray.length + inProgressQuizzesArray.length;
  /**
   * Total visible questions in the catalog (always all-time; not range-filtered).
   * This is the denominator for "95 / 125" style displays.
   */
  const libraryQuestionCount = questionsArray.length;

  const catalogOnlyCompleted = completedQuizzesArray.filter((q) =>
    catalogOnlyQuizIds.has(String(q.id)),
  );
  const totalStudyTime = Math.round(
    catalogOnlyCompleted.reduce((sum, quiz) => sum + (quiz.timeSpent || 0), 0) / 60,
  );

  // Use the full library map (not range-filtered) for question metadata lookups.
  const questionBankByIdMap = buildCatalogPreviewLookup(questionsArray);
  const { sectionStats, domainStats, questionTypeStats, difficultyStats } =
    aggregateGradedPerformanceFromCatalogAnswers(
      questionAnswersLatest,
      questionBankByIdMap,
    );

  const uniqueQuestionsAttempted = Object.keys(questionAnswersLatest).filter((qid) =>
    questionBankByIdMap.has(qid),
  ).length;
  const gradedAttempts = uniqueQuestionsAttempted;
  const gradedCorrect = Object.values(sectionStats).reduce(
    (sum, s) => sum + (s.correct || 0),
    0,
  );
  const overallAccuracyPct =
    gradedAttempts > 0 ? Math.round((gradedCorrect / gradedAttempts) * 100) : 0;
  const averageScore =
    catalogOnlyCompleted.length > 0
      ? Math.round(
          catalogOnlyCompleted.reduce((sum, quiz) => sum + (quiz.score || 0), 0) /
            catalogOnlyCompleted.length,
        )
      : overallAccuracyPct;

  const recentQuizzes = completedQuizzesArray
    .slice()
    .sort((a, b) => completionTs(a) - completionTs(b))
    .slice(-10)
    .map((quiz, index) => ({
      quiz: quiz.quizNumber || index + 1,
      score: quiz.score || 0,
      date: new Date(quiz.endTime || quiz.date || quiz.lastUpdated || 0).toLocaleDateString(),
    }));

  const strugglingDomains = Object.entries(domainStats)
    .filter(([_, stats]) => stats.wrong >= 2)
    .map(([domain, stats]) => ({
      domain,
      incorrectPercentage:
        stats.attempted > 0 ? Math.round((stats.wrong / stats.attempted) * 100) : 0,
      attempted: stats.attempted,
      wrong: stats.wrong,
    }))
    .sort(
      (a, b) =>
        b.incorrectPercentage - a.incorrectPercentage || b.wrong - a.wrong,
    )
    .slice(0, 3);

  const strugglingTypes = Object.entries(questionTypeStats)
    .filter(([_, stats]) => stats.wrong >= 2)
    .map(([type, stats]) => ({
      type,
      incorrectPercentage:
        stats.attempted > 0 ? Math.round((stats.wrong / stats.attempted) * 100) : 0,
      attempted: stats.attempted,
      wrong: stats.wrong,
    }))
    .sort(
      (a, b) =>
        b.incorrectPercentage - a.incorrectPercentage || b.wrong - a.wrong,
    )
    .slice(0, 3);

  const domainStatsMath = Object.fromEntries(
    Object.entries(domainStats || {}).filter(([d]) => MATH_DOMAIN_SET.has(d)),
  );
  const domainStatsRW = Object.fromEntries(
    Object.entries(domainStats || {}).filter(([d]) => RW_DOMAIN_SET.has(d)),
  );

  const questionTypeStatsMath = Object.fromEntries(
    Object.entries(questionTypeStats || {}).filter(([t]) =>
      inferQuestionTypeBucket(t, questionTypeStats[t]) === 'math',
    ),
  );
  const questionTypeStatsRW = Object.fromEntries(
    Object.entries(questionTypeStats || {}).filter(([t]) =>
      inferQuestionTypeBucket(t, questionTypeStats[t]) === 'rw',
    ),
  );

  const hiddenLibraryCount = questionsInRange.filter((q) => q.hidden).length;

  const recentChrono = completedQuizzesArray
    .slice()
    .sort((a, b) => completionTs(a) - completionTs(b))
    .slice(-10)
    .map((quiz, index) => ({
      quiz: quiz.quizNumber || index + 1,
      score: quiz.score || 0,
      date: new Date(quiz.endTime || quiz.date || quiz.lastUpdated || 0).toLocaleDateString(),
    }));

  const keyMetrics = {
    scoreTrend: scoreTrendFromRecent(
      recentChrono,
      averageScore,
      completedQuizzesArray.length,
    ),
    studyTimeLabel: formatStudyTimeDisplay(totalStudyTime),
    overallAccuracyPct,
    totalDomains: Object.keys(domainStats).length,
  };

  const executiveHints = (() => {
    const sectionRows = sortSectionPerformanceEntries(Object.entries(sectionStats)).map(
      ([name, s]) => ({
        name,
        acc: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
        attempted: s.attempted,
      }),
    ).filter((r) => r.attempted > 0);

    const bestSection =
      sectionRows.length > 0
        ? [...sectionRows].sort((a, b) => b.acc - a.acc || b.attempted - a.attempted)[0]
        : null;
    const weakSection =
      sectionRows.length > 0
        ? [...sectionRows].sort((a, b) => a.acc - b.acc || b.attempted - a.attempted)[0]
        : null;

    const trend = keyMetrics.scoreTrend;
    const topStruggleType = strugglingTypes[0];

    return {
      bestSection: bestSection ? `${bestSection.name} (${bestSection.acc}%)` : '—',
      weakestSection: weakSection ? `${weakSection.name} (${weakSection.acc}%)` : '—',
      biggestTrend:
        completedQuizzesArray.length < 2
          ? 'Add more completed quizzes to see a trend.'
          : `Recent score trend: ${trend} (last three vs earlier).`,
      reviewQuestionType: topStruggleType
        ? `${topStruggleType.type} (${topStruggleType.incorrectPercentage}% missed)`
        : '—',
    };
  })();

  const domainPerformanceTable = Object.entries(domainStats)
    .filter(([, s]) => (s.attempted || 0) > 0)
    .map(([domain, stats]) => {
      const acc =
        stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
      const section = MATH_DOMAIN_SET.has(domain)
        ? 'Math'
        : RW_DOMAIN_SET.has(domain)
          ? 'Reading & Writing'
          : '—';
      return { domain, section, attempted: stats.attempted, correct: stats.correct, accuracy: acc };
    })
    .sort(
      (a, b) => a.accuracy - b.accuracy || (b.attempted || 0) - (a.attempted || 0),
    );

  const questionTypeTableMath = questionTypeTableFromStats(questionTypeStats, 'math');
  const questionTypeTableRW = questionTypeTableFromStats(questionTypeStats, 'rw');

  const completedSorted = completedQuizzesArray
    .filter(quizIsCompletedRecord)
    .slice()
    .sort((a, b) => completionTs(a) - completionTs(b));

  const studyDayKeys = completedSorted.map((q) => {
    const d = new Date(completionTs(q));
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  });
  const activeStudyDays = new Set(studyDayKeys).size;

  const quizScores = completedSorted.map((q) => q.score || 0);
  const bestQuizScore = quizScores.length ? Math.max(...quizScores) : null;

  const latestCompletedQuiz = completedSorted.length
    ? (() => {
        const q = completedSorted[completedSorted.length - 1];
        return {
          quiz: q.quizNumber ?? null,
          score: q.score ?? 0,
          date: new Date(completionTs(q)).toLocaleDateString(),
        };
      })()
    : null;

  const firstQuizDate = completedSorted.length
    ? new Date(completionTs(completedSorted[0])).toLocaleDateString()
    : null;
  const latestQuizDate = latestCompletedQuiz?.date || null;

  const weakestDomainRow = domainPerformanceTable[0] || null;
  const qtForStrength = questionTypeTableFromStats(questionTypeStats, null);
  const strongestQuestionTypeRow = [...qtForStrength]
    .filter((r) => r.attempted >= 2)
    .sort((a, b) => b.accuracy - a.accuracy || b.attempted - a.attempted)[0];

  let scoreHalfComparison = null;
  if (completedSorted.length >= 4) {
    const mid = Math.floor(completedSorted.length / 2);
    const firstAvg = Math.round(
      completedSorted.slice(0, mid).reduce((s, q) => s + (q.score || 0), 0) / mid,
    );
    const rest = completedSorted.length - mid;
    const secondAvg = Math.round(
      completedSorted.slice(mid).reduce((s, q) => s + (q.score || 0), 0) / rest,
    );
    const delta = secondAvg - firstAvg;
    scoreHalfComparison = {
      firstAvg,
      secondAvg,
      delta,
      label:
        delta > 0
          ? `Later completed quizzes average ${secondAvg}% vs ${firstAvg}% earlier (+${delta} pts).`
          : delta < 0
            ? `Earlier quizzes averaged ${firstAvg}% vs ${secondAvg}% in more recent completes (${delta < 0 ? '−' : ''}${Math.abs(delta)} pts).`
            : `Early and recent completed quizzes both average about ${firstAvg}%.`,
    };
  }

  const reportInsights = {
    mostMissedDomain: weakestDomainRow
      ? `${weakestDomainRow.domain} (${weakestDomainRow.accuracy}% accuracy)`
      : null,
    strongestQuestionType: strongestQuestionTypeRow
      ? `${strongestQuestionTypeRow.questionType} (${strongestQuestionTypeRow.accuracy}%)`
      : null,
    activeStudyDays,
    latestCompletedQuiz,
    firstQuizDate,
    latestQuizDate,
    bestQuizScore,
    scoreHalfComparison,
  };

  const weeklyBreakdown = [...computeWeeklyBreakdown(
    completedQuizzesArray,
    questionBankByIdMap,
    questionAnswersObjFiltered,
  )].reverse();

  return {
    range: {
      mode: timeRange,
      /** Present only when `mode === 'last7'`; avoids confusing naming with removed custom-range UI. */
      last7WindowDays: timeRange === 'last7' ? 7 : null,
      label: buildRangeLabel(timeRange),
      cutoffTs: rangeCutoffTs,
    },
    summary: {
      gradedAttempts,
      uniqueQuestionsAttempted,
      totalQuizzes,
      completedQuizzes: completedQuizzesArray.length,
      inProgressQuizzes: inProgressQuizzesArray.length,
      averageScore,
      totalStudyTimeMinutes: totalStudyTime,
      overallAccuracyPct,
      libraryQuestionCount,
      hiddenLibraryCount,
    },
    sectionStats,
    domainStats,
    questionTypeStats,
    difficultyStats,
    domainStatsMath,
    domainStatsRW,
    questionTypeStatsMath,
    questionTypeStatsRW,
    strugglingDomains,
    strugglingTypes,
    recentQuizzes,
    weeklyBreakdown,
    keyMetrics,
    executiveHints,
    reportInsights,
    questionTypeTableMath,
    questionTypeTableRW,
    sectionPerformanceTable: sortSectionPerformanceEntries(Object.entries(sectionStats))
      .map(([section, stats]) => {
        const acc =
          stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
        return {
          section,
          attempted: stats.attempted,
          correct: stats.correct,
          accuracy: acc,
        };
      })
      .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted),
    domainPerformanceTable,
    totalStudySeconds: completedQuizzesArray.reduce((sum, quiz) => sum + (quiz.timeSpent || 0), 0),
  };
}

/** Back-compat shape used by existing AnalyticsPage UI state. */
export function snapshotToLegacyAnalytics(snapshot) {
  const s = snapshot.summary;
  return {
    totalQuizzes: s.totalQuizzes,
    completedQuizzes: s.completedQuizzes,
    inProgressQuizzes: s.inProgressQuizzes,
    gradedAttempts: s.gradedAttempts,
    uniqueQuestionsAttempted: s.uniqueQuestionsAttempted ?? s.gradedAttempts ?? 0,
    totalCatalogAttempts: s.totalCatalogAttempts ?? 0,
    libraryQuestionCount: s.libraryQuestionCount,
    hiddenLibraryCount: s.hiddenLibraryCount,
    overallAccuracyPct: s.overallAccuracyPct,
    averageScore: s.averageScore,
    totalStudyTime: s.totalStudyTimeMinutes,
    sectionStats: snapshot.sectionStats,
    domainStats: snapshot.domainStats,
    questionTypeStats: snapshot.questionTypeStats,
    strugglingDomains: snapshot.strugglingDomains,
    strugglingTypes: snapshot.strugglingTypes,
    recentQuizzes: snapshot.recentQuizzes,
    difficultyStats: snapshot.difficultyStats,
    totalDomains: snapshot.keyMetrics.totalDomains,
    totalQuestionTypes: Object.keys(snapshot.questionTypeStats || {}).length,
  };
}

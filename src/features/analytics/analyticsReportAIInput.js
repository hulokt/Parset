// Compact text payload for optional AI report summaries (hashed for cache keys).
import { formatStudyTimeDisplay } from './analyticsSnapshot';
import { performanceStatusLabel } from './analyticsCharts';

function typePriority(row) {
  if ((row.attempted || 0) < 3) return 'Low sample';
  if (row.accuracy < 60) return 'High priority';
  if (row.accuracy < 80) return 'Review';
  return 'Maintain';
}

function parseTrendDelta(trendLabel) {
  if (typeof trendLabel !== 'string') return null;
  const m = trendLabel.match(/([+-]?\d+)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isNaN(n) ? null : n;
}

/**
 * Stable, compact hash for client-side export caching (not cryptographic).
 * @param {string} s
 */
export function hashAnalyticsAiInputString(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h) ^ s.charCodeAt(i);
  }
  return (h >>> 0).toString(36);
}

/**
 * @param {object} snapshot — `buildAnalyticsSnapshot` result
 * @param {{ displayName?: string, name?: string, memberSince?: string }} [studentPublic]
 * @param {string} generatedAtIso
 */
export function buildAnalyticsAIInput(snapshot, studentPublic = {}, generatedAtIso) {
  const s = snapshot.summary || {};
  const km = snapshot.keyMetrics || {};
  const ri = snapshot.reportInsights || {};

  const sections = (snapshot.sectionPerformanceTable || []).map((r) => ({
    name: r.section,
    attempted: r.attempted,
    correct: r.correct,
    accuracy: r.accuracy,
    status: performanceStatusLabel(r.accuracy),
  }));

  const qtMerge = [
    ...(snapshot.questionTypeTableMath || []).map((r) => ({ ...r })),
    ...(snapshot.questionTypeTableRW || []).map((r) => ({ ...r })),
  ];

  const weakestQuestionTypes = [...qtMerge]
    .filter((r) => (r.attempted || 0) > 0)
    .sort((a, b) => a.accuracy - b.accuracy || (b.attempted || 0) - (a.attempted || 0))
    .slice(0, 3)
    .map((r) => ({
      section: r.section,
      type: r.questionType,
      attempted: r.attempted,
      correct: r.correct,
      missed: r.incorrect,
      accuracy: r.accuracy,
      priority: typePriority(r),
    }));

  const strongestQuestionTypes = [...qtMerge]
    .filter((r) => (r.attempted || 0) > 0)
    .sort((a, b) => b.accuracy - a.accuracy || (b.attempted || 0) - (a.attempted || 0))
    .slice(0, 3)
    .map((r) => ({
      section: r.section,
      type: r.questionType,
      attempted: r.attempted,
      correct: r.correct,
      missed: r.incorrect,
      accuracy: r.accuracy,
      priority: typePriority(r),
      lowSample: (r.attempted || 0) < 3,
    }));

  const weakestDomains = (snapshot.domainPerformanceTable || [])
    .slice()
    .sort((a, b) => a.accuracy - b.accuracy || (b.attempted || 0) - (a.attempted || 0))
    .slice(0, 3)
    .map((r) => ({
      section: r.section,
      domain: r.domain,
      attempted: r.attempted,
      correct: r.correct,
      accuracy: r.accuracy,
      status: performanceStatusLabel(r.accuracy),
    }));

  const rq = snapshot.recentQuizzes || [];
  const recentQuizzes = rq.slice(-5).map((q) => ({
    label: `Quiz ${q.quiz}`,
    score: q.score,
    completedAt: q.date,
  }));

  const weeklySummary = (snapshot.weeklyBreakdown || []).slice(0, 4).map((w) => ({
    weekLabel: w.label,
    questionsAttempted: w.questionsAttempted,
    averageScore: w.averageScore,
    studyTimeLabel: formatStudyTimeDisplay(w.studyTimeMinutes),
    completedQuizzes: w.completedQuizzes,
    mostMissedType: w.mostMissedQuestionType?.questionType ?? null,
    bestType: w.bestQuestionType
      ? `${w.bestQuestionType.questionType}${w.bestQuestionType.lowSample ? ' (low sample)' : ''}`
      : null,
  }));

  const displayName = studentPublic.displayName || studentPublic.name || undefined;

  return {
    analyticsScope: 'official_practice_only',
    rangeLabel: snapshot.range?.label ?? '',
    generatedAt: generatedAtIso,
    student: {
      ...(displayName ? { displayName } : {}),
      ...(studentPublic.memberSince ? { memberSince: studentPublic.memberSince } : {}),
    },
    summary: {
      questionsAttempted: s.uniqueQuestionsAttempted ?? s.gradedAttempts ?? 0,
      totalCatalogAttempts: s.totalCatalogAttempts ?? 0,
      quizSessions: s.totalQuizzes ?? 0,
      completedQuizzes: s.completedQuizzes ?? 0,
      averageScore: s.averageScore ?? 0,
      studyTimeLabel: formatStudyTimeDisplay(s.totalStudyTimeMinutes),
      activePracticeDays: ri.activeStudyDays ?? 0,
      bestQuizScore: ri.bestQuizScore ?? null,
      scoreTrendLabel: km.scoreTrend ?? '0%',
      scoreTrendDeltaPercent: parseTrendDelta(km.scoreTrend),
      overallAccuracyPct: km.overallAccuracyPct ?? s.overallAccuracyPct ?? 0,
    },
    sections,
    weakestQuestionTypes,
    strongestQuestionTypes,
    weakestDomains,
    recentQuizzes,
    weeklySummary,
    hints: {
      bestSection: snapshot.executiveHints?.bestSection ?? null,
      weakestSection: snapshot.executiveHints?.weakestSection ?? null,
      reviewQuestionType: snapshot.executiveHints?.reviewQuestionType ?? null,
      earlyVsRecent: ri.scoreHalfComparison?.label ?? null,
    },
  };
}

/** Hash for export caching: omit `generatedAt` so the same range + stats reuse analysis. */
export function hashAnalyticsAiInput(input) {
  if (!input || typeof input !== 'object') return '0';
  const { generatedAt: _g, ...rest } = input;
  return hashAnalyticsAiInputString(JSON.stringify(rest));
}

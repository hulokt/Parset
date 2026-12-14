// Shared analytics pipeline for dashboard UI and PDF export.
import { useMemo } from 'react';
import { buildAnalyticsSnapshot, snapshotToLegacyAnalytics } from './analyticsSnapshot';

const EMPTY_ARR = [];

/**
 * Shared analytics pipeline: one snapshot for the dashboard and PDF export.
 * @param {object} p
 * @param {unknown[]} p.questions
 * @param {Record<string, unknown>} p.questionAnswers
 * @param {unknown[]} p.completedQuizzes
 * @param {unknown[]} p.inProgressQuizzes
 * @param {'all'|'last7'} p.timeRange
 */
export function useAnalyticsDashboard({
  questions,
  questionAnswers,
  completedQuizzes,
  inProgressQuizzes,
  timeRange,
}) {
  const questionsSafe = Array.isArray(questions) ? questions : EMPTY_ARR;
  const allCompleted = Array.isArray(completedQuizzes) ? completedQuizzes : EMPTY_ARR;
  const allInProgress = Array.isArray(inProgressQuizzes) ? inProgressQuizzes : EMPTY_ARR;
  const questionAnswersObj =
    questionAnswers && typeof questionAnswers === 'object' ? questionAnswers : {};

  const answerRowCount = useMemo(
    () =>
      Object.values(questionAnswersObj).reduce(
        (sum, answers) => sum + (Array.isArray(answers) ? answers.length : 0),
        0,
      ),
    [questionAnswersObj],
  );

  const completedFingerprint = useMemo(
    () => allCompleted.map((q) => `${q.id}-${q.score}-${q.endTime}`).join(','),
    [allCompleted],
  );

  const questionsFingerprint = useMemo(
    () =>
      questionsSafe
        .map((q) => `${q.id}-${q.lastUpdated || q.date || ''}-${q.hidden ? 1 : 0}`)
        .join('|'),
    [questionsSafe],
  );

  const snapshot = useMemo(
    () =>
      buildAnalyticsSnapshot({
        questions: questionsSafe,
        questionAnswers: questionAnswersObj,
        completedQuizzes: allCompleted,
        inProgressQuizzes: allInProgress,
        timeRange,
      }),
    [
      questionsSafe,
      questionsFingerprint,
      questionAnswersObj,
      allCompleted,
      allInProgress,
      timeRange,
      allCompleted.length,
      allInProgress.length,
      Object.keys(questionAnswersObj).length,
      answerRowCount,
      completedFingerprint,
    ],
  );

  const analytics = useMemo(() => snapshotToLegacyAnalytics(snapshot), [snapshot]);

  return { snapshot, analytics };
}

/** Alias for integrations that expect `useAnalyticsData`. */
export const useAnalyticsData = useAnalyticsDashboard;

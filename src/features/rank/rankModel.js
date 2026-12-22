// Levels, titles and milestones for the rank page. A level is every 100 points.
import { POINTS_CONFIG } from '../../lib/userPoints';

export const TIERS = [
  { title: 'Rookie', level: 1 }, { title: 'Beginner', level: 5 }, { title: 'Intermediate', level: 10 }, { title: 'Advanced', level: 20 },
  { title: 'Expert', level: 30 }, { title: 'Master', level: 40 }, { title: 'Legend', level: 50 },
];

export function rankOf(points) {
  const total = Math.max(0, Math.floor(Number(points) || 0)), level = Math.floor(total / 100) + 1;
  const at = TIERS.findLastIndex(tier => level >= tier.level), next = TIERS[at + 1] ?? null;
  return { points: total, level, into: total % 100, toNext: 100 - total % 100, tier: TIERS[at], tierIndex: at, nextTier: next, levelsToTier: next ? next.level - level : 0 };
}

export const EARNING = [
  ['Finish a quiz', POINTS_CONFIG.COMPLETE_QUIZ], ['Score 90% or more', POINTS_CONFIG.HIGH_SCORE_BONUS],
  ['Log a mistake', POINTS_CONFIG.ADD_QUESTION], ['Edit a logged question', POINTS_CONFIG.EDIT_QUESTION],
];

/** The next goal in each kind of milestone, and how many are already reached. */
export function milestones({ questions = 0, quizzes = 0, streak = 0, recovered = 0, perfect = 0 }) {
  return [
    ['Questions answered', questions, [50, 100, 250, 500, 1000, 2500, 5000]], ['Quizzes finished', quizzes, [1, 10, 25, 50, 100, 250]], ['Longest streak', streak, [3, 7, 14, 30, 60, 100]],
    ['Mistakes corrected', recovered, [5, 25, 50, 100, 250]], ['Perfect scores', perfect, [1, 5, 10, 25, 50]],
  ].map(([name, value, goals]) => {
    const reached = goals.filter(goal => value >= goal).length, goal = goals[reached] ?? goals.at(-1), from = goals[reached - 1] ?? 0;
    return { name, value, goals, reached, goal, done: reached === goals.length, progress: reached === goals.length ? 100 : Math.max(0, Math.round(100 * (value - from) / (goal - from))) };
  });
}

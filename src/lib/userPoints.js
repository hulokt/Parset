/**
 * userPoints.js
 *
 * Calculates user stats and persists them in the relational user_stats table.
 * Question, quiz, and activity counts come from relational tables.
 *
 * Refactor notes:
 *   • getLeaderboard has been removed. It called supabase.auth.admin.listUsers()
 *     which requires the service role. The anon key (used in all frontend calls)
 *     cannot access that API — the call always failed silently. If a leaderboard
 *     is needed in the future it must be implemented as an edge function using
 *     the service role client, not called from the browser.
 *   • getUserRank now returns a value derived from getUserStats only.
 *   • All other behaviour is unchanged.
 */

import { supabase } from './supabaseClient';
import { clearUserStatsCache, loadUserStatsForRank } from './userStatsLoader';
// ─── Points configuration ──────────────────────────────────────────────────

// Points for logging mistakes (ADD_QUESTION) are intentional gamification for Mistake Log use;
// they do not imply catalog practice progress and are separate from catalog analytics.
export const POINTS_CONFIG = {
  ADD_QUESTION: 10,
  EDIT_QUESTION: 5,
  DELETE_QUESTION: -2,
  COMPLETE_QUIZ: 25,
  HIGH_SCORE_BONUS: 15,
  DAILY_LOGIN: 2,
  EDIT_ANSWER: 3,
  FIRST_QUIZ: 25,
  STREAK_BONUS: 5,
};

// ─── Local counter keys ─

const EDIT_COUNTER_KEY = 'satlog_edit_counter';
const HIGH_SCORE_COUNTER_KEY = 'satlog_high_score_counter';

function fallbackStats(userName) {
  const name = userName || 'SAT User';
  return {
    name,
    avatar: (name?.charAt(0) || 'U').toUpperCase(),
    points: 0,
    rank: 1,
    rank_position: 1,
    questions_added: 0,
    quizzes_completed: 0,
    edits: 0,
    high_scores: 0,
    daily_logins: 0,
    streak_days: 0,
    last_login: null,
    progressToNext: 0,
    nextRankPoints: 100,
  };
}

export const getEditCounter = () => {
  try { return parseInt(localStorage.getItem(EDIT_COUNTER_KEY) || '0', 10); } catch { return 0; }
};

export const incrementEditCounter = () => {
  try {
    const n = getEditCounter() + 1;
    localStorage.setItem(EDIT_COUNTER_KEY, n.toString());
    return n;
  } catch { return 0; }
};

export const getHighScoreCounter = () => {
  try { return parseInt(localStorage.getItem(HIGH_SCORE_COUNTER_KEY) || '0', 10); } catch { return 0; }
};

export const incrementHighScoreCounter = () => {
  try {
    const n = getHighScoreCounter() + 1;
    localStorage.setItem(HIGH_SCORE_COUNTER_KEY, n.toString());
    return n;
  } catch { return 0; }
};

export const resetCounters = () => {
  try {
    localStorage.removeItem(EDIT_COUNTER_KEY);
    localStorage.removeItem(HIGH_SCORE_COUNTER_KEY);
  } catch { /* ignore */ }
};

// ─── getUserStats (Profile / My Rank) ───────────────────────────────────────

/** Read-only stats for display — one SELECT, no upsert, no user_questions/quizzes scans. */
export async function getUserStats(userId, options = {}) {
  if (!userId) return null;

  try {
    const userName =
      options.userName ||
      options.email?.split('@')?.[0] ||
      'SAT User';
    const stats = await loadUserStatsForRank(userId, {
      userName,
      email: options.email,
      force: Boolean(options.force),
    });
    if (stats) return stats;
    return fallbackStats(userName);
  } catch {
    return fallbackStats(options.userName || options.email?.split('@')?.[0] || 'SAT User');
  }
}

export function invalidateUserStatsCache(userId) {
  if (!userId) return;
  clearUserStatsCache(userId);
}

// ─── Points actions ────────────────────────────────────────────────────────

export async function awardPoints(userId, actionType, additionalData = {}) {
  if (!userId) return { success: false, pointsAwarded: 0 };

  try {
    const { data: existing, error } = await supabase
      .from('user_stats')
      .select('user_id, points, edits, high_scores')
      .eq('user_id', userId)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') {
      return { success: false, pointsAwarded: 0 };
    }

    const basePoints = POINTS_CONFIG[actionType] || 0;
    let isHighScoreAction = false;

    let points = existing?.points ?? 0;
    let edits = existing?.edits ?? 0;
    let highScores = existing?.high_scores ?? 0;

    if (actionType === 'EDIT_QUESTION' || actionType === 'EDIT_ANSWER') {
      edits += 1;
    }

    if (actionType === 'COMPLETE_QUIZ' && typeof additionalData.score === 'number' && additionalData.score >= 90) {
      highScores += 1;
      isHighScoreAction = true;
    }

    if (actionType === 'HIGH_SCORE') {
      highScores += 1;
      isHighScoreAction = true;
    }

    const pointsAwarded = isHighScoreAction
      ? basePoints + POINTS_CONFIG.HIGH_SCORE_BONUS
      : basePoints;

    points += pointsAwarded;

    const patch = {
      user_id: userId,
      points,
      edits,
      high_scores: highScores,
    };

    await supabase
      .from('user_stats')
      .upsert(patch, { onConflict: 'user_id' });

    // Keep Profile/Rank freshness: userStatsSessionCache is session-scoped.
    // Invalidate only after DB update succeeds.
    invalidateUserStatsCache(userId)

    return {
      success: true,
      pointsAwarded,
      actionType: isHighScoreAction ? 'HIGH_SCORE' : actionType,
    };
  } catch {
    return { success: false, pointsAwarded: 0 };
  }
}

export function handleQuizEdit() {
  // Legacy hook kept for compatibility – points are now driven by awardPoints().
  return getEditCounter();
}

export function handleHighScore() {
  // Legacy hook kept for compatibility – points are now driven by awardPoints().
  return getHighScoreCounter();
}

/**
 * getUserRank
 * Returns the user's rank position derived from their point total.
 * A full leaderboard requires a server-side edge function and cannot
 * be implemented with the anon key.
 */
export async function getUserRank(userId) {
  try {
    const stats = await getUserStats(userId);
    return stats?.rank || 1;
  } catch {
    return 1;
  }
}

/**
 * syncExistingUserData
 * Returns calculated stats — kept for API compatibility.
 */
export async function syncExistingUserData(userId) {
  const stats = await getUserStats(userId);
  if (stats) {
    return {
      success: true,
      syncedData: {
        questionsCount: stats.questions_added,
        quizzesCompleted: stats.quizzes_completed,
        editsCount: stats.edits,
        highScoresCount: stats.high_scores,
        totalPoints: stats.points,
        message: 'Real-time stats calculated from live data.',
      },
    };
  }
  return { success: false, error: 'Could not calculate stats from user data' };
}

/**
 * getLeaderboard — REMOVED
 *
 * This function previously called supabase.auth.admin.listUsers() which
 * requires the service role. Since the frontend only has the anon key,
 * it always failed. To implement a real leaderboard, create a Supabase
 * Edge Function that uses SUPABASE_SERVICE_ROLE_KEY, computes the
 * leaderboard server-side, and returns a safe public summary.
 *
 * Placeholder kept so callers receive an empty array rather than a crash.
 */
export async function getLeaderboard(_limit = 10) {
  return [];
}

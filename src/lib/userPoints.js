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
import { fetchRelationalStats } from './dataAccess/statsRepository';
const USER_STATS_COLUMNS =
  'user_id,points,rank,questions_added,quizzes_completed,edits,high_scores,daily_logins,streak_days,last_login,created_at';

// ─── Points configuration ──────────────────────────────────────────────────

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

// Session-scoped cache to avoid refetch/upsert loops on route switching.
const userStatsSessionCache = new Map();

function cacheKeyForUser(userId) {
  return String(userId || '');
}

function todayKeyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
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

function calculateLoginStats(allUserData) {
  const loginDates = new Set();
  allUserData.forEach(item => {
    if (item.created_at) loginDates.add(new Date(item.created_at).toDateString());
    if (item.updated_at && item.updated_at !== item.created_at) {
      loginDates.add(new Date(item.updated_at).toDateString());
    }
  });

  const sortedDates = Array.from(loginDates)
    .map(d => new Date(d))
    .sort((a, b) => b - a);

  let streakDays = 0;
  let cursor = new Date(new Date().toDateString());
  for (const loginDate of sortedDates) {
    if (loginDate.toDateString() === cursor.toDateString()) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    dailyLogins: loginDates.size,
    streakDays,
    lastLogin: sortedDates.length > 0 ? sortedDates[0].toISOString() : null,
  };
}

// ─── user_stats initialization and sync ─────────────────────────────────────

async function ensureUserStatsRow(userId, quizzesCompleted, metaRows, tableQuestionsCount) {
  const { data: existing, error } = await supabase
    .from('user_stats')
    .select(USER_STATS_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();

  // PGRST116 = no rows found
  if (!error && existing) {
    return existing;
  }
  if (error && error.code !== 'PGRST116') {
    return null;
  }

  // Derive initial stats for users without a user_stats row
  const questionsCount = tableQuestionsCount;
  const loginData = calculateLoginStats(metaRows || []);
  const editsCount = getEditCounter();
  const highScoresCount = getHighScoreCounter();

  const totalPoints =
    questionsCount * POINTS_CONFIG.ADD_QUESTION +
    quizzesCompleted * POINTS_CONFIG.COMPLETE_QUIZ +
    editsCount * POINTS_CONFIG.EDIT_QUESTION +
    highScoresCount * POINTS_CONFIG.HIGH_SCORE_BONUS +
    loginData.dailyLogins * POINTS_CONFIG.DAILY_LOGIN +
    Math.floor(loginData.streakDays / 3) * POINTS_CONFIG.STREAK_BONUS;

  const rank = Math.floor(totalPoints / 100) + 1;

  const payload = {
    user_id: userId,
    points: totalPoints,
    rank,
    questions_added: questionsCount,
    quizzes_completed: quizzesCompleted,
    edits: editsCount,
    high_scores: highScoresCount,
    daily_logins: loginData.dailyLogins,
    streak_days: loginData.streakDays,
    last_login: loginData.lastLogin,
  };

  const { data: inserted, error: insertError } = await supabase
    .from('user_stats')
    .upsert(payload, { onConflict: 'user_id' })
    .select(USER_STATS_COLUMNS)
    .maybeSingle();

  if (!insertError) {
    // Legacy counters have been captured; clear localStorage
    resetCounters();
  }

  return inserted || payload;
}

// ─── getUserStats (Profile) ────────────────────────────────────────────────

export async function getUserStats(userId, options = {}) {
  if (!userId) return null;

  try {
    const key = cacheKeyForUser(userId);
    const cached = userStatsSessionCache.get(key);
    if (cached && cached.value) return cached.value;

    const relational = await fetchRelationalStats(userId);
    if (relational && !relational.error) {
        let statsRow = await ensureUserStatsRow(
          userId,
          relational.quizzesCompleted || 0,
          relational.metaRows || [],
          relational.questionsCount || 0
        );
        if (!statsRow) return null;
        const loginData = calculateLoginStats(relational.metaRows || []);
        const patch = {};
        if ((statsRow.questions_added ?? 0) !== relational.questionsCount) {
          patch.questions_added = relational.questionsCount;
        }
        if ((statsRow.quizzes_completed ?? 0) !== relational.quizzesCompleted) {
          patch.quizzes_completed = relational.quizzesCompleted;
        }
        if (
          (statsRow.daily_logins ?? 0) !== loginData.dailyLogins ||
          (statsRow.streak_days ?? 0) !== loginData.streakDays ||
          (statsRow.last_login ?? null) !== loginData.lastLogin
        ) {
          patch.daily_logins = loginData.dailyLogins;
          patch.streak_days = loginData.streakDays;
          patch.last_login = loginData.lastLogin;
        }
        // Avoid upserting user_stats repeatedly on simple navigation.
        // We allow at most one "sync" upsert per local day unless explicitly forced.
        const forceSync = Boolean(options.forceSync);
        const shouldSyncToday = (cached && cached.lastSyncDay === todayKeyLocal()) ? false : true;
        if (Object.keys(patch).length > 0 && (forceSync || shouldSyncToday)) {
          const { data: updated } = await supabase
            .from('user_stats')
            .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
            .select(USER_STATS_COLUMNS)
            .maybeSingle();
          if (updated) statsRow = updated;
        }
        const userName =
          options.userName ||
          options.email?.split('@')?.[0] ||
          'SAT User';
        const points = statsRow.points ?? 0;
        const rankFromPoints = Math.floor(points / 100) + 1;
        const result = {
          name: userName,
          avatar: (userName?.charAt(0) || 'U').toUpperCase(),
          points,
          rank: statsRow.rank ?? rankFromPoints,
          rank_position: statsRow.rank ?? rankFromPoints,
          questions_added: relational.questionsCount || 0,
          quizzes_completed: statsRow.quizzes_completed ?? relational.quizzesCompleted,
          edits: statsRow.edits ?? 0,
          high_scores: statsRow.high_scores ?? 0,
          daily_logins: statsRow.daily_logins ?? loginData.dailyLogins,
          streak_days: statsRow.streak_days ?? loginData.streakDays,
          last_login: statsRow.last_login ?? loginData.lastLogin,
          progressToNext: points % 100,
          nextRankPoints: Math.floor(points / 100 + 1) * 100,
        };
        userStatsSessionCache.set(key, {
          value: result,
          lastSyncDay: todayKeyLocal(),
        });
        return result;
    }
    return null;
  } catch {
    return null;
  }
}

export function invalidateUserStatsCache(userId) {
  if (!userId) return;
  userStatsSessionCache.delete(cacheKeyForUser(userId));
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
  console.warn(
    '[userPoints] getLeaderboard is not available from the browser. ' +
    'Implement as an Edge Function using the service role.'
  );
  return [];
}

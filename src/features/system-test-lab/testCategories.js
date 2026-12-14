/**
 * System Test Lab - Category Definitions
 */

export const CATEGORIES = {
  AUTH: 'auth',
  QUESTION_BANK: 'question_bank',
  LOG_MISTAKES: 'log_mistakes',
  QUIZ: 'quiz',
  QUIZ_HISTORY: 'quiz_history',
  ANALYTICS: 'analytics',
  CALENDAR: 'calendar',
  MY_RANK: 'my_rank',
  ACCOUNT: 'account',
  ADMIN: 'admin',
  SUPABASE: 'supabase',
  UI_SYSTEM: 'ui_system',
  SCHEMA: 'schema',
  CROSS_FEATURE: 'cross_feature',
};

export const CATEGORY_META = {
  [CATEGORIES.AUTH]: { name: 'Authentication & Session', order: 1 },
  [CATEGORIES.QUESTION_BANK]: { name: 'Question Bank', order: 2 },
  [CATEGORIES.LOG_MISTAKES]: { name: 'Log Mistakes / Wrong Log', order: 3 },
  [CATEGORIES.QUIZ]: { name: 'Quiz Creation & Session', order: 4 },
  [CATEGORIES.QUIZ_HISTORY]: { name: 'Quiz History & Review', order: 5 },
  [CATEGORIES.ANALYTICS]: { name: 'Analytics', order: 6 },
  [CATEGORIES.CALENDAR]: { name: 'Calendar', order: 7 },
  [CATEGORIES.MY_RANK]: { name: 'My Rank & Stats', order: 8 },
  [CATEGORIES.ACCOUNT]: { name: 'Account', order: 9 },
  [CATEGORIES.ADMIN]: { name: 'Admin Features', order: 10 },
  [CATEGORIES.SUPABASE]: { name: 'Supabase Integration', order: 11 },
  [CATEGORIES.UI_SYSTEM]: { name: 'UI & System Integrity', order: 12 },
  [CATEGORIES.SCHEMA]: { name: 'Schema Integrity', order: 13 },
  [CATEGORIES.CROSS_FEATURE]: { name: 'Cross-Feature Consistency', order: 14 },
};

export const TEST_TYPES = {
  SMOKE: 'smoke',
  READ: 'read',
  WRITE: 'write',
  MUTATION: 'mutation',
  DELETE: 'delete',
  UI: 'ui',
  INTEGRATION: 'integration',
  SCHEMA: 'schema',
};

/** Honest assertion levels - no fake labels */
export const ASSERTION_LEVEL = {
  STRICT_INTEGRATION: 'strict_integration',  // verified real behavior, not just existence
  MEDIUM: 'medium',                           // checked meaningful condition, not full flow
  SHALLOW: 'shallow',                         // mostly shape or existence check
  LOCAL_ONLY: 'local_only',                   // no real Supabase call
};

/**
 * Strictness levels for the test run profile.
 * A test tagged with level 'easy' runs at ALL strictness levels.
 * A test tagged 'very_strict' runs ONLY when strictness == 'very_strict'.
 * Order: easy < medium < strict < very_strict
 */
export const LEVELS = {
  EASY: 'easy',
  MEDIUM: 'medium',
  STRICT: 'strict',
  VERY_STRICT: 'very_strict',
};

export const LEVEL_RANK = {
  easy: 0,
  medium: 1,
  strict: 2,
  very_strict: 3,
};

export const LEVEL_META = {
  easy: {
    label: 'Easy',
    description: 'Fast smoke coverage for all feature areas. Verifies basic reachability and happy paths.',
    color: 'emerald',
  },
  medium: {
    label: 'Medium',
    description: 'Full happy-path verification. CRUD roundtrips, field validation, cleanup proof.',
    color: 'blue',
  },
  strict: {
    label: 'Strict',
    description: 'Regression coverage. Happy + negative paths, permission checks, before/after state.',
    color: 'amber',
  },
  very_strict: {
    label: 'Very Strict',
    description: 'Maximum verification. Schema parity, idempotency, cross-feature, side-effect validation.',
    color: 'red',
  },
};

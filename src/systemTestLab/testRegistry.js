/**
 * System Test Lab - Test Registry
 *
 * Aggregates all feature test files and applies the strictness level filter.
 * Tests tagged with level 'easy' run at all levels.
 * Tests tagged 'medium' run at medium, strict, very_strict.
 * Tests tagged 'strict' run at strict, very_strict.
 * Tests tagged 'very_strict' run only at very_strict.
 */
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS, LEVEL_RANK } from './testCategories';
import { generateTestRunId } from './testUtils';

// Feature test imports
import { buildAuthTests } from './featureTests/auth.tests';
import { buildUserQuestionsTests } from './featureTests/userQuestions.tests';
import { buildCatalogQuestionsTests } from './featureTests/catalogQuestions.tests';
import { buildQuizFlowTests } from './featureTests/quizFlows.tests';
import { buildCalendarFlowTests } from './featureTests/calendarFlows.tests';
import { buildAnalyticsTests } from './featureTests/analytics.tests';
import { buildBackupSystemTests } from './featureTests/backupSystem.tests';
import { buildAccountFlowTests } from './featureTests/accountFlows.tests';
import { buildAdminFeatureTests } from './featureTests/adminFeatures.tests';
import { buildSchemaIntegrityTests } from './featureTests/schemaIntegrity.tests';
import { buildCrossFeatureTests } from './featureTests/crossFeature.tests';
import { buildLogMistakesAndRankTests } from './featureTests/logMistakesAndRank.tests';
// New test suites added in coverage pass (2026-03)
import { buildNewsletterTests } from './featureTests/newsletter.tests';
import { buildSecurityTests } from './featureTests/security.tests';
import { buildUserDataPathsTests } from './featureTests/userDataPaths.tests';

export { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS };

/**
 * Normalize a raw test definition into the standard form.
 * Adds defaults, computes convenience booleans.
 */
function normalizeTest(rawTest) {
  const level = rawTest.level || LEVELS.EASY;
  const assertionLevel = rawTest.assertionLevel || ASSERTION_LEVEL.SHALLOW;
  return {
    // Identity
    id: rawTest.id,
    name: rawTest.name,
    category: rawTest.category || CATEGORIES.SUPABASE,
    featureId: rawTest.featureId || null,
    description: rawTest.description || '',
    tags: rawTest.tags || [],
    // Classification
    type: rawTest.type || TEST_TYPES.READ,
    level,
    assertionLevel,
    isLocalOnly: rawTest.isLocalOnly || false,
    // Helpers for display
    hasWeakAssertion: assertionLevel === ASSERTION_LEVEL.SHALLOW || assertionLevel === ASSERTION_LEVEL.LOCAL_ONLY,
    // What this test verifies / known gaps
    verifies: rawTest.verifies || [],
    doesNotVerify: rawTest.doesNotVerify || [],
    // Write/cleanup
    requiresCleanup: typeof rawTest.cleanup === 'function',
    // Execution
    execution: rawTest.execution,
    cleanup: rawTest.cleanup || null,
  };
}

/**
 * Build the full test registry.
 * @param {string} userId - Current auth user id
 * @param {string} strictnessLevel - One of: 'easy', 'medium', 'strict', 'very_strict'
 * @returns {{ tests: Array, runId: string, totalBeforeFilter: number }}
 */
export function buildTestRegistry(userId, strictnessLevel = LEVELS.EASY) {
  const runId = generateTestRunId();

  const allRaw = [
    ...buildAuthTests(userId),
    ...buildUserQuestionsTests(userId, runId),
    ...buildCatalogQuestionsTests(userId, runId),
    ...buildQuizFlowTests(userId, runId),
    ...buildCalendarFlowTests(userId, runId),
    ...buildAnalyticsTests(userId),
    ...buildBackupSystemTests(userId),
    ...buildAccountFlowTests(userId, runId),
    ...buildAdminFeatureTests(userId, runId),
    ...buildSchemaIntegrityTests(userId, runId),
    ...buildCrossFeatureTests(userId, runId),
    ...buildLogMistakesAndRankTests(userId),
    // New suites (2026-03 coverage pass)
    ...buildNewsletterTests(userId, runId),
    ...buildSecurityTests(userId, runId),
    ...buildUserDataPathsTests(userId, runId),
  ];

  const totalBeforeFilter = allRaw.length;
  const selectedLevelRank = LEVEL_RANK[strictnessLevel] ?? 0;

  // Filter: keep tests whose level rank <= selected level rank
  const filtered = allRaw.filter((t) => {
    const testLevelRank = LEVEL_RANK[t.level ?? LEVELS.EASY] ?? 0;
    return testLevelRank <= selectedLevelRank;
  });

  const tests = filtered.map(normalizeTest);

  // Deduplicate by id (safeguard)
  const seen = new Set();
  const unique = tests.filter((t) => {
    if (seen.has(t.id)) {
      console.warn(`[TestRegistry] Duplicate test id: ${t.id}`);
      return false;
    }
    seen.add(t.id);
    return true;
  });

  return { tests: unique, runId, totalBeforeFilter };
}

/**
 * Get all test ids that would run at a given strictness level.
 */
export function getTestIdsForLevel(userId, level) {
  const { tests } = buildTestRegistry(userId, level);
  return tests.map((t) => t.id);
}

/**
 * Get the test count breakdown by level tag across all registered tests.
 */
export function getTestCountByLevel(userId) {
  const all = buildTestRegistry(userId, LEVELS.VERY_STRICT).tests;
  return {
    easy: all.filter((t) => t.level === LEVELS.EASY).length,
    medium: all.filter((t) => t.level === LEVELS.MEDIUM).length,
    strict: all.filter((t) => t.level === LEVELS.STRICT).length,
    very_strict: all.filter((t) => t.level === LEVELS.VERY_STRICT).length,
    total: all.length,
  };
}

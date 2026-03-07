/**
 * System Test Lab - Test Utilities
 * Helper functions for test execution, isolation, and cleanup.
 */

/** Unique prefix for all test-created records */
export const TEST_PREFIX = '__test_lab_';

/** Generate a unique test run ID */
export function generateTestRunId() {
  return `${TEST_PREFIX}${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Generate test data_type for user_data (e.g. __test_lab_1234567_abc) */
export function testDataType(runId) {
  return `${runId}_user_data`;
}

/** Generate test question id */
export function testQuestionId(runId, suffix = '') {
  return `${runId}_q${suffix || Math.floor(Math.random() * 10000)}`;
}

/** Check if a record is test-created (by id or data_type) */
export function isTestRecord(idOrType) {
  return typeof idOrType === 'string' && idOrType.startsWith(TEST_PREFIX);
}

/** Format duration in ms to readable string */
export function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

/** Log entry shape for each test */
export function createLogEntry(level, message, data = null) {
  return {
    level, // 'info' | 'warn' | 'error' | 'success'
    message,
    data,
    timestamp: new Date().toISOString(),
  };
}

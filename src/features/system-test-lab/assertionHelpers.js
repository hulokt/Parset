/**
 * System Test Lab - Assertion Helpers
 * Reusable, honest assertion patterns. Every helper either throws (fail) or returns cleanly (pass).
 */

/** Assert a Supabase result has no error. Throws with the exact error message. */
export function assertNoError(error, context = '') {
  if (error) {
    const prefix = context ? `[${context}] ` : '';
    throw new Error(`${prefix}Supabase error: ${error.message}${error.code ? ` (${error.code})` : ''}`);
  }
}

/** Assert data is a non-null array. */
export function assertIsArray(data, label = 'data') {
  if (!Array.isArray(data)) {
    throw new Error(`Expected ${label} to be an array, got: ${JSON.stringify(data)}`);
  }
}

/** Assert array has at least `min` items. */
export function assertArrayMinLength(arr, min, label = 'array') {
  assertIsArray(arr, label);
  if (arr.length < min) {
    throw new Error(`Expected ${label} to have at least ${min} item(s), got ${arr.length}`);
  }
}

/** Assert a value is not null/undefined. */
export function assertExists(value, label = 'value') {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${label} to exist, got ${value}`);
  }
}

/** Assert two values are strictly equal. */
export function assertEqual(actual, expected, label = 'value') {
  if (actual !== expected) {
    throw new Error(`Expected ${label} to equal ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

/** Assert an object has all required keys (not undefined). */
export function assertHasFields(obj, fields, context = 'object') {
  if (!obj || typeof obj !== 'object') {
    throw new Error(`Expected ${context} to be an object, got: ${JSON.stringify(obj)}`);
  }
  const missing = fields.filter((f) => obj[f] === undefined);
  if (missing.length > 0) {
    throw new Error(`${context} missing fields: ${missing.join(', ')}`);
  }
}

/** Assert a write operation returned the expected row (roundtrip verification). */
export function assertRoundtrip(written, read, fields, context = 'roundtrip') {
  assertExists(read, `${context} read-back`);
  for (const field of fields) {
    if (JSON.stringify(written[field]) !== JSON.stringify(read[field])) {
      throw new Error(
        `${context} field '${field}' mismatch: wrote ${JSON.stringify(written[field])}, read back ${JSON.stringify(read[field])}`
      );
    }
  }
}

/** Assert a row that was deleted is actually gone (null/undefined from re-query). */
export function assertDeleted(readResult, label = 'row') {
  if (readResult !== null && readResult !== undefined && readResult !== false) {
    throw new Error(
      `Expected ${label} to be deleted but found: ${JSON.stringify(readResult)}`
    );
  }
}

/** Assert an array does NOT contain an item with a given field=value. */
export function assertNotInArray(arr, field, value, label = 'array') {
  assertIsArray(arr, label);
  const found = arr.find((item) => item[field] === value);
  if (found) {
    throw new Error(
      `Expected ${label} to NOT contain item where ${field}=${JSON.stringify(value)}, but found one`
    );
  }
}

/** Assert an array contains at least one item with a given field=value. */
export function assertInArray(arr, field, value, label = 'array') {
  assertIsArray(arr, label);
  const found = arr.find((item) => item[field] === value);
  if (!found) {
    throw new Error(
      `Expected ${label} to contain item where ${field}=${JSON.stringify(value)}, but none found`
    );
  }
}

/** Assert two arrays have the same length (for before/after comparisons). */
export function assertArrayLengthChanged(before, after, expectedDelta, label = 'array') {
  const delta = after.length - before.length;
  if (delta !== expectedDelta) {
    throw new Error(
      `Expected ${label} length to change by ${expectedDelta}, but changed by ${delta} (before: ${before.length}, after: ${after.length})`
    );
  }
}

/** Assert data is null or an array (both valid JSONB return shapes from RPCs). */
export function assertNullOrArray(data, label = 'data') {
  if (data !== null && !Array.isArray(data)) {
    throw new Error(
      `Expected ${label} to be null or array, got: ${typeof data} (${JSON.stringify(data)?.slice(0, 80)})`
    );
  }
}

/** Assert data is null or an object (for quiz answers RPC return). */
export function assertNullOrObject(data, label = 'data') {
  if (data !== null && (typeof data !== 'object' || Array.isArray(data))) {
    throw new Error(
      `Expected ${label} to be null or object, got: ${typeof data}`
    );
  }
}

/** Assert a value is a number (not NaN). */
export function assertIsNumber(value, label = 'value') {
  if (typeof value !== 'number' || isNaN(value)) {
    throw new Error(`Expected ${label} to be a number, got: ${JSON.stringify(value)}`);
  }
}

/** Assert an error response has a specific error code. */
export function assertErrorCode(error, expectedCode, context = '') {
  if (!error) {
    throw new Error(`${context ? `[${context}] ` : ''}Expected an error but got none`);
  }
  if (error.code !== expectedCode) {
    throw new Error(
      `${context ? `[${context}] ` : ''}Expected error code ${expectedCode}, got: ${error.code} (${error.message})`
    );
  }
}

/** Assert that after upsert, only one row with that key exists. */
export function assertSingleRow(data, label = 'upsert result') {
  assertIsArray(data, label);
  if (data.length !== 1) {
    throw new Error(`Expected exactly 1 row for ${label}, got ${data.length}`);
  }
}

/** Assert JSONB data has valid structure (non-null, parseable). */
export function assertValidJsonb(value, label = 'jsonb') {
  if (value === undefined) {
    throw new Error(`Expected ${label} to be defined`);
  }
  if (value !== null && typeof value !== 'object' && !Array.isArray(value)) {
    throw new Error(`Expected ${label} to be valid JSONB (null/object/array), got: ${typeof value}`);
  }
}

/** Assert two Supabase select results return same total count. */
export function assertCountMatch(count1, count2, label = 'counts') {
  if (count1 !== count2) {
    throw new Error(`Expected ${label} to match: ${count1} vs ${count2}`);
  }
}

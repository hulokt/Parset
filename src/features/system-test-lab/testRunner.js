/**
 * System Test Lab - Test Runner
 * Executes tests sequentially, handles cleanup, supports abort.
 * Supports strictness levels and per-test cleanup proof.
 */
import { createLogEntry, formatDuration } from './testUtils';
import { runCleanupForRun } from './cleanupHelpers';

export const STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  PASSED: 'passed',
  FAILED: 'failed',
  SKIPPED: 'skipped',
  CLEANUP_FAILED: 'cleanup_failed',
};

/** Run a promise with a timeout */
function runWithTimeout(promise, ms = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Test timed out after ${ms}ms`)), ms);
    Promise.resolve(promise).then(
      (val) => { clearTimeout(timer); resolve(val); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

/** Create test execution context */
function createTestContext(test, result) {
  if (!result.supabaseCalls) result.supabaseCalls = [];
  if (!result.logs) result.logs = [];

  const ctx = {
    /** log(level, message, data?) - level is 'info'|'warn'|'error'|'success' */
    log(level, message, data = null) {
      result.logs.push(createLogEntry(level, message, data));
    },
    assert(condition, message) {
      if (!condition) throw new Error(message || 'Assertion failed');
    },
    skip(reason) {
      const e = new Error(reason);
      e.name = 'TestSkipped';
      throw e;
    },
    /**
     * Record a real Supabase call in the proof.
     * Use resultType for auth/rpc calls, rowCount for select/insert/update/delete.
     */
    recordSupabaseCall(info) {
      const err = info.error ? { message: info.error.message, code: info.error.code } : null;
      const responseStatus = err ? 'error' : 'ok';
      let rowCount = info.rowCount;
      let resultType = info.resultType;

      if (rowCount === undefined && resultType === undefined) {
        if (info.callType === 'auth' || info.callType === 'rpc') {
          const r = info.response;
          resultType = r === null ? 'null' : Array.isArray(r) ? `array[${r.length}]` : typeof r === 'object' ? 'object' : typeof r;
        } else {
          rowCount = Array.isArray(info.response) ? info.response.length : (info.response != null ? 1 : 0);
        }
      }

      result.supabaseCalls.push({
        callType: info.callType || 'unknown',
        method: info.method,
        resource: info.resource,
        response: info.response,
        error: err,
        responseStatus,
        rowCount: rowCount ?? null,
        resultType: resultType ?? null,
        hasRealResponse: info.response !== undefined || err !== null,
        startTime: info.startTime ?? null,
        endTime: info.endTime ?? null,
      });
    },
  };
  return ctx;
}

/** Create a cleanup context (mirrors test ctx but writes to cleanupCalls) */
function createCleanupContext(result) {
  if (!result.cleanupCalls) result.cleanupCalls = [];
  return {
    log(level, message, data = null) {
      result.logs.push(createLogEntry(level, `[cleanup] ${message}`, data));
    },
    recordCleanupCall(info) {
      const err = info.error ? { message: info.error.message, code: info.error.code } : null;
      result.cleanupCalls.push({
        method: info.method,
        resource: info.resource,
        responseStatus: err ? 'error' : 'ok',
        rowCount: info.rowCount ?? (Array.isArray(info.data) ? info.data.length : null),
        error: err,
        startTime: info.startTime ?? null,
        endTime: info.endTime ?? null,
      });
    },
    assert(condition, message) {
      if (!condition) throw new Error(message || 'Cleanup assertion failed');
    },
  };
}

/** Run a single test */
async function runSingleTest(test, userId, runId, abortRef, strictMode = false) {
  const result = {
    id: test.id,
    name: test.name,
    category: test.category,
    featureId: test.featureId ?? null,
    level: test.level ?? 'easy',
    status: STATUS.PENDING,
    duration: null,
    message: null,
    error: null,
    errorStack: null,
    logs: [],
    type: test.type,
    requiresCleanup: test.requiresCleanup,
    cleanupResult: null,
    cleanupCalls: [],
    supabaseCalls: [],
    proof: null,
    failReason: null,
  };

  if (abortRef.current) {
    result.status = STATUS.SKIPPED;
    result.message = 'Aborted';
    result.proof = buildProof(test, result, userId, null, null, 'Aborted');
    return result;
  }

  result.status = STATUS.RUNNING;
  const requestStart = Date.now();

  try {
    const ctx = createTestContext(test, result);
    await runWithTimeout(test.execution(ctx), test.timeout || 15000);
    const requestEnd = Date.now();

    // STRICT FAIL RULE: Any Supabase call error must fail the test
    const hasRequestError = (result.supabaseCalls || []).some((c) => c.responseStatus === 'error');
    if (hasRequestError && (strictMode || !test.expectFailure)) {
      const errCall = result.supabaseCalls.find((c) => c.responseStatus === 'error');
      result.status = STATUS.FAILED;
      result.failReason = 'request_error';
      result.message = errCall?.error?.message || 'Supabase request returned error';
      result.error = result.message;
      result.duration = requestEnd - requestStart;
      result.proof = buildProof(test, result, userId, requestStart, requestEnd, null);
    } else {
      result.status = STATUS.PASSED;
      result.duration = requestEnd - requestStart;
      result.message = 'OK';
      result.proof = buildProof(test, result, userId, requestStart, requestEnd, null);
    }
  } catch (err) {
    const requestEnd = Date.now();
    result.duration = requestEnd - requestStart;
    if (err?.name === 'TestSkipped') {
      result.status = STATUS.SKIPPED;
      result.message = err.message || 'Skipped';
      result.proof = buildProof(test, result, userId, requestStart, requestEnd, err.message, true);
    } else {
      result.status = STATUS.FAILED;
      result.failReason = 'assertion';
      result.message = err?.message || 'Unknown error';
      result.error = err?.message;
      result.errorStack = err?.stack;
      result.proof = buildProof(test, result, userId, requestStart, requestEnd, null);
    }
  }

  // Run per-test cleanup
  if (test.cleanup && result.status !== STATUS.SKIPPED) {
    const cleanupCtx = createCleanupContext(result);
    const cleanupStart = Date.now();
    try {
      await test.cleanup(cleanupCtx);
      const cleanupEnd = Date.now();
      const cleanupSuccess = !result.cleanupCalls.some((c) => c.responseStatus === 'error');
      result.cleanupResult = {
        success: cleanupSuccess,
        durationMs: cleanupEnd - cleanupStart,
        calls: result.cleanupCalls,
      };
      if (result.proof) {
        result.proof.cleanupRan = true;
        result.proof.cleanupResult = result.cleanupResult;
        result.proof.cleanupCalls = result.cleanupCalls;
        result.proof.cleanupVerified = cleanupSuccess && result.cleanupCalls.length > 0;
        result.proof.cleanupProofMissing = test.requiresCleanup && result.cleanupCalls.length === 0;
      }
      if (!cleanupSuccess) {
        result.failReason = 'cleanup';
        if (result.status === STATUS.PASSED) result.status = STATUS.CLEANUP_FAILED;
      }
    } catch (e) {
      const cleanupEnd = Date.now();
      result.cleanupResult = { success: false, error: e?.message, durationMs: cleanupEnd - cleanupStart };
      if (result.proof) {
        result.proof.cleanupRan = true;
        result.proof.cleanupResult = result.cleanupResult;
        result.proof.cleanupCalls = result.cleanupCalls;
        result.proof.cleanupVerified = false;
        result.proof.cleanupProofMissing = false;
      }
      result.failReason = 'cleanup';
      if (result.status === STATUS.PASSED) result.status = STATUS.CLEANUP_FAILED;
    }
  } else if (result.proof) {
    result.proof.cleanupRan = false;
    result.proof.cleanupVerified = false;
    result.proof.cleanupProofMissing = test.requiresCleanup && result.status !== STATUS.SKIPPED;
  }

  return result;
}

function buildProof(test, result, userId, requestStart, requestEnd, skipReason, isSkipped = false) {
  const madeRealSupabaseCall = (result.supabaseCalls?.length ?? 0) > 0;
  const assertionLevel = test.assertionLevel || (test.isLocalOnly ? 'local_only' : test.hasWeakAssertion ? 'shallow' : 'medium');
  const hasRequestError = (result.supabaseCalls || []).some((c) => c.responseStatus === 'error');

  return {
    testId: test.id,
    featureId: test.featureId ?? null,
    level: test.level ?? 'easy',
    functionUsed: 'execution',
    madeRealSupabaseCall: !test.isLocalOnly && madeRealSupabaseCall,
    supabaseMethod: madeRealSupabaseCall ? result.supabaseCalls.map((c) => c.method).join(', ') : null,
    resource: madeRealSupabaseCall ? [...new Set(result.supabaseCalls.map((c) => c.resource))].join(', ') : null,
    requestStart: requestStart != null ? new Date(requestStart).toISOString() : null,
    requestEnd: requestEnd != null ? new Date(requestEnd).toISOString() : null,
    durationMs: requestStart != null && requestEnd != null ? requestEnd - requestStart : null,
    skipped: isSkipped,
    skipReason: skipReason ?? null,
    userIdPresent: !!userId,
    cleanupRan: false,       // overwritten by cleanup logic
    cleanupResult: null,     // overwritten
    cleanupCalls: [],        // overwritten
    cleanupProof: null,      // overwritten
    cleanupVerified: false,  // overwritten
    cleanupProofMissing: false,
    assertionLevel,
    assertionStrength: assertionLevel === 'strict_integration' || assertionLevel === 'medium' ? 'strong' : 'weak',
    isLocalOnly: test.isLocalOnly ?? false,
    hasWeakAssertion: assertionLevel === 'shallow' || assertionLevel === 'local_only',
    hasRequestError,
    verifies: test.verifies ?? [],
    doesNotVerify: test.doesNotVerify ?? [],
    supabaseCalls: result.supabaseCalls ?? [],
  };
}

/** Run a set of tests with optional filter */
export async function runTests({
  tests,
  userId,
  runId,
  filter,
  onProgress,
  abortRef = { current: false },
  strictMode = true,
  strictnessLevel = 'easy',
}) {
  const filtered = filter ? tests.filter(filter) : tests;
  const results = [];
  const startTotal = Date.now();

  for (let i = 0; i < filtered.length; i++) {
    if (abortRef.current) break;
    const test = filtered[i];
    const result = await runSingleTest(test, userId, runId, abortRef, strictMode);
    results.push(result);
    onProgress?.({
      index: i + 1,
      total: filtered.length,
      result,
      completed: results,
    });
  }

  // Global cleanup sweep for any leftover test records
  const cleanupResults = await runCleanupForRun(userId, runId);
  const cleanupFailures = cleanupResults.filter((r) => !r.success);

  const duration = Date.now() - startTotal;

  const passed = results.filter((r) => r.status === STATUS.PASSED);
  const passedHonestly = passed.filter((r) => !r.proof?.hasWeakAssertion && !r.proof?.cleanupProofMissing);
  const passedShallow = passed.filter((r) => r.proof?.hasWeakAssertion || r.proof?.assertionLevel === 'shallow');
  const failed = results.filter((r) => r.status === STATUS.FAILED || r.status === STATUS.CLEANUP_FAILED);
  const failedRequestError = failed.filter((r) => r.failReason === 'request_error');
  const failedAssertion = failed.filter((r) => r.failReason === 'assertion');
  const cleanupVerified = results.filter((r) => r.proof?.cleanupVerified).length;
  const cleanupProofMissing = results.filter((r) => r.proof?.cleanupProofMissing).length;

  // Counts by level
  const byLevel = { easy: 0, medium: 0, strict: 0, very_strict: 0 };
  for (const r of results) { if (byLevel[r.level] !== undefined) byLevel[r.level]++; }

  const summary = {
    total: results.length,
    passed: passed.length,
    failed: results.filter((r) => r.status === STATUS.FAILED).length,
    skipped: results.filter((r) => r.status === STATUS.SKIPPED).length,
    cleanupFailures: results.filter((r) => r.status === STATUS.CLEANUP_FAILED).length + cleanupFailures.length,
    duration,
    passedHonestly: passedHonestly.length,
    failedRequestError: failedRequestError.length,
    failedAssertion: failedAssertion.length,
    passedShallow: passedShallow.length,
    cleanupVerified,
    cleanupProofMissing,
    totalWithRealSupabaseCalls: results.filter((r) => r.proof?.madeRealSupabaseCall).length,
    totalLocalOnly: results.filter((r) => r.proof?.isLocalOnly).length,
    totalWriteTests: results.filter((r) => r.requiresCleanup || r.type === 'write' || r.type === 'mutation' || r.type === 'delete').length,
    totalCleanupOps: results.filter((r) => r.proof?.cleanupRan).length,
    totalCleanupFailures: results.filter((r) => r.status === STATUS.CLEANUP_FAILED).length + cleanupFailures.length,
    strictnessLevel,
    strictMode,
    byLevel,
  };

  return { results, summary, cleanupResults };
}

/** Pre-built run filters */
export const FILTERS = {
  all: () => true,
  smoke: (t) => t.tags?.includes('smoke'),
  auth: (t) => t.category === 'auth',
  write: (t) => t.requiresCleanup || t.type === 'write' || t.type === 'mutation' || t.type === 'delete',
  realSupabaseOnly: (t) => !t.isLocalOnly,
  localOnlyOnly: (t) => t.isLocalOnly === true,
  weakAssertionOnly: (t) => t.assertionLevel === 'shallow' || t.hasWeakAssertion === true,
  byCategory: (cat) => (t) => t.category === cat,
  byLevel: (level) => (t) => t.level === level,
  byFeature: (featureId) => (t) => t.featureId === featureId,
};

/** Display filter for result list */
export function filterDisplayResults(results, _testsById, displayFilter) {
  if (!displayFilter || displayFilter === 'all') return results;
  switch (displayFilter) {
    case 'passed': return results.filter((r) => r.status === STATUS.PASSED);
    case 'failed': return results.filter((r) => r.status === STATUS.FAILED || r.status === STATUS.CLEANUP_FAILED);
    case 'skipped': return results.filter((r) => r.status === STATUS.SKIPPED);
    case 'realSupabaseOnly': return results.filter((r) => r.proof?.madeRealSupabaseCall);
    case 'localOnlyOnly': return results.filter((r) => r.proof?.isLocalOnly);
    case 'weakAssertionOnly': return results.filter((r) => r.proof?.assertionLevel === 'shallow' || r.proof?.hasWeakAssertion);
    case 'skippedOnly': return results.filter((r) => r.status === 'skipped');
    case 'writeTestsOnly': return results.filter((r) => r.requiresCleanup || r.type === 'write' || r.type === 'delete');
    case 'cleanupFailuresOnly': return results.filter((r) => r.status === 'cleanup_failed');
    case 'strict_integration': return results.filter((r) => r.proof?.assertionLevel === 'strict_integration');
    default: return results;
  }
}

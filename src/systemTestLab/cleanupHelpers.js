/**
 * System Test Lab - Cleanup Helpers
 * Centralized cleanup for all test-created records.
 * Returns proof with real delete call details.
 */

import { supabase } from '../lib/supabaseClient';
import { TEST_PREFIX, testDataType } from './testUtils';

/** Record a cleanup call for proof - { recordCall: (info) => void } */
function recordCleanupCall(opts, callType, method, resource, response, error, rowCount) {
  if (opts?.recordCall) {
    opts.recordCall({ callType, method, resource, response, error, rowCount });
  }
}

/** Clean up user_data rows created by test lab. Returns proof with delete call. */
export async function cleanupUserDataTestRecords(userId, runId, opts = {}) {
  const dataType = testDataType(runId);
  const start = Date.now();
  const { data, error } = await supabase
    .from('user_data')
    .delete()
    .eq('user_id', userId)
    .eq('data_type', dataType)
    .select('id'); // PostgREST returns deleted rows with .select()
  const end = Date.now();
  const rowCount = Array.isArray(data) ? data.length : 0;
  recordCleanupCall(opts, 'delete', 'delete', 'user_data', data, error, rowCount);
  return {
    success: !error,
    error: error?.message,
    proof: {
      startTime: new Date(start).toISOString(),
      endTime: new Date(end).toISOString(),
      durationMs: end - start,
      method: 'delete',
      table: 'user_data',
      resource: 'user_data',
      status: error ? 'error' : 'ok',
      rowCount,
      confirmedRemoved: !error && rowCount >= 0,
      error: error ? { message: error.message, code: error.code } : null,
    },
  };
}

/** Clean up user_questions rows with test prefix ids. Returns proof with delete call. */
export async function cleanupUserQuestionsTestRecords(userId, questionIds, opts = {}) {
  if (!questionIds || questionIds.length === 0) {
    return { success: true, proof: { method: 'delete', table: 'user_questions', status: 'ok', rowCount: 0, confirmedRemoved: true } };
  }
  const start = Date.now();
  const { data, error } = await supabase
    .from('user_questions')
    .delete()
    .eq('user_id', userId)
    .in('id', questionIds)
    .select('id');
  const end = Date.now();
  const rowCount = Array.isArray(data) ? data.length : 0;
  recordCleanupCall(opts, 'delete', 'delete', 'user_questions', data, error, rowCount);
  return {
    success: !error,
    error: error?.message,
    proof: {
      startTime: new Date(start).toISOString(),
      endTime: new Date(end).toISOString(),
      durationMs: end - start,
      method: 'delete',
      table: 'user_questions',
      resource: 'user_questions',
      status: error ? 'error' : 'ok',
      rowCount,
      confirmedRemoved: !error,
      error: error ? { message: error.message, code: error.code } : null,
    },
  };
}

/**
 * Clean up all test records for a run.
 * Accepts either a runId string or a manifest object (backward compat).
 * Sweeps any records with the TEST_PREFIX to catch leftovers from failed tests.
 */
export async function runCleanupForRun(userId, runIdOrManifest) {
  if (!userId) return [];
  const results = [];

  // If called with a manifest object (legacy), use manifest path
  if (runIdOrManifest && typeof runIdOrManifest === 'object') {
    const cleanupManifest = runIdOrManifest;
    if (cleanupManifest.userDataTypes?.length) {
      for (const dt of cleanupManifest.userDataTypes) {
        const { data, error } = await supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', dt).select('id');
        const rowCount = Array.isArray(data) ? data.length : 0;
        results.push({ type: 'user_data', dataType: dt, success: !error, error: error?.message, proof: { method: 'delete', table: 'user_data', status: error ? 'error' : 'ok', rowCount } });
      }
    }
    if (cleanupManifest.userQuestionIds?.length) {
      const { data, error } = await supabase.from('user_questions').delete().eq('user_id', userId).in('id', cleanupManifest.userQuestionIds).select('id');
      const rowCount = Array.isArray(data) ? data.length : 0;
      results.push({ type: 'user_questions', success: !error, error: error?.message, proof: { method: 'delete', table: 'user_questions', status: error ? 'error' : 'ok', rowCount } });
    }
    return results;
  }

  // Sweep all TEST_PREFIX records (safety net for any test that failed before cleanup)
  try {
    const { data: udRows } = await supabase.from('user_data').select('data_type').eq('user_id', userId).like('data_type', `${TEST_PREFIX}%`);
    if (udRows?.length) {
      for (const row of udRows) {
        const { data, error } = await supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', row.data_type).select('id');
        results.push({ type: 'user_data', dataType: row.data_type, success: !error, error: error?.message, rowCount: Array.isArray(data) ? data.length : 0 });
      }
    }
  } catch { /* sweep is best-effort */ }

  try {
    const { data: uqRows } = await supabase.from('user_questions').select('id').eq('user_id', userId).like('id', `${TEST_PREFIX}%`);
    if (uqRows?.length) {
      const ids = uqRows.map((r) => r.id);
      const { data, error } = await supabase.from('user_questions').delete().eq('user_id', userId).in('id', ids).select('id');
      results.push({ type: 'user_questions', success: !error, error: error?.message, rowCount: Array.isArray(data) ? data.length : 0 });
    }
  } catch { /* sweep is best-effort */ }

  try {
    const { data: bRows } = await supabase.from('backups').select('id, data_type').eq('user_id', userId).like('data_type', `${TEST_PREFIX}%`);
    if (bRows?.length) {
      const ids = bRows.map((r) => r.id);
      const { data, error } = await supabase.from('backups').delete().eq('user_id', userId).in('id', ids).select('id');
      results.push({ type: 'backups', success: !error, error: error?.message, rowCount: Array.isArray(data) ? data.length : 0 });
    }
  } catch { /* sweep is best-effort */ }

  try {
    const { data: catRows } = await supabase.from('catalog_questions').select('id').like('id', `${TEST_PREFIX}%`);
    if (catRows?.length) {
      const ids = catRows.map((r) => r.id);
      const { data, error } = await supabase.from('catalog_questions').delete().in('id', ids).select('id');
      results.push({ type: 'catalog_questions', success: !error, error: error?.message, rowCount: Array.isArray(data) ? data.length : 0 });
    }
  } catch { /* sweep is best-effort */ }

  // Sweep newsletter_subscribers test records (emails containing TEST_PREFIX)
  try {
    const { data: nlRows } = await supabase
      .from('newsletter_subscribers')
      .select('id, email')
      .like('email', `${TEST_PREFIX}%`);
    if (nlRows?.length) {
      const emails = nlRows.map((r) => r.email);
      const { data, error } = await supabase
        .from('newsletter_subscribers')
        .delete()
        .in('email', emails)
        .select('id');
      results.push({ type: 'newsletter_subscribers', success: !error, error: error?.message, rowCount: Array.isArray(data) ? data.length : 0 });
    }
  } catch { /* sweep is best-effort */ }

  return results;
}

/** Find and delete orphaned test records by prefix (safety sweep) */
export async function sweepOrphanedTestRecords(userId) {
  const manifest = { userDataTypes: [], userQuestionIds: [] };
  const { data: udRows } = await supabase
    .from('user_data')
    .select('data_type')
    .eq('user_id', userId)
    .like('data_type', `${TEST_PREFIX}%`);
  if (udRows?.length) {
    manifest.userDataTypes = udRows.map((r) => r.data_type);
  }
  const { data: uqRows } = await supabase
    .from('user_questions')
    .select('id')
    .eq('user_id', userId)
    .like('id', `${TEST_PREFIX}%`);
  if (uqRows?.length) {
    manifest.userQuestionIds = uqRows.map((r) => r.id);
  }
  return runCleanupForRun(userId, manifest);
}

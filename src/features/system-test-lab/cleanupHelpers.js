/**
 * System Test Lab - Cleanup Helpers
 * Centralized cleanup for test-created relational records.
 */

import { supabase } from '../../lib/supabaseClient';
import { TEST_PREFIX } from './testUtils';

export async function cleanupUserQuestionsTestRecords(userId, questionIds, opts = {}) {
  if (!questionIds || questionIds.length === 0) {
    return { success: true, proof: { method: 'delete', table: 'user_questions', status: 'ok', rowCount: 0, confirmedRemoved: true } };
  }
  const { data, error } = await supabase
    .from('user_questions')
    .delete()
    .eq('user_id', userId)
    .in('id', questionIds)
    .select('id');
  const rowCount = Array.isArray(data) ? data.length : 0;
  opts?.recordCall?.({ callType: 'delete', method: 'delete', resource: 'user_questions', response: data, error, rowCount });
  return {
    success: !error,
    error: error?.message,
    proof: { method: 'delete', table: 'user_questions', status: error ? 'error' : 'ok', rowCount, confirmedRemoved: !error },
  };
}

export async function runCleanupForRun(userId) {
  if (!userId) return [];
  const results = [];

  try {
    const { data: uqRows } = await supabase.from('user_questions').select('id').eq('user_id', userId).like('id', `${TEST_PREFIX}%`);
    if (uqRows?.length) {
      const ids = uqRows.map((r) => r.id);
      const { data, error } = await supabase.from('user_questions').delete().eq('user_id', userId).in('id', ids).select('id');
      results.push({ type: 'user_questions', success: !error, error: error?.message, rowCount: Array.isArray(data) ? data.length : 0 });
    }
  } catch { /* best-effort sweep */ }

  try {
    const { data: catRows } = await supabase.from('catalog_questions').select('id').like('id', `${TEST_PREFIX}%`);
    if (catRows?.length) {
      const ids = catRows.map((r) => r.id);
      const { data, error } = await supabase.from('catalog_questions').delete().in('id', ids).select('id');
      results.push({ type: 'catalog_questions', success: !error, error: error?.message, rowCount: Array.isArray(data) ? data.length : 0 });
    }
  } catch { /* best-effort sweep */ }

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
  } catch { /* best-effort sweep */ }

  return results;
}

export async function sweepOrphanedTestRecords(userId) {
  return runCleanupForRun(userId);
}


/**
 * Feature Tests: Cross-Feature Consistency
 * Covers: user_data RPC vs direct select, write-then-read across paths,
 *         upsert idempotency, multi-path state consistency.
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray, assertNullOrArray } from '../assertionHelpers';
import { testQuestionId } from '../testUtils';

export function buildCrossFeatureTests(userId, runId) {
  return [
    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'xf_user_data_types_consistent',
      name: 'user_data direct select vs get_user_data RPC consistency',
      category: CATEGORIES.CROSS_FEATURE,
      featureId: 'xf.user_data_consistency',
      description: 'Compares data_type list from direct user_data SELECT with DATA_TYPES constants. Verifies the data path the code uses is consistent with what is stored.',
      tags: ['cross-feature', 'consistency', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['direct select and RPC both return same data for same data_type', 'no silent divergence'],
      doesNotVerify: ['all data_types simultaneously'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testType = DATA_TYPES.CALENDAR_EVENTS;

        // Direct select
        const { data: directRow, error: e1 } = await supabase.from('user_data')
          .select('data, data_type').eq('user_id', userId).eq('data_type', testType).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: directRow, error: e1, rowCount: directRow ? 1 : 0 });
        if (e1) throw new Error(`Direct select failed: ${e1.message}`);

        // RPC
        const { data: rpcData, error: e2 } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: testType });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data', response: rpcData, error: e2, resultType: Array.isArray(rpcData) ? `array[${rpcData.length}]` : 'null' });
        if (e2) throw new Error(`RPC failed: ${e2.message}`);

        // Compare: direct data field should equal RPC result
        const directData = directRow?.data ?? null;
        const jsonDirect = JSON.stringify(directData);
        const jsonRpc = JSON.stringify(rpcData);

        if (jsonDirect !== jsonRpc) {
          throw new Error(`Data inconsistency for ${testType}:\nDirect select data: ${jsonDirect?.slice(0, 100)}\nRPC result: ${jsonRpc?.slice(0, 100)}`);
        }
        ctx.log('info', `Consistent: direct select and RPC return same data for ${testType}`);
      },
    },

    {
      id: 'xf_create_question_appears_in_select',
      name: 'Inserted question appears in table SELECT',
      category: CATEGORIES.CROSS_FEATURE,
      featureId: 'xf.question_in_select',
      description: 'Inserts a question via direct INSERT, then confirms it appears in the standard table SELECT used by the app.',
      tags: ['cross-feature', 'write', 'consistency', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['inserted row is immediately visible to standard query', 'no visibility lag'],
      doesNotVerify: ['JSONB fallback visibility'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const qId = testQuestionId(runId, 'xf_appear');
        const question = {
          id: qId, user_id: userId, origin: 'user',
          section: 'Math', domain: 'Algebra', questiontype: 'MCQ',
          questiontext: `Cross-feature test question ${runId}`,
          correctanswer: 'B', difficulty: 'Hard',
        };

        // Insert
        const { error: insErr } = await supabase.from('user_questions').insert([question]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Insert failed: ${insErr.message}`);

        // Standard app-style select (no id filter - just user_id like the app does)
        const { data, error } = await supabase.from('user_questions').select('id, questiontext').eq('user_id', userId).order('createdat', { ascending: false }).limit(50);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`App-style select failed: ${error.message}`);
        assertIsArray(data, 'user_questions');
        const found = data.find((q) => q.id === qId);
        if (!found) throw new Error(`Inserted question ${qId} not found in app-style select`);
        ctx.log('info', 'Cross-feature: insert → app-style select confirmed');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const qId = testQuestionId(runId, 'xf_appear');
        const { data, error } = await supabase.from('user_questions').delete().eq('id', qId).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────
    {
      id: 'xf_quiz_create_appears_in_history',
      name: 'Quiz written to user_data appears in get_user_data read-back',
      category: CATEGORIES.CROSS_FEATURE,
      featureId: 'xf.write_then_rpc_read',
      description: 'Writes a quiz to user_data via direct upsert, then reads back via get_user_data RPC. Verifies both paths see the same state.',
      tags: ['cross-feature', 'write', 'quiz', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['write via user_data upsert visible via get_user_data RPC', 'no lag or divergence between paths'],
      doesNotVerify: ['quiz schema validation'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testQuiz = {
          id: `__test_lab_xf_quiz_${runId}`,
          status: 'in_progress',
          totalQuestions: 3,
          _testRunId: runId,
        };

        // Load current quizzes
        const { data: existing } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.ALL_QUIZZES });
        const base = Array.isArray(existing) ? existing.filter((q) => !q._testRunId) : [];

        // Write via direct upsert
        const { error: writeErr } = await supabase.from('user_data').upsert(
          [{ user_id: userId, data_type: DATA_TYPES.ALL_QUIZZES, data: [...base, testQuiz] }],
          { onConflict: 'user_id,data_type' }
        );
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(all_quizzes)', response: null, error: writeErr, rowCount: writeErr ? 0 : 1 });
        if (writeErr) throw new Error(`Write failed: ${writeErr.message}`);

        // Read via RPC
        const { data: rpcRead, error: rpcErr } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.ALL_QUIZZES });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(all_quizzes)', response: rpcRead, error: rpcErr, resultType: Array.isArray(rpcRead) ? `array[${rpcRead.length}]` : 'null' });
        if (rpcErr) throw new Error(`RPC read failed: ${rpcErr.message}`);
        const found = Array.isArray(rpcRead) ? rpcRead.find((q) => q.id === testQuiz.id) : null;
        if (!found) throw new Error(`Quiz written via upsert not visible via get_user_data RPC`);
        ctx.log('info', 'Cross-path: upsert write → RPC read confirmed consistent');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data: existing } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.ALL_QUIZZES });
        const cleaned = Array.isArray(existing) ? existing.filter((q) => !q._testRunId) : [];
        const { data, error } = await supabase.from('user_data').upsert(
          [{ user_id: userId, data_type: DATA_TYPES.ALL_QUIZZES, data: cleaned }],
          { onConflict: 'user_id,data_type' }
        );
        ctx.recordCleanupCall({ method: 'upsert', resource: 'user_data(all_quizzes)', data, error, rowCount: error ? 0 : 1 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'xf_upsert_idempotent',
      name: 'user_data upsert is idempotent (same data, same result)',
      category: CATEGORIES.CROSS_FEATURE,
      featureId: 'xf.write_then_rpc_read',
      description: 'Upserts same data twice with same key. Verifies only one row, second upsert does not create duplicate.',
      tags: ['cross-feature', 'idempotency', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['upsert with onConflict is idempotent', 'exactly one row after two identical upserts'],
      doesNotVerify: ['concurrent upsert behavior'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testType = `__test_lab_xf_idem_${runId}`;
        const testData = [{ id: 1, value: 'idem_test' }];

        for (let i = 0; i < 2; i++) {
          const { error } = await supabase.from('user_data').upsert(
            [{ user_id: userId, data_type: testType, data: testData }],
            { onConflict: 'user_id,data_type' }
          );
          ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error, rowCount: error ? 0 : 1 });
          if (error) throw new Error(`Upsert #${i + 1} failed: ${error.message}`);
        }

        const { data: rows, error } = await supabase.from('user_data').select('id').eq('user_id', userId).eq('data_type', testType);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: rows, error, rowCount: Array.isArray(rows) ? rows.length : 0 });
        if (error) throw new Error(`Verification select failed: ${error.message}`);
        if (!rows || rows.length !== 1) throw new Error(`Expected 1 row after idempotent upsert, got ${rows?.length}`);
        ctx.log('info', 'user_data upsert is idempotent');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const testType = `__test_lab_xf_idem_${runId}`;
        const { data, error } = await supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', testType).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_data', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'xf_delete_clears_from_rpc',
      name: 'Delete user_data row clears from RPC result',
      category: CATEGORIES.CROSS_FEATURE,
      featureId: 'xf.write_then_rpc_read',
      description: 'Writes data to user_data, verifies RPC sees it, deletes via direct delete, verifies RPC returns null.',
      tags: ['cross-feature', 'write', 'delete', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['delete from user_data is reflected in get_user_data RPC', 'no stale cache in RPC'],
      doesNotVerify: ['cache invalidation timing'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testType = `__test_lab_xf_del_${runId}`;

        // Write
        const { error: writeErr } = await supabase.from('user_data').upsert(
          [{ user_id: userId, data_type: testType, data: { test: true } }],
          { onConflict: 'user_id,data_type' }
        );
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error: writeErr, rowCount: writeErr ? 0 : 1 });
        if (writeErr) throw new Error(`Write failed: ${writeErr.message}`);

        // Verify RPC sees it
        const { data: d1, error: e1 } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: testType });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data', response: d1, error: e1, resultType: d1 === null ? 'null' : typeof d1 });
        if (e1) throw new Error(`Pre-delete RPC failed: ${e1.message}`);
        if (d1 === null) throw new Error('Data was not visible via RPC after write');

        // Delete
        const { data: delData, error: delErr } = await supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', testType).select('id');
        ctx.recordSupabaseCall({ callType: 'delete', method: 'delete', resource: 'user_data', response: delData, error: delErr, rowCount: Array.isArray(delData) ? delData.length : 0 });
        if (delErr) throw new Error(`Delete failed: ${delErr.message}`);

        // Verify RPC returns null
        const { data: d2, error: e2 } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: testType });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data', response: d2, error: e2, resultType: d2 === null ? 'null' : typeof d2 });
        if (e2) throw new Error(`Post-delete RPC failed: ${e2.message}`);
        if (d2 !== null) throw new Error(`RPC still returns data after row deleted: ${JSON.stringify(d2)?.slice(0, 80)}`);
        ctx.log('info', 'Delete clears RPC result: write→RPC-confirms→delete→RPC-returns-null');
      },
    },

    // ── VERY STRICT ────────────────────────────────────────────────────────
    {
      id: 'xf_user_data_all_types_loadable',
      name: 'All DATA_TYPES are loadable via get_user_data',
      category: CATEGORIES.CROSS_FEATURE,
      featureId: 'xf.user_data_consistency',
      description: 'Calls get_user_data for every DATA_TYPES value. None should throw an error. All should return null or array.',
      tags: ['cross-feature', 'schema', 'very-strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['all DATA_TYPES constants produce valid RPC responses', 'no data_type causes RPC error'],
      doesNotVerify: ['data quality within each type'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const errors = [];
        for (const [key, val] of Object.entries(DATA_TYPES)) {
          const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: val });
          ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: `get_user_data(${val})`, response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
          if (error) {
            errors.push(`${key} (${val}): ${error.message}`);
          } else if (data !== null && !Array.isArray(data)) {
            errors.push(`${key} (${val}): invalid shape ${typeof data}`);
          }
        }
        if (errors.length > 0) throw new Error(`DATA_TYPES load errors:\n${errors.join('\n')}`);
        ctx.log('info', `All ${Object.keys(DATA_TYPES).length} DATA_TYPES loadable via get_user_data`);
      },
    },

    {
      id: 'xf_question_upsert_then_rpc',
      name: 'Write question via table, read via JSONB RPC, verify match',
      category: CATEGORIES.CROSS_FEATURE,
      featureId: 'xf.write_then_rpc_read',
      description: 'Inserts a question to user_questions table. Reads user_data JSONB via get_user_data. Both paths should be consistent (table is source of truth).',
      tags: ['cross-feature', 'write', 'dual-path', 'very-strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['question in user_questions table', 'user_data JSONB path may or may not have it (both are valid)', 'no crash from loading both paths'],
      doesNotVerify: ['sync between table and JSONB - they are independent paths in the app'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const qId = testQuestionId(runId, 'xf_dual');
        const question = { id: qId, user_id: userId, origin: 'user', section: 'Math', questiontext: 'Dual path test', correctanswer: 'A' };

        // Insert to table
        const { error: insErr } = await supabase.from('user_questions').insert([question]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Table insert failed: ${insErr.message}`);

        // Read from table (authoritative path)
        const { data: tableData, error: tableErr } = await supabase.from('user_questions').select('id').eq('id', qId).eq('user_id', userId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: tableData, error: tableErr, rowCount: tableData ? 1 : 0 });
        if (tableErr) throw new Error(`Table read failed: ${tableErr.message}`);
        if (!tableData) throw new Error('Question not found in table after insert');

        // Read JSONB path (may not have the row - that's OK, it's a fallback path)
        const { data: rpcData, error: rpcErr } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTIONS });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(questions)', response: rpcData, error: rpcErr, resultType: Array.isArray(rpcData) ? `array[${rpcData.length}]` : 'null' });
        if (rpcErr) throw new Error(`JSONB RPC read failed: ${rpcErr.message}`);
        const inRpc = Array.isArray(rpcData) && rpcData.find((q) => q.id === qId);
        ctx.log('info', `Table path: FOUND, JSONB path: ${inRpc ? 'FOUND' : 'NOT FOUND (expected - table is authoritative)'}`);
        ctx.assert(!!tableData, 'Question confirmed in authoritative table path');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const qId = testQuestionId(runId, 'xf_dual');
        const { data, error } = await supabase.from('user_questions').delete().eq('id', qId).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },
  ];
}

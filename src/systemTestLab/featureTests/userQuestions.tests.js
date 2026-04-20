/**
 * Feature Tests: User Questions
 *
 * Covers full CRUD on the user_questions table.
 *
 * Architecture note: As of the 2026-03 refactor, user_questions is the sole
 * source of truth for personal questions. The JSONB fallback path
 * (user_data.sat_master_log_questions) has been removed. The RPC test
 * (uq_rpc_fallback_select) is kept to verify the RPC still works server-side
 * but it is now a legacy/schema check, not an active app path.
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { testQuestionId } from '../testUtils';
import {
  assertNoError,
  assertIsArray,
  assertInArray,
  assertNotInArray,
  assertHasFields,
  assertRoundtrip,
  assertArrayLengthChanged,
  assertNullOrArray,
} from '../assertionHelpers';

function makeTestQuestion(runId, suffix = 'a') {
  return {
    id: testQuestionId(runId, suffix),
    user_id: null, // set by execution
    origin: 'user',
    section: 'Math',
    domain: 'Algebra',
    questiontype: 'MCQ',
    questiontext: `Test question ${runId}_${suffix}`,
    answerchoices: JSON.stringify([{ id: 'A', text: 'Answer A' }, { id: 'B', text: 'Answer B' }]),
    correctanswer: 'A',
    difficulty: 'Medium',
    hidden: false,
  };
}

export function buildUserQuestionsTests(userId, runId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'uq_table_select',
      name: 'User questions table select',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.table_read',
      description: 'Selects from user_questions table for current user. Verifies the primary read path used by the app.',
      tags: ['questions', 'smoke', 'table'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['user_questions table is accessible', 'returns array (even if empty)', 'RLS filters to own rows'],
      doesNotVerify: ['data correctness', 'field completeness'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId - cannot select user questions'); return; }
        const { data, error } = await supabase.from('user_questions').select('*').eq('user_id', userId).order('createdat', { ascending: false }).limit(20);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`user_questions select failed: ${error.message}`);
        assertIsArray(data, 'user_questions result');
        ctx.log('info', `user_questions: ${data.length} rows returned`);
      },
    },

    {
      id: 'uq_rpc_fallback_select',
      name: 'get_user_data RPC for QUESTIONS data type is callable (legacy schema check)',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.rpc_read',
      description:
        'Calls get_user_data RPC for QUESTIONS data type. ' +
        'NOTE: The JSONB fallback path was removed in the 2026-03 refactor — ' +
        'user_questions table is now the only source of truth. ' +
        'This test is kept as a schema check to confirm the RPC still works ' +
        'server-side even though the app no longer calls it for the questions path.',
      tags: ['questions', 'smoke', 'rpc', 'legacy'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['get_user_data RPC still works for QUESTIONS data type (server-side schema)', 'returns null or array', 'no RPC error'],
      doesNotVerify: ['whether the returned data matches user_questions (JSONB path is deprecated)', 'field completeness'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId - cannot call get_user_data'); return; }
        const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTIONS });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : data === null ? 'null' : typeof data });
        if (error) throw new Error(`get_user_data RPC error: ${error.message}`);
        assertNullOrArray(data, 'get_user_data(QUESTIONS)');
        ctx.log('info', `JSONB fallback: ${data ? `array[${data.length}]` : 'null'}`);
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'uq_insert_verify',
      name: 'Insert question and verify persisted',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.insert',
      description: 'Inserts a test question, then selects it back by id. Verifies insert persistence.',
      tags: ['questions', 'write', 'roundtrip'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['insert succeeds', 'inserted row is readable by select', 'id matches'],
      doesNotVerify: ['all fields persisted - only id checked'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const q = { ...makeTestQuestion(runId, 'ins'), user_id: userId };
        ctx.log('info', `Inserting test question id: ${q.id}`);
        const { data: insertData, error: insertError } = await supabase.from('user_questions').insert([q]).select('id');
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: insertData, error: insertError, rowCount: Array.isArray(insertData) ? insertData.length : 0 });
        if (insertError) throw new Error(`Insert failed: ${insertError.message}`);
        // Read back
        const { data: readData, error: readError } = await supabase.from('user_questions').select('id, questiontext, section').eq('id', q.id).eq('user_id', userId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: readData, error: readError, rowCount: readData ? 1 : 0 });
        if (readError) throw new Error(`Read-back failed: ${readError.message}`);
        if (!readData) throw new Error(`Question ${q.id} was inserted but not found on read-back`);
        if (readData.id !== q.id) throw new Error(`ID mismatch: expected ${q.id}, got ${readData.id}`);
        ctx.log('info', 'Insert + read-back confirmed', { id: readData.id });
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const qId = testQuestionId(runId, 'ins');
        const { data, error } = await supabase.from('user_questions').delete().eq('id', qId).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'uq_update_verify',
      name: 'Update question field and verify change persisted',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.update',
      description: 'Inserts a question, updates its questiontext, reads back and verifies the update was persisted.',
      tags: ['questions', 'write', 'update', 'roundtrip'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['update succeeds', 'updated field reflects new value on read-back', 'other fields unchanged'],
      doesNotVerify: ['lastupdated trigger fires'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const q = { ...makeTestQuestion(runId, 'upd'), user_id: userId };
        // Insert
        const { error: insErr } = await supabase.from('user_questions').insert([q]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Pre-insert failed: ${insErr.message}`);
        // Update
        const updatedText = `UPDATED_${runId}`;
        const { error: updErr } = await supabase.from('user_questions').update({ questiontext: updatedText }).eq('id', q.id).eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'update', method: 'update', resource: 'user_questions', response: null, error: updErr, rowCount: updErr ? 0 : 1 });
        if (updErr) throw new Error(`Update failed: ${updErr.message}`);
        // Read back
        const { data: readData, error: readErr } = await supabase.from('user_questions').select('id, questiontext, section').eq('id', q.id).eq('user_id', userId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: readData, error: readErr, rowCount: readData ? 1 : 0 });
        if (readErr) throw new Error(`Read-back failed: ${readErr.message}`);
        if (!readData) throw new Error(`Question ${q.id} not found after update`);
        if (readData.questiontext !== updatedText) {
          throw new Error(`Update not persisted: expected "${updatedText}", got "${readData.questiontext}"`);
        }
        if (readData.section !== q.section) throw new Error(`section changed unexpectedly: ${readData.section}`);
        ctx.log('info', 'Update verified', { id: q.id, newText: updatedText });
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data, error } = await supabase.from('user_questions').delete().eq('id', testQuestionId(runId, 'upd')).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'uq_delete_verify',
      name: 'Delete question and verify gone',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.delete',
      description: 'Inserts a question, deletes it, then re-queries to confirm it is gone.',
      tags: ['questions', 'write', 'delete', 'roundtrip'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['delete succeeds', 'row is gone from re-query', 'cleanup confirmation via re-query'],
      doesNotVerify: ['cascade effects'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const q = { ...makeTestQuestion(runId, 'del'), user_id: userId };
        // Insert
        const { error: insErr } = await supabase.from('user_questions').insert([q]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Pre-insert failed: ${insErr.message}`);
        // Delete
        const { data: delData, error: delErr } = await supabase.from('user_questions').delete().eq('id', q.id).eq('user_id', userId).select('id');
        ctx.recordSupabaseCall({ callType: 'delete', method: 'delete', resource: 'user_questions', response: delData, error: delErr, rowCount: Array.isArray(delData) ? delData.length : 0 });
        if (delErr) throw new Error(`Delete failed: ${delErr.message}`);
        // Re-query confirmation
        const { data: confirmData, error: confirmErr } = await supabase.from('user_questions').select('id').eq('id', q.id).eq('user_id', userId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: confirmData, error: confirmErr, rowCount: confirmData ? 1 : 0 });
        if (confirmErr) throw new Error(`Re-query failed: ${confirmErr.message}`);
        if (confirmData !== null) throw new Error(`Question ${q.id} still exists after delete!`);
        ctx.log('info', 'Delete confirmed: row is gone from re-query');
      },
    },

    {
      id: 'uq_rls_scope',
      name: 'Select returns only own questions (RLS scope)',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.table_read',
      description: 'Queries user_questions without user_id filter. RLS should still only return own rows. Detects RLS misconfiguration.',
      tags: ['questions', 'rls', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['all returned rows have user_id == current user', 'no rows from other users leaked'],
      doesNotVerify: ['what happens when RLS is disabled'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_questions').select('id, user_id').limit(50);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`RLS scope test failed: ${error.message}`);
        assertIsArray(data, 'user_questions');
        const leaked = data.filter((r) => r.user_id !== userId);
        if (leaked.length > 0) {
          throw new Error(`RLS VIOLATION: ${leaked.length} rows from other users were returned`);
        }
        ctx.log('info', `RLS scope verified: ${data.length} rows, all belong to user`);
      },
    },

    // ── STRICT ──────────────────────────────────────────────────────────────
    {
      id: 'uq_full_crud_roundtrip',
      name: 'Full question CRUD roundtrip (insert→read→update→delete→confirm)',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.insert',
      description: 'Complete lifecycle test: insert, verify fields, update a field, verify update, delete, confirm deletion. Every step must succeed.',
      tags: ['questions', 'write', 'crud', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['full CRUD lifecycle works', 'each step confirmed with a real query', 'no phantom rows after delete'],
      doesNotVerify: ['bulk operations', 'concurrent writes'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const q = { ...makeTestQuestion(runId, 'crud'), user_id: userId };

        // 1. Insert
        const { error: insErr } = await supabase.from('user_questions').insert([q]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Insert failed: ${insErr.message}`);

        // 2. Read back and verify key fields
        const { data: r1, error: e1 } = await supabase.from('user_questions').select('id, questiontext, section, domain, correctanswer, user_id').eq('id', q.id).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: r1, error: e1, rowCount: r1 ? 1 : 0 });
        if (e1) throw new Error(`Read-back failed: ${e1.message}`);
        if (!r1) throw new Error('Row not found after insert');
        assertRoundtrip(q, r1, ['section', 'domain', 'correctanswer'], 'post-insert read');

        // 3. Update field
        const newText = `CRUD_UPDATED_${runId}`;
        const { error: updErr } = await supabase.from('user_questions').update({ questiontext: newText }).eq('id', q.id).eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'update', method: 'update', resource: 'user_questions', response: null, error: updErr, rowCount: updErr ? 0 : 1 });
        if (updErr) throw new Error(`Update failed: ${updErr.message}`);

        // 4. Verify update
        const { data: r2, error: e2 } = await supabase.from('user_questions').select('id, questiontext').eq('id', q.id).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: r2, error: e2, rowCount: r2 ? 1 : 0 });
        if (e2) throw new Error(`Post-update read failed: ${e2.message}`);
        if (!r2) throw new Error('Row disappeared after update');
        if (r2.questiontext !== newText) throw new Error(`Update not reflected: got "${r2.questiontext}"`);

        // 5. Delete
        const { data: delData, error: delErr } = await supabase.from('user_questions').delete().eq('id', q.id).eq('user_id', userId).select('id');
        ctx.recordSupabaseCall({ callType: 'delete', method: 'delete', resource: 'user_questions', response: delData, error: delErr, rowCount: Array.isArray(delData) ? delData.length : 0 });
        if (delErr) throw new Error(`Delete failed: ${delErr.message}`);
        if (!delData || delData.length !== 1) throw new Error(`Delete returned unexpected row count: ${JSON.stringify(delData)}`);

        // 6. Confirm gone
        const { data: gone, error: goneErr } = await supabase.from('user_questions').select('id').eq('id', q.id).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: gone, error: goneErr, rowCount: gone ? 1 : 0 });
        if (goneErr) throw new Error(`Confirm-gone query failed: ${goneErr.message}`);
        if (gone !== null) throw new Error(`Row still exists after delete! id=${q.id}`);
        ctx.log('info', 'Full CRUD roundtrip confirmed: insert→read→update→verify→delete→gone');
      },
    },

    {
      id: 'uq_bulk_delete_verify',
      name: 'Bulk delete and verify all gone',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.delete',
      description: 'Inserts 2 test questions, bulk deletes both by id array, then re-queries to confirm both are gone.',
      tags: ['questions', 'write', 'bulk', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['bulk delete by id array works', 'both rows confirmed gone via re-query'],
      doesNotVerify: ['large batch behavior'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const q1 = { ...makeTestQuestion(runId, 'blk1'), user_id: userId };
        const q2 = { ...makeTestQuestion(runId, 'blk2'), user_id: userId };
        const ids = [q1.id, q2.id];

        // Insert both
        const { error: insErr } = await supabase.from('user_questions').insert([q1, q2]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 2 });
        if (insErr) throw new Error(`Bulk insert failed: ${insErr.message}`);

        // Bulk delete
        const { data: delData, error: delErr } = await supabase.from('user_questions').delete().in('id', ids).eq('user_id', userId).select('id');
        ctx.recordSupabaseCall({ callType: 'delete', method: 'delete', resource: 'user_questions', response: delData, error: delErr, rowCount: Array.isArray(delData) ? delData.length : 0 });
        if (delErr) throw new Error(`Bulk delete failed: ${delErr.message}`);
        if (!delData || delData.length !== 2) throw new Error(`Expected 2 deleted rows, got ${delData?.length}`);

        // Confirm both gone
        const { data: remain, error: remErr } = await supabase.from('user_questions').select('id').in('id', ids);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: remain, error: remErr, rowCount: Array.isArray(remain) ? remain.length : 0 });
        if (remErr) throw new Error(`Re-query failed: ${remErr.message}`);
        if (remain && remain.length > 0) throw new Error(`${remain.length} rows still exist after bulk delete`);
        ctx.log('info', 'Bulk delete confirmed: both rows gone');
      },
    },

    // ── VERY STRICT ────────────────────────────────────────────────────────
    {
      id: 'uq_field_integrity',
      name: 'Inserted question has all expected fields',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.insert',
      description: 'Inserts a question with all fields populated, reads back with full select, verifies every expected column is present and correct.',
      tags: ['questions', 'write', 'field-integrity', 'very-strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['all expected columns returned', 'each field value matches what was written', 'no silent field truncation'],
      doesNotVerify: ['passagetext/passageimage fields (not set in test)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const q = { ...makeTestQuestion(runId, 'fi'), user_id: userId };
        const { error: insErr } = await supabase.from('user_questions').insert([q]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Insert failed: ${insErr.message}`);

        const { data, error } = await supabase.from('user_questions').select('*').eq('id', q.id).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: data, error, rowCount: data ? 1 : 0 });
        if (error) throw new Error(`Read-back failed: ${error.message}`);
        if (!data) throw new Error('Row not found after insert');
        assertHasFields(data, ['id', 'user_id', 'origin', 'section', 'domain', 'questiontype', 'questiontext', 'correctanswer', 'difficulty', 'hidden', 'createdat'], 'user_questions row');
        assertRoundtrip(q, data, ['id', 'user_id', 'section', 'domain', 'correctanswer', 'difficulty'], 'field integrity');
        ctx.log('info', 'All fields verified correct', { id: data.id });
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data, error } = await supabase.from('user_questions').delete().eq('id', testQuestionId(runId, 'fi')).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'uq_update_idempotent',
      name: 'Duplicate update is idempotent',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.update',
      description: 'Applies the same update twice to a question. Verifies the result is identical both times (idempotent writes).',
      tags: ['questions', 'write', 'idempotency', 'very-strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['same update applied twice yields same state', 'no duplicate rows created'],
      doesNotVerify: ['lastupdated timestamp behavior'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const q = { ...makeTestQuestion(runId, 'idem'), user_id: userId };
        const { error: insErr } = await supabase.from('user_questions').insert([q]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Insert failed: ${insErr.message}`);

        const newText = `IDEMPOTENT_${runId}`;
        // Apply update twice
        for (let i = 0; i < 2; i++) {
          const { error } = await supabase.from('user_questions').update({ questiontext: newText }).eq('id', q.id).eq('user_id', userId);
          ctx.recordSupabaseCall({ callType: 'update', method: 'update', resource: 'user_questions', response: null, error, rowCount: error ? 0 : 1 });
          if (error) throw new Error(`Update #${i + 1} failed: ${error.message}`);
        }
        // Verify single row with correct value
        const { data, error } = await supabase.from('user_questions').select('id, questiontext').eq('id', q.id).eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Read-back failed: ${error.message}`);
        if (!data || data.length !== 1) throw new Error(`Expected 1 row, got ${data?.length}`);
        if (data[0].questiontext !== newText) throw new Error(`Field mismatch after idempotent update`);
        ctx.log('info', 'Update is idempotent - single row, correct value');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data, error } = await supabase.from('user_questions').delete().eq('id', testQuestionId(runId, 'idem')).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'uq_table_vs_rpc_consistency',
      name: 'Table select count vs get_user_data RPC consistency',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.rpc_read',
      description: 'Compares the row count from direct table select with the array length from get_user_data RPC. They should be consistent (table is source of truth).',
      tags: ['questions', 'cross-validation', 'very-strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['table select row count vs RPC array length are comparable', 'dual path consistency'],
      doesNotVerify: ['exact row-level equality (data may differ if JSONB path is stale)', 'which path is authoritative'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data: tableData, error: tableErr } = await supabase.from('user_questions').select('id').eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: tableData, error: tableErr, rowCount: Array.isArray(tableData) ? tableData.length : 0 });
        if (tableErr) throw new Error(`Table select failed: ${tableErr.message}`);

        const { data: rpcData, error: rpcErr } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTIONS });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data', response: rpcData, error: rpcErr, resultType: Array.isArray(rpcData) ? `array[${rpcData.length}]` : 'null' });
        if (rpcErr) throw new Error(`RPC failed: ${rpcErr.message}`);

        const tableCount = tableData?.length ?? 0;
        const rpcCount = Array.isArray(rpcData) ? rpcData.length : 0;
        ctx.log('info', `Table count: ${tableCount}, RPC count: ${rpcCount}`);
        // Note: these can legitimately differ if one path is stale, but a huge mismatch is suspicious
        if (Math.abs(tableCount - rpcCount) > 10 && tableCount > 0 && rpcCount > 0) {
          throw new Error(`Large count mismatch between table (${tableCount}) and RPC (${rpcCount}) - paths may be out of sync`);
        }
        ctx.assert(true, `Counts: table=${tableCount}, rpc=${rpcCount} (within acceptable range)`);
      },
    },

    // ── NEW: MEDIUM — Bulk Insert ─────────────────────────────────────────────

    {
      id: 'uq_bulk_insert_verify',
      name: 'Bulk insert 3 questions — all 3 appear in re-query',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.bulk_insert',
      description:
        'Inserts an array of 3 questions in one INSERT call (as useUserQuestions.bulkAddQuestions does).' +
        ' Re-queries by their ids and verifies all 3 rows are present.',
      tags: ['questions', 'write', 'bulk', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'INSERT of array of 3 rows succeeds in one call',
        'all 3 rows are immediately visible on SELECT by id',
        'no partial insert — either all or none',
      ],
      doesNotVerify: ['rollback behavior on partial failure', 'ordering of returned rows'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const ids = ['bulk_a', 'bulk_b', 'bulk_c'].map((s) => testQuestionId(runId, s));
        const rows = ids.map((id, i) => ({
          ...makeTestQuestion(runId, `bulk_${i}`),
          id,
          user_id: userId,
          questiontext: `Bulk test question ${i} — ${runId}`,
        }));

        const { error: insertErr } = await supabase.from('user_questions').insert(rows);
        ctx.recordSupabaseCall({
          callType: 'insert',
          method: 'insert',
          resource: 'user_questions',
          response: null,
          error: insertErr,
          rowCount: insertErr ? 0 : rows.length,
        });
        if (insertErr) throw new Error(`Bulk insert failed: ${insertErr.message}`);

        const { data: found, error: selErr } = await supabase
          .from('user_questions')
          .select('id')
          .in('id', ids)
          .eq('user_id', userId);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'user_questions',
          response: found,
          error: selErr,
          rowCount: Array.isArray(found) ? found.length : 0,
        });
        if (selErr) throw new Error(`Re-query failed: ${selErr.message}`);
        if (!Array.isArray(found) || found.length !== 3) {
          throw new Error(`Expected 3 rows after bulk insert, got ${Array.isArray(found) ? found.length : 0}`);
        }
        const foundIds = new Set(found.map((r) => r.id));
        ids.forEach((id) => {
          if (!foundIds.has(id)) throw new Error(`Row ${id} missing from re-query after bulk insert`);
        });
        ctx.log('info', `Bulk insert: 3 rows inserted and verified (${ids.join(', ')})`);
      },
      cleanup: async (ctx) => {
        const ids = ['bulk_a', 'bulk_b', 'bulk_c'].map((s) => testQuestionId(runId, s));
        const { data, error } = await supabase
          .from('user_questions').delete().eq('user_id', userId).in('id', ids).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
      },
    },

    // ── NEW: STRICT — answerChoices JSONB roundtrip ────────────────────────────

    {
      id: 'uq_answerchoices_jsonb_roundtrip',
      name: 'answerchoices JSONB field survives insert/select roundtrip',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.field_integrity',
      description:
        'Inserts a question with a structured answerchoices JSONB value (object with A/B/C/D keys).' +
        ' Reads it back and verifies the JSONB structure is preserved exactly.' +
        ' This covers the MCQ answer format used by QuestionLogger and QuizManager.',
      tags: ['questions', 'write', 'jsonb', 'field_integrity', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'answerchoices JSONB object stored and retrieved correctly',
        'A/B/C/D keys and values survive roundtrip',
        'no silent coercion or truncation of JSONB',
      ],
      doesNotVerify: ['array format answerchoices (only object format tested here)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const qId = testQuestionId(runId, 'jsonb_ac');
        const answerChoices = { A: 'First choice', B: 'Second choice — with punctuation!', C: 'Third (with parens)', D: 'Fourth & last' };

        const { error: insertErr } = await supabase.from('user_questions').insert([{
          id: qId,
          user_id: userId,
          origin: 'user',
          questiontext: `JSONB answerChoices test ${runId}`,
          answerchoices: answerChoices,
          correctanswer: 'B',
          difficulty: 'Easy',
          hidden: false,
          createdat: new Date().toISOString(),
          lastupdated: new Date().toISOString(),
        }]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insertErr, rowCount: insertErr ? 0 : 1 });
        if (insertErr) throw new Error(`Insert failed: ${insertErr.message}`);

        const { data: row, error: selErr } = await supabase
          .from('user_questions').select('id, answerchoices, correctanswer').eq('id', qId).eq('user_id', userId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: row, error: selErr, resultType: row ? 'found' : 'null' });
        if (selErr) throw new Error(`Select failed: ${selErr.message}`);
        if (!row) throw new Error('Row not found after insert');

        const ac = row.answerchoices;
        if (!ac || typeof ac !== 'object') throw new Error(`answerchoices not returned as object: ${JSON.stringify(ac)}`);
        if (ac.A !== 'First choice') throw new Error(`A mismatch: ${ac.A}`);
        if (ac.B !== 'Second choice — with punctuation!') throw new Error(`B mismatch: ${ac.B}`);
        if (ac.C !== 'Third (with parens)') throw new Error(`C mismatch: ${ac.C}`);
        if (ac.D !== 'Fourth & last') throw new Error(`D mismatch: ${ac.D}`);
        if (row.correctanswer !== 'B') throw new Error(`correctanswer mismatch: ${row.correctanswer}`);
        ctx.log('info', 'answerchoices JSONB roundtrip verified (A/B/C/D all correct)');
      },
      cleanup: async (ctx) => {
        const qId = testQuestionId(runId, 'jsonb_ac');
        const { data, error } = await supabase
          .from('user_questions').delete().eq('id', qId).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
      },
    },

    // ── NEW: STRICT — passageimage URL field ──────────────────────────────────

    {
      id: 'uq_passageimage_url_field',
      name: 'passageimage URL field persists in user_questions',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'questions.field_integrity',
      description:
        'Inserts a question with a passageimage URL and reads it back.' +
        ' This covers the image column storage path (non-base64, URL-based)' +
        ' which is the only format kept after the QuizManager sanitization fix.',
      tags: ['questions', 'write', 'image', 'field_integrity', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'passageimage text column accepts and returns a URL string',
        'explanationimage text column accepts and returns a URL string',
      ],
      doesNotVerify: ['actual image loading (that is a UI concern)', 'base64 storage (intentionally not supported)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const qId = testQuestionId(runId, 'img_url');
        const imgUrl = 'https://example.com/passage-image-test.png';
        const expUrl = 'https://example.com/explanation-image-test.svg';

        const { error: insertErr } = await supabase.from('user_questions').insert([{
          id: qId,
          user_id: userId,
          origin: 'user',
          questiontext: `Image URL field test ${runId}`,
          passageimage: imgUrl,
          explanationimage: expUrl,
          correctanswer: 'A',
          hidden: false,
          createdat: new Date().toISOString(),
          lastupdated: new Date().toISOString(),
        }]);
        ctx.recordSupabaseCall({ callType: 'insert', method: 'insert', resource: 'user_questions', response: null, error: insertErr, rowCount: insertErr ? 0 : 1 });
        if (insertErr) throw new Error(`Insert with image URLs failed: ${insertErr.message}`);

        const { data: row, error: selErr } = await supabase
          .from('user_questions')
          .select('passageimage, explanationimage')
          .eq('id', qId)
          .eq('user_id', userId)
          .maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: row, error: selErr, resultType: row ? 'found' : 'null' });
        if (selErr) throw new Error(`Select failed: ${selErr.message}`);
        if (!row) throw new Error('Row not found after insert');
        if (row.passageimage !== imgUrl) throw new Error(`passageimage mismatch: ${row.passageimage}`);
        if (row.explanationimage !== expUrl) throw new Error(`explanationimage mismatch: ${row.explanationimage}`);
        ctx.log('info', 'passageimage and explanationimage URL fields verified');
      },
      cleanup: async (ctx) => {
        const qId = testQuestionId(runId, 'img_url');
        const { data, error } = await supabase
          .from('user_questions').delete().eq('id', qId).eq('user_id', userId).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
      },
    },
  ];
}

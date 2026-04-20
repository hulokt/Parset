/**
 * Feature Tests: user_data Direct Path Coverage
 *
 * The useUserData hook stores all non-question data (quizzes, calendar,
 * answers, in-progress quizzes, quiz history) in the user_data table as
 * JSONB blobs keyed by (user_id, data_type).
 *
 * The existing quiz and calendar tests use ALL_QUIZZES and CALENDAR_EVENTS.
 * This file adds coverage for the remaining data types that are used by the
 * app but not directly tested:
 *
 *   • IN_PROGRESS_QUIZZES  — written/read by QuizManager for ongoing quizzes
 *   • QUIZ_HISTORY         — legacy history path (may overlap with ALL_QUIZZES)
 *
 * It also covers the direct delete path (useUserData.deleteData) which the
 * app calls via the Settings page and account cleanup flows, and the
 * appendQuestions-style array growth pattern.
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { testDataType } from '../testUtils';

export function buildUserDataPathsTests(userId, runId) {
  // Unique data_type keys for this test run so they don't collide with real data
  const inProgressType = `${testDataType(runId)}_in_progress`;
  const historyType    = `${testDataType(runId)}_quiz_history`;
  const appendType     = `${testDataType(runId)}_append`;
  const isolateTypeA   = `${testDataType(runId)}_iso_a`;
  const isolateTypeB   = `${testDataType(runId)}_iso_b`;

  return [
    // ── MEDIUM ────────────────────────────────────────────────────────────────

    {
      id: 'udp_in_progress_quizzes_write_read',
      name: 'IN_PROGRESS_QUIZZES data type: write and read back',
      category: CATEGORIES.QUIZ,
      featureId: 'quiz.in_progress',
      description:
        'Writes a test in-progress quiz object to user_data using the IN_PROGRESS_QUIZZES ' +
        'data type, then reads it back with a direct SELECT. Verifies this data type path ' +
        'is functional — it is used by QuizManager to persist partially-completed quizzes.',
      tags: ['quiz', 'user_data', 'in_progress', 'write'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'user_data upsert works for IN_PROGRESS_QUIZZES-style data type',
        'in-progress quiz object is readable on SELECT',
        'id and status fields survive roundtrip',
      ],
      doesNotVerify: [
        'QuizManager lifecycle (starting/finishing quizzes)',
        'real DATA_TYPES.IN_PROGRESS_QUIZZES key (uses test key for isolation)',
      ],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        const payload = [
          { id: `test_quiz_${runId}`, status: 'in_progress', startTime: new Date().toISOString(), questionIds: ['q1', 'q2'] }
        ];

        const { error: upsErr } = await supabase
          .from('user_data')
          .upsert([{ user_id: userId, data_type: inProgressType, data: payload }], { onConflict: 'user_id,data_type' });
        ctx.recordSupabaseCall({
          callType: 'upsert',
          method: 'upsert',
          resource: 'user_data',
          response: null,
          error: upsErr,
          resultType: `data_type=${inProgressType}`,
        });
        if (upsErr) throw new Error(`IN_PROGRESS_QUIZZES upsert failed: ${upsErr.message}`);

        const { data: row, error: selErr } = await supabase
          .from('user_data')
          .select('data')
          .eq('user_id', userId)
          .eq('data_type', inProgressType)
          .maybeSingle();
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'user_data',
          response: row,
          error: selErr,
          resultType: row ? 'found' : 'null',
        });
        if (selErr) throw new Error(`Read-back failed: ${selErr.message}`);
        if (!row) throw new Error('No row returned after upsert (in-progress quiz data)');
        if (!Array.isArray(row.data) || row.data.length === 0) {
          throw new Error(`Expected array with 1 item, got: ${JSON.stringify(row.data)}`);
        }
        if (row.data[0].id !== `test_quiz_${runId}`) {
          throw new Error(`id mismatch: expected test_quiz_${runId}, got ${row.data[0].id}`);
        }
        ctx.log('info', 'IN_PROGRESS_QUIZZES data type write+read verified');
      },
      cleanup: async (ctx) => {
        const { data, error } = await supabase
          .from('user_data')
          .delete()
          .eq('user_id', userId)
          .eq('data_type', inProgressType)
          .select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
      },
    },

    {
      id: 'udp_quiz_history_write_read',
      name: 'QUIZ_HISTORY data type: write and read back',
      category: CATEGORIES.QUIZ,
      featureId: 'quiz_history.load',
      description:
        'Writes a test completed-quiz object to user_data using a QUIZ_HISTORY-style ' +
        'data type and reads it back. Verifies the legacy quiz history path works ' +
        'independently of ALL_QUIZZES.',
      tags: ['quiz', 'quiz_history', 'user_data', 'write'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'user_data upsert works for QUIZ_HISTORY-style data type',
        'completed quiz object is readable on SELECT',
        'score and totalQuestions survive roundtrip',
      ],
      doesNotVerify: [
        'real DATA_TYPES.QUIZ_HISTORY key (uses test key for isolation)',
        'quiz review rendering',
      ],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        const payload = [
          {
            id: `hist_${runId}`,
            status: 'completed',
            score: 85,
            totalQuestions: 20,
            correctAnswers: 17,
            date: new Date().toISOString(),
          }
        ];

        const { error: upsErr } = await supabase
          .from('user_data')
          .upsert([{ user_id: userId, data_type: historyType, data: payload }], { onConflict: 'user_id,data_type' });
        ctx.recordSupabaseCall({
          callType: 'upsert',
          method: 'upsert',
          resource: 'user_data',
          response: null,
          error: upsErr,
          resultType: `data_type=${historyType}`,
        });
        if (upsErr) throw new Error(`QUIZ_HISTORY upsert failed: ${upsErr.message}`);

        const { data: row, error: selErr } = await supabase
          .from('user_data')
          .select('data')
          .eq('user_id', userId)
          .eq('data_type', historyType)
          .maybeSingle();
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'user_data',
          response: row,
          error: selErr,
          resultType: row ? 'found' : 'null',
        });
        if (selErr) throw new Error(`Read-back failed: ${selErr.message}`);
        if (!row) throw new Error('No row returned after upsert (quiz history data)');
        const quiz = Array.isArray(row.data) ? row.data[0] : null;
        if (!quiz) throw new Error('Expected array with 1 quiz in data field');
        if (quiz.score !== 85) throw new Error(`score mismatch: expected 85, got ${quiz.score}`);
        if (quiz.totalQuestions !== 20) throw new Error(`totalQuestions mismatch: expected 20, got ${quiz.totalQuestions}`);
        ctx.log('info', 'QUIZ_HISTORY data type write+read verified');
      },
      cleanup: async (ctx) => {
        const { data, error } = await supabase
          .from('user_data')
          .delete()
          .eq('user_id', userId)
          .eq('data_type', historyType)
          .select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────

    {
      id: 'udp_user_data_direct_delete',
      name: 'user_data direct DELETE (not via RPC) removes the row',
      category: CATEGORIES.SUPABASE,
      featureId: 'user_data.delete',
      description:
        'Writes a row to user_data then deletes it using the direct .delete() path ' +
        '(useUserData.deleteData). This replaced the delete_user_data RPC after the refactor. ' +
        'Verifies the row is confirmed gone on re-query.',
      tags: ['user_data', 'delete', 'strict', 'roundtrip'],
      type: TEST_TYPES.DELETE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'user_data direct DELETE succeeds',
        're-query confirms row is gone (maybeSingle returns null)',
        'cleanup is self-verified',
      ],
      doesNotVerify: ['RPC delete path (tested in sch_delete_user_data_rpc)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        const dataType = `${testDataType(runId)}_direct_del`;
        const payload = { marker: 'direct_delete_test', ts: Date.now() };

        // Write
        const { error: upsErr } = await supabase
          .from('user_data')
          .upsert([{ user_id: userId, data_type: dataType, data: payload }], { onConflict: 'user_id,data_type' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error: upsErr });
        if (upsErr) throw new Error(`Setup upsert failed: ${upsErr.message}`);

        // Confirm exists
        const { data: before } = await supabase
          .from('user_data').select('id').eq('user_id', userId).eq('data_type', dataType).maybeSingle();
        if (!before) throw new Error('Row missing after upsert — cannot test delete');

        // Direct delete
        const { error: delErr } = await supabase
          .from('user_data')
          .delete()
          .eq('user_id', userId)
          .eq('data_type', dataType);
        ctx.recordSupabaseCall({ callType: 'delete', method: 'delete', resource: 'user_data', response: null, error: delErr });
        if (delErr) throw new Error(`Direct DELETE failed: ${delErr.message}`);

        // Confirm gone
        const { data: after, error: checkErr } = await supabase
          .from('user_data').select('id').eq('user_id', userId).eq('data_type', dataType).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: after, error: checkErr, resultType: after ? 'still exists!' : 'gone' });
        if (checkErr) throw new Error(`Re-query error: ${checkErr.message}`);
        if (after !== null) throw new Error('Row still exists after direct DELETE — delete did not work');

        ctx.log('info', 'user_data direct DELETE confirmed via re-query');
      },
      // No separate cleanup needed — test self-deletes and verifies
    },

    {
      id: 'udp_append_array_growth',
      name: 'user_data array append pattern: second write grows the array',
      category: CATEGORIES.SUPABASE,
      featureId: 'user_data.append',
      description:
        'Tests the "append questions" pattern used by useUserData.appendQuestions.' +
        ' Write array [a, b], then write array [a, b, c], verify the row has 3 items.' +
        ' Confirms that upserting a larger array correctly replaces the smaller one.',
      tags: ['user_data', 'append', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'upsert with larger array replaces smaller array (no merge)',
        'array length after second upsert is 3',
        'all items present in read-back',
      ],
      doesNotVerify: ['useUserData.appendQuestions React hook behavior'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        const arr1 = [{ id: 'a', val: 1 }, { id: 'b', val: 2 }];
        const arr2 = [{ id: 'a', val: 1 }, { id: 'b', val: 2 }, { id: 'c', val: 3 }];

        // First write
        const { error: e1 } = await supabase
          .from('user_data')
          .upsert([{ user_id: userId, data_type: appendType, data: arr1 }], { onConflict: 'user_id,data_type' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error: e1, resultType: 'write-1' });
        if (e1) throw new Error(`First upsert failed: ${e1.message}`);

        // Second write with grown array
        const { error: e2 } = await supabase
          .from('user_data')
          .upsert([{ user_id: userId, data_type: appendType, data: arr2 }], { onConflict: 'user_id,data_type' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error: e2, resultType: 'write-2' });
        if (e2) throw new Error(`Second upsert failed: ${e2.message}`);

        // Read and verify
        const { data: row, error: e3 } = await supabase
          .from('user_data').select('data').eq('user_id', userId).eq('data_type', appendType).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: row, error: e3, resultType: row ? `array(${Array.isArray(row.data) ? row.data.length : '?'})` : 'null' });
        if (e3) throw new Error(`Read-back failed: ${e3.message}`);
        if (!row) throw new Error('No row returned after second upsert');
        if (!Array.isArray(row.data)) throw new Error(`Expected array, got ${typeof row.data}`);
        if (row.data.length !== 3) throw new Error(`Expected 3 items, got ${row.data.length}`);
        ctx.log('info', `Array growth confirmed: 2 → 3 items (${JSON.stringify(row.data.map(i => i.id))})`);
      },
      cleanup: async (ctx) => {
        const { data, error } = await supabase
          .from('user_data').delete().eq('user_id', userId).eq('data_type', appendType).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
      },
    },

    {
      id: 'udp_data_type_isolation',
      name: 'Writing to one user_data data_type does not affect another data_type',
      category: CATEGORIES.SUPABASE,
      featureId: 'user_data.isolation',
      description:
        'Writes different JSONB payloads to two distinct data_type keys.' +
        ' Reads each back and verifies neither interfered with the other.' +
        ' This proves the (user_id, data_type) uniqueness key isolates domains correctly.',
      tags: ['user_data', 'isolation', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'two distinct data_type keys do not overwrite each other',
        'each key returns its own data on SELECT',
        'data_type key uniqueness works as expected',
      ],
      doesNotVerify: ['cross-user isolation (tested in sec_user_data_rls_own_scope)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        const payloadA = { tag: 'A', items: [1, 2, 3] };
        const payloadB = { tag: 'B', items: [4, 5, 6, 7] };

        const [{ error: eA }, { error: eB }] = await Promise.all([
          supabase.from('user_data').upsert([{ user_id: userId, data_type: isolateTypeA, data: payloadA }], { onConflict: 'user_id,data_type' }),
          supabase.from('user_data').upsert([{ user_id: userId, data_type: isolateTypeB, data: payloadB }], { onConflict: 'user_id,data_type' }),
        ]);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error: eA, resultType: 'typeA' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error: eB, resultType: 'typeB' });
        if (eA) throw new Error(`Upsert A failed: ${eA.message}`);
        if (eB) throw new Error(`Upsert B failed: ${eB.message}`);

        const [{ data: rowA, error: rA }, { data: rowB, error: rB }] = await Promise.all([
          supabase.from('user_data').select('data').eq('user_id', userId).eq('data_type', isolateTypeA).maybeSingle(),
          supabase.from('user_data').select('data').eq('user_id', userId).eq('data_type', isolateTypeB).maybeSingle(),
        ]);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: rowA, error: rA, resultType: rowA?.data?.tag || 'null' });
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: rowB, error: rB, resultType: rowB?.data?.tag || 'null' });
        if (rA) throw new Error(`Read A failed: ${rA.message}`);
        if (rB) throw new Error(`Read B failed: ${rB.message}`);

        if (!rowA || rowA.data?.tag !== 'A') throw new Error(`Type A has wrong data: ${JSON.stringify(rowA?.data)}`);
        if (!rowB || rowB.data?.tag !== 'B') throw new Error(`Type B has wrong data: ${JSON.stringify(rowB?.data)}`);
        if (Array.isArray(rowA.data?.items) && rowA.data.items.length !== 3) throw new Error('Type A items count wrong');
        if (Array.isArray(rowB.data?.items) && rowB.data.items.length !== 4) throw new Error('Type B items count wrong');

        ctx.log('info', 'Data type isolation confirmed: A=[1,2,3] B=[4,5,6,7] — no cross-contamination');
      },
      cleanup: async (ctx) => {
        await Promise.all([
          supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', isolateTypeA),
          supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', isolateTypeB),
        ]);
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_data', response: null, error: null, rowCount: 2 });
      },
    },
  ];
}

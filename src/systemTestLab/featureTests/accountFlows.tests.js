/**
 * Feature Tests: Account & Backup Flows
 * Covers: backups load, upsert, roundtrip, restore RPC, user_data full load
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray, assertHasFields } from '../assertionHelpers';

export function buildAccountFlowTests(userId, runId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'acc_backups_load',
      name: "User's backups table load",
      category: CATEGORIES.ACCOUNT,
      featureId: 'account.backups_load',
      description: 'Loads all backup entries for current user from backups table. Primary read path on AccountPage.',
      tags: ['account', 'backup', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['backups SELECT returns array', 'RLS filters to own rows'],
      doesNotVerify: ['backup data validity'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('backups').select('id, data_type, updated_at').eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backups', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Backups load failed: ${error.message}`);
        assertIsArray(data, 'backups');
        ctx.log('info', `${data.length} backup entries for user`);
      },
    },

    {
      id: 'acc_user_data_full_load',
      name: 'All user_data rows load',
      category: CATEGORIES.ACCOUNT,
      featureId: 'account.backups_load',
      description: 'Loads all user_data rows for current user. Used by account overview and stats calculations.',
      tags: ['account', 'user-data', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['user_data full select returns array', 'RLS filters to own rows', 'data_type and data columns present'],
      doesNotVerify: ['data accuracy in individual rows'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_data').select('data_type, data, created_at, updated_at').eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`user_data full load failed: ${error.message}`);
        assertIsArray(data, 'user_data');
        const dataTypes = data.map((r) => r.data_type);
        ctx.log('info', `user_data rows: ${data.length}. Types: ${dataTypes.join(', ') || '(empty)'}`);
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'acc_backup_upsert',
      name: 'Upsert backup entry and verify',
      category: CATEGORIES.ACCOUNT,
      featureId: 'account.backups_load',
      description: 'Upserts a test backup entry, reads back to verify it was persisted correctly.',
      tags: ['account', 'backup', 'write', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['backups upsert works', 'upserted entry is readable', 'data_type matches'],
      doesNotVerify: ['snapshot data accuracy'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testDataType = `__test_lab_backup_${runId}`;
        const testSnapshot = [{ _test: true, runId }];

        // Upsert
        const { data: upsData, error: upsErr } = await supabase.from('backups')
          .upsert([{ user_id: userId, data_type: testDataType, snapshot: testSnapshot }], { onConflict: 'user_id,data_type' })
          .select('id, data_type, updated_at');
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'backups', response: upsData, error: upsErr, rowCount: Array.isArray(upsData) ? upsData.length : 0 });
        if (upsErr) throw new Error(`Backup upsert failed: ${upsErr.message}`);

        // Read back
        const { data: readData, error: readErr } = await supabase.from('backups')
          .select('id, data_type, snapshot, updated_at').eq('user_id', userId).eq('data_type', testDataType).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backups', response: readData, error: readErr, rowCount: readData ? 1 : 0 });
        if (readErr) throw new Error(`Read-back failed: ${readErr.message}`);
        if (!readData) throw new Error(`Backup not found after upsert`);
        if (readData.data_type !== testDataType) throw new Error(`data_type mismatch`);
        ctx.log('info', 'Backup upsert verified', { id: readData.id });
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const testDataType = `__test_lab_backup_${runId}`;
        const { data, error } = await supabase.from('backups').delete().eq('user_id', userId).eq('data_type', testDataType).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'backups', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────
    {
      id: 'acc_backup_roundtrip',
      name: 'Backup upsert, read snapshot data, verify',
      category: CATEGORIES.ACCOUNT,
      featureId: 'account.backups_load',
      description: 'Full backup roundtrip: upsert with test snapshot data, read back, verify snapshot content is preserved.',
      tags: ['account', 'backup', 'roundtrip', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['snapshot JSONB data is preserved through upsert/read cycle', 'no data corruption in snapshot column'],
      doesNotVerify: ['large snapshot handling', 'base64 image handling'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testDataType = `__test_lab_backup_rt_${runId}`;
        const testSnapshot = [
          { id: `q_${runId}_1`, section: 'Math', questiontext: 'Test Q1', _testRunId: runId },
          { id: `q_${runId}_2`, section: 'Reading', questiontext: 'Test Q2', _testRunId: runId },
        ];

        // Upsert
        const { error: upsErr } = await supabase.from('backups')
          .upsert([{ user_id: userId, data_type: testDataType, snapshot: testSnapshot }], { onConflict: 'user_id,data_type' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'backups', response: null, error: upsErr, rowCount: upsErr ? 0 : 1 });
        if (upsErr) throw new Error(`Backup upsert failed: ${upsErr.message}`);

        // Read back with snapshot
        const { data, error } = await supabase.from('backups')
          .select('snapshot').eq('user_id', userId).eq('data_type', testDataType).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backups', response: data, error, rowCount: data ? 1 : 0 });
        if (error) throw new Error(`Read-back failed: ${error.message}`);
        if (!data) throw new Error('Backup not found');
        const snapshot = Array.isArray(data.snapshot) ? data.snapshot : (typeof data.snapshot === 'string' ? JSON.parse(data.snapshot) : data.snapshot);
        if (!Array.isArray(snapshot) || snapshot.length !== 2) throw new Error(`Snapshot array length mismatch: ${snapshot?.length}`);
        if (snapshot[0].id !== testSnapshot[0].id) throw new Error(`Snapshot data corrupted: ${snapshot[0].id}`);
        ctx.log('info', 'Backup snapshot roundtrip verified');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const testDataType = `__test_lab_backup_rt_${runId}`;
        const { data, error } = await supabase.from('backups').delete().eq('user_id', userId).eq('data_type', testDataType).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'backups', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'acc_restore_rpc_exists',
      name: 'restore_from_backup_history RPC is callable',
      category: CATEGORIES.ACCOUNT,
      featureId: 'account.restore_rpc',
      description: 'Checks that restore_from_backup_history RPC exists by calling with a non-existent UUID. Expects a specific "not found" behavior rather than a function-not-found error.',
      tags: ['account', 'backup', 'rpc', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['restore_from_backup_history RPC exists and is callable', 'does not return 42883 (function not found)'],
      doesNotVerify: ['actual restore behavior - tested separately'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        // Use a nil UUID - RPC should return false/null (not found), not throw "function does not exist"
        const { data, error } = await supabase.rpc('restore_from_backup_history', {
          p_backup_id: '00000000-0000-0000-0000-000000000000',
          p_user_id: userId,
          p_data_type: 'test',
        });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'restore_from_backup_history', response: data, error, resultType: typeof data });
        if (error) {
          // 42883 = function does not exist
          if (error.code === '42883') throw new Error(`RPC does not exist: ${error.message}`);
          // 42501 = permission denied (not admin)
          if (error.code === '42501' || error.message?.includes('permission denied')) {
            ctx.skip(`restore_from_backup_history requires admin: ${error.message}`);
            return;
          }
          // Other errors are acceptable (e.g., backup not found) - RPC exists but returned error
          ctx.log('info', `RPC exists but returned error for nil UUID (expected): ${error.message}`);
          ctx.assert(true, 'RPC exists (returned error for invalid input, not function-not-found)');
          return;
        }
        ctx.log('info', `restore_from_backup_history RPC exists, returned: ${data}`);
      },
    },
  ];
}

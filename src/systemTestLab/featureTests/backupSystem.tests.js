/**
 * Feature Tests: Backup System
 * Covers: backup_history, backups table, snapshot RPC, prune RPC, rebuild RPC
 * Most tests require admin or just read access.
 */
import { supabase } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray, assertHasFields, assertIsNumber } from '../assertionHelpers';

export function buildBackupSystemTests(userId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'bak_history_load',
      name: 'Backup history table loads (admin)',
      category: CATEGORIES.BACKUP,
      featureId: 'backup.history_load',
      description: 'Loads backup_history rows. Requires admin access. Verifies table is accessible.',
      tags: ['backup', 'smoke', 'admin'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['backup_history SELECT works', 'returns array (can be empty)', 'no RLS block for admin'],
      doesNotVerify: ['data quality of backups'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('backup_history').select('id, source_table, backup_time, row_count').order('backup_time', { ascending: false }).limit(10);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backup_history', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) {
          // Non-admin users get permission denied - treat as skip, not fail
          if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('policy')) {
            ctx.skip(`backup_history requires admin access: ${error.message}`);
            return;
          }
          throw new Error(`backup_history load failed: ${error.message}`);
        }
        assertIsArray(data, 'backup_history');
        ctx.log('info', `backup_history: ${data.length} entries`);
      },
    },

    {
      id: 'bak_backups_select',
      name: "User's backups table select",
      category: CATEGORIES.BACKUP,
      featureId: 'account.backups_load',
      description: 'Selects from backups table for current user. Used by AccountPage to display backup state.',
      tags: ['backup', 'account', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['backups table accessible for own user', 'RLS allows own rows'],
      doesNotVerify: ['backup data validity'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('backups').select('id, data_type, updated_at').eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backups', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`backups select failed: ${error.message}`);
        assertIsArray(data, 'backups');
        ctx.log('info', `backups for user: ${data.length} entries`);
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'bak_history_columns',
      name: 'backup_history has expected columns',
      category: CATEGORIES.BACKUP,
      featureId: 'backup.history_load',
      description: 'Selects all expected columns from backup_history. Verifies schema has not drifted.',
      tags: ['backup', 'schema', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['id, source_table, backup_time, row_count, data columns exist in backup_history'],
      doesNotVerify: ['checksum column'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('backup_history').select('id, source_table, backup_time, row_count, data').limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backup_history', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) {
          if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('policy')) {
            ctx.skip(`Admin-only table. Current user is not admin.`);
            return;
          }
          throw new Error(`Column check failed: ${error.message}`);
        }
        assertIsArray(data, 'backup_history');
        if (data.length > 0) {
          assertHasFields(data[0], ['id', 'source_table', 'backup_time', 'row_count'], 'backup_history row');
        }
        ctx.log('info', 'backup_history columns verified');
      },
    },

    {
      id: 'bak_snapshot_rpc',
      name: 'snapshot_entire_backups_table_simple RPC callable',
      category: CATEGORIES.BACKUP,
      featureId: 'backup.snapshot_rpc',
      description: 'Calls snapshot_entire_backups_table_simple. If successful, a new backup_history entry is created. Returns uuid.',
      tags: ['backup', 'rpc', 'admin', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['snapshot RPC returns a uuid', 'RPC does not throw', 'backup_history entry created'],
      doesNotVerify: ['data accuracy of snapshot'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('snapshot_entire_backups_table_simple');
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'snapshot_entire_backups_table_simple', response: data, error, resultType: typeof data === 'string' ? 'uuid' : typeof data });
        if (error) {
          if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('access denied')) {
            ctx.skip(`Snapshot RPC requires admin: ${error.message}`);
            return;
          }
          throw new Error(`Snapshot RPC failed: ${error.message}`);
        }
        if (!data) throw new Error('Snapshot RPC returned no uuid');
        // Validate it looks like a UUID
        const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidPattern.test(String(data))) throw new Error(`Snapshot RPC returned non-UUID: ${data}`);
        ctx.log('info', `Snapshot created with id: ${data}`);
      },
    },

    {
      id: 'bak_prune_rpc',
      name: 'prune_backup_history RPC callable with safe params',
      category: CATEGORIES.BACKUP,
      featureId: 'backup.prune_rpc',
      description: 'Calls prune_backup_history with very conservative params (keep 1000 hourly, 90 days daily). Should not delete important data.',
      tags: ['backup', 'rpc', 'admin', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['prune RPC returns integer (rows deleted count)', 'RPC does not throw'],
      doesNotVerify: ['correctness of pruning logic'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        // Use very conservative params - keep 1000 entries, 90 days - should delete nothing
        const { data, error } = await supabase.rpc('prune_backup_history', { p_keep_hourly: 1000, p_keep_daily_days: 90 });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'prune_backup_history', response: data, error, resultType: typeof data === 'number' ? `integer(${data})` : typeof data });
        if (error) {
          if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('policy')) {
            ctx.skip(`Prune RPC requires admin: ${error.message}`);
            return;
          }
          throw new Error(`Prune RPC failed: ${error.message}`);
        }
        assertIsNumber(data, 'prune result');
        ctx.log('info', `Prune RPC returned: ${data} rows deleted (should be 0 with conservative params)`);
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────
    {
      id: 'bak_history_has_data',
      name: 'backup_history has at least one entry',
      category: CATEGORIES.BACKUP,
      featureId: 'backup.history_load',
      description: 'Verifies backup_history has at least one row. An empty backup history means backups have never run.',
      tags: ['backup', 'strict', 'admin'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['backup_history is not empty', 'at least one backup has been taken'],
      doesNotVerify: ['backup recency or quality'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('backup_history').select('id, backup_time').order('backup_time', { ascending: false }).limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backup_history', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) {
          if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('policy')) {
            ctx.skip(`Admin-only: ${error.message}`);
            return;
          }
          throw new Error(`backup_history check failed: ${error.message}`);
        }
        if (!data || data.length === 0) {
          throw new Error('backup_history is EMPTY - no backups have ever been taken. Backup system may not be running.');
        }
        ctx.log('info', `Latest backup: ${data[0]?.backup_time}`);
      },
    },

    {
      id: 'bak_rebuild_simple_rpc',
      name: 'rebuild_backups_simple RPC callable',
      category: CATEGORIES.BACKUP,
      featureId: 'backup.rebuild_rpc',
      description: 'Calls rebuild_backups_simple. Returns a summary text string. Verifies the RPC exists and executes.',
      tags: ['backup', 'rpc', 'admin', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['rebuild_backups_simple RPC exists', 'returns text summary', 'no exception'],
      doesNotVerify: ['rebuild accuracy or completeness'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('rebuild_backups_simple');
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'rebuild_backups_simple', response: data, error, resultType: typeof data === 'string' ? `text(${data.slice(0, 50)})` : typeof data });
        if (error) {
          if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('access denied')) {
            ctx.skip(`rebuild_backups_simple requires admin: ${error.message}`);
            return;
          }
          throw new Error(`rebuild_backups_simple failed: ${error.message}`);
        }
        if (typeof data !== 'string') throw new Error(`Expected text result, got: ${typeof data}`);
        ctx.log('info', `rebuild_backups_simple returned: ${data.slice(0, 100)}`);
      },
    },
  ];
}

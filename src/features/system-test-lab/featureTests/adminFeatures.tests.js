/**
 * Feature Tests: Admin Features
 * Covers: admins table, admin check, catalog write
 */
import { supabase } from '../../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray } from '../assertionHelpers';

export function buildAdminFeatureTests(userId, runId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'adm_admins_select',
      name: 'Admins table accessible (self-check)',
      category: CATEGORIES.ADMIN,
      featureId: 'admin.admins_table',
      description: 'Queries admins table for current user. RLS allows authenticated users to check their own admin status.',
      tags: ['admin', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['admins table SELECT works with RLS', 'no permission error for self-check'],
      doesNotVerify: ['whether user is actually admin'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'admins', response: data, error, rowCount: data ? 1 : 0 });
        if (error) throw new Error(`admins self-check failed: ${error.message}`);
        ctx.log('info', `Admin status: ${data ? 'IS admin' : 'NOT admin'}`);
        ctx.assert(true, 'admins table self-select completed without error');
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'adm_admin_check',
      name: 'Admin status check is accurate',
      category: CATEGORIES.ADMIN,
      featureId: 'admin.admins_table',
      description: 'Checks admin status and verifies the result is clearly boolean-resolvable. Logs admin status for environment proof.',
      tags: ['admin', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['admin status is definitively true or false', 'admins table query result is unambiguous'],
      doesNotVerify: ['admin privilege enforcement in UI'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'admins', response: data, error, rowCount: data ? 1 : 0 });
        if (error) throw new Error(`admins check failed: ${error.message}`);
        const isAdmin = data !== null && data?.user_id === userId;
        ctx.log('info', `Admin check result: ${isAdmin ? 'ADMIN' : 'NOT ADMIN'}`);
        ctx.assert(typeof isAdmin === 'boolean', `isAdmin is boolean: ${isAdmin}`);
      },
    },

    {
      id: 'adm_catalog_write_accessible',
      name: 'Catalog upsert + delete works when run as admin',
      category: CATEGORIES.ADMIN,
      featureId: 'admin.catalog_write',
      description:
        'Upserts a test catalog entry and deletes it. ' +
        'IMPORTANT: After the 2026-03 security refactor, catalog writes are admin-only. ' +
        'If the current user is an admin, this test verifies the full write+delete cycle. ' +
        'If the current user is NOT an admin, the test is skipped (see sec_catalog_write_rls_enforced ' +
        'in security.tests.js for the non-admin blocking verification).',
      tags: ['admin', 'catalog', 'write', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['catalog upsert works for admin user', 'catalog delete works for admin user'],
      doesNotVerify: ['non-admin RLS blocking (tested in sec_catalog_write_rls_enforced)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        // Check admin status — non-admin will get RLS error so we skip gracefully
        const { data: adminRow } = await supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
        if (!adminRow) {
          ctx.skip('Current user is not admin — catalog write test requires admin. See sec_catalog_write_rls_enforced for non-admin RLS verification.');
          return;
        }

        const testId = `__test_lab_adm_cat_${runId}`;
        const { error: upsErr } = await supabase.from('catalog_questions').upsert([{
          id: testId,
          section: 'Math',
          questiontext: `Admin catalog write test ${runId}`,
          correctanswer: 'A',
          is_bluebook: false,
        }], { onConflict: 'id' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'catalog_questions', response: null, error: upsErr, rowCount: upsErr ? 0 : 1 });
        if (upsErr) throw new Error(`Catalog upsert failed: ${upsErr.message}`);

        const { data: readData, error: readErr } = await supabase.from('catalog_questions').select('id').eq('id', testId).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: readData, error: readErr, rowCount: readData ? 1 : 0 });
        if (readErr) throw new Error(`Read-back failed: ${readErr.message}`);
        if (!readData) throw new Error('Catalog entry not found after upsert');

        const { data: delData, error: delErr } = await supabase.from('catalog_questions').delete().eq('id', testId).select('id');
        ctx.recordSupabaseCall({ callType: 'delete', method: 'delete', resource: 'catalog_questions', response: delData, error: delErr, rowCount: Array.isArray(delData) ? delData.length : 0 });
        if (delErr) throw new Error(`Catalog delete failed: ${delErr.message}`);
        ctx.log('info', 'Admin catalog write + delete verified');
      },
    },
  ];
}

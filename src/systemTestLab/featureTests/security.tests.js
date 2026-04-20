/**
 * Feature Tests: Security & RLS Enforcement
 *
 * Cross-cutting security tests that verify Row-Level Security policies are
 * actually enforced at the database level, not just guarded client-side.
 *
 * These tests are distinct from functional tests — they deliberately probe
 * permission boundaries and verify that the system rejects what it should.
 *
 * Key assertions:
 *   - catalog_questions mutations are admin-only (after 20260307 migration)
 *   - user_data rows are scoped to the authenticated user
 *   - backups rows are scoped to the authenticated user
 *   - admins table reflects only the current user (no cross-user leakage)
 *   - catalog SELECT is open to all authenticated users
 */
import { supabase } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { TEST_PREFIX } from '../testUtils';

export function buildSecurityTests(userId, runId) {
  return [
    // ── EASY ────────────────────────────────────────────────────────────────────

    {
      id: 'sec_catalog_select_open',
      name: 'catalog_questions SELECT is open to all authenticated users',
      category: CATEGORIES.ADMIN,
      featureId: 'catalog.read',
      description:
        'Verifies that any authenticated user can SELECT from catalog_questions.' +
        ' The catalog is a shared read-only resource for regular users.' +
        ' The RLS policy "catalog select for all authenticated" must be present.',
      tags: ['security', 'catalog', 'rls', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'authenticated user can SELECT catalog_questions without error',
        'RLS SELECT policy is not accidentally blocking normal users',
      ],
      doesNotVerify: ['what is returned — only that access is not blocked'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase
          .from('catalog_questions')
          .select('id, section')
          .limit(5);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'catalog_questions',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error) throw new Error(`catalog_questions SELECT failed: ${error.message}`);
        ctx.log('info', `catalog_questions SELECT: ${data.length} rows accessible`);
        ctx.assert(true, 'Catalog SELECT is open to authenticated user');
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────

    {
      id: 'sec_catalog_write_rls_enforced',
      name: 'catalog_questions mutations require admin — RLS enforced server-side',
      category: CATEGORIES.ADMIN,
      featureId: 'catalog.write',
      description:
        'Attempts to INSERT into catalog_questions. ' +
        'If the current user is admin: the INSERT must succeed (then is cleaned up). ' +
        'If the current user is NOT admin: the INSERT must fail with an RLS/permission error. ' +
        'CRITICAL: if this test is run as a non-admin and it PASSES (insert succeeds), ' +
        'it is a security failure — non-admins must never write to the shared catalog.',
      tags: ['security', 'catalog', 'rls', 'admin'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'admin catalog INSERT succeeds (when run as admin)',
        'non-admin catalog INSERT fails with RLS error (when run as non-admin)',
        'no silent write-through for non-admin users',
      ],
      doesNotVerify: [
        'multi-user RLS isolation (requires two separate sessions)',
        'UPDATE and DELETE (tested in adm_catalog_write_accessible)',
      ],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        // Determine admin status via admins table (same check as useIsAdmin hook)
        const { data: adminRow, error: adminErr } = await supabase
          .from('admins')
          .select('user_id')
          .eq('user_id', userId)
          .maybeSingle();
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'admins',
          response: adminRow,
          error: adminErr,
          resultType: adminRow ? 'admin' : 'non-admin',
        });
        if (adminErr) throw new Error(`Admin check failed: ${adminErr.message}`);
        const isAdmin = adminRow !== null;
        ctx.log('info', `Current user is admin: ${isAdmin}`);

        const testId = `${TEST_PREFIX}sec_cat_${runId}`;
        const testRow = {
          id: testId,
          origin: 'catalog',
          section: 'Math',
          questiontype: 'MCQ',
          questiontext: `Security RLS test ${runId}`,
          correctanswer: 'A',
          hidden: true,
        };

        const { error: insertErr } = await supabase
          .from('catalog_questions')
          .insert([testRow]);
        ctx.recordSupabaseCall({
          callType: 'insert',
          method: 'insert',
          resource: 'catalog_questions',
          response: null,
          error: insertErr,
          resultType: insertErr ? `blocked:${insertErr.code}` : 'allowed',
        });

        if (isAdmin) {
          // Admin path: INSERT must succeed
          if (insertErr) {
            throw new Error(`Admin catalog INSERT failed unexpectedly: ${insertErr.message}`);
          }
          ctx.log('info', 'Admin INSERT succeeded — cleaning up');
          // Cleanup immediately
          await supabase.from('catalog_questions').delete().eq('id', testId);
          ctx.assert(true, 'Admin can INSERT catalog questions (expected)');
        } else {
          // Non-admin path: INSERT must be blocked
          if (!insertErr) {
            // CRITICAL SECURITY FAILURE — clean up the leaked row then fail
            await supabase.from('catalog_questions').delete().eq('id', testId);
            throw new Error(
              'SECURITY FAILURE: Non-admin successfully inserted into catalog_questions! ' +
              'The admin-only RLS policy (migration 20260307_security_refactor.sql) ' +
              'may not have been applied to this database.'
            );
          }
          const isRlsError =
            insertErr.code === '42501' ||
            insertErr.message?.toLowerCase().includes('row-level security') ||
            insertErr.message?.toLowerCase().includes('violates') ||
            insertErr.message?.toLowerCase().includes('permission denied');
          if (!isRlsError) {
            throw new Error(
              `Expected RLS/permission error but got: code=${insertErr.code} message=${insertErr.message}`
            );
          }
          ctx.log('info', `Non-admin correctly blocked from catalog INSERT: ${insertErr.message.slice(0, 80)}`);
          ctx.assert(true, 'Non-admin catalog INSERT rejected by RLS (expected)');
        }
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────

    {
      id: 'sec_user_data_rls_own_scope',
      name: 'user_data SELECT without explicit user_id filter returns only own rows',
      category: CATEGORIES.SUPABASE,
      featureId: 'user_data.rls',
      description:
        'Queries user_data without an explicit .eq("user_id") filter in the request.' +
        ' RLS must ensure only the authenticated user\'s rows are returned.' +
        ' Any row belonging to a different user_id is a data leak.',
      tags: ['security', 'rls', 'user_data', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'user_data SELECT (no user_id filter) returns rows only for current user',
        'RLS prevents cross-user data leakage on user_data',
      ],
      doesNotVerify: ['INSERT/UPDATE/DELETE RLS', 'row-level fields beyond user_id'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        // Deliberately omit user_id filter to rely purely on RLS
        const { data, error } = await supabase
          .from('user_data')
          .select('user_id, data_type')
          .limit(50);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'user_data',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error) throw new Error(`user_data RLS scope check failed: ${error.message}`);
        if (!Array.isArray(data)) throw new Error('Expected array from user_data SELECT');

        const leaked = data.filter((row) => row.user_id !== userId);
        if (leaked.length > 0) {
          throw new Error(
            `RLS LEAK: ${leaked.length} user_data row(s) from other users returned without filter!` +
            ` Other user_ids: ${[...new Set(leaked.map((r) => r.user_id))].join(', ')}`
          );
        }
        ctx.log('info', `user_data RLS: ${data.length} rows, all belong to current user`);
        ctx.assert(true, 'user_data RLS scoped correctly to current user');
      },
    },

    {
      id: 'sec_backups_rls_own_scope',
      name: 'backups SELECT without user_id filter returns only own rows',
      category: CATEGORIES.SUPABASE,
      featureId: 'account.backups_load',
      description:
        'Queries the backups table without an explicit user_id filter.' +
        ' RLS must restrict results to the authenticated user\'s own rows.' +
        ' AccountPage relies on this isolation to prevent cross-user backup access.',
      tags: ['security', 'rls', 'backups', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'backups SELECT (no user_id filter) returns only current user\'s rows',
        'RLS prevents cross-user backup visibility',
      ],
      doesNotVerify: ['backup data content', 'INSERT/DELETE RLS on backups'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        // Deliberately omit user_id filter
        const { data, error } = await supabase
          .from('backups')
          .select('user_id, data_type')
          .limit(50);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'backups',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error) throw new Error(`backups RLS scope check failed: ${error.message}`);
        if (!Array.isArray(data)) throw new Error('Expected array from backups SELECT');

        const leaked = data.filter((row) => row.user_id !== userId);
        if (leaked.length > 0) {
          throw new Error(
            `RLS LEAK: ${leaked.length} backup row(s) from other users visible without filter!` +
            ` Other user_ids: ${[...new Set(leaked.map((r) => r.user_id))].join(', ')}`
          );
        }
        ctx.log('info', `backups RLS: ${data.length} rows, all belong to current user`);
        ctx.assert(true, 'backups RLS scoped correctly to current user');
      },
    },

    {
      id: 'sec_admins_table_no_other_users',
      name: 'admins table SELECT returns only current user row (no cross-user leakage)',
      category: CATEGORIES.ADMIN,
      featureId: 'admin.admins_table',
      description:
        'Queries admins table without an explicit user_id filter.' +
        ' RLS must restrict the result to at most one row: the current user\'s own row.' +
        ' Any row with a different user_id is a policy gap or misconfiguration.',
      tags: ['security', 'rls', 'admins', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'admins SELECT (no user_id filter) returns 0 or 1 rows — only current user',
        'no admin rows from other users leak through RLS',
      ],
      doesNotVerify: ['INSERT/UPDATE/DELETE on admins', 'full admin list (requires service role)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        // Omit user_id filter — RLS should scope to own row only
        const { data, error } = await supabase
          .from('admins')
          .select('user_id')
          .limit(20);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'admins',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error) throw new Error(`admins RLS check failed: ${error.message}`);
        if (!Array.isArray(data)) throw new Error('Expected array from admins SELECT');

        const leaked = data.filter((row) => row.user_id !== userId);
        if (leaked.length > 0) {
          throw new Error(
            `RLS LEAK: ${leaked.length} admin row(s) from other users visible! ` +
            `Returned user_ids: ${data.map((r) => r.user_id.slice(0, 8) + '...').join(', ')}`
          );
        }
        ctx.log('info', `admins RLS: ${data.length} rows (0 = not admin, 1 = admin) — no leak`);
        ctx.assert(true, 'admins table returns only current user row or empty (no cross-user leak)');
      },
    },
  ];
}

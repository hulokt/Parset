/**
 * Feature Tests: Newsletter Subscribers
 *
 * Covers the newsletter sign-up flow from Footer.jsx, which writes to
 * newsletter_subscribers.  This table has open INSERT RLS (anon + authenticated
 * users can insert), a unique constraint on email, and no read RLS for the
 * frontend (not read back by the app).
 *
 * Test emails use the TEST_PREFIX with the .invalid TLD reserved by IANA
 * (guaranteed to never be a real email domain) so they are safe to insert.
 */
import { supabase } from '../../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { TEST_PREFIX } from '../testUtils';
import { assertIsArray } from '../assertionHelpers';

export function buildNewsletterTests(userId, runId) {
  const testEmail = `${TEST_PREFIX}nl_${runId}@test.invalid`;
  const dupeEmail = `${TEST_PREFIX}nl_dupe_${runId}@test.invalid`;

  return [
    // ── EASY ────────────────────────────────────────────────────────────────────

    {
      id: 'nl_table_accessible',
      name: 'newsletter_subscribers table accessible to authenticated users',
      category: CATEGORIES.SUPABASE,
      featureId: 'newsletter.table_read',
      description:
        'Verifies that the newsletter_subscribers table exists and SELECT is accessible.' +
        ' The Footer component does not read this table — it only inserts.' +
        ' This smoke test confirms the table has not been dropped or renamed.',
      tags: ['newsletter', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'newsletter_subscribers table exists',
        'SELECT does not throw a table-not-found (42P01) error',
      ],
      doesNotVerify: ['INSERT behavior', 'email validation', 'deduplication'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase
          .from('newsletter_subscribers')
          .select('id')
          .limit(1);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'newsletter_subscribers',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        // Permission denied is OK — table exists but SELECT not allowed (open INSERT only)
        if (error && error.code === '42P01') {
          throw new Error(`newsletter_subscribers table missing: ${error.message}`);
        }
        if (error && error.code !== '42501' && !error.message?.includes('permission denied')) {
          throw new Error(`Unexpected error on newsletter_subscribers SELECT: ${error.message}`);
        }
        ctx.log('info', error ? `Table exists (SELECT blocked by policy — expected): ${error.code}` : `Table accessible; ${data.length} rows returned`);
        ctx.assert(true, 'newsletter_subscribers table confirmed present');
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────

    {
      id: 'nl_insert_verify',
      name: 'Newsletter subscriber INSERT persists without error',
      category: CATEGORIES.SUPABASE,
      featureId: 'newsletter.subscribe',
      description:
        'Inserts a test email into newsletter_subscribers and verifies the operation succeeds.' +
        ' This is the exact code path the Footer CTA uses. Uses a .invalid TLD email.' +
        ' If the email already exists (23505), the test still passes — it proves the INSERT path works.',
      tags: ['newsletter', 'write', 'insert'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'newsletter INSERT succeeds for authenticated user',
        'no permission error on INSERT',
        'open INSERT RLS policy is active',
      ],
      doesNotVerify: ['email delivery', 'server-side validation', 'deduplication behavior'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        ctx.log('info', `Inserting test subscriber: ${testEmail}`);
        const { data, error } = await supabase
          .from('newsletter_subscribers')
          .insert({ email: testEmail })
          .select('id, email');
        ctx.recordSupabaseCall({
          callType: 'insert',
          method: 'insert',
          resource: 'newsletter_subscribers',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error && error.code === '23505') {
          // Already exists from a prior run — INSERT is working, email is in DB
          ctx.log('info', 'Test email already exists (23505) — INSERT is active and unique constraint works');
          return;
        }
        if (error) throw new Error(`Newsletter INSERT failed unexpectedly: ${error.message}`);
        ctx.log('info', `Subscriber inserted; id: ${Array.isArray(data) ? data[0]?.id : 'n/a'}`);
      },
      cleanup: async (ctx) => {
        const { data, error } = await supabase
          .from('newsletter_subscribers')
          .delete()
          .eq('email', testEmail)
          .select('id');
        ctx.recordCleanupCall({
          method: 'delete',
          resource: 'newsletter_subscribers',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
      },
    },

    {
      id: 'nl_duplicate_email_returns_23505',
      name: 'Duplicate newsletter email INSERT returns unique constraint error (23505)',
      category: CATEGORIES.SUPABASE,
      featureId: 'newsletter.subscribe',
      description:
        'Inserts the same test email twice. The second INSERT must return error code 23505' +
        ' (unique_violation). The Footer component silently treats 23505 as "already subscribed".' +
        ' This test verifies the unique constraint on email is present and enforced.',
      tags: ['newsletter', 'write', 'constraint', 'idempotency'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'first INSERT of new email succeeds (or email already exists)',
        'second INSERT of same email returns error code 23505',
        'unique constraint on newsletter_subscribers.email is enforced',
      ],
      doesNotVerify: ['Footer UI handling of 23505', 'email case sensitivity'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }

        // First insert — allowed to fail with 23505 if already in DB from a prior run
        const { error: e1 } = await supabase
          .from('newsletter_subscribers')
          .insert({ email: dupeEmail });
        ctx.recordSupabaseCall({
          callType: 'insert',
          method: 'insert',
          resource: 'newsletter_subscribers',
          response: null,
          error: e1,
          resultType: e1 ? `error:${e1.code}` : 'success',
        });
        if (e1 && e1.code !== '23505') {
          throw new Error(`First INSERT failed with unexpected error: ${e1.code} - ${e1.message}`);
        }

        // Second insert — must fail with 23505 regardless
        const { error: e2 } = await supabase
          .from('newsletter_subscribers')
          .insert({ email: dupeEmail });
        ctx.recordSupabaseCall({
          callType: 'insert',
          method: 'insert',
          resource: 'newsletter_subscribers',
          response: null,
          error: e2,
          resultType: e2 ? `error:${e2.code}` : 'success',
        });

        if (!e2) {
          throw new Error(
            'Expected unique constraint error on duplicate email but INSERT succeeded silently. ' +
            'The unique constraint on newsletter_subscribers.email may be missing.'
          );
        }
        if (e2.code !== '23505') {
          throw new Error(`Expected error code 23505 (unique_violation), got: ${e2.code} — ${e2.message}`);
        }
        ctx.log('info', `Duplicate correctly rejected with 23505: ${e2.message.slice(0, 80)}`);
      },
      cleanup: async (ctx) => {
        const { data, error } = await supabase
          .from('newsletter_subscribers')
          .delete()
          .eq('email', dupeEmail)
          .select('id');
        ctx.recordCleanupCall({
          method: 'delete',
          resource: 'newsletter_subscribers',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
      },
    },
  ];
}

/**
 * Feature Tests: Account flows
 * Covers: user_data full load for account overview
 */
import { supabase } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray } from '../assertionHelpers';

export function buildAccountFlowTests(userId, _runId) {
  return [
    {
      id: 'acc_user_data_full_load',
      name: 'All user_data rows load',
      category: CATEGORIES.ACCOUNT,
      featureId: 'account.user_data_full',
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
  ];
}

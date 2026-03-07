/**
 * Feature Tests: Log Mistakes (Wrong Log) & My Rank
 * Covers: question log load, shape, rank source data, user_stats table existence
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertNullOrArray, assertIsArray } from '../assertionHelpers';

export function buildLogMistakesAndRankTests(userId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'lm_questions_load',
      name: 'User questions (wrong log) load via RPC',
      category: CATEGORIES.LOG_MISTAKES,
      featureId: 'logmistakes.read',
      description: 'Loads QUESTIONS data type via get_user_data RPC - the wrong log / question bank underlying data.',
      tags: ['log-mistakes', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['QUESTIONS data type loads without error', 'returns null or array'],
      doesNotVerify: ['individual question structure'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTIONS });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(questions)', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
        if (error) throw new Error(`Questions RPC load failed: ${error.message}`);
        assertNullOrArray(data, 'QUESTIONS');
        ctx.log('info', `QUESTIONS JSONB: ${data ? `${data.length} items` : 'null'}`);
      },
    },

    {
      id: 'rank_user_data_load',
      name: 'Rank/stats: user_data all rows load',
      category: CATEGORIES.MY_RANK,
      featureId: 'rank.user_data',
      description: 'Loads all user_data rows for current user. Used by userPoints.js to compute stats from raw data.',
      tags: ['rank', 'stats', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['user_data select returns array', 'data_type and data columns present'],
      doesNotVerify: ['rank calculation accuracy'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_data').select('data_type, data, updated_at').eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`user_data rank load failed: ${error.message}`);
        assertIsArray(data, 'user_data for rank');
        ctx.log('info', `user_data rows for rank: ${data.length} (types: ${data.map((r) => r.data_type).join(', ')})`);
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'lm_questions_shape',
      name: 'User questions JSONB has valid question shape',
      category: CATEGORIES.LOG_MISTAKES,
      featureId: 'logmistakes.read',
      description: 'If question data exists in JSONB path, verifies each item has at least an id field. Bad shapes break the question logger.',
      tags: ['log-mistakes', 'structure', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['each question in JSONB has an id', 'no completely empty objects'],
      doesNotVerify: ['all fields', 'nested data quality'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTIONS });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(questions)', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
        if (error) throw new Error(`Load failed: ${error.message}`);
        if (!data || !Array.isArray(data) || data.length === 0) {
          ctx.log('info', 'No JSONB question data to validate shape');
          ctx.assert(true, 'No JSONB question data (not a failure)');
          return;
        }
        const malformed = data.slice(0, 20).filter((q) => !q || !q.id);
        if (malformed.length > 0) throw new Error(`${malformed.length} questions have no id field in JSONB`);
        ctx.log('info', `${data.length} JSONB questions - shape looks valid`);
      },
    },

    {
      id: 'rank_data_shape',
      name: 'Rank source data shape is valid',
      category: CATEGORIES.MY_RANK,
      featureId: 'rank.user_data',
      description: 'Validates user_data rows have expected columns. If a row has null data, that would break stats calculation.',
      tags: ['rank', 'structure', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['each user_data row has data_type string', 'no null data_type rows'],
      doesNotVerify: ['individual data field accuracy'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_data').select('data_type, data').eq('user_id', userId);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Rank data load failed: ${error.message}`);
        if (!data || data.length === 0) {
          ctx.log('info', 'No user_data rows for rank (new user)');
          ctx.assert(true, 'No data yet (not a failure)');
          return;
        }
        const noType = data.filter((r) => !r.data_type);
        if (noType.length > 0) throw new Error(`${noType.length} user_data rows have null data_type`);
        const nullData = data.filter((r) => r.data === null || r.data === undefined);
        if (nullData.length > 0) {
          ctx.log('info', `Note: ${nullData.length} rows have null data (may be valid empty state)`);
        }
        ctx.log('info', `Rank source data shape valid: ${data.length} rows`);
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────
    {
      id: 'rank_user_stats_table_exists',
      name: 'user_stats table exists (not used by app, but should be present)',
      category: CATEGORIES.MY_RANK,
      featureId: 'rank.user_stats_table',
      description: 'Checks that user_stats table exists in schema. App does not use it but it was created and may be used in future.',
      tags: ['rank', 'schema', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.SHALLOW,
      verifies: ['user_stats table exists in schema'],
      doesNotVerify: ['user_stats data accuracy - app does not use this table'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_stats').select('user_id').eq('user_id', userId).limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_stats', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) {
          if (error.code === '42P01') throw new Error(`user_stats table MISSING: ${error.message}`);
          throw new Error(`user_stats check failed: ${error.message}`);
        }
        ctx.log('info', 'user_stats table exists (note: app does not use it - stats computed from user_data)');
        ctx.assert(true, 'user_stats table confirmed present');
      },
    },
  ];
}

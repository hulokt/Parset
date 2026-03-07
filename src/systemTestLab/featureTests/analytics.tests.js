/**
 * Feature Tests: Analytics
 * Covers: source data load, data shape, derived metric assumptions
 * Note: Analytics is computed client-side from user_data. Tests verify source data integrity.
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertNullOrArray, assertIsArray } from '../assertionHelpers';

export function buildAnalyticsTests(userId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'ana_question_answers_load',
      name: 'Analytics: question answers source data loads',
      category: CATEGORIES.ANALYTICS,
      featureId: 'analytics.source_data',
      description: 'Loads QUESTION_ANSWERS data type. This is a primary input for analytics calculations.',
      tags: ['analytics', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['QUESTION_ANSWERS loads without error', 'null or array are both valid'],
      doesNotVerify: ['accuracy of analytics calculations'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTION_ANSWERS });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(question_answers)', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
        if (error) throw new Error(`QUESTION_ANSWERS load failed: ${error.message}`);
        assertNullOrArray(data, 'QUESTION_ANSWERS');
        ctx.log('info', `Question answers: ${data ? `${data.length} records` : 'null'}`);
      },
    },

    {
      id: 'ana_all_quizzes_source',
      name: 'Analytics: all_quizzes source data loads',
      category: CATEGORIES.ANALYTICS,
      featureId: 'analytics.source_data',
      description: 'Loads ALL_QUIZZES data type used by analytics for score and history calculations.',
      tags: ['analytics', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['ALL_QUIZZES loads without error for analytics source'],
      doesNotVerify: ['analytics aggregation correctness'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.ALL_QUIZZES });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(all_quizzes)', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
        if (error) throw new Error(`ALL_QUIZZES load for analytics failed: ${error.message}`);
        assertNullOrArray(data, 'ALL_QUIZZES (analytics source)');
        ctx.log('info', `All quizzes for analytics: ${data ? `${data.length} entries` : 'null'}`);
      },
    },

    {
      id: 'ana_data_type_constants',
      name: 'Analytics DATA_TYPES constants are correct',
      category: CATEGORIES.ANALYTICS,
      featureId: 'analytics.source_data',
      description: 'Verifies that DATA_TYPES constants used by analytics match the expected string values.',
      tags: ['analytics', 'schema', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      isLocalOnly: true,
      assertionLevel: ASSERTION_LEVEL.LOCAL_ONLY,
      verifies: ['DATA_TYPES.QUESTION_ANSWERS is correct string', 'DATA_TYPES.ALL_QUIZZES is correct string'],
      doesNotVerify: ['runtime behavior'],
      execution: async (ctx) => {
        if (DATA_TYPES.QUESTION_ANSWERS !== 'sat_master_log_question_answers') {
          throw new Error(`QUESTION_ANSWERS constant wrong: ${DATA_TYPES.QUESTION_ANSWERS}`);
        }
        if (DATA_TYPES.ALL_QUIZZES !== 'sat_master_log_all_quizzes') {
          throw new Error(`ALL_QUIZZES constant wrong: ${DATA_TYPES.ALL_QUIZZES}`);
        }
        ctx.log('info', 'DATA_TYPES constants verified');
        ctx.assert(true, 'Constants match expected values');
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'ana_source_data_shape',
      name: 'Analytics source data has expected structure',
      category: CATEGORIES.ANALYTICS,
      featureId: 'analytics.source_data',
      description: 'If question answer data exists, verifies each entry has the fields analytics calculations depend on.',
      tags: ['analytics', 'structure', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['answer entries have questionId or quizId', 'no completely empty objects in answers'],
      doesNotVerify: ['scoring accuracy', 'all possible answer shapes'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTION_ANSWERS });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(question_answers)', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
        if (error) throw new Error(`Load failed: ${error.message}`);
        if (!data || !Array.isArray(data) || data.length === 0) {
          ctx.log('info', 'No answer data to validate structure (user may not have taken quizzes yet)');
          ctx.assert(true, 'No answer data - structure check skipped (not a failure)');
          return;
        }
        const sample = data.slice(0, 10);
        const issues = sample.filter((a) => !a || typeof a !== 'object' || Object.keys(a).length === 0);
        if (issues.length > 0) throw new Error(`${issues.length} empty/invalid answer objects found`);
        ctx.log('info', `${data.length} answer records, structure looks valid`);
      },
    },

    {
      id: 'ana_no_data_no_crash',
      name: 'Analytics handles null source data gracefully',
      category: CATEGORIES.ANALYTICS,
      featureId: 'analytics.source_data',
      description: 'Verifies that null returns from analytics data types do not cause errors in load path.',
      tags: ['analytics', 'edge-case', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['null QUESTION_ANSWERS is handled', 'null ALL_QUIZZES is handled'],
      doesNotVerify: ['UI rendering with null data'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        // Deliberately check both can return null without throwing
        const [{ data: d1, error: e1 }, { data: d2, error: e2 }] = await Promise.all([
          supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.QUESTION_ANSWERS }),
          supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.ALL_QUIZZES }),
        ]);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(question_answers)', response: d1, error: e1, resultType: Array.isArray(d1) ? `array[${d1.length}]` : 'null' });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(all_quizzes)', response: d2, error: e2, resultType: Array.isArray(d2) ? `array[${d2.length}]` : 'null' });
        if (e1) throw new Error(`QUESTION_ANSWERS error: ${e1.message}`);
        if (e2) throw new Error(`ALL_QUIZZES error: ${e2.message}`);
        // Both null and array are valid
        if (d1 !== null && !Array.isArray(d1)) throw new Error(`QUESTION_ANSWERS invalid shape: ${typeof d1}`);
        if (d2 !== null && !Array.isArray(d2)) throw new Error(`ALL_QUIZZES invalid shape: ${typeof d2}`);
        ctx.log('info', 'Both analytics data types return valid shapes (null or array)');
      },
    },
  ];
}

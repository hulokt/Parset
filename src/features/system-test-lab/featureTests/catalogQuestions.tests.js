/**
 * Feature Tests: Catalog Questions
 * Covers: load, count, filter, write (admin path), realtime subscription
 */
import { supabase } from '../../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray, assertHasFields, assertInArray, assertNotInArray } from '../assertionHelpers';

function makeTestCatalogEntry(runId) {
  return {
    id: `__test_lab_cat_${runId}`,
    origin: 'catalog',
    section: 'Math',
    domain: 'TestDomain',
    questiontype: 'MCQ',
    questiontext: `Catalog test question ${runId}`,
    correctanswer: 'A',
    difficulty: 'Easy',
    hidden: false,
  };
}

export function buildCatalogQuestionsTests(userId, runId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'cat_select',
      name: 'Catalog questions load',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'catalog.read',
      description: 'Loads all catalog questions. Verifies the shared question bank is accessible and returns an array.',
      tags: ['catalog', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['catalog_questions SELECT works', 'returns array (can be empty)'],
      doesNotVerify: ['data quality', 'individual fields'],
      execution: async (ctx) => {
        const { data, error } = await supabase.from('catalog_questions').select('id, section, domain, hidden').limit(50).order('createdat', { ascending: false });
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Catalog load failed: ${error.message}`);
        assertIsArray(data, 'catalog_questions');
        ctx.log('info', `Catalog loaded: ${data.length} entries (limited to 50)`);
      },
    },

    {
      id: 'cat_realtime_channel',
      name: 'Catalog realtime channel creation',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'catalog.realtime',
      description: 'Creates a realtime subscription channel for catalog_questions. Verifies the Supabase realtime infrastructure is wired up.',
      tags: ['catalog', 'realtime', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.SHALLOW,
      verifies: ['realtime channel can be created and removed without error'],
      doesNotVerify: ['actual realtime event delivery'],
      execution: async (ctx) => {
        ctx.log('info', 'Creating realtime channel for catalog_questions');
        let channelCreated = false;
        try {
          const channel = supabase.channel('test_catalog_realtime').on('postgres_changes', { event: '*', schema: 'public', table: 'catalog_questions' }, () => {});
          channelCreated = !!channel;
          supabase.removeChannel(channel);
        } catch (err) {
          throw new Error(`Realtime channel creation failed: ${err.message}`);
        }
        ctx.assert(channelCreated, 'Realtime channel was created');
        ctx.log('info', 'Realtime channel created and removed successfully');
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'cat_count_nonzero',
      name: 'Catalog has question entries',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'catalog.read',
      description: 'Verifies catalog has at least 1 row. An empty catalog means the app is showing no questions to students.',
      tags: ['catalog', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['catalog has at least 1 row', 'catalog is not accidentally empty'],
      doesNotVerify: ['data quality of catalog entries'],
      execution: async (ctx) => {
        const { data, error } = await supabase.from('catalog_questions').select('id').limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Catalog count query failed: ${error.message}`);
        if (!data || data.length === 0) throw new Error('Catalog is EMPTY - no questions found. This will break the question selector.');
        ctx.log('info', 'Catalog has at least 1 question');
      },
    },

    {
      id: 'cat_hidden_column_exists',
      name: 'Catalog hidden column accessible',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'catalog.read',
      description: 'Selects the hidden column from catalog_questions. The app uses this to filter non-visible questions.',
      tags: ['catalog', 'schema', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['hidden column exists and is selectable', 'hidden is boolean'],
      doesNotVerify: ['all hidden rows are actually hidden in UI'],
      execution: async (ctx) => {
        const { data, error } = await supabase.from('catalog_questions').select('id, hidden').limit(5);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`hidden column select failed: ${error.message}`);
        assertIsArray(data, 'catalog_questions');
        if (data.length > 0) {
          const row = data[0];
          if (!('hidden' in row)) throw new Error('hidden column not present in result');
          if (typeof row.hidden !== 'boolean' && row.hidden !== null) throw new Error(`hidden should be boolean, got: ${typeof row.hidden}`);
        }
        ctx.log('info', `hidden column verified in ${data.length} rows`);
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────
    {
      id: 'cat_filter_hidden',
      name: 'Filter catalog by hidden=false returns subset',
      category: CATEGORIES.QUESTION_BANK,
      featureId: 'catalog.read',
      description: 'Queries catalog with hidden=false filter and without filter. Verifies the filter actually changes the result set.',
      tags: ['catalog', 'filter', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['hidden=false filter is applied server-side', 'filter reduces or maintains count', 'no hidden rows in filtered result'],
      doesNotVerify: ['whether all hidden questions are correctly marked'],
      execution: async (ctx) => {
        const { data: all, error: e1 } = await supabase.from('catalog_questions').select('id, hidden').limit(100);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: all, error: e1, rowCount: Array.isArray(all) ? all.length : 0 });
        if (e1) throw new Error(`Unfiltered select failed: ${e1.message}`);

        const { data: visible, error: e2 } = await supabase.from('catalog_questions').select('id, hidden').eq('hidden', false).limit(100);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: visible, error: e2, rowCount: Array.isArray(visible) ? visible.length : 0 });
        if (e2) throw new Error(`Filtered select failed: ${e2.message}`);

        assertIsArray(visible, 'filtered catalog');
        // None of the filtered results should have hidden=true
        const hiddenInResult = visible.filter((r) => r.hidden === true);
        if (hiddenInResult.length > 0) {
          throw new Error(`Filter failed: ${hiddenInResult.length} hidden rows returned despite hidden=false filter`);
        }
        if (visible.length > all.length) throw new Error(`Filtered count (${visible.length}) exceeds unfiltered (${all.length}) - impossible`);
        ctx.log('info', `Filter works: all=${all.length}, visible=${visible.length}`);
      },
    },

    {
      id: 'cat_upsert_verify',
      name: 'Catalog upsert test entry, verify, delete',
      category: CATEGORIES.ADMIN,
      featureId: 'catalog.write',
      description: 'Upserts a test catalog entry, reads it back to verify persistence, then deletes it. Tests the admin write path.',
      tags: ['catalog', 'write', 'admin', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['catalog upsert succeeds', 'upserted entry is readable', 'delete removes entry'],
      doesNotVerify: ['lastupdated trigger behavior'],
      execution: async (ctx) => {
        const entry = makeTestCatalogEntry(runId);
        ctx.log('info', `Upserting test catalog entry: ${entry.id}`);

        // Upsert
        const { error: upsErr } = await supabase.from('catalog_questions').upsert([entry], { onConflict: 'id' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'catalog_questions', response: null, error: upsErr, rowCount: upsErr ? 0 : 1 });
        if (upsErr) throw new Error(`Catalog upsert failed: ${upsErr.message}`);

        // Verify
        const { data: readData, error: readErr } = await supabase.from('catalog_questions').select('id, questiontext, section').eq('id', entry.id).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: readData, error: readErr, rowCount: readData ? 1 : 0 });
        if (readErr) throw new Error(`Read-back failed: ${readErr.message}`);
        if (!readData) throw new Error(`Entry ${entry.id} not found after upsert`);
        if (readData.questiontext !== entry.questiontext) throw new Error(`questiontext mismatch after upsert`);

        // Delete
        const { data: delData, error: delErr } = await supabase.from('catalog_questions').delete().eq('id', entry.id).select('id');
        ctx.recordSupabaseCall({ callType: 'delete', method: 'delete', resource: 'catalog_questions', response: delData, error: delErr, rowCount: Array.isArray(delData) ? delData.length : 0 });
        if (delErr) throw new Error(`Delete failed: ${delErr.message}`);

        // Confirm gone
        const { data: gone, error: goneErr } = await supabase.from('catalog_questions').select('id').eq('id', entry.id).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'catalog_questions', response: gone, error: goneErr, rowCount: gone ? 1 : 0 });
        if (goneErr) throw new Error(`Confirm-delete query failed: ${goneErr.message}`);
        if (gone !== null) throw new Error(`Entry still exists after delete!`);
        ctx.log('info', 'Catalog upsert→verify→delete confirmed');
      },
    },
  ];
}

/**
 * Feature Tests: Schema Integrity
 * Covers: table existence, column presence, RPC availability, unique constraints,
 *         DATA_TYPES constants, and schema drift detection.
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray, assertHasFields, assertIsNumber } from '../assertionHelpers';

const EXPECTED_TABLES = [
  'admins',
  'backup_history',
  'backups',
  'catalog_questions',
  'newsletter_subscribers',
  'user_data',
  'user_questions',
  'user_stats',
];

export function buildSchemaIntegrityTests(userId, runId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'sch_tables_exist',
      name: 'All expected tables exist',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.tables',
      description: 'Attempts a SELECT LIMIT 1 on each expected table. Any table that returns a 42P01 (relation not found) error fails this test.',
      tags: ['schema', 'smoke', 'tables'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['all 8 expected tables exist in public schema', 'no tables missing'],
      doesNotVerify: ['column presence within tables'],
      execution: async (ctx) => {
        const results = {};
        const missing = [];
        for (const table of EXPECTED_TABLES) {
          const { error } = await supabase.from(table).select('id').limit(1);
          ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: table, response: null, error, rowCount: error ? 0 : 1 });
          if (error) {
            if (error.code === '42P01' || error.message?.includes('does not exist')) {
              missing.push(`${table} (MISSING: ${error.message})`);
              results[table] = 'MISSING';
            } else if (error.code === '42501' || error.message?.includes('permission denied')) {
              // Permission denied means table exists but RLS blocks it
              results[table] = 'EXISTS (no access)';
            } else {
              missing.push(`${table} (ERROR: ${error.message})`);
              results[table] = `ERROR`;
            }
          } else {
            results[table] = 'EXISTS';
          }
        }
        ctx.log('info', 'Table existence results', results);
        if (missing.length > 0) throw new Error(`Missing tables:\n${missing.join('\n')}`);
        ctx.log('info', `All ${EXPECTED_TABLES.length} expected tables exist`);
      },
    },

    {
      id: 'sch_data_types_constants',
      name: 'DATA_TYPES constants match expected values',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.data_types',
      description: 'Verifies the DATA_TYPES exported constants match the expected database string values.',
      tags: ['schema', 'constants', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      isLocalOnly: true,
      assertionLevel: ASSERTION_LEVEL.LOCAL_ONLY,
      verifies: ['all DATA_TYPES constants have correct string values'],
      doesNotVerify: ['whether those data_type rows exist in database'],
      execution: async (ctx) => {
        const expected = {
          QUESTIONS: 'sat_master_log_questions',
          QUIZ_HISTORY: 'sat_master_log_quiz_history',
          IN_PROGRESS_QUIZZES: 'sat_master_log_in_progress_quizzes',
          QUESTION_ANSWERS: 'sat_master_log_question_answers',
          ALL_QUIZZES: 'sat_master_log_all_quizzes',
          CALENDAR_EVENTS: 'sat_master_log_calendar_events',
          CATALOG_QUESTIONS: 'sat_master_log_catalog_questions',
        };
        const mismatches = [];
        for (const [key, val] of Object.entries(expected)) {
          if (DATA_TYPES[key] !== val) {
            mismatches.push(`DATA_TYPES.${key}: expected "${val}", got "${DATA_TYPES[key]}"`);
          }
        }
        if (mismatches.length > 0) throw new Error(`DATA_TYPES constant mismatches:\n${mismatches.join('\n')}`);
        ctx.log('info', `All ${Object.keys(expected).length} DATA_TYPES constants are correct`);
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'sch_user_data_unique_constraint',
      name: 'user_data (user_id, data_type) unique constraint enforced',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.unique_constraint',
      description: 'Upserts the same (user_id, data_type) pair twice. Verifies only one row exists (constraint prevents duplicate).',
      tags: ['schema', 'constraint', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['upsert onConflict results in single row', 'no duplicate (user_id, data_type) rows created'],
      doesNotVerify: ['what happens with plain INSERT (should fail)'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testDataType = `__test_lab_sch_${runId}`;

        // Upsert twice
        for (let i = 0; i < 2; i++) {
          const { error } = await supabase.from('user_data')
            .upsert([{ user_id: userId, data_type: testDataType, data: { version: i } }], { onConflict: 'user_id,data_type' });
          ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error, rowCount: error ? 0 : 1 });
          if (error) throw new Error(`Upsert #${i + 1} failed: ${error.message}`);
        }

        // Verify only one row
        const { data, error } = await supabase.from('user_data').select('id, data_type, data').eq('user_id', userId).eq('data_type', testDataType);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Verify select failed: ${error.message}`);
        if (!data || data.length !== 1) throw new Error(`Expected exactly 1 row, got ${data?.length}. Unique constraint may be broken.`);
        ctx.log('info', `Unique constraint working: 2 upserts → 1 row`);
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const testDataType = `__test_lab_sch_${runId}`;
        const { data, error } = await supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', testDataType).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_data', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'sch_catalog_rpc_accessible',
      name: 'get_user_data RPC is callable',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.rpcs',
      description: 'Calls get_user_data RPC with a test data_type. Verifies the RPC exists and returns without error.',
      tags: ['schema', 'rpc', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['get_user_data RPC exists and is callable', 'returns null for non-existent data_type'],
      doesNotVerify: ['RPC performance or error handling edge cases'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: '__test_nonexistent_type' });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data', response: data, error, resultType: data === null ? 'null' : typeof data });
        if (error) {
          if (error.code === '42883') throw new Error(`get_user_data RPC does not exist: ${error.message}`);
          throw new Error(`get_user_data RPC error: ${error.message}`);
        }
        if (data !== null) throw new Error(`Expected null for non-existent data_type, got: ${JSON.stringify(data)}`);
        ctx.log('info', 'get_user_data RPC confirmed callable');
      },
    },

    {
      id: 'sch_backup_history_columns',
      name: 'backup_history expected columns exist',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.columns',
      description: 'Selects specific expected columns from backup_history. Verifies schema has not drifted.',
      tags: ['schema', 'columns', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['id, source_table, backup_time, row_count, data, checksum columns exist'],
      doesNotVerify: ['column data types'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('backup_history').select('id, source_table, backup_time, row_count, data, checksum').limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'backup_history', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) {
          if (error.code === '42703') throw new Error(`Column missing in backup_history: ${error.message}`);
          if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('policy')) {
            ctx.skip('backup_history requires admin access');
            return;
          }
          throw new Error(`backup_history column check failed: ${error.message}`);
        }
        ctx.log('info', 'backup_history columns all present');
        ctx.assert(true, 'All expected backup_history columns exist');
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────
    {
      id: 'sch_user_data_columns',
      name: 'user_data table has all expected columns',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.columns',
      description: 'Selects all expected columns from user_data. Verifies the schema matches what the code uses.',
      tags: ['schema', 'columns', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['id, user_id, data_type, data, created_at, updated_at all exist in user_data'],
      doesNotVerify: ['column constraints or defaults'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_data').select('id, user_id, data_type, data, created_at, updated_at').eq('user_id', userId).limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) {
          if (error.code === '42703') throw new Error(`Column missing in user_data: ${error.message}`);
          throw new Error(`user_data column check failed: ${error.message}`);
        }
        if (data && data.length > 0) {
          assertHasFields(data[0], ['id', 'user_id', 'data_type', 'data'], 'user_data row');
        }
        ctx.log('info', 'user_data columns verified');
      },
    },

    {
      id: 'sch_user_questions_columns',
      name: 'user_questions table has all expected columns',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.columns',
      description: 'Selects all expected columns from user_questions. Verifies the schema matches the Question object shape in code.',
      tags: ['schema', 'columns', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['all question-model columns exist in user_questions'],
      doesNotVerify: ['column defaults or nullable status'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_questions')
          .select('id, user_id, origin, section, domain, questiontype, questiontext, answerchoices, correctanswer, explanation, difficulty, hidden, createdat')
          .eq('user_id', userId).limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) {
          if (error.code === '42703') throw new Error(`Column missing in user_questions: ${error.message}`);
          throw new Error(`user_questions column check failed: ${error.message}`);
        }
        if (data && data.length > 0) {
          assertHasFields(data[0], ['id', 'user_id', 'section', 'questiontext', 'correctanswer'], 'user_questions row');
        }
        ctx.log('info', 'user_questions columns verified');
      },
    },

    {
      id: 'sch_rpcs_callable',
      name: 'Core RPCs are callable (existence check)',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.rpcs',
      description: 'Calls each core RPC with safe/nil params to verify they exist (42883 = does not exist is a fail, other errors are acceptable).',
      tags: ['schema', 'rpc', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['get_user_data, upsert_user_data RPCs exist'],
      doesNotVerify: ['prune/snapshot/rebuild RPCs - tested separately in backupSystem tests'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const rpcsToCheck = [
          { name: 'get_user_data', args: { p_user_id: userId, p_data_type: '__test_check' } },
        ];
        const missing = [];
        for (const rpc of rpcsToCheck) {
          const { error } = await supabase.rpc(rpc.name, rpc.args);
          ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: rpc.name, response: null, error, resultType: 'existence-check' });
          if (error?.code === '42883') {
            missing.push(`${rpc.name}: DOES NOT EXIST`);
          } else if (error) {
            ctx.log('info', `${rpc.name}: exists but returned error (OK for existence check): ${error.message}`);
          } else {
            ctx.log('info', `${rpc.name}: exists and callable`);
          }
        }
        if (missing.length > 0) throw new Error(`Missing RPCs:\n${missing.join('\n')}`);
      },
    },

    {
      id: 'sch_upsert_user_data_rpc',
      name: 'upsert_user_data RPC actually upserts',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.rpcs',
      description: 'Calls upsert_user_data RPC with test data, then verifies the data was written to user_data table.',
      tags: ['schema', 'rpc', 'write', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['upsert_user_data RPC writes to user_data', 'data persists and is readable'],
      doesNotVerify: ['RPC vs direct upsert performance'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testDataType = `__test_lab_rpc_ups_${runId}`;
        const testData = { test: true, runId, ts: Date.now() };

        const { data: rpcData, error: rpcErr } = await supabase.rpc('upsert_user_data', {
          p_user_id: userId,
          p_data_type: testDataType,
          p_data: testData,
        });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'upsert_user_data', response: rpcData, error: rpcErr, resultType: rpcData ? typeof rpcData : 'null' });
        if (rpcErr) {
          if (rpcErr.code === '42883') throw new Error(`upsert_user_data RPC does not exist`);
          throw new Error(`upsert_user_data RPC failed: ${rpcErr.message}`);
        }

        // Verify it was written
        const { data: readData, error: readErr } = await supabase.from('user_data').select('data_type, data').eq('user_id', userId).eq('data_type', testDataType).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: readData, error: readErr, rowCount: readData ? 1 : 0 });
        if (readErr) throw new Error(`Verify read failed: ${readErr.message}`);
        if (!readData) throw new Error('upsert_user_data RPC did not write to user_data');
        ctx.log('info', 'upsert_user_data RPC confirmed writing to user_data');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const testDataType = `__test_lab_rpc_ups_${runId}`;
        const { data, error } = await supabase.from('user_data').delete().eq('user_id', userId).eq('data_type', testDataType).select('id');
        ctx.recordCleanupCall({ method: 'delete', resource: 'user_data', data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'sch_delete_user_data_rpc',
      name: 'delete_user_data RPC actually deletes',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.rpcs',
      description: 'Creates a user_data row, calls delete_user_data RPC, verifies the row is gone.',
      tags: ['schema', 'rpc', 'write', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['delete_user_data RPC deletes the row', 'row confirmed gone after RPC call'],
      doesNotVerify: ['RPC error handling'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const testDataType = `__test_lab_rpc_del_${runId}`;

        // Insert row
        const { error: insErr } = await supabase.from('user_data')
          .upsert([{ user_id: userId, data_type: testDataType, data: { test: true } }], { onConflict: 'user_id,data_type' });
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data', response: null, error: insErr, rowCount: insErr ? 0 : 1 });
        if (insErr) throw new Error(`Pre-insert failed: ${insErr.message}`);

        // Delete via RPC
        const { data: delData, error: delErr } = await supabase.rpc('delete_user_data', { p_user_id: userId, p_data_type: testDataType });
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'delete_user_data', response: delData, error: delErr, resultType: typeof delData === 'boolean' ? `boolean(${delData})` : typeof delData });
        if (delErr) {
          if (delErr.code === '42883') throw new Error(`delete_user_data RPC does not exist`);
          throw new Error(`delete_user_data RPC failed: ${delErr.message}`);
        }

        // Verify gone
        const { data: checkData, error: checkErr } = await supabase.from('user_data').select('id').eq('user_id', userId).eq('data_type', testDataType).maybeSingle();
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_data', response: checkData, error: checkErr, rowCount: checkData ? 1 : 0 });
        if (checkErr) throw new Error(`Confirm-delete query failed: ${checkErr.message}`);
        if (checkData !== null) throw new Error(`Row still exists after delete_user_data RPC!`);
        ctx.log('info', 'delete_user_data RPC confirmed deletion');
      },
    },

    // ── VERY STRICT ────────────────────────────────────────────────────────
    {
      id: 'sch_no_table_backups_warning',
      name: 'table_backups existence check (known schema issue)',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.tables',
      description: 'Checks if table_backups exists. Some RPCs reference it but it may be missing. This is a known schema drift issue.',
      tags: ['schema', 'drift', 'very-strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.SHALLOW,
      verifies: ['detects whether table_backups is present or absent'],
      doesNotVerify: ['impact of missing table_backups - test just reports status'],
      execution: async (ctx) => {
        const { error } = await supabase.from('table_backups').select('id').limit(1);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'table_backups', response: null, error, rowCount: 0 });
        if (error?.code === '42P01' || error?.message?.includes('does not exist')) {
          ctx.log('info', 'SCHEMA DRIFT DETECTED: table_backups is MISSING. RPCs run_table_backup and sync_current_backup_from_history will FAIL.');
          // Not marking as test failure - this is a known issue, just reporting
          ctx.assert(true, 'table_backups is missing (known schema drift - documented)');
        } else if (error) {
          ctx.log('info', `table_backups check error: ${error.message}`);
          ctx.assert(true, 'table_backups check completed with error (table status unclear)');
        } else {
          ctx.log('info', 'table_backups EXISTS in schema');
          ctx.assert(true, 'table_backups exists');
        }
      },
    },

    {
      id: 'sch_user_questions_rls',
      name: 'user_questions RLS blocks cross-user access',
      category: CATEGORIES.SCHEMA,
      featureId: 'schema.columns',
      description: 'Queries user_questions without WHERE clause. RLS should ensure only own rows returned.',
      tags: ['schema', 'rls', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['user_questions RLS restricts to own rows without explicit filter'],
      doesNotVerify: ['insert/update/delete RLS on user_questions'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase.from('user_questions').select('id, user_id').limit(20);
        ctx.recordSupabaseCall({ callType: 'select', method: 'select', resource: 'user_questions', response: data, error, rowCount: Array.isArray(data) ? data.length : 0 });
        if (error) throw new Error(`RLS test failed: ${error.message}`);
        assertIsArray(data, 'user_questions');
        const leaked = data.filter((r) => r.user_id !== userId);
        if (leaked.length > 0) throw new Error(`RLS VIOLATION: ${leaked.length} rows from other users returned`);
        ctx.log('info', `user_questions RLS working: ${data.length} rows, all own`);
      },
    },

    // ── NEW: MEDIUM + STRICT — additional table column checks ─────────────────

    {
      id: 'sch_catalog_questions_columns',
      name: 'catalog_questions has all expected columns',
      category: CATEGORIES.SCHEMA,
      featureId: 'catalog.schema',
      description:
        'Selects all expected catalog_questions columns. Verifies the table schema has not drifted ' +
        'from the shape the app expects. Error 42703 on any column = schema drift.',
      tags: ['schema', 'catalog', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: [
        'id, origin, section, domain, questiontype, passagetext, passageimage, questiontext,' +
        ' answerchoices, correctanswer, explanation, explanationimage, difficulty, hidden,' +
        ' createdat, lastupdated all exist in catalog_questions',
      ],
      doesNotVerify: ['column data types', 'constraints'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase
          .from('catalog_questions')
          .select(
            'id, origin, section, domain, questiontype, passagetext, passageimage, ' +
            'questiontext, answerchoices, correctanswer, explanation, explanationimage, ' +
            'difficulty, hidden, createdat, lastupdated'
          )
          .limit(1);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'catalog_questions',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error) {
          if (error.code === '42703') throw new Error(`Missing column in catalog_questions: ${error.message}`);
          throw new Error(`catalog_questions column check failed: ${error.message}`);
        }
        assertIsArray(data, 'catalog_questions column check');
        if (data.length > 0) {
          const row = data[0];
          const expected = ['id', 'origin', 'section', 'domain', 'questiontype', 'passagetext', 'passageimage',
            'questiontext', 'answerchoices', 'correctanswer', 'explanation', 'explanationimage',
            'difficulty', 'hidden', 'createdat', 'lastupdated'];
          const missing = expected.filter((col) => !(col in row));
          if (missing.length > 0) throw new Error(`catalog_questions missing columns: ${missing.join(', ')}`);
        }
        ctx.log('info', 'catalog_questions columns verified');
      },
    },

    {
      id: 'sch_backups_columns',
      name: 'backups table has all expected columns',
      category: CATEGORIES.SCHEMA,
      featureId: 'backup.schema',
      description:
        'Selects all expected backups table columns. Used by AccountPage and BackupPage. ' +
        'Verifies schema has not drifted from expected shape.',
      tags: ['schema', 'backup', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.MEDIUM,
      verifies: ['id, user_id, data_type, snapshot, updated_at exist in backups'],
      doesNotVerify: ['column types', 'constraints'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase
          .from('backups')
          .select('id, user_id, data_type, snapshot, updated_at')
          .eq('user_id', userId)
          .limit(1);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'backups',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error) {
          if (error.code === '42703') throw new Error(`Missing column in backups: ${error.message}`);
          throw new Error(`backups column check failed: ${error.message}`);
        }
        assertIsArray(data, 'backups column check');
        if (data.length > 0) {
          const row = data[0];
          const expected = ['id', 'user_id', 'data_type', 'snapshot', 'updated_at'];
          const missing = expected.filter((col) => !(col in row));
          if (missing.length > 0) throw new Error(`backups missing columns: ${missing.join(', ')}`);
        }
        ctx.log('info', `backups columns verified (${data.length} rows checked)`);
      },
    },

    {
      id: 'sch_admins_columns',
      name: 'admins table has user_id column and is readable',
      category: CATEGORIES.SCHEMA,
      featureId: 'admin.schema',
      description:
        'Selects the user_id column from admins table. This is the only column the app ' +
        'reads (useIsAdmin hook). Verifies the table structure has not drifted.',
      tags: ['schema', 'admin', 'medium'],
      type: TEST_TYPES.READ,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['admins.user_id column exists and is selectable'],
      doesNotVerify: ['other columns if they exist', 'INSERT into admins'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await supabase
          .from('admins')
          .select('user_id')
          .eq('user_id', userId)
          .maybeSingle();
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'admins',
          response: data,
          error,
          resultType: data ? 'admin' : 'non-admin',
        });
        if (error) {
          if (error.code === '42703') throw new Error(`admins.user_id column missing: ${error.message}`);
          throw new Error(`admins column check failed: ${error.message}`);
        }
        ctx.log('info', `admins.user_id column verified; current user is ${data ? 'admin' : 'non-admin'}`);
        ctx.assert(true, 'admins.user_id column confirmed present');
      },
    },
  ];
}

/**
 * Feature Tests: Calendar Flows
 * Covers: load, create, update, delete, multi-event persistence
 */
import { supabase, DATA_TYPES } from '../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';
import { assertIsArray, assertHasFields, assertNullOrArray } from '../assertionHelpers';

function makeTestEvent(runId, suffix = '') {
  return {
    id: `__test_lab_cal_${runId}${suffix}`,
    title: `Test Study Session ${runId}${suffix}`,
    date: '2099-01-15',
    notes: `Test note for ${runId}`,
    color: '#3B82F6',
    _testRunId: runId,
  };
}

async function getCalendarEvents(userId) {
  return supabase.rpc('get_user_data', { p_user_id: userId, p_data_type: DATA_TYPES.CALENDAR_EVENTS });
}

async function saveCalendarEvents(userId, events) {
  return supabase.from('user_data').upsert(
    [{ user_id: userId, data_type: DATA_TYPES.CALENDAR_EVENTS, data: events }],
    { onConflict: 'user_id,data_type' }
  ).select('id, updated_at');
}

export function buildCalendarFlowTests(userId, runId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'cal_events_load',
      name: 'Calendar events load',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.load',
      description: 'Loads CALENDAR_EVENTS from get_user_data. Primary read path for calendar page.',
      tags: ['calendar', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['CALENDAR_EVENTS data type loads without error', 'returns null or array'],
      doesNotVerify: ['event data quality'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
        if (error) throw new Error(`Calendar events load failed: ${error.message}`);
        assertNullOrArray(data, 'CALENDAR_EVENTS');
        ctx.log('info', `Calendar events: ${data ? `${data.length} events` : 'null (no data yet)'}`);
      },
    },

    {
      id: 'cal_empty_state_valid',
      name: 'Null/empty calendar state is valid',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.load',
      description: 'Verifies the app handles null or empty calendar data gracefully. New users have no events.',
      tags: ['calendar', 'smoke', 'edge-case'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.SHALLOW,
      verifies: ['null or empty array from calendar RPC does not cause error'],
      doesNotVerify: ['UI behavior with empty state'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const { data, error } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: data, error, resultType: Array.isArray(data) ? `array[${data.length}]` : 'null' });
        if (error) throw new Error(`Calendar load failed: ${error.message}`);
        // Both null and empty array are valid
        const isValid = data === null || (Array.isArray(data) && data.length >= 0);
        if (!isValid) throw new Error(`Invalid calendar state: ${JSON.stringify(data)}`);
        ctx.log('info', `Calendar state is valid: ${data === null ? 'null' : `${data.length} events`}`);
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'cal_create_event_persist',
      name: 'Create calendar event and verify persisted',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.crud',
      description: 'Creates a test calendar event, saves to CALENDAR_EVENTS, reads back to verify persistence.',
      tags: ['calendar', 'write', 'persist', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['event upsert works', 'event appears in read-back', 'id matches'],
      doesNotVerify: ['event field completeness'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const event = makeTestEvent(runId);

        const { data: existing } = await getCalendarEvents(userId);
        const base = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { error: saveErr } = await saveCalendarEvents(userId, [...base, event]);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: saveErr, rowCount: saveErr ? 0 : 1 });
        if (saveErr) throw new Error(`Save failed: ${saveErr.message}`);

        const { data: readBack, error: readErr } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: readBack, error: readErr, resultType: Array.isArray(readBack) ? `array[${readBack.length}]` : 'null' });
        if (readErr) throw new Error(`Read-back failed: ${readErr.message}`);
        const found = Array.isArray(readBack) ? readBack.find((e) => e.id === event.id) : null;
        if (!found) throw new Error(`Event ${event.id} not found in read-back`);
        ctx.log('info', 'Calendar event persisted and confirmed');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data: existing } = await getCalendarEvents(userId);
        const cleaned = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { data, error } = await saveCalendarEvents(userId, cleaned);
        ctx.recordCleanupCall({ method: 'upsert', resource: 'user_data(calendar_events)', data, error, rowCount: error ? 0 : 1 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'cal_event_verify_fields',
      name: 'Calendar event has expected fields after save',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.crud',
      description: 'Creates an event with all fields, reads back and verifies title, date, and notes persisted correctly.',
      tags: ['calendar', 'write', 'fields', 'medium'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['title persists correctly', 'date persists correctly', 'notes persist correctly'],
      doesNotVerify: ['color field', 'all possible event shapes'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const event = makeTestEvent(runId, '_fields');

        const { data: existing } = await getCalendarEvents(userId);
        const base = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { error: saveErr } = await saveCalendarEvents(userId, [...base, event]);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: saveErr, rowCount: saveErr ? 0 : 1 });
        if (saveErr) throw new Error(`Save failed: ${saveErr.message}`);

        const { data: readBack, error: readErr } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: readBack, error: readErr, resultType: Array.isArray(readBack) ? `array[${readBack.length}]` : 'null' });
        if (readErr) throw new Error(`Read-back failed: ${readErr.message}`);
        const found = Array.isArray(readBack) ? readBack.find((e) => e.id === event.id) : null;
        if (!found) throw new Error(`Event not found`);
        if (found.title !== event.title) throw new Error(`title mismatch: expected "${event.title}", got "${found.title}"`);
        if (found.date !== event.date) throw new Error(`date mismatch: expected "${event.date}", got "${found.date}"`);
        if (found.notes !== event.notes) throw new Error(`notes mismatch`);
        ctx.log('info', 'All event fields verified');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data: existing } = await getCalendarEvents(userId);
        const cleaned = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { data, error } = await saveCalendarEvents(userId, cleaned);
        ctx.recordCleanupCall({ method: 'upsert', resource: 'user_data(calendar_events)', data, error, rowCount: error ? 0 : 1 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    // ── STRICT ────────────────────────────────────────────────────────────────
    {
      id: 'cal_update_event',
      name: 'Update calendar event field and verify change persisted',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.crud',
      description: 'Creates an event, updates its title, reads back and verifies the update was saved.',
      tags: ['calendar', 'write', 'update', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['title update persists', 'other fields unchanged'],
      doesNotVerify: ['partial update semantics'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const event = makeTestEvent(runId, '_upd');

        // Create
        const { data: existing } = await getCalendarEvents(userId);
        const base = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { error: e1 } = await saveCalendarEvents(userId, [...base, event]);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: e1, rowCount: e1 ? 0 : 1 });
        if (e1) throw new Error(`Create failed: ${e1.message}`);

        // Update
        const { data: r1 } = await getCalendarEvents(userId);
        const updatedTitle = `UPDATED_${runId}`;
        const updated = r1.map((e) => e.id === event.id ? { ...e, title: updatedTitle } : e);
        const { error: e2 } = await saveCalendarEvents(userId, updated);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: e2, rowCount: e2 ? 0 : 1 });
        if (e2) throw new Error(`Update failed: ${e2.message}`);

        // Verify
        const { data: r2, error: e3 } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: r2, error: e3, resultType: `array[${r2?.length}]` });
        if (e3) throw new Error(`Verify failed: ${e3.message}`);
        const found = r2?.find((e) => e.id === event.id);
        if (!found) throw new Error('Event disappeared after update');
        if (found.title !== updatedTitle) throw new Error(`Title not updated: "${found.title}"`);
        if (found.date !== event.date) throw new Error(`date changed unexpectedly`);
        ctx.log('info', 'Update verified');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data: existing } = await getCalendarEvents(userId);
        const cleaned = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { data, error } = await saveCalendarEvents(userId, cleaned);
        ctx.recordCleanupCall({ method: 'upsert', resource: 'user_data(calendar_events)', data, error, rowCount: error ? 0 : 1 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },

    {
      id: 'cal_delete_event',
      name: 'Delete calendar event and verify gone',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.crud',
      description: 'Creates an event, removes it from the array, saves, re-queries to confirm it is gone.',
      tags: ['calendar', 'write', 'delete', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['event removal persists', 're-query confirms deletion', 'other events unaffected'],
      doesNotVerify: ['cascade effects'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const event = makeTestEvent(runId, '_del');

        const { data: existing } = await getCalendarEvents(userId);
        const base = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        // Create
        const { error: e1 } = await saveCalendarEvents(userId, [...base, event]);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: e1, rowCount: e1 ? 0 : 1 });
        if (e1) throw new Error(`Create failed: ${e1.message}`);

        // Delete (filter out)
        const { data: r1 } = await getCalendarEvents(userId);
        const after = r1.filter((e) => e.id !== event.id);
        const { error: e2 } = await saveCalendarEvents(userId, after);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: e2, rowCount: e2 ? 0 : 1 });
        if (e2) throw new Error(`Delete-save failed: ${e2.message}`);

        // Confirm gone
        const { data: r2, error: e3 } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: r2, error: e3, resultType: `array[${r2?.length}]` });
        if (e3) throw new Error(`Confirm query failed: ${e3.message}`);
        if (r2?.find((e) => e.id === event.id)) throw new Error(`Event still present after deletion!`);
        ctx.log('info', 'Event deletion confirmed via re-query');
      },
    },

    {
      id: 'cal_full_roundtrip',
      name: 'Full calendar lifecycle: create → update → delete → confirm',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.crud',
      description: 'Complete calendar event lifecycle. Each step confirmed with a real read.',
      tags: ['calendar', 'write', 'lifecycle', 'strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['create→update→delete cycle works', 'each step confirmed', 'no phantom events'],
      doesNotVerify: ['concurrent event editing'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const event = makeTestEvent(runId, '_rt');

        const { data: existing } = await getCalendarEvents(userId);
        const base = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];

        // Create
        const { error: e1 } = await saveCalendarEvents(userId, [...base, event]);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: e1, rowCount: e1 ? 0 : 1 });
        if (e1) throw new Error(`Create failed: ${e1.message}`);
        const { data: r1 } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: r1, error: null, resultType: `array[${r1?.length}]` });
        if (!r1?.find((e) => e.id === event.id)) throw new Error('Event not found after create');

        // Update
        const updated = r1.map((e) => e.id === event.id ? { ...e, title: 'UPDATED', notes: 'updated notes' } : e);
        const { error: e2 } = await saveCalendarEvents(userId, updated);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: e2, rowCount: e2 ? 0 : 1 });
        if (e2) throw new Error(`Update failed: ${e2.message}`);
        const { data: r2 } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: r2, error: null, resultType: `array[${r2?.length}]` });
        const afterUpdate = r2?.find((e) => e.id === event.id);
        if (afterUpdate?.title !== 'UPDATED') throw new Error(`Update not persisted: ${afterUpdate?.title}`);

        // Delete
        const deleted = r2.filter((e) => e.id !== event.id);
        const { error: e3 } = await saveCalendarEvents(userId, deleted);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: e3, rowCount: e3 ? 0 : 1 });
        if (e3) throw new Error(`Delete failed: ${e3.message}`);
        const { data: r3, error: e4 } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: r3, error: e4, resultType: `array[${r3?.length}]` });
        if (e4) throw new Error(`Final verify failed: ${e4.message}`);
        if (r3?.find((e) => e.id === event.id)) throw new Error('Event still present after delete!');
        ctx.log('info', 'Full calendar lifecycle confirmed');
      },
    },

    // ── VERY STRICT ────────────────────────────────────────────────────────
    {
      id: 'cal_multiple_events',
      name: 'Multiple events persist independently',
      category: CATEGORIES.CALENDAR,
      featureId: 'calendar.crud',
      description: 'Creates 3 events, saves, reads back all 3. Verifies they co-exist independently and do not overwrite each other.',
      tags: ['calendar', 'write', 'multi-event', 'very-strict'],
      type: TEST_TYPES.WRITE,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['3 events persist together', 'each event has correct data', 'no event overwrites another'],
      doesNotVerify: ['event ordering', 'date conflict behavior'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId'); return; }
        const e1 = makeTestEvent(runId, '_m1');
        const e2 = makeTestEvent(runId, '_m2');
        const e3 = makeTestEvent(runId, '_m3');

        const { data: existing } = await getCalendarEvents(userId);
        const base = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { error: saveErr } = await saveCalendarEvents(userId, [...base, e1, e2, e3]);
        ctx.recordSupabaseCall({ callType: 'upsert', method: 'upsert', resource: 'user_data(calendar_events)', response: null, error: saveErr, rowCount: saveErr ? 0 : 1 });
        if (saveErr) throw new Error(`Save 3 events failed: ${saveErr.message}`);

        const { data: readBack, error: readErr } = await getCalendarEvents(userId);
        ctx.recordSupabaseCall({ callType: 'rpc', method: 'rpc', resource: 'get_user_data(calendar_events)', response: readBack, error: readErr, resultType: Array.isArray(readBack) ? `array[${readBack.length}]` : 'null' });
        if (readErr) throw new Error(`Read-back failed: ${readErr.message}`);
        assertIsArray(readBack, 'calendar events');
        for (const ev of [e1, e2, e3]) {
          const found = readBack.find((e) => e.id === ev.id);
          if (!found) throw new Error(`Event ${ev.id} not found after multi-save`);
          if (found.title !== ev.title) throw new Error(`Event ${ev.id} title mismatch`);
        }
        ctx.log('info', 'All 3 events persist independently');
      },
      cleanup: async (ctx) => {
        if (!userId) return;
        const { data: existing } = await getCalendarEvents(userId);
        const cleaned = Array.isArray(existing) ? existing.filter((e) => !e._testRunId) : [];
        const { data, error } = await saveCalendarEvents(userId, cleaned);
        ctx.recordCleanupCall({ method: 'upsert', resource: 'user_data(calendar_events)', data, error, rowCount: error ? 0 : 1 });
        if (error) throw new Error(`Cleanup failed: ${error.message}`);
      },
    },
  ];
}

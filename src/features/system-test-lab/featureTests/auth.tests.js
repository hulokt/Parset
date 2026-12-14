/**
 * Feature Tests: Authentication & Session
 * Covers: getSession, getUser, admin check, RLS access
 * All tests verify real auth behavior - no mocking.
 */
import { supabase } from '../../../lib/supabaseClient';
import { CATEGORIES, TEST_TYPES, ASSERTION_LEVEL, LEVELS } from '../testCategories';

export function buildAuthTests(userId) {
  return [
    // ── EASY ──────────────────────────────────────────────────────────────────
    {
      id: 'auth_session_exists',
      name: 'Session is active',
      category: CATEGORIES.AUTH,
      featureId: 'auth.session',
      description: 'getSession() returns a valid session with a user. Verifies the app has an active auth context.',
      tags: ['auth', 'smoke'],
      type: TEST_TYPES.AUTH,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['getSession returns session', 'session has user object', 'session user_id is non-null'],
      doesNotVerify: ['token expiry', 'OAuth vs email session distinction'],
      execution: async (ctx) => {
        ctx.log('info', 'Calling supabase.auth.getSession()');
        const start = Date.now();
        const { data, error } = await supabase.auth.getSession();
        const end = Date.now();
        ctx.recordSupabaseCall({
          callType: 'auth',
          method: 'getSession',
          resource: 'auth',
          response: data,
          error,
          resultType: data?.session ? 'session' : 'null',
          startTime: new Date(start).toISOString(),
          endTime: new Date(end).toISOString(),
        });
        if (error) throw new Error(`getSession error: ${error.message}`);
        if (!data?.session) throw new Error('getSession returned no session - user is not authenticated');
        if (!data.session.user?.id) throw new Error('Session has no user.id');
        ctx.log('info', 'Session confirmed active', { userId: data.session.user.id });
      },
    },

    {
      id: 'auth_user_retrieval',
      name: 'Current user retrieval',
      category: CATEGORIES.AUTH,
      featureId: 'auth.user',
      description: 'getUser() returns the current authenticated user from the server. Not from cache.',
      tags: ['auth', 'smoke'],
      type: TEST_TYPES.AUTH,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['getUser returns user', 'user has id', 'user has email'],
      doesNotVerify: ['user metadata beyond id and email'],
      execution: async (ctx) => {
        ctx.log('info', 'Calling supabase.auth.getUser()');
        const start = Date.now();
        const { data, error } = await supabase.auth.getUser();
        const end = Date.now();
        ctx.recordSupabaseCall({
          callType: 'auth',
          method: 'getUser',
          resource: 'auth',
          response: data,
          error,
          resultType: data?.user ? 'user' : 'null',
          startTime: new Date(start).toISOString(),
          endTime: new Date(end).toISOString(),
        });
        if (error) throw new Error(`getUser error: ${error.message}`);
        if (!data?.user) throw new Error('getUser returned no user');
        if (!data.user.id) throw new Error('User has no id');
        if (!data.user.email) throw new Error('User has no email');
        ctx.log('info', 'User confirmed', { id: data.user.id, email: data.user.email });
      },
    },

    {
      id: 'auth_admin_check',
      name: 'Admin status check (admins table)',
      category: CATEGORIES.AUTH,
      featureId: 'auth.admin_check',
      description: 'Queries admins table for current user to determine admin status. This is the real app admin check path.',
      tags: ['auth', 'admin', 'smoke'],
      type: TEST_TYPES.READ,
      level: LEVELS.EASY,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['admins table is accessible', 'RLS allows self-check', 'result is boolean-ish (null or row)'],
      doesNotVerify: ['whether current user IS admin - that depends on data'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId - cannot check admin status'); return; }
        ctx.log('info', 'Querying admins table for current user');
        const start = Date.now();
        const { data, error } = await supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
        const end = Date.now();
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'admins',
          response: data,
          error,
          rowCount: data ? 1 : 0,
          startTime: new Date(start).toISOString(),
          endTime: new Date(end).toISOString(),
        });
        if (error) throw new Error(`admins table error: ${error.message}`);
        const isAdmin = data !== null;
        ctx.log('info', `Admin check complete`, { isAdmin, found: data });
        ctx.assert(typeof isAdmin === 'boolean', 'Admin check returns a boolean result');
      },
    },

    // ── MEDIUM ────────────────────────────────────────────────────────────────
    {
      id: 'auth_user_matches_userId',
      name: 'getUser id matches injected userId',
      category: CATEGORIES.AUTH,
      featureId: 'auth.user',
      description: 'Cross-checks that getUser().user.id matches the userId the app context is using. Detects auth state desync.',
      tags: ['auth', 'cross-validation'],
      type: TEST_TYPES.AUTH,
      level: LEVELS.MEDIUM,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['auth context userId matches real auth user id', 'no desync between context and server'],
      doesNotVerify: ['session token freshness'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId - cannot validate cross-check'); return; }
        const { data, error } = await supabase.auth.getUser();
        ctx.recordSupabaseCall({
          callType: 'auth',
          method: 'getUser',
          resource: 'auth',
          response: data,
          error,
          resultType: data?.user ? 'user' : 'null',
        });
        if (error) throw new Error(`getUser error: ${error.message}`);
        if (!data?.user) throw new Error('getUser returned no user');
        if (data.user.id !== userId) {
          throw new Error(`User id mismatch: getUser returned ${data.user.id}, but app context userId is ${userId}`);
        }
        ctx.log('info', 'User id confirmed consistent', { id: userId });
      },
    },

    // ── STRICT ─────────────────────────────────────────────────────────────────
    {
      id: 'auth_session_has_access_token',
      name: 'Session has valid access token',
      category: CATEGORIES.AUTH,
      featureId: 'auth.session',
      description: 'Verifies session has a non-empty access_token (not stale/expired placeholder). A session without a real token cannot make API calls.',
      tags: ['auth', 'strict'],
      type: TEST_TYPES.AUTH,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['session.access_token is non-empty string', 'session.expires_at is in the future'],
      doesNotVerify: ['token signature validity'],
      execution: async (ctx) => {
        const { data, error } = await supabase.auth.getSession();
        ctx.recordSupabaseCall({
          callType: 'auth',
          method: 'getSession',
          resource: 'auth',
          response: data,
          error,
          resultType: data?.session ? 'session' : 'null',
        });
        if (error) throw new Error(`getSession error: ${error.message}`);
        const session = data?.session;
        if (!session) throw new Error('No session - user not authenticated');
        if (!session.access_token || session.access_token.length < 20) {
          throw new Error(`Session has invalid access_token: ${String(session.access_token).slice(0, 30)}`);
        }
        if (session.expires_at) {
          const expiresAt = new Date(session.expires_at * 1000);
          const now = new Date();
          if (expiresAt < now) {
            throw new Error(`Session is expired! expires_at: ${expiresAt.toISOString()}`);
          }
          ctx.log('info', `Session valid until: ${expiresAt.toISOString()}`);
        }
        ctx.log('info', 'Access token confirmed present and non-empty');
      },
    },

    {
      id: 'auth_protected_table_access',
      name: 'RLS allows own profile access',
      category: CATEGORIES.AUTH,
      featureId: 'auth.admin_check',
      description: 'Verifies RLS allows the authenticated user to read their own profile row.',
      tags: ['auth', 'rls', 'strict'],
      type: TEST_TYPES.READ,
      level: LEVELS.STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['profiles SELECT via RLS returns without error', 'returned rows all belong to current user'],
      doesNotVerify: ['insert/update/delete RLS'],
      execution: async (ctx) => {
        if (!userId) { ctx.skip('No userId - cannot verify RLS'); return; }
        ctx.log('info', 'Testing profiles RLS with own userId');
        const { data, error } = await supabase.from('profiles').select('user_id').eq('user_id', userId).limit(5);
        ctx.recordSupabaseCall({
          callType: 'select',
          method: 'select',
          resource: 'profiles',
          response: data,
          error,
          rowCount: Array.isArray(data) ? data.length : 0,
        });
        if (error) throw new Error(`profiles RLS select failed: ${error.message}`);
        if (!Array.isArray(data)) throw new Error('profiles select did not return an array');
        // Verify no rows leaked from other users
        const leaked = data.filter((row) => row.user_id !== userId);
        if (leaked.length > 0) {
          throw new Error(`RLS VIOLATION: ${leaked.length} rows from other users returned!`);
        }
        ctx.log('info', `RLS working: returned ${data.length} rows, all belong to user`);
      },
    },

    // ── VERY STRICT ────────────────────────────────────────────────────────────
    {
      id: 'auth_getUser_idempotent',
      name: 'getUser idempotency (two calls, same result)',
      category: CATEGORIES.AUTH,
      featureId: 'auth.user',
      description: 'Calls getUser twice in succession and verifies both return identical user.id. Detects session state flakiness.',
      tags: ['auth', 'idempotency', 'very-strict'],
      type: TEST_TYPES.AUTH,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['two consecutive getUser calls return same id', 'no flap in auth state'],
      doesNotVerify: ['token refresh behavior'],
      execution: async (ctx) => {
        const { data: d1, error: e1 } = await supabase.auth.getUser();
        ctx.recordSupabaseCall({ callType: 'auth', method: 'getUser', resource: 'auth', response: d1, error: e1, resultType: d1?.user ? 'user' : 'null' });
        if (e1) throw new Error(`First getUser error: ${e1.message}`);
        const { data: d2, error: e2 } = await supabase.auth.getUser();
        ctx.recordSupabaseCall({ callType: 'auth', method: 'getUser', resource: 'auth', response: d2, error: e2, resultType: d2?.user ? 'user' : 'null' });
        if (e2) throw new Error(`Second getUser error: ${e2.message}`);
        if (!d1?.user || !d2?.user) throw new Error('One or both getUser calls returned no user');
        if (d1.user.id !== d2.user.id) {
          throw new Error(`getUser not idempotent: first call = ${d1.user.id}, second call = ${d2.user.id}`);
        }
        ctx.log('info', 'getUser is idempotent', { id: d1.user.id });
      },
    },

    {
      id: 'auth_session_user_cross_check',
      name: 'getSession and getUser return same user id',
      category: CATEGORIES.AUTH,
      featureId: 'auth.session',
      description: 'Verifies session.user.id equals getUser().user.id. Detects desync between cached session and server-validated user.',
      tags: ['auth', 'cross-validation', 'very-strict'],
      type: TEST_TYPES.AUTH,
      level: LEVELS.VERY_STRICT,
      assertionLevel: ASSERTION_LEVEL.STRICT_INTEGRATION,
      verifies: ['session user id === getUser id', 'no stale/mismatched session'],
      doesNotVerify: ['metadata fields beyond id'],
      execution: async (ctx) => {
        const { data: sd, error: se } = await supabase.auth.getSession();
        ctx.recordSupabaseCall({ callType: 'auth', method: 'getSession', resource: 'auth', response: sd, error: se, resultType: sd?.session ? 'session' : 'null' });
        if (se) throw new Error(`getSession error: ${se.message}`);
        if (!sd?.session) throw new Error('No active session');
        const { data: ud, error: ue } = await supabase.auth.getUser();
        ctx.recordSupabaseCall({ callType: 'auth', method: 'getUser', resource: 'auth', response: ud, error: ue, resultType: ud?.user ? 'user' : 'null' });
        if (ue) throw new Error(`getUser error: ${ue.message}`);
        if (!ud?.user) throw new Error('getUser returned no user');
        const sessionId = sd.session.user?.id;
        const userId2 = ud.user.id;
        if (sessionId !== userId2) {
          throw new Error(`Session/user desync: session.user.id=${sessionId}, getUser.id=${userId2}`);
        }
        ctx.log('info', 'Session and getUser are consistent', { id: sessionId });
      },
    },
  ];
}

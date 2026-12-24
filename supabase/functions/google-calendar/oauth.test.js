// @vitest-environment node
// Runs the real request handler against an in-memory database and a stand-in for Google.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ tables: {} }));
vi.mock('@supabase/supabase-js', () => {
  const from = name => {
    const rows = () => (db.tables[name] ||= []);
    const filters = [];
    let op = 'select', value;
    const run = () => {
      const hit = rows().filter(row => filters.every(test => test(row)));
      if (op === 'insert') rows().push({ ...value });
      if (op === 'upsert') db.tables[name] = [...rows().filter(row => row.user_id !== value.user_id), { ...value }];
      if (op === 'delete') db.tables[name] = rows().filter(row => !hit.includes(row));
      if (op === 'update') hit.forEach(row => Object.assign(row, value));
      return { data: hit.map(row => ({ ...row })), error: null };
    };
    const query = {
      select: () => query,
      insert: next => { op = 'insert'; value = next; return query; },
      upsert: next => { op = 'upsert'; value = next; return query; },
      update: next => { op = 'update'; value = next; return query; },
      delete: () => { op = 'delete'; return query; },
      eq: (key, wanted) => { filters.push(row => row[key] === wanted); return query; },
      gt: (key, wanted) => { filters.push(row => row[key] > wanted); return query; },
      lt: (key, wanted) => { filters.push(row => row[key] < wanted); return query; },
      then: (done, fail) => Promise.resolve(run()).then(done, fail),
    };
    query.maybeSingle = async () => { const result = run(); return { ...result, data: result.data[0] ?? null }; };
    return query;
  };
  return { createClient: () => ({ from, auth: { getUser: async token => ({ data: { user: token.startsWith('session-') ? { id: token.slice(8) } : null }, error: null }) } }) };
});

const PROD = 'https://parset.org';
const LOCAL = 'http://localhost:5173';
const ENDPOINT = 'https://project.supabase.co/functions/v1/google-calendar';
const READ = 'https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events.readonly';
const WRITE = 'https://www.googleapis.com/auth/calendar.events.owned';
let handler, google, tokenCalls, account;

beforeAll(async () => {
  const env = {
    SUPABASE_URL: 'https://project.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
    GOOGLE_CALENDAR_CLIENT_ID: 'client', GOOGLE_CALENDAR_CLIENT_SECRET: 'client-secret',
    GOOGLE_CALENDAR_TOKEN_KEY: Buffer.alloc(32, 7).toString('base64'),
    PARSET_WEB_ORIGIN: PROD, PARSET_CALENDAR_DEVELOPMENT_ORIGINS: LOCAL,
  };
  vi.stubGlobal('Deno', { env: { get: name => env[name] }, serve: next => { handler = next; } });
  vi.stubGlobal('fetch', vi.fn(async (input, init) => {
    const url = String(input);
    if (url.includes('/token')) {
      tokenCalls.push(Object.fromEntries(new URLSearchParams(String(init.body))));
      return Response.json(google);
    }
    if (url.includes('calendarList')) return Response.json({ items: [{ id: account, summary: account, primary: true, accessRole: 'owner' }] });
    return Response.json({});
  }));
  await import('./index.ts');
});

beforeEach(() => {
  db.tables = {};
  tokenCalls = [];
  account = 'victim@example.com';
  google = { access_token: 'access-secret', refresh_token: 'refresh-secret', expires_in: 3600, scope: READ };
  vi.useRealTimers();
});

async function call(user, body, origin = PROD) {
  const headers = { origin, 'content-type': 'application/json' };
  if (user) headers.authorization = 'Bearer session-' + user;
  const response = await handler(new Request(ENDPOINT, { method: 'POST', headers, body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}
async function start(user, origin = PROD, extra = {}) {
  const { body } = await call(user, { action: 'connect', ...extra }, origin);
  const url = new URL(body.authorizationUrl);
  return { url, state: url.searchParams.get('state'), browserKey: body.browserKey };
}
async function google_returns(params) {
  const response = await handler(new Request(ENDPOINT + '/callback?' + new URLSearchParams(params)));
  return new URL(response.headers.get('location'));
}
const fragment = url => new URLSearchParams(url.hash.slice(1));
const connections = () => db.tables.google_calendar_connections || [];
const finish = (user, flow, origin = PROD, extra = {}) =>
  call(user, { action: 'finish', state: flow.state, code: 'one-time-code', browserKey: flow.browserKey, ...extra }, origin);

describe('Google Calendar connection', () => {
  it.each([PROD, LOCAL])('answers the browser preflight with the exact origin %s', async origin => {
    const response = await handler(new Request(ENDPOINT, { method: 'OPTIONS', headers: { origin } }));
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(origin);
    expect(response.headers.get('vary')).toBe('Origin');
  });

  it('stores nothing at the callback and puts no token in the address', async () => {
    const flow = await start('alice');
    const back = await google_returns({ state: flow.state, code: 'one-time-code' });
    expect(back.origin + back.pathname).toBe(PROD + '/calendar');
    expect(back.search).toBe('');
    expect(Object.fromEntries(fragment(back))).toEqual({ googleCalendar: 'finish', gcState: flow.state, gcCode: 'one-time-code' });
    expect(connections()).toEqual([]);
    expect(tokenCalls).toEqual([]);
  });

  it.each([PROD, LOCAL])('connects for the user and browser that started, at %s', async origin => {
    const flow = await start('alice', origin);
    expect((await google_returns({ state: flow.state, code: 'one-time-code' })).origin).toBe(origin);
    const done = await finish('alice', flow, origin);
    expect(done).toEqual({ status: 200, body: { connected: true } });
    expect(connections()).toMatchObject([{ user_id: 'alice', account_label: 'victim@example.com' }]);
    expect(JSON.stringify(connections())).not.toMatch(/access-secret|refresh-secret/);
    expect(tokenCalls[0]).toMatchObject({ grant_type: 'authorization_code', code_verifier: expect.stringMatching(/^[\w-]{43}$/) });
  });

  it('cannot attach a forwarded link’s Google account to anyone', async () => {
    const attacker = await start('mallory');
    // The victim approves the attacker's link; only the victim's browser receives the code.
    await google_returns({ state: attacker.state, code: 'one-time-code' });
    expect(connections()).toEqual([]);
    // The victim's session cannot finish it, with or without their own key.
    const own = await start('victim');
    expect((await finish('victim', attacker)).status).toBe(400);
    expect((await finish('victim', attacker, PROD, { browserKey: own.browserKey })).status).toBe(400);
    // Nor can the attacker without the right key, or a signed-out caller.
    expect((await finish('mallory', attacker, PROD, { browserKey: own.browserKey })).status).toBe(400);
    expect((await finish('mallory', attacker, PROD, { browserKey: undefined })).status).toBe(400);
    expect((await finish(null, attacker)).status).toBe(401);
    expect(connections()).toEqual([]);
    expect(tokenCalls).toEqual([]);
  });

  it('refuses another origin, including ones that are not allowed at all', async () => {
    const flow = await start('alice');
    expect((await finish('alice', flow, LOCAL)).status).toBe(400);
    expect((await finish('alice', flow, 'https://evil.example')).status).toBe(405);
    expect(connections()).toEqual([]);
  });

  it('works once, even for two requests at the same time', async () => {
    const flow = await start('alice');
    await google_returns({ state: flow.state, code: 'one-time-code' });
    const both = await Promise.all([finish('alice', flow), finish('alice', flow)]);
    expect(both.map(result => result.status).sort()).toEqual([200, 400]);
    expect((await finish('alice', flow)).status).toBe(400);
    expect((await google_returns({ state: flow.state, code: 'one-time-code' })).search).toBe('?googleCalendar=failed');
    expect(tokenCalls).toHaveLength(1);
  });

  it('expires two minutes after Google returns', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const flow = await start('alice');
    await google_returns({ state: flow.state, code: 'one-time-code' });
    vi.setSystemTime(Date.now() + 2 * 60_000 + 1);
    expect((await finish('alice', flow)).status).toBe(400);
    expect(connections()).toEqual([]);
  });

  it('expires an unused link after ten minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const flow = await start('alice');
    vi.setSystemTime(Date.now() + 10 * 60_000 + 1);
    expect((await google_returns({ state: flow.state, code: 'one-time-code' })).search).toBe('?googleCalendar=failed');
  });

  it('forgets the request when consent is cancelled', async () => {
    const flow = await start('alice');
    expect((await google_returns({ state: flow.state, error: 'access_denied' })).search).toBe('?googleCalendar=denied');
    expect((await finish('alice', flow)).status).toBe(400);
    expect(db.tables.google_calendar_oauth_states).toEqual([]);
  });

  it('keeps the refresh token and choices on reconnect, and asks for write access only when wanted', async () => {
    const first = await start('alice');
    expect(first.url.searchParams.get('scope')).not.toContain('events.owned');
    expect(first.url.searchParams.get('code_challenge_method')).toBe('S256');
    await finish('alice', first);
    connections()[0].preferences = { selected: ['study'], destination: 'study', busyOnly: true };

    const again = await start('alice', PROD, { write: true });
    expect(again.url.searchParams.get('scope')).toContain('calendar.events.owned');
    expect(again.url.searchParams.get('include_granted_scopes')).toBe('true');
    google = { access_token: 'newer-access', expires_in: 3600, scope: READ + ' ' + WRITE };
    expect((await finish('alice', again)).status).toBe(200);
    expect(connections()).toHaveLength(1);
    expect(connections()[0].preferences).toEqual({ selected: ['study'], destination: 'study', busyOnly: true });
  });

  it('leaves an existing connection alone when a later attempt fails', async () => {
    await finish('alice', await start('alice'));
    const before = structuredClone(connections());
    const flow = await start('alice');
    account = 'other@example.com';
    google = { access_token: 'x', expires_in: 3600, scope: READ };
    expect((await finish('alice', flow)).status).toBe(400);
    expect(connections()).toEqual(before);
  });
});

// The project's test harness (docs/redesign/harness.mjs) plus what this video needs: group chats, logged questions, points and a stand-in video player.
// Runs the real website against the real SQL, in an in-memory database, with invented people. Nothing leaves this computer.
import { chromium } from 'playwright';
import { randomUUID } from 'node:crypto';
import { addPerson, connect, openDatabase } from '../../../supabase/tests/database.mjs';
import { createRest } from '../../../supabase/tests/rest.mjs';

const PLAYER = `<!doctype html><style>*{margin:0}body{height:100vh;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4vh;background:#141a2b;color:#fff;font:600 4.4vw system-ui}i{display:grid;place-items:center;width:15vw;height:15vw;border-radius:50%;background:#3f63e8}i:after{content:'';border-left:5vw solid #fff;border-block:3.2vw solid transparent;margin-left:1.2vw}small{font:500 3vw system-ui;color:#aeb8d6}</style><i></i>Worked explanation<small>Sample video</small>`;
export const uid = n => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
export const PEOPLE = { ana: uid(1), ben: uid(2), cam: uid(3) };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
export const dayFrom = (offset, base = new Date()) => { const day = new Date(base); day.setDate(day.getDate() + offset); return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`; };

export async function start({ base = 'http://localhost:5199', people = PEOPLE, connected = [['ana', 'ben']], upgraded = true, nameless = [], watched = null, share = null } = {}) {
  const database = await openDatabase({ answerKeys: true }), rest = createRest(database), browser = await chromium.launch(share ? { channel: 'chromium', args: [`--auto-select-tab-capture-source-by-title=${share}`, '--use-fake-device-for-media-stream'] } : { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), errors = [], sockets = new Set();
  await database.admin('grant usage, select on all sequences in schema public to authenticated'); // hosted Supabase grants this by default
  for (const [handle, id] of Object.entries(people)) await addPerson(database, id, nameless.includes(handle) ? null : handle, `${handle}@example.test`);
  for (const [a, b] of connected) await connect(database, people[a], people[b]);
  const newFeatures = /study_|score_reports|user_handles|abuse_reports|create_study_room|my_study_rooms|report_abuse|claim_handle|ensure_handle|set_baseline|sync_study|save_study|credit_study/;
  let last = 0, refs = 0; const chat = [], requests = [], answers = {}, groups = [], logged = [], stats = {}; // messages sent in this run, shared by everyone
  // The live channel of a room: broadcasts go to the other members, and presence is shared with everyone on it.
  const presence = new Map();
  const peersOn = topic => [...sockets].filter(socket => socket.topics.has(topic));
  const sync = topic => { const state = {}; for (const { key, meta } of (presence.get(topic) ?? new Map()).values()) (state[key] ??= { metas: [] }).metas.push(meta); for (const socket of peersOn(topic)) socket.send(topic, 'presence_state', state); };
  // Stands in for Supabase Realtime: forwards what the SQL sent, only to the account that owns the channel.
  const pump = setInterval(async () => {
    try { for (const row of await database.admin('select id, topic, event, payload from realtime.messages where id > $1 order by id', [last])) { last = Number(row.id); for (const socket of sockets) if (socket.topics.has(`realtime:${row.topic}`) && row.topic === `user:${socket.user}`) socket.send(`realtime:${row.topic}`, 'broadcast', { type: 'broadcast', event: row.event, payload: row.payload }); } } catch { /* closing */ }
  }, 150);

  const open = async (name, path = '/today', { width = 1440, height = 900, theme = 'light', touch = false, reduced = false, live = true, old = !upgraded, guest = false, fresh = false, scale = 1 } = {}) => {
    const id = people[name], email = `${name}@example.test`, now = Math.floor(Date.now() / 1000), exp = now + 86400;
    const user = { id, aud: 'authenticated', role: 'authenticated', email, email_confirmed_at: new Date().toISOString(), app_metadata: { provider: 'email' }, user_metadata: { first_name: name[0].toUpperCase() + name.slice(1) }, created_at: new Date(Date.now() - (guest || fresh ? 6e4 : 9e8)).toISOString() };
    const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated', email })}.x`, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: exp, user };
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: theme, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? 'reduce' : 'no-preference', ...(share && { permissions: ['microphone'] }) }), control = { offline: false, calls: [] };
    await context.routeWebSocket(/supabase\.co/, ws => {
      if (!live) { ws.close(); return; }
      const socket = { user: id, topics: new Set(), keys: new Map(), list: false, send: (topic, event, payload, ref = null, join = null) => ws.send(JSON.stringify(socket.list ? [join, ref, topic, event, payload] : { topic, event, payload, ref, join_ref: join })) };
      sockets.add(socket); control.drop = () => { for (const topic of [...socket.topics].filter(name => /^realtime:(room|call):/.test(name))) { socket.topics.delete(topic); presence.get(topic)?.delete(socket); socket.send(topic, 'phx_close', {}); sync(topic); } }; ws.onClose(() => { sockets.delete(socket); for (const [topic, here] of presence) if (here.delete(socket)) sync(topic); });
      ws.onMessage(text => {
        const data = JSON.parse(text); socket.list = Array.isArray(data);
        const { topic, event, ref, join_ref: join } = socket.list ? { join_ref: data[0], ref: data[1], topic: data[2], event: data[3] } : data;
        if (event === 'phx_join' && topic.startsWith('realtime:user:') && topic !== `realtime:user:${id}`) { socket.send(topic, 'phx_reply', { status: 'error', response: { reason: 'Unauthorized' } }, ref, join); return; }
        const room = /^realtime:(room|call):/.test(topic);
        if (event === 'phx_join') socket.topics.add(topic);
        if (event === 'phx_join' && room) { socket.keys.set(topic, data.payload?.config?.presence?.key ?? (socket.list ? data[4]?.config?.presence?.key : '')); }
        if (event === 'phx_leave') { socket.topics.delete(topic); if (room) { presence.get(topic)?.delete(socket); sync(topic); } }
        const payload = socket.list ? data[4] : data.payload;
        if (event === 'broadcast' && room) { for (const other of peersOn(topic)) if (other !== socket) other.send(topic, 'broadcast', payload); return; }
        if (event === 'presence' && room) { if (!presence.has(topic)) presence.set(topic, new Map()); presence.get(topic).set(socket, { key: socket.keys.get(topic), meta: { ...payload.payload, phx_ref: String(++refs) } }); socket.send(topic, 'phx_reply', { status: 'ok', response: {} }, ref, join); sync(topic); return; }
        socket.send(topic, 'phx_reply', { status: 'ok', response: { postgres_changes: [] } }, ref, join);
        if (event === 'phx_join' && room) sync(topic);
      });
    });
    await context.route(url => url.hostname !== 'localhost', async route => {
      const request = route.request(), url = new URL(request.url());
      if (/youtube/.test(url.hostname) && url.pathname.startsWith('/embed')) return route.fulfill({ status: 200, contentType: 'text/html', body: PLAYER }); // no third-party footage
      if (control.offline || !url.hostname.endsWith('supabase.co')) return route.abort();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: CORS });
      const json = (body, status = 200) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (url.pathname.startsWith('/auth/v1/user')) return json(user);
      if (guest) await new Promise(done => setTimeout(done, control.slow ?? 700));
      if (url.pathname.startsWith('/auth/v1/signup')) return control.refuse ? json({ code: 500, error_code: 'unexpected_failure', msg: 'down' }, 500) : json({ ...user, email_confirmed_at: undefined, identities: [{ id }] });
      if (url.pathname.startsWith('/auth/v1/resend')) return json({});
      if (url.pathname.startsWith('/auth/')) return json(session);
      if (url.pathname.endsWith('/chat-api')) {
        const { action, payload } = JSON.parse(request.postData() || '{}');
        if (action === 'blockUser') { await database.admin('insert into public.chat_blocked_users (blocker_id, blocked_id) values ($1, $2)', [id, payload.blocked_id]); return json({ status: 'ok' }); }
        const rows = await database.admin("select o.conversation_id, o.user_id, h.handle from public.chat_conversation_members m join public.chat_conversation_members o on o.conversation_id = m.conversation_id and o.user_id <> m.user_id left join public.user_handles h on h.user_id = o.user_id where m.user_id = $1", [id]);
        const profiles = Object.fromEntries(rows.map(row => [row.user_id, { user_id: row.user_id, label: row.handle, display_name: row.handle, handle: row.handle }]));
        const waiting = requests.filter(item => item.recipient_id === id && item.status === 'pending'); for (const item of waiting) profiles[item.sender_id] = { user_id: item.sender_id, label: item.sender_name, display_name: item.sender_name, handle: item.sender_name };
        const conversations = rows.map(row => ({ id: row.conversation_id, type: 'direct', members: [{ user_id: id, role: 'member', status: 'active' }, { user_id: row.user_id, role: 'member', status: 'active' }], membership: { user_id: id, role: 'member', status: 'active' }, unread_count: 0, updated_at: new Date().toISOString(), last_message: chat.findLast(item => item.conversation_id === row.conversation_id) ?? null }));
        for (const group of groups.filter(item => item.members.includes(id))) { for (const member of group.members) if (member !== id) { const handle = Object.keys(people).find(key => people[key] === member); profiles[member] = { user_id: member, label: handle, display_name: handle, handle }; }
          conversations.push({ id: group.id, type: 'group', name: group.name, members: group.members.map((member, i) => ({ user_id: member, role: i ? 'member' : 'owner', status: 'active' })), membership: { user_id: id, role: 'member', status: 'active' }, unread_count: 0, updated_at: new Date().toISOString(), last_message: chat.findLast(item => item.conversation_id === group.id) ?? null }); }
        if (action === 'fetchBootstrap') return json({ conversations, profiles, contacts: rows.map(row => ({ user_id: row.user_id, conversation_id: row.conversation_id, label: row.handle, handle: row.handle, avatar_url: null })), direct_requests: waiting, sent_requests: [], group_invites: [], blocked: [], settings: {} });
        if (/^(fetch|get)(User)?Settings$/.test(action)) return json({ settings: { allow_direct_requests: true, allow_name_search: true, allow_email_search: true } });
        if (action === 'fetchRequests') return json({ direct_requests: waiting, sent_requests: [], group_invites: [], profiles });
        if (action === 'respondDirectRequest') { const item = requests.find(row => row.id === payload.request_id); item.status = payload.action === 'accept' ? 'accepted' : 'declined'; return json({ status: item.status, conversation_id: payload.action === 'accept' ? await connect(database, item.sender_id, id) : null }); }
        if (action === 'fetchConversation') { const found = conversations.find(item => item.id === payload.conversation_id); return json({ conversation: found, members: found.members, messages: chat.filter(item => item.conversation_id === found.id), profiles, my_membership: found.membership, peer_id: found.type === 'group' ? null : found.members[1].user_id, block_status: 'none', pending_invites: [], delivery_receipts: [] }); }
        if (action === 'sendMessage') { const message = { id: randomUUID(), conversation_id: payload.conversation_id, sender_id: id, body: payload.body, attachments: [], created_at: new Date().toISOString() }; chat.push(message); return json({ message: { ...message, client_id: payload.client_id } }); }
        return json({ status: 'ok' });
      }
      const answer = answers[url.pathname.split('/').pop()]; if (url.pathname.includes('/functions/') && answer) return json(await answer(JSON.parse(request.postData() || '{}'), id));
      if (url.pathname.includes('/functions/')) return json({ error: 'off' }, 503);
      if (!url.pathname.startsWith('/rest/')) return json([]);
      if (url.pathname.endsWith('/user_stats')) return json(request.method() === 'GET' ? (stats[id] ? (/vnd.pgrst.object/.test(request.headers().accept ?? '') ? stats[id] : [stats[id]]) : []) : []);
      if (url.pathname.endsWith('/user_questions')) {
        if (request.method() === 'POST') { logged.push(...[JSON.parse(request.postData())].flat().map(row => ({ ...row, preview_text: [row.passagetext, row.questiontext].filter(Boolean).join(' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() }))); /* the real table fills the preview itself */ return json([], 201); }
        const only = url.searchParams.get('id'), rows = logged.filter(row => !only || only.includes(row.id)).toSorted((a, b) => String(b.lastupdated).localeCompare(String(a.lastupdated)));
        return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json', 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` }, body: request.method() === 'HEAD' ? '' : JSON.stringify(/vnd.pgrst.object/.test(request.headers().accept ?? '') ? rows[0] ?? null : rows) });
      }
      if (/\/search_question_previews$/.test(url.pathname)) return json([]); // not part of the test database
      control.calls.push(`${request.method()} ${url.pathname.split('/v1/')[1]}`);
      if (old && newFeatures.test(url.pathname) && !url.pathname.includes('study_performance')) return json({ code: url.pathname.includes('/rpc/') ? 'PGRST202' : 'PGRST205', message: 'missing' }, 404);
      // The test database's API has no joins: fetch the events alone, then attach the quiz each one is linked to.
      const joined = url.pathname.endsWith('/calendar_events') && /,quizzes\(/.test(url.searchParams.get('select') ?? ''); if (joined) url.searchParams.set('select', url.searchParams.get('select').replace(/,quizzes\([^)]*\)/, ''));
      const result = await rest({ method: request.method(), url: joined ? url.href : request.url(), headers: await request.allHeaders().catch(() => request.headers()), /* the page may be closing */ body: request.postData(), user: id });
      if (joined && result.status === 200) { const rows = JSON.parse(result.body), linked = await database.admin('select id, user_id, legacy_quiz_id, quiz_number, status, total_questions, metadata from public.quizzes where id = any($1)', [rows.map(row => row.linked_quiz_id).filter(Boolean)]); result.body = JSON.stringify(rows.map(row => ({ ...row, quizzes: linked.find(quiz => quiz.id === row.linked_quiz_id) ?? null }))); }
      if (result.status >= 400) errors.push(`${request.method()} ${url.pathname} ${result.status} ${String(result.body).slice(0, 400)}`);
      return route.fulfill({ status: result.status, headers: { ...CORS, ...result.headers }, body: result.body });
    });
    await context.addInitScript(([value, dark, videos]) => { if (value.guest) { localStorage.setItem('satlog:cookieConsent', 'accepted'); return; } localStorage.setItem('satlog-auth', JSON.stringify(value)); localStorage.setItem('satlog:cookieConsent', 'accepted'); if (dark) localStorage.setItem('satlog-theme', 'dark'); if (videos) localStorage.setItem(`parset:tutorials:${value.user.id}`, videos); }, [guest ? { guest } : session, theme === 'dark', watched && JSON.stringify(watched)]);
    const page = await context.newPage(); page.setDefaultTimeout(15000); page.control = control;
    page.on('pageerror', error => errors.push(`${name}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !/net::|Failed to load|ably|WebSocket/i.test(message.text())) errors.push(`${name}: ${message.text().slice(0, 300)}`); });
    await page.goto(base + path, { timeout: 60000 });
    return page;
  };
  /** Saves the name an account signed up with, as Supabase does. */
  for (const [name, id] of Object.entries(people)) await database.admin('update auth.users set raw_user_meta_data = $2 where id = $1', [id, JSON.stringify({ first_name: name[0].toUpperCase() + name.slice(1), last_name: 'Reyes' })]);
  /** Finished practice: [{ skill, n, right, daysAgo }] with real question ids. */
  const practice = async (name, sets) => {
    const id = people[name]; let number = 0;
    for (const set of sets) {
      const keys = await database.admin(`select k.* from private.answer_keys k where k.${set.domain ? 'domain' : 'skill'} = $1 and not exists (select 1 from public.quiz_questions q where q.user_id = $2 and q.question_id = k.question_id) order by k.question_id limit $3`, [set.domain ?? set.skill, id, set.n]);
      if (set.natural) { const rank = { Easy: 0, Medium: 1, Hard: 2 }; keys.forEach((key, index) => { key.rank = rank[key.difficulty] + (index * 7 % 11) / 6; }); keys.sort((a, b) => a.rank - b.rank); } // harder questions are missed more often
      const quiz = randomUUID(), at = new Date(Date.now() - set.daysAgo * 864e5).toISOString(); number++;
      await database.admin("insert into public.quizzes (id, user_id, quiz_number, legacy_quiz_id, status, started_at, completed_at, last_saved_at, score, total_questions, correct_count, answered_count, time_spent_seconds, metadata) values ($1,$2,$3,$4,'completed',$5,$5,$5,$6,$7,$8,$7,$9,$10)", [quiz, id, number, set.key ?? `seed-${quiz}`, at, Math.round(100 * set.right / keys.length), keys.length, set.right, keys.length * 70, JSON.stringify({ quiz_type: set.type ?? 'practice', quiz_title: set.title ?? `${set.domain ?? set.skill} practice`, app_source: 'relational', quiz_mode: 'practice' })]);
      for (const [position, key] of keys.entries()) {
        const right = position < set.right, question = randomUUID(), wrong = key.is_choice ? ['A', 'B', 'C', 'D'].find(letter => letter !== key.accepted[0]) : Number.isFinite(+key.accepted[0]) ? String(+key.accepted[0] + 3) : '4';
        await database.admin("insert into public.quiz_questions (id, quiz_id, user_id, question_id, question_source, position, question_snapshot) values ($1,$2,$3,$4,'catalog',$5,$6)", [question, quiz, id, key.question_id, position, JSON.stringify({ id: key.question_id, origin: 'catalog', section: key.section, domain: key.domain, questionType: key.skill, difficulty: key.difficulty })]);
        await database.admin("insert into public.quiz_responses (user_id, quiz_id, quiz_question_id, question_id, question_source, user_answer, correct_answer, is_correct, answered_at, time_spent_seconds, metadata) values ($1,$2,$3,$4,'catalog',$5,$6,$7,$8,70,$9)", [id, quiz, question, key.question_id, right ? key.accepted[0] : wrong, key.accepted[0], right, at, JSON.stringify({ app_source: 'relational', draft: false })]);
      }
    }
  };
  return { groups, logged, stats, chat, requests, answers, database, browser, errors, open, practice, people, close: async () => { clearInterval(pump); await browser.close(); await database.close(); } };
}
export const MIXED_HISTORY = [
  { domain: 'Algebra', n: 14, right: 5, daysAgo: 3 }, { domain: 'Advanced Math', n: 10, right: 6, daysAgo: 9 }, { domain: 'Geometry and Trigonometry', n: 6, right: 4, daysAgo: 12 },
  { domain: 'Information and Ideas', n: 12, right: 10, daysAgo: 5 }, { domain: 'Standard English Conventions', n: 12, right: 6, daysAgo: 6 }, { domain: 'Craft and Structure', n: 5, right: 3, daysAgo: 20 },
];
export function checker() { const failed = []; return { failed, check: (name, ok, more = '') => { if (!ok) failed.push(name); console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : more); } }; }

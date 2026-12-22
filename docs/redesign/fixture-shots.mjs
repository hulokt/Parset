// Screenshots every signed-in page with invented data. All non-localhost requests are
// intercepted, so no real account or database is touched.
// Usage: start the dev server, then
//   node docs/redesign/fixture-shots.mjs <outDir> [baseUrl] [width] [height] [names,comma,separated] [full|empty|one|long]
// Writes <name>.png (the viewport) and <name>-full.png (the whole page) for each page.
// Set SCALE=1.5 for sharper pictures. "fresh" starts a new drill and shows the test screen.
// Pictures for the homepage: names bank,drills,review,result,analytics,calendar,history,profile,fresh.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [out = 'shots', base = 'http://localhost:5173', w = '1440', hgt = '900'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const d = out.replace(/\\/g, '/') + '/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: +w, height: +hgt }, deviceScaleFactor: +(process.env.SCALE || 1), colorScheme: process.env.THEME === 'dark' ? 'dark' : 'light' });
context.setDefaultTimeout(8000); context.setDefaultNavigationTimeout(30000);
const page = await context.newPage();
const variant = process.argv[7] || 'full';
const uid = '11111111-1111-4111-8111-111111111111';
await page.goto(base + '/login');
const catalog = await page.evaluate(async () => {
  const m = await import('/src/lib/localCatalog.ts');
  const all = m.getAllCatalogPreviews();
  const pick = [];
  for (let i = 0; i < all.length && pick.length < 400; i += Math.max(1, Math.floor(all.length / 400))) {
    const q = all[i]; pick.push({ id: q.id, section: q.section, domain: q.domain, questionType: q.questionType, difficulty: q.difficulty });
  }
  const full = await m.getCatalogQuestions(pick.map(q => q.id));
  return pick.map(q => ({ ...q, answer: String(full.get(q.id)?.correctAnswer || 'A') }));
});
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const uuid = n => '22222222-2222-4222-8222-' + String(n).padStart(12, '0');
const now = Date.now(), day = 86400000;
const quizzes = [], perf = [], qq = {}, rr = {};
let c = 0;
const missedBefore = [];
for (let n = 1; n <= ({ empty: 0, one: 1 }[variant] ?? 26); n++) {
  const active = n >= 25;
  const total = [10, 12, 22, 8, 27][n % 5];
  const end = new Date(now - (variant === 'one' ? 0 : (26 - n) * 3.1 * day) - rnd() * day * .6);
  const id = uuid(n); let correct = 0, secs = 0; const ua = {};
  qq[id] = []; rr[id] = [];
  for (let p = 1; p <= total; p++) {
    const again = n > 6 && rnd() < .16 && missedBefore.shift(); const q = again || catalog[c++ % catalog.length];
    const base = { Easy: .86, Medium: .68, Hard: .46 }[q.difficulty] ?? .65;
    const r = rnd(); const outcome = rnd() < .05 ? 'unanswered' : r < base + n * .004 ? 'correct' : 'incorrect';
    const t = Math.round(({ Easy: 40, Medium: 70, Hard: 110 }[q.difficulty] ?? 60) * (.5 + rnd()));
    secs += t; if (outcome === 'correct') correct++; if (outcome === 'incorrect') missedBefore.push(q);
    const { answer: right, ...shown } = q, wrong = /^[A-D]$/.test(right) ? 'ABCD'.replace(right, '')[p % 3] : '0';
    const answer = outcome === 'unanswered' || (active && p > total / 2) ? null : outcome === 'correct' ? right : wrong;
    if (answer) ua[q.id] = answer;
    qq[id].push({ id: id.slice(0, 24) + String(n * 1000 + p).padStart(12, '3'), quiz_id: id, user_id: uid, question_id: q.id, question_source: 'catalog', position: p, question_snapshot: { ...shown, origin: 'catalog', userAnswer: answer, isCorrect: answer ? outcome === 'correct' : null }, created_at: end.toISOString() });
    if (answer) rr[id].push({ id: id.slice(0, 24) + String(n * 1000 + p).padStart(12, '4'), user_id: uid, quiz_id: id, quiz_question_id: qq[id].at(-1).id, question_id: q.id, question_source: 'catalog', user_answer: answer, correct_answer: right, is_correct: outcome === 'correct', answered_at: end.toISOString(), time_spent_seconds: t, metadata: {} });
    if (!active) perf.push({ quiz_id: id, legacy_id: String(n), position: p, question_key: q.id, source: 'catalog', section: q.section, domain: q.domain, skill: q.questionType, difficulty: q.difficulty, outcome, activity_at: end.toISOString(), completed_at: end.toISOString(), active_seconds: t, session_seconds: null, session_type: n % 4 ? 'practice' : 'drill', quiz_number: n, session_title: null });
  }
  perf.filter(x => x.quiz_id === id).forEach(x => { x.session_seconds = secs; });
  quizzes.push({ id, user_id: uid, legacy_quiz_id: String(n), quiz_number: n, status: active ? 'in_progress' : 'completed', planned_for: null, started_at: new Date(+end - secs * 1000).toISOString(), completed_at: active ? null : end.toISOString(), last_saved_at: end.toISOString(), score: active ? null : Math.round(100 * correct / total), total_questions: total, correct_count: correct, time_spent_seconds: secs, created_at: end.toISOString(), updated_at: end.toISOString(), metadata: { quiz_type: n % 4 ? 'practice' : 'drill', quiz_mode: 'practice', userAnswers: ua, answered_count: Object.keys(ua).length, question_source_profile: 'catalog', ...(variant === 'long' ? { quiz_title: 'Standard English Conventions and Expression of Ideas, the long weekend catch-up session ' + n } : {}) }, ai_analysis_json: null });
}
// Follows the shape written by supabase/functions/quiz-ai-analysis.
const sampleReport = id => {
  const list = perf.filter(x => x.quiz_id === id), missed = list.filter(x => x.outcome === 'incorrect'), skills = [...new Set([...missed, ...list].map(x => x.skill))];
  if (!missed.length) return null;
  return { version: 'parset_coaching_v4', prompt_revision: 6, headline: 'Two kinds of sentence question cost you most of the points.',
    letter: `Hey Sam, this quiz has one clear story: you were secure on the easier questions and lost most of your points where two choices were both true but only one did the job the question asked for. That is a narrow problem, and it is a good one to have, because it means you mostly understood what you read.

Start with what worked. You answered nearly all of the Easy questions correctly, and you did it at your usual pace. The Hard question on sentence boundaries was also right, which matters more than its single point suggests, because that skill has cost you in earlier quizzes.

The points went in two places. On the notes question you were asked for a similarity between two places, and you picked a choice that described a difference. I can see why it looked right: every word in it came from the notes, so nothing in it was false. The trouble is that a true sentence can still answer a different question. The correct choice named something both places do, and that was the whole test. The transition question went wrong in a related way. You read the second sentence as a result of the first, but it pushed back against it, so the passage needed a contrast word.

Compared with your earlier results, this is a dip rather than a slide. You were at 71% in the first of these skills before today, and this time it was 50%. A few questions can move that number a lot, so one short session this week will tell you more than this quiz can.

Your timing was steady. Medium questions took about 74 seconds, close to your usual 70. Two Hard questions took more than twice your normal time, and one of those was a miss, so it was worth flagging and coming back to.

Here is what I would focus on. Before you look at the choices, underline the goal in the question and say in your own words what a right answer must contain. Then cross out every choice that misses it, even the ones that are true. Do that on every question in your next set, and the second half of this problem mostly takes care of itself.`,
    patterns: missed.slice(0, 3).map((x, i) => ({ skill: x.skill, title: ['Choosing a true detail that misses the goal', 'Reading a contrast as a result', 'Stopping one step early'][i], what_happened: 'The question asked for a similarity between two places, and the correct choice named something both of them do.', trap: 'Your choice was accurate and used the notes, but it described a difference, which is the opposite of what was asked.', technique: 'Underline the goal in the question. Say what a right answer must contain. Cross out every choice missing it before you compare the rest.', question_numbers: [x.position] })),
    plan: [0, 1, 2].map(i => ({ skill: skills[i % skills.length], difficulty: ['Easy', 'Medium', 'Hard'][i], question_count: 10, goal: ['Name the goal before looking at the choices, on every question.', 'Get 8 of 10 without going over 80 seconds a question.', 'Explain why each wrong choice fails before you check it.'][i] })), limitations: null,
    skill_comparison: skills.slice(0, 3).map((skill, i) => ({ skill, before_accuracy: [71, 64, 80][i], quiz_accuracy: [50, 75, 80][i] })) };
};
const at = (days, hour) => { const x = new Date(now + days * day); x.setHours(hour, 0, 0, 0); return x.toISOString(); };
const calendarEvents = variant === 'empty' ? [] : [['Transitions practice', 0, 17], ['Full practice section', 1, 10], ['Review Math mistakes', 3, 16], ['Study group', 5, 18]].map(([title, days, hour], i) => ({ id: uuid(8000 + i), user_id: uid, title: variant === 'long' ? title + ' with every topic we have not covered since the start of the autumn term' : title, event_type: 'custom', status: 'planned', starts_at: at(days, hour), ends_at: at(days, hour + 1), start_at: at(days, hour), end_at: at(days, hour + 1), all_day: false, metadata: {}, linked_quiz_id: null, created_at: at(-1, 9), updated_at: at(-1, 9) }));
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(now / 1000) + 36000;
const user = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'student@example.com', app_metadata: { provider: 'email' }, user_metadata: { full_name: variant === 'long' ? 'Maximiliana Alexandrovna Featherstonehaugh-Cholmondeley' : 'Sample Student' }, created_at: new Date(now - 90 * day).toISOString() };
const session = { access_token: b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: uid, exp, role: 'authenticated', aud: 'authenticated' }) + '.c2ln', refresh_token: 'fixture', token_type: 'bearer', expires_in: 36000, expires_at: exp, user };
const peer = '33333333-3333-4333-8333-333333333333', convo = '44444444-4444-4444-8444-444444444444';
const members = [{ user_id: uid, status: 'active', role: 'member' }, { user_id: peer, status: 'active', role: 'member' }];
const people = { [uid]: { user_id: uid, display_name: 'Sample Student' }, [peer]: { user_id: peer, display_name: 'Study Partner' } };
const lines = [['Did you finish the transitions drill?', peer], ['Yes, 9 of 10. The last one got me.', uid], ['Same. I picked "however" when it needed "therefore".', peer]].map(([body, sender_id], i) => ({ id: uuid(9000 + i), conversation_id: convo, sender_id, body, created_at: new Date(now - (5 - i) * 600000).toISOString(), attachments: [] }));
const chat = req => { let action = ''; try { action = JSON.parse(req.postData() || '{}').action || ''; } catch { /* not JSON */ }
  const conversation = { id: convo, type: 'direct', members, last_message: lines[2], unread_count: 1, updated_at: lines[2].created_at };
  return action === 'fetchConversation' ? { conversation, members, messages: lines, profiles: people, block_status: 'none', peer_id: peer } : { conversations: [conversation], profiles: people, contacts: [], direct_requests: [], group_invites: [], blocked: [], settings: {} }; };
const seen = {};
await context.route(u => u.hostname !== 'localhost', async route => {
  const req = route.request(), u = new URL(req.url());
  if (!u.hostname.endsWith('supabase.co')) return route.abort();
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
  const path = u.pathname; seen[req.method() + ' ' + path] = (seen[req.method() + ' ' + path] || 0) + 1;
  const one = (req.headers().accept || '').includes('vnd.pgrst.object');
  const eq = k => { const v = u.searchParams.get(k) || ''; return v.startsWith('eq.') ? v.slice(3) : ''; };
  let body = [];
  if (path.endsWith('/auth/v1/user')) body = user;
  else if (path.endsWith('/rpc/study_performance_rows')) { const o = +(u.searchParams.get('offset') || 0); body = perf.slice(o, o + 500); }
  else if (path.endsWith('/quizzes')) { body = quizzes.filter(q => (!eq('id') || q.id === eq('id')) && (!(u.searchParams.get('status') || '').startsWith('eq.') || q.status === eq('status'))); }
  else if (path.endsWith('/quiz_questions')) body = eq('quiz_id') ? qq[eq('quiz_id')] || [] : Object.values(qq).flat().slice(0, 1000);
  else if (path.endsWith('/quiz_responses')) body = eq('quiz_id') ? rr[eq('quiz_id')] || [] : Object.values(rr).flat().slice(0, 1000);
  else if (path.endsWith('/calendar_events') && req.method() === 'GET') body = eq('legacy_event_id') ? [] : calendarEvents;
  else if (path.endsWith('/user_stats')) body = variant === 'empty' ? [] : [{ user_id: uid, points: 1465, rank: 15, questions_added: 12, quizzes_completed: 24, edits: 3, high_scores: 2, daily_logins: 30, streak_days: 2 }];
  else if (path.endsWith('/profiles')) body = [{ user_id: uid, display_name: 'Sample Student', timezone: 'UTC', updated_at: new Date(now).toISOString() }];
  else if (/chat/.test(path)) body = chat(req);
  else if (path.endsWith('/quiz-ai-analysis')) { const id = JSON.parse(req.postData() || '{}'); body = { ai_analysis_json: sampleReport(id.quiz_id || uuid(id.legacy_quiz_id)) }; }
  else if (path.includes('/functions/v1/')) body = { configured: true, connected: false };
  if (one && Array.isArray(body)) body = body[0] ?? null;
  return route.fulfill({ status: 200, headers, body: JSON.stringify(body) });
});
await context.addInitScript(s => { localStorage.setItem('satlog-auth', JSON.stringify(s)); localStorage.setItem('satlog:cookieConsent', 'accepted'); }, session);
const res = {};
async function shoot([path, name]) {
  const tab = await context.newPage();
  tab.on('pageerror', error => { res.errors = [...res.errors ?? [], `${name}: ${String(error).slice(0, 200)}`]; });
  tab.on('console', message => { if (message.type() === 'error' && !/ERR_FAILED|Failed to load resource|WebSocket/.test(message.text())) res.errors = [...res.errors ?? [], `${name}: ${message.text().slice(0, 260)}`]; });
  await tab.goto(base + path);
  if (name === 'fresh') {
    await tab.locator('.drill-card').first().click({ timeout: 30000 }); await tab.getByRole('dialog').getByRole('button', { name: 'Continue' }).click(); await tab.waitForTimeout(1500); await tab.screenshot({ path: d + 'fresh-setup.png' });
    await tab.getByRole('dialog').locator('.step-dialog__foot .ps-btn--primary').click(); await tab.locator('.exam-elimination-toggle:visible').first().waitFor({ timeout: 30000 }); await tab.waitForTimeout(1500);
    for (let n = 1; n <= 6; n++) {
      if (n === 1) await tab.locator('.exam-elimination-toggle:visible').first().click();
      await tab.locator('.exam-eliminate:visible').nth(3).click(); await tab.locator('.study-answer:visible').nth(1).click(); await tab.waitForTimeout(500);
      await tab.screenshot({ path: d + 'fresh' + n + '.png' });
      if (n === 1) { await tab.getByRole('button', { name: /check answer/i }).click(); await tab.waitForTimeout(600); await tab.screenshot({ path: d + 'fresh-checked.png' }); }
      await tab.getByRole('button', { name: 'Next', exact: true }).click(); await tab.waitForTimeout(700);
    }
    await tab.close(); return;
  }
  if (name.startsWith('quiz')) {
    // Resumes the unfinished sample quiz: the test screen itself.
    await tab.getByRole('button', { name: /resume/i }).first().click({ timeout: 20000 }); await tab.locator('.study-answer:visible').first().waitFor({ timeout: 30000 }).catch(() => { res[name + 'StillLoading'] = true; }); await tab.waitForTimeout(1500);
    await tab.screenshot({ path: d + name + '.png' }); res[name] = new URL(tab.url()).pathname;
    await tab.getByRole('button', { name: /check answer/i }).first().click({ timeout: 4000 }).catch(() => {}); await tab.waitForTimeout(700); await tab.screenshot({ path: d + name + '-checked.png' });
    await tab.close(); return;
  }
  await tab.locator('.app-content h1:visible, .app-content h2:visible, .chat-card').first().waitFor({ timeout: 20000 }).catch(async error => { await tab.screenshot({ path: d + name + '-stuck.png' }); throw error; });
  await tab.waitForFunction(() => !document.querySelector('.ps-skel, .pc-skel, [aria-busy="true"]'), null, { timeout: 15000 }).catch(() => { res[name + 'StillLoading'] = true; });
  await tab.waitForTimeout(1500);
  await tab.screenshot({ path: d + name + '.png' });
  const height = await tab.evaluate(() => Math.max(...[...document.querySelectorAll('.app-content, .app-content *')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) || e.matches('.app-content')).map(e => e.scrollHeight)));
  res[name] = height;
  res.overflowX = { ...res.overflowX, [name]: await tab.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('.app-content')?.scrollWidth ?? 0) - innerWidth > 0) };
  if (height > +hgt) {
    // Very tall windows are captured wrongly, so long pages come out in parts.
    const part = Math.min(height + 80, 3600);
    await tab.setViewportSize({ width: +w, height: part }); await tab.waitForTimeout(1200);
    for (let y = 0, n = 1; y < height && n <= 4; y += part - 120, n++) {
      await tab.evaluate(top => { const e = [...document.querySelectorAll('.app-content, .app-content *')].filter(x => x.scrollHeight > x.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(x).overflowY)).sort((a, b) => b.scrollHeight - a.scrollHeight)[0]; if (e) e.scrollTop = top; }, y);
      await tab.waitForTimeout(n === 1 ? 300 : 900);
      await tab.screenshot({ path: `${d}${name}-full${n === 1 ? '' : n}.png` });
    }
    await tab.setViewportSize({ width: +w, height: +hgt });
  }
  if (name === 'bank') {
    const boxes = tab.locator('.q-row input[type=checkbox]'); await boxes.nth(1).check({ force: true }); await boxes.nth(3).check({ force: true }); await tab.waitForTimeout(1200);
    await tab.screenshot({ path: d + 'bank-selected.png' });
    await tab.getByRole('button', { name: 'Start quiz' }).click(); await tab.waitForTimeout(2200); await tab.screenshot({ path: d + 'bank-setup.png' }); await tab.keyboard.press('Escape'); await tab.waitForTimeout(200);
    await tab.locator('.q-row__eye').first().click(); await tab.waitForTimeout(3000); await tab.screenshot({ path: d + 'bank-preview.png' });
  }
  if (name === 'result') {
    const to = (text, block, pad = 0) => tab.getByRole('heading', { name: text }).first().evaluate((e, [where, extra]) => { e.style.scrollMargin = extra + 'px'; e.scrollIntoView({ block: where }); }, [block, pad]);
    for (const [text, block, pad, file] of [['Coaching report', 'start', 28, 'result-letter'], ['Explanation', 'end', +w > 900 ? 230 : 300, 'result-explained']]) { await to(text, block, pad); await tab.waitForTimeout(600); await tab.screenshot({ path: d + file + '.png' }); }
  }
  if (name === 'drills') { await tab.locator('.drill-card').first().click(); await tab.waitForTimeout(1200); await tab.screenshot({ path: d + 'drills-setup.png' }); }
  if (name === 'calendar' && +w > 900) {
    await tab.getByRole('radio', { name: 'Week' }).click(); await tab.waitForTimeout(600); await tab.screenshot({ path: d + 'calendar-week.png' });
    await tab.getByRole('radio', { name: 'Month' }).click(); await tab.waitForTimeout(300);
    await tab.getByRole('button', { name: 'New event', exact: true }).click(); await tab.waitForTimeout(500); await tab.screenshot({ path: d + 'calendar-editor.png' });
    await tab.keyboard.press('Escape');
    await tab.getByRole('textbox', { name: /^Notes for/ }).click(); await tab.keyboard.type('Ask about the last Transitions question.'); await tab.evaluate(() => document.activeElement.blur()); await tab.waitForTimeout(2500); await tab.screenshot({ path: d + 'calendar-note.png' });
  }
  if (name === 'review' && +w > 900) {
    await tab.locator('.rail-account').click(); await tab.waitForTimeout(1000);
    await tab.screenshot({ path: d + 'account.png' });
    await tab.keyboard.press('Escape');
    await tab.waitForTimeout(300);
    await tab.getByRole('link', { name: /^messages/i }).first().click(); await tab.waitForTimeout(1200);
    res.messagesPath = new URL(tab.url()).pathname;
    await tab.screenshot({ path: d + 'messages-inbox.png' });
    await tab.locator('.chat-card').first().click(); await tab.waitForTimeout(1000);
    await tab.screenshot({ path: d + 'messages.png' });
    await tab.getByRole('button', { name: 'Minimise' }).click(); await tab.waitForTimeout(1000);
    res.minimisedPath = new URL(tab.url()).pathname;
    await tab.screenshot({ path: d + 'messages-minimised.png' });
  }
  await tab.close();
}
const wanted = (process.argv[6] || '').split(',').filter(Boolean);
const pages = [['/questionBank', 'bank'], ['/drills', 'drills'], ['/history', 'history'], ['/history/22', 'result'], ['/analytics', 'analytics'], ['/calendar', 'calendar'], ['/review-mistakes', 'review'], ['/history', 'quiz'], ['/drills', 'fresh'], ['/mistakeLog', 'log'], ['/account/preferences', 'accountpage'], ['/myRank', 'profile'], ...(+w > 900 ? [] : [['/messages', 'messages']])].filter(p => wanted.length ? wanted.includes(p[1]) : p[1] !== 'fresh');
for (let i = 0; i < pages.length; i += 3) {
  const batch = pages.slice(i, i + 3);
  (await Promise.allSettled(batch.map(shoot))).forEach((r, j) => { if (r.status === 'rejected') res[batch[j][1]] = String(r.reason).slice(0, 200); });
}
console.log(JSON.stringify({ contentHeight: res, requests: seen }, null, 1));
await browser.close();

// The demonstration student. Synthetic records written into the throwaway in-memory database, the same tables the app
// writes to, so every number on screen is worked out by the app itself. Repeatable: the same seed gives the same student.
import { createHash, randomUUID } from 'node:crypto';
import { dayFrom, people } from '../../scripts/lib/world.mjs';
import { uid } from './harness.mjs';

export const GOAL = 1550;
const WEEKS = 14, SAM = uid(14), GROUP = '00000077-0000-4000-8000-000000000000';
export const everyone = { ...people, sam: SAM };
/** Score reports, oldest first: improvement that is real but uneven. The last one is the active starting point. */
export const SCORES = [
  { daysAgo: 77, kind: 'official', reading: 620, math: 590, bands: [5, 4, 5, 5, 3, 3, 4, 4] },
  { daysAgo: 60, kind: 'practice', reading: 640, math: 610, bands: [5, 5, 5, 5, 4, 3, 4, 4] },
  { daysAgo: 45, kind: 'practice', reading: 660, math: 650, bands: [6, 5, 5, 5, 5, 4, 4, 4] },
  { daysAgo: 31, kind: 'practice', reading: 650, math: 640, bands: [5, 5, 5, 6, 4, 4, 5, 4] },
  { daysAgo: 17, kind: 'practice', reading: 690, math: 680, bands: [6, 5, 6, 6, 5, 4, 5, 5] },
  { daysAgo: 6, kind: 'practice', reading: 710, math: 710, bands: [6, 6, 6, 6, 5, 5, 6, 5] },
];
const DOMAINS = ['Information and Ideas', 'Craft and Structure', 'Expression of Ideas', 'Standard English Conventions', 'Algebra', 'Advanced Math', 'Problem Solving and Data Analysis', 'Geometry and Trigonometry'];
/* Where each topic started and how far it moved. Math topics started lower and moved unevenly. */
const ABILITY = { 'Information and Ideas': [.72, .14], 'Craft and Structure': [.66, .14], 'Expression of Ideas': [.70, .18], 'Standard English Conventions': [.68, .20], Algebra: [.56, .28], 'Advanced Math': [.46, .24], 'Problem Solving and Data Analysis': [.64, .20], 'Geometry and Trigonometry': [.62, .14] };
/* Skills she finds harder than the rest of their topic. */
const HARDER = { 'Command of Evidence': .2, 'Boundaries': .04, 'Circles': .12 };
const LEVEL = { Easy: .16, Medium: 0, Hard: -.2 }, SECONDS = { Easy: 52, Medium: 74, Hard: 98 };
const NOTES = [[9, 'Circles: arc length is the share of the circle times the circumference.'], [3, 'Transitions: read both sentences before looking at the choices.'], [1, 'Redo the algebra misses before Saturday.']];

const random = seed => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const order = (rows, seed) => rows.map(row => [createHash('sha1').update(`${seed}:${row.question_id}`).digest('hex'), row]).sort((a, b) => a[0].localeCompare(b[0])).map(pair => pair[1]);

export async function seedDemo(world, { reports = true } = {}) {
  const user = people.maya, db = world.database, r = random(20261224);
  const keys = await db.admin('select * from private.answer_keys order by question_id');
  const used = new Set(), missed = [];
  let number = 0;
  const unused = (domain, count, seed) => { const picked = order(keys.filter(key => key.domain === domain && !used.has(key.question_id)), seed).slice(0, count); for (const key of picked) used.add(key.question_id); return picked; };
  /** One finished session. `rows`: [{ key, right }]. */
  const session = async ({ title, type, daysAgo, hour, rows, pace }) => {
    const quiz = randomUUID(), at = new Date(); at.setDate(at.getDate() - daysAgo); at.setHours(hour, Math.floor(r() * 50), 0, 0); if (at > new Date()) at.setTime(Date.now() - 36e5);
    const answers = rows.map(({ key, right, pace: own }) => ({ key, right, seconds: Math.round(SECONDS[key.difficulty] * (key.section === 'Math' ? 1.18 : .9) * pace * (own ?? (right ? .92 : 1.2) * (.7 + r() * .65))) }));
    const correct = answers.filter(a => a.right).length, total = answers.reduce((sum, a) => sum + a.seconds, 0), stamp = at.toISOString(); number++;
    await db.admin("insert into public.quizzes (id, user_id, quiz_number, legacy_quiz_id, status, started_at, completed_at, last_saved_at, score, total_questions, correct_count, answered_count, time_spent_seconds, metadata) values ($1,$2,$3,$4,'completed',$5,$5,$5,$6,$7,$8,$7,$9,$10)",
      [quiz, user, number, `demo-${number}`, stamp, Math.round(100 * correct / answers.length), answers.length, correct, total, JSON.stringify({ quiz_type: type, quiz_title: title, app_source: 'relational', quiz_mode: 'practice' })]);
    for (const [position, { key, right, seconds }] of answers.entries()) {
      const question = randomUUID(), wrong = key.is_choice ? ['A', 'B', 'C', 'D'].filter(letter => letter !== key.accepted[0])[Math.floor(r() * 3)] : Number.isFinite(+key.accepted[0]) ? String(+key.accepted[0] + 3) : '4';
      await db.admin("insert into public.quiz_questions (id, quiz_id, user_id, question_id, question_source, position, question_snapshot) values ($1,$2,$3,$4,'catalog',$5,$6)", [question, quiz, user, key.question_id, position, JSON.stringify({ id: key.question_id, origin: 'catalog', section: key.section, domain: key.domain, questionType: key.skill, difficulty: key.difficulty })]);
      await db.admin("insert into public.quiz_responses (user_id, quiz_id, quiz_question_id, question_id, question_source, user_answer, correct_answer, is_correct, answered_at, time_spent_seconds, metadata) values ($1,$2,$3,$4,'catalog',$5,$6,$7,$8,$9,$10)", [user, quiz, question, key.question_id, right ? key.accepted[0] : wrong, key.accepted[0], right, stamp, seconds, JSON.stringify({ app_source: 'relational', draft: false })]);
      if (!right) missed.push({ key, daysAgo });
    }
  };
  const answer = (picked, domain, progress, swing) => picked.map(key => ({ key, right: r() < ABILITY[domain][0] + ABILITY[domain][1] * progress + LEVEL[key.difficulty] + swing - (HARDER[key.skill] ?? 0) }));

  // Five or six sessions a week for fourteen weeks, ending two days ago.
  let turn = 0;
  for (let week = WEEKS - 1; week >= 0; week--) {
    const progress = (WEEKS - 1 - week) / (WEEKS - 1);
    for (const offset of [6, 4, 3, 1, 5]) {
      const daysAgo = week * 7 + (week === 0 && offset === 5 ? 3 : offset + 1), domain = DOMAINS[(turn * 3 + Math.floor(turn / 8)) % 8], drill = turn % 7 === 3, size = drill ? 8 : 12 + Math.floor(r() * 9);
      turn++;
      const rows = answer(unused(domain, size, `w${week}:${offset}`), domain, progress, (r() - .5) * .2 - (week === 6 ? .1 : 0)); // one poor week
      await session({ title: drill ? `${domain} drill` : `${domain} practice`, type: drill ? 'drill' : 'practice', daysAgo, hour: 16 + Math.floor(r() * 4), rows, pace: 1.18 - .24 * progress });
    }
    // Once a week, questions missed earlier come round again.
    const due = missed.filter(item => item.daysAgo >= week * 7 + 4 && !item.again).slice(0, 8);
    if (due.length >= 4 && week < WEEKS - 1) {
      for (const item of due) item.again = true;
      await session({ title: 'Review mistakes', type: 'review', daysAgo: week * 7 + 2, hour: 19, rows: due.map(({ key }) => ({ key, right: r() < .6 + .2 * progress - (key.difficulty === 'Hard' ? .15 : 0) })), pace: 1.05 - .15 * progress });
    }
  }
  // Recent work on nonlinear functions went badly, which is what today's session picks up.
  const nonlinear = order(keys.filter(key => key.skill === 'Nonlinear functions' && !used.has(key.question_id) && key.difficulty !== 'Hard'), 'recent').slice(0, 7);
  for (const key of nonlinear) used.add(key.question_id);
  await session({ title: 'Advanced Math practice', type: 'practice', daysAgo: 2, hour: 18, rows: nonlinear.map((key, i) => ({ key, right: [0, 2, 5].includes(i) })), pace: .98 });
  // Short drills on the days in between: practice on each of the last twelve days.
  for (const daysAgo of [1, 6, 8, 10]) await session({ title: 'Craft and Structure drill', type: 'drill', daysAgo, hour: 20, rows: answer(unused('Craft and Structure', 6, `streak:${daysAgo}`), 'Craft and Structure', 1, .06), pace: .92 });
  // The latest grammar set, finished an hour ago: the one the results screens open. 9 of 12, with one hard question that took far too long.
  const grammar = level => order(keys.filter(key => key.domain === 'Standard English Conventions' && key.difficulty === level && !used.has(key.question_id)), `last:${level}`);
  const easy = grammar('Easy').slice(0, 4), medium = grammar('Medium').slice(0, 5), hard = grammar('Hard').slice(0, 3), mixed = [easy[0], medium[0], easy[1], hard[0], medium[1], medium[2], easy[2], hard[1], medium[3], easy[3], hard[2], medium[4]];
  for (const key of mixed) used.add(key.question_id);
  const paces = [.8, 1, .7, .9, 1.05, .85, .75, 2.7, 1.1, .8, 1.15, .9];
  await session({ title: 'Standard English Conventions practice', type: 'practice', daysAgo: 0, hour: 23, rows: mixed.map((key, i) => ({ key, right: ![4, 7, 10].includes(i), pace: paces[i] })), pace: .96 });
  // Three that were started and left.
  for (const [i, [domain, size, answered, daysAgo]] of [['Expression of Ideas', 12, 7, 2], ['Advanced Math', 10, 4, 5], ['Information and Ideas', 15, 9, 12]].entries()) {
    const quiz = randomUUID(), at = new Date(Date.now() - daysAgo * 864e5).toISOString(), rows = unused(domain, size, `open:${i}`); number++;
    await db.admin("insert into public.quizzes (id, user_id, quiz_number, legacy_quiz_id, status, started_at, last_saved_at, total_questions, answered_count, time_spent_seconds, metadata) values ($1,$2,$3,$4,'in_progress',$5,$5,$6,$7,$8,$9)", [quiz, user, number, `demo-${number}`, at, size, answered, answered * 70, JSON.stringify({ quiz_type: 'practice', quiz_title: `${domain} practice`, app_source: 'relational', quiz_mode: 'practice', answered_count: answered })]);
    for (const [position, key] of rows.entries()) { const question = randomUUID(); await db.admin("insert into public.quiz_questions (id, quiz_id, user_id, question_id, question_source, position, question_snapshot) values ($1,$2,$3,$4,'catalog',$5,$6)", [question, quiz, user, key.question_id, position, JSON.stringify({ id: key.question_id, origin: 'catalog', section: key.section, domain: key.domain, questionType: key.skill, difficulty: key.difficulty })]);
      if (position < answered) await db.admin("insert into public.quiz_responses (user_id, quiz_id, quiz_question_id, question_id, question_source, user_answer, answered_at, time_spent_seconds, metadata) values ($1,$2,$3,$4,'catalog',$5,$6,70,$7)", [user, quiz, question, key.question_id, key.accepted[0], at, JSON.stringify({ app_source: 'relational', draft: true })]); }
  }

  if (reports) {
    for (const [index, score] of SCORES.entries()) {
      const domains = Object.fromEntries(DOMAINS.map((name, i) => [name, { band: score.bands[i], source: 'parsed' }]));
      await db.admin('insert into public.score_reports (user_id, kind, assessment, test_date, total, reading, math, domains, entry, fingerprint, is_baseline) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [user, score.kind, 'SAT', dayFrom(-score.daysAgo), score.reading + score.math, score.reading, score.math, JSON.stringify(domains), score.kind === 'official' ? 'parsed' : 'manual', `demo-report-${index}`, index === SCORES.length - 1]);
    }
  }
  for (const [daysAgo, content] of NOTES) {
    const day = dayFrom(-daysAgo), at = new Date(`${day}T12:00:00`).toISOString();
    await db.admin("insert into public.calendar_events (user_id, legacy_event_id, title, event_type, start_at, metadata) values ($1,$2,'Daily Notes','custom',$3,$4)", [user, `notes-${day}`, at, JSON.stringify({ app_source: 'relational', type: 'notes', content, content_length: content.length })]);
  }
  // Her own commitments. Local events, not a connected Google account.
  const event = async (title, offset, from, to) => { const start = new Date(`${dayFrom(offset)}T${from}`), end = new Date(`${dayFrom(offset)}T${to}`); await db.admin("insert into public.calendar_events (user_id, legacy_event_id, title, event_type, start_at, end_at, metadata) values ($1,$2,$3,'custom',$4,$5,$6)", [user, `own-${title}-${offset}`, title, start.toISOString(), end.toISOString(), JSON.stringify({ app_source: 'relational', type: 'custom', allDay: false })]); };
  const weekday = new Date().getDay();
  for (let offset = -21; offset <= 28; offset++) {
    const day = (weekday + offset % 7 + 14) % 7;
    if (day === 1 || day === 3) await event('Swim practice', offset, '17:00', '18:30');
    if (day === 2) await event('Chemistry study group', offset, '15:45', '16:45');
    if (day === 5) await event('Shift at the bakery', offset, '16:00', '19:00');
    if (day === 0) await event('Family dinner', offset, '18:00', '20:00');
  }
  // Points by the app's own rule: 25 a finished quiz, 15 more at 90 percent or better, 10 a logged question.
  const [total] = await db.admin("select count(*)::int n, count(*) filter (where score >= 90)::int high from public.quizzes where user_id = $1 and status = 'completed'", [user]);
  world.stats[user] = { user_id: user, points: total.n * 25 + total.high * 15 + 30, rank: null, questions_added: 3, quizzes_completed: total.n, edits: 0, high_scores: total.high, daily_logins: 0, streak_days: 0, last_login: null, created_at: new Date(Date.now() - 98 * 864e5).toISOString() };
  // Three questions she wrote down from worksheets.
  for (const [i, [section, domain, skill, level, question, daysAgo]] of [['Math', 'Algebra', 'Linear functions', 'Medium', 'A taxi charges $4 plus $2 a mile. Which function gives the cost of a ride of m miles?', 4], ['Reading & Writing', 'Expression of Ideas', 'Transitions', 'Medium', 'The bridge was finished early. ______ it cost less than planned.', 9], ['Math', 'Geometry and Trigonometry', 'Circles', 'Hard', 'A circle has an arc of 60 degrees and a radius of 9. How long is the arc?', 15]].entries())
    world.logged.push({ id: `user-demo-${i}`, user_id: user, origin: 'user', section, domain, questiontype: skill, difficulty: level, questiontext: `<p>${question}</p>`, preview_text: question, passagetext: null, answerchoices: { A: '', B: '', C: '', D: '' }, correctanswer: 'A', explanation: null, hidden: false, createdat: new Date(Date.now() - daysAgo * 864e5).toISOString(), lastupdated: new Date(Date.now() - daysAgo * 864e5).toISOString() });
  return { sessions: number };
}

/**
 * Makes the Intensive plan through the app's own setup, then adds the five weeks of it that came before today:
 * most sessions finished, a few missed.
 */
export async function demoPlan(world, open) {
  const page = await open(world, '/plan?begin=no');
  await page.getByRole('heading', { name: /When is your/ }).waitFor({ timeout: 40000 }).catch(async error => { await page.screenshot({ path: new URL('../work/probe2/stopped.png', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') }); throw error; }); await page.getByRole('button', { name: /^May 1/ }).click(); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: /What score/ }).waitFor(); await page.getByRole('slider', { name: 'Goal score' }).fill(String(GOAL)); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /^Intensive/ }).click(); await page.locator('input[type=time]').first().fill('19:00'); await page.getByRole('button', { name: 'Build my plan' }).click(); await page.getByRole('heading', { name: /Your plan to/ }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /Start this plan|Save my plan/ }).click(); await page.waitForURL(url => !url.search.includes('begin')); await page.waitForTimeout(2500); await page.context().close();
  const db = world.database, started = 35;
  await db.admin("update public.study_plans set summary = jsonb_set(jsonb_set(summary, '{started_on}', to_jsonb($1::text)), '{phases,0,from}', to_jsonb($1::text))", [dayFrom(-started)]);
  await db.admin(`insert into public.study_tasks select (jsonb_populate_record(s, jsonb_build_object('id', gen_random_uuid(), 'task_key', 'before-' || s.task_key, 'day', s.day - $2::int, 'status', case when abs(hashtext(s.task_key)) % 9 = 0 then 'missed' else 'done' end))).* from public.study_tasks s where s.day >= $1::date and s.day < $1::date + $2::int and s.kind <> 'practice_test'`, [dayFrom(0), started]);
}

async function say(world, a, b, lines, ago) {
  const [chat] = await world.database.admin('select x.conversation_id id from public.chat_conversation_members x join public.chat_conversation_members y on y.conversation_id = x.conversation_id where x.user_id = $1 and y.user_id = $2', [everyone[a], everyone[b]]);
  lines.forEach(([who, body], i) => world.chat.push({ id: randomUUID(), conversation_id: chat.id, sender_id: everyone[who], body, attachments: [], created_at: new Date(Date.now() - (ago - i * 1.4) * 6e4).toISOString() }));
}
/** Conversations between made-up friends, and one group. */
export async function chats(world) {
  await say(world, 'maya', 'nour', [['maya', 'Did you finish the transitions drill?'], ['nour', 'Yes, 9 out of 12. Colons are still slow for me'], ['maya', 'Same. I got one of those wrong yesterday']], 300);
  await say(world, 'maya', 'sam', [['sam', 'Thanks for the notes!'], ['maya', 'Any time']], 1500);
  await say(world, 'maya', 'leo', [['leo', 'Are you doing the reading set today?'], ['maya', 'Yes, after dinner. Ten questions'], ['leo', 'I keep missing the main idea ones'], ['maya', 'I read the last sentence first. It helps a lot'], ['leo', 'Want to do them together?'], ['maya', 'Good idea. Give me a minute']], 14);
  world.groups.push({ id: GROUP, name: 'Saturday study group', members: [everyone.maya, everyone.leo, everyone.nour, everyone.sam] });
  for (const [i, [who, body]] of [['nour', 'Practice test at the library on Saturday?'], ['sam', 'I am in. 9 am?'], ['maya', 'Works for me. I will bring the snacks'], ['leo', 'See you there']].entries()) world.chat.push({ id: randomUUID(), conversation_id: GROUP, sender_id: everyone[who], body, attachments: [], created_at: new Date(Date.now() - (90 - i * 3) * 6e4).toISOString() });
}

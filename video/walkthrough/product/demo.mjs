// The demonstration student. Synthetic records written into the throwaway in-memory database, the same tables the app
// writes to, so every number on screen is worked out by the app itself. Repeatable: the same seed gives the same student.
import { createHash, randomUUID } from 'node:crypto';
import { dayFrom, people } from '../../scripts/lib/world.mjs';

export const GOAL = 1550;
const WEEKS = 11;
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
const ABILITY = { 'Information and Ideas': [.72, .14], 'Craft and Structure': [.66, .14], 'Expression of Ideas': [.70, .18], 'Standard English Conventions': [.68, .20], Algebra: [.56, .28], 'Advanced Math': [.46, .24], 'Problem Solving and Data Analysis': [.64, .20], 'Geometry and Trigonometry': [.52, .14] };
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
    const answers = rows.map(({ key, right }) => ({ key, right, seconds: Math.round(SECONDS[key.difficulty] * (key.section === 'Math' ? 1.18 : .9) * pace * (right ? .92 : 1.2) * (.7 + r() * .65)) }));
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
  const answer = (picked, domain, progress, swing) => picked.map(key => ({ key, right: r() < ABILITY[domain][0] + ABILITY[domain][1] * progress + LEVEL[key.difficulty] + swing }));

  // Four or five sessions a week for eleven weeks, ending two days ago.
  let turn = 0;
  for (let week = WEEKS - 1; week >= 0; week--) {
    const progress = (WEEKS - 1 - week) / (WEEKS - 1);
    for (const offset of [6, 4, 3, 1]) {
      const daysAgo = week * 7 + offset + 1, domain = DOMAINS[(turn * 3 + Math.floor(turn / 8)) % 8], drill = turn % 7 === 3, size = drill ? 8 : 12 + Math.floor(r() * 9);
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
  // Yesterday's long algebra set: the one the results screens open. 14 of 18, with the misses mostly on hard questions.
  const algebra = level => order(keys.filter(key => key.domain === 'Algebra' && key.difficulty === level && !used.has(key.question_id)), `last:${level}`);
  const last = [...algebra('Easy').slice(0, 8), ...algebra('Medium').slice(0, 7), ...algebra('Hard').slice(0, 3)];
  for (const key of last) used.add(key.question_id);
  const mixed = [0, 8, 1, 9, 15, 2, 10, 3, 16, 11, 4, 12, 5, 17, 13, 6, 14, 7].map(i => last[i]);
  await session({ title: 'Algebra practice', type: 'practice', daysAgo: 1, hour: 17, rows: mixed.map(key => ({ key, right: key.difficulty !== 'Hard' && key !== last[11] })), pace: .96 });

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
  await page.getByRole('button', { name: /^Intensive/ }).click(); await page.getByRole('button', { name: 'Build my plan' }).click(); await page.getByRole('heading', { name: /Your plan to/ }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /Start this plan|Save my plan/ }).click(); await page.waitForURL(url => !url.search.includes('begin')); await page.waitForTimeout(2500); await page.context().close();
  const db = world.database, started = 35;
  await db.admin("update public.study_plans set summary = jsonb_set(jsonb_set(summary, '{started_on}', to_jsonb($1::text)), '{phases,0,from}', to_jsonb($1::text))", [dayFrom(-started)]);
  await db.admin(`insert into public.study_tasks select (jsonb_populate_record(s, jsonb_build_object('id', gen_random_uuid(), 'task_key', 'before-' || s.task_key, 'day', s.day - $2::int, 'status', case when abs(hashtext(s.task_key)) % 9 = 0 then 'missed' else 'done' end))).* from public.study_tasks s where s.day >= $1::date and s.day < $1::date + $2::int and s.kind <> 'practice_test'`, [dayFrom(0), started]);
}

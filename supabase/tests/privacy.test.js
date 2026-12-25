// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getAllCatalogPreviews } from '../../src/lib/localCatalog';
import { buildProfile } from '../../src/features/study/engine/evidence';
import { buildPlan } from '../../src/features/study/engine/planner';
import { addPerson, connect, openDatabase } from './database.mjs';

const id = n => `00000000-0000-4000-8000-00000000000${n}`;
const [ana, ben, cal, dee, eve] = [1, 2, 3, 4, 5].map(id);
let d;

beforeAll(async () => {
  d = await openDatabase();
  await addPerson(d, ana, 'ana_one', 'ana@example.test');
  await addPerson(d, ben, 'ben_two', 'ben@example.test');
  await addPerson(d, cal, 'cal_three', 'cal@example.test');
  await addPerson(d, dee, 'dee_four', 'dee@example.test');
  await addPerson(d, eve, null, 'eve@example.test');
}, 60_000);
afterAll(() => d.close());

const ask = (sender, target, extra = {}) => d.rpc(sender, 'request_contact', { p_sender: sender, p_target: target, ...extra }, 'service_role');

describe('accounts are private', () => {
  it('shows a person only their own profile, username and admin row', async () => {
    expect(await d.as(ana, 'select user_id from public.profiles')).toEqual([{ user_id: ana }]);
    expect(await d.as(ana, 'select handle from public.user_handles')).toEqual([{ handle: 'ana_one' }]);
    expect(await d.as(null, 'select user_id from public.profiles')).toEqual([]);
  });

  it('keeps emails, contact attempts and reports out of reach of browsers', async () => {
    for (const sql of ['select email from auth.users', 'select * from public.contact_attempts', 'select * from private.released_handles', "insert into public.user_handles (user_id, handle) values (auth.uid(), 'sneaky')",
      'select public.chat_connected(auth.uid(), auth.uid())', "select public.request_contact(auth.uid(), 'ben_two')", 'select private.answer_keys from private.answer_keys']) {
      await expect(d.as(cal, sql), sql).rejects.toThrow(/permission denied/);
    }
  });

  it('does not let a member rewrite their own chat membership', async () => {
    const chat = await connect(d, cal, dee);
    await d.as(cal, "update public.chat_conversation_members set role = 'owner', status = 'active' where user_id = auth.uid()");
    expect(await d.admin('select role from public.chat_conversation_members where conversation_id = $1 and user_id = $2', [chat, cal])).toEqual([{ role: 'member' }]);
    expect(await d.as(ana, 'select id from public.chat_conversations where id = $1', [chat])).toEqual([]);
    expect(await d.as(ana, 'select user_id from public.chat_conversation_members where conversation_id = $1', [chat])).toEqual([]);
  });
});

describe('usernames', () => {
  it('are checked, unique whatever the letter case, and never reserved words', async () => {
    expect(await d.rpc(eve, 'claim_handle', { p_handle: '@BEN_two' })).toEqual({ error: 'taken' });
    expect(await d.rpc(eve, 'claim_handle', { p_handle: 'parset_help' })).toEqual({ error: 'taken' });
    for (const bad of ['ab', '1abc', 'a__b', 'abc_', 'has space', 'x'.repeat(21), '']) expect(await d.rpc(eve, 'claim_handle', { p_handle: bad }), bad).toEqual({ error: 'invalid' });
  });

  it('cannot be changed again for two weeks, and a dropped one is held', async () => {
    expect((await d.rpc(dee, 'claim_handle', { p_handle: 'dee_new' })).error).toBe('cooldown');
    await d.admin("update public.user_handles set changed_at = now() - interval '15 days' where user_id = $1", [dee]);
    expect(await d.rpc(dee, 'claim_handle', { p_handle: 'dee_new' })).toEqual({ handle: 'dee_new' });
    expect(await d.rpc(eve, 'claim_handle', { p_handle: 'dee_four' })).toEqual({ error: 'taken' });
  });

  it('are needed before contacting someone', async () => {
    expect(await ask(eve, 'ana_one')).toEqual({ error: 'username_required' });
  });

  it('are made from the name someone signed up with, never their email, and stay the same', async () => {
    const people = [
      [{ first_name: 'Zoë', last_name: "O'Brien-Smith" }, /^zoeobriensmith\d{4}$/], [{ full_name: 'Maya Chen' }, /^mayachen\d{4}$/], [{ first_name: '\u674e', last_name: '\u96f7' }, /^learner\d{4}$/],
      [{}, /^learner\d{4}$/], [{ name: 'private7@example.test' }, /^learner\d{4}$/], [{ first_name: 'Admin' }, /^learner\d{4}$/], [{ name: 'private9' }, /^learner\d{4}$/],
      [{ first_name: 'Maximiliana', last_name: 'Featherstonehaugh' }, /^maximilianafeat\d{4}$/],
    ];
    for (const [index, [meta, rule]] of people.entries()) {
      const who = `00000000-0000-4000-9000-00000000000${index}`;
      await d.admin('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [who, `private${index === 6 ? 9 : index}@example.test`, JSON.stringify(meta)]);
      const made = await d.rpc(who, 'ensure_handle');
      expect(made).toMatch(rule); expect(made).toMatch(/^[a-z][a-z0-9_]{2,19}$/);
      expect(await d.rpc(who, 'ensure_handle')).toBe(made);
      expect(await d.rpc(who, 'claim_handle', { p_handle: `own_name_${index}` })).toEqual({ handle: `own_name_${index}` });
    }
    expect(await d.rpc(ana, 'ensure_handle')).toBe('ana_one');
    await expect(d.rpc(null, 'ensure_handle')).rejects.toThrow();
  });
});

describe('contact requests', () => {
  it('reach an exact username or email only, and answer the same way when nobody is there', async () => {
    const real = await ask(ana, '@Ben_Two', { p_message: 'Study on Sunday?' });
    const none = await ask(ana, 'nobody_here');
    const partial = await ask(ana, 'ben_');
    expect(real.status).toBe('sent');
    expect(none).toEqual({ status: 'sent', recipient: null, request_id: null });
    expect(partial).toEqual(none);
    expect((await ask(ana, 'CAL@example.test')).recipient).toBe(cal);
    expect((await ask(ana, 'cal@example')).error).toBe('invalid');
  });

  it('keep the typed email masked', async () => {
    const labels = (await d.admin('select label from public.contact_attempts where sender_id = $1', [ana])).map(row => row.label);
    expect(labels).toContain('@nobody_here');
    expect(labels.join(' ')).not.toMatch(/example/);
  });

  it('do not double up, and respect blocks and settings', async () => {
    expect((await ask(ana, 'ben_two')).recipient).toBeNull();
    await d.as(cal, 'insert into public.chat_blocked_users (blocker_id, blocked_id) values (auth.uid(), $1)', [ben]);
    expect(await ask(ben, 'cal_three')).toEqual({ status: 'sent', recipient: null, request_id: null });
    await d.as(dee, 'insert into public.chat_user_settings (user_id, allow_email_search) values (auth.uid(), false)');
    expect((await ask(ben, 'dee@example.test')).recipient).toBeNull();
    expect((await ask(ben, 'dee_new')).recipient).toBe(dee);
  });

  it('are visible to the recipient, never to the sender or a third person', async () => {
    const seen = async who => (await d.as(who, 'select sender_id from public.chat_direct_requests where recipient_id = $1', [ben])).length;
    expect(await seen(ben)).toBe(1);
    expect(await seen(ana)).toBe(0);
    expect(await seen(cal)).toBe(0);
  });

  it('stop after ten an hour', async () => {
    let last;
    for (let i = 0; i < 12; i += 1) last = await ask(cal, `someone_${'abcdefghijkl'[i]}`);
    expect(last).toEqual({ error: 'rate_limited' });
  });
});

describe('abuse reports', () => {
  it('need a shared chat, keep the quoted message, and only admins read them', async () => {
    const chat = await connect(d, ana, dee);
    const [message] = await d.admin("insert into public.chat_messages (conversation_id, sender_id, body) values ($1, $2, 'rude words') returning id", [chat, dee]);
    await expect(d.rpc(cal, 'report_abuse', { p_context: 'chat', p_context_id: chat, p_subject: dee, p_reason: 'spam' })).rejects.toThrow();
    await d.rpc(ana, 'report_abuse', { p_context: 'chat', p_context_id: chat, p_subject: dee, p_reason: 'harassment', p_item: message.id });
    expect(await d.as(ana, 'select id from public.abuse_reports')).toEqual([]);
    await d.admin('insert into public.admins (user_id) values ($1)', [ben]);
    const [report] = await d.as(ben, 'select id, evidence from public.abuse_reports');
    expect(report.evidence).toBe('rude words');
    await expect(d.rpc(ana, 'open_abuse_reports', {})).rejects.toThrow();
    expect(await d.rpc(ben, 'open_abuse_reports', {})).toMatchObject([{ id: report.id, reason: 'harassment' }]);
    await expect(d.rpc(ana, 'resolve_abuse_report', { p_report: report.id, p_resolution: 'x' })).rejects.toThrow();
    await d.rpc(ben, 'resolve_abuse_report', { p_report: report.id, p_resolution: 'Warned' });
  });
});

describe('study data', () => {
  const report = "insert into public.score_reports (user_id, kind, reading, math, total, domains, fingerprint) values ($1, 'official', $2, $3, $4, $5, $6) returning id";
  it('belongs to one account', async () => {
    const [row] = await d.as(ana, report, [ana, 600, 700, 1300, { Algebra: { band: 5 } }, 'fingerprint-1']);
    await d.as(ana, "insert into public.study_preferences (user_id, goal_total) values (auth.uid(), 1400)");
    expect(await d.as(ben, 'select id from public.score_reports')).toEqual([]);
    expect(await d.as(ben, 'select user_id from public.study_preferences')).toEqual([]);
    expect(await d.as(ben, 'delete from public.score_reports where id = $1 returning id', [row.id])).toEqual([]);
    await expect(d.as(ben, report, [ana, 600, 700, 1300, {}, 'fingerprint-2'])).rejects.toThrow(/row-level security/);
    await expect(d.rpc(ben, 'set_baseline_report', { p_report: row.id })).rejects.toThrow();
    await d.rpc(ana, 'set_baseline_report', { p_report: row.id });
  });

  it('rejects impossible scores, bad bands and the same report twice', async () => {
    await expect(d.as(ana, report, [ana, 600, 700, 1310, {}, 'fingerprint-3'])).rejects.toThrow(/check/);
    await expect(d.as(ana, report, [ana, 605, 700, 1305, {}, 'fingerprint-4'])).rejects.toThrow(/check/);
    await expect(d.as(ana, report, [ana, 600, 700, 1300, { Algebra: { band: 9 } }, 'fingerprint-5'])).rejects.toThrow(/band/);
    await expect(d.as(ana, report, [ana, 600, 700, 1300, {}, 'fingerprint-1'])).rejects.toThrow(/unique/);
  });

  const day = offset => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
  const task = (key, offset, more = {}) => ({ task_key: key, day: day(offset), position: 0, kind: 'targeted', title: key, reason: 'Because', objective: { skill: 'Inferences' }, questions: 2, minutes: 5, ...more });
  const save = (who, expected, tasks) => d.rpc(who, 'save_study_plan', { p_expected: expected, p_today: day(0), p_plan: { engine_version: 1, evidence_key: 'a', summary: {} }, p_tasks: JSON.stringify(tasks) });

  it('refuses a plan built from an old copy, and keeps work already begun', async () => {
    expect((await save(ana, 0, [task('one', 0), task('two', 1)])).revision).toBe(1);
    expect((await save(ana, 0, [task('three', 0)])).error).toBe('stale');
    const [first] = await d.as(ana, "select id from public.study_tasks where task_key = 'one'");
    await d.admin("insert into public.quizzes (user_id, legacy_quiz_id, status) values ($1, '501', 'in_progress'), ($1, '502', 'in_progress')", [ana]);
    expect(await d.rpc(ana, 'start_study_task', { p_task: first.id, p_session: '501' })).toBe('501');
    expect(await d.rpc(ana, 'start_study_task', { p_task: first.id, p_session: '502' })).toBe('501');
    await expect(d.rpc(ben, 'start_study_task', { p_task: first.id, p_session: '501' })).rejects.toThrow();
    await expect(d.rpc(ben, 'update_study_task', { p_task: first.id, p_action: 'skip' })).rejects.toThrow();
    expect((await save(ana, 1, [task('one', 0), task('four', 2)])).revision).toBe(2);
    expect((await d.as(ana, 'select task_key, status from public.study_tasks order by task_key'))).toEqual([{ task_key: 'four', status: 'planned' }, { task_key: 'one', status: 'in_progress' }]);
    expect(await d.as(ben, 'select id from public.study_tasks')).toEqual([]);
  });

  it('finishes a task when its session is finished, once', async () => {
    expect(await d.rpc(ana, 'sync_study_tasks')).toBe(0);
    await d.admin("update public.quizzes set status = 'completed', completed_at = now() where legacy_quiz_id = '501'");
    expect(await d.rpc(ana, 'sync_study_tasks')).toBe(1);
    expect(await d.rpc(ana, 'sync_study_tasks')).toBe(0);
  });

  it('counts chosen practice only when enough of it matches', async () => {
    const [four] = await d.as(ana, "select id from public.study_tasks where task_key = 'four'");
    const [quiz] = await d.admin("update public.quizzes set status = 'completed', completed_at = now() where legacy_quiz_id = '502' returning id");
    const add = async (n, skill) => {
      const [q] = await d.admin("insert into public.quiz_questions (quiz_id, user_id, question_id, question_source, position, question_snapshot) values ($1, $2, $3, 'catalog', $4, $5) returning id", [quiz.id, ana, `q${n}`, n, { questionType: skill }]);
      await d.admin("insert into public.quiz_responses (user_id, quiz_id, quiz_question_id, question_id, question_source, user_answer) values ($1, $2, $3, $4, 'catalog', 'A')", [ana, quiz.id, q.id, `q${n}`]);
    };
    await add(0, 'Inferences'); await add(1, 'Boundaries');
    expect(await d.rpc(ana, 'credit_study_task', { p_task: four.id, p_session: '502' })).toBe(false);
    await add(2, 'Inferences');
    expect(await d.rpc(ana, 'credit_study_task', { p_task: four.id, p_session: '502' })).toBe(true);
    expect(await d.rpc(ana, 'credit_study_task', { p_task: four.id, p_session: '502' })).toBe(false);
  });

  it('will not move work to or past the test', async () => {
    await d.as(ana, 'update public.study_preferences set sat_date = $1', [day(3)]);
    await save(ana, 2, [task('five', 1)]);
    const [five] = await d.as(ana, "select id from public.study_tasks where task_key = 'five'");
    expect(await d.rpc(ana, 'update_study_task', { p_task: five.id, p_action: 'move', p_day: day(3) })).toEqual({ error: 'after_test' });
    expect((await d.rpc(ana, 'update_study_task', { p_task: five.id, p_action: 'move', p_day: day(2) })).pinned).toBe(true);
  });

  it('stores a real plan that runs for a year and a half, and lets only a practice test be ticked off by hand', async () => {
    const test = day(520), profile = buildProfile({ rows: [], report: null, today: day(0), dayKey: value => String(value).slice(0, 10) });
    const plan = buildPlan({ profile, preferences: { sat_date: test, day_minutes: Array(7).fill(120), focus: 'balanced', practice_day: 5 }, questions: getAllCatalogPreviews(), today: day(0) });
    expect(plan.tasks.length).toBeGreaterThan(1500);
    await d.as(cal, 'insert into public.study_preferences (user_id, sat_date, practice_day) values (auth.uid(), $1, 6)', [test]);
    expect((await d.rpc(cal, 'save_study_plan', { p_expected: 0, p_today: day(0), p_plan: JSON.stringify({ engine_version: 2, evidence_key: 'a', summary: plan.summary }), p_tasks: JSON.stringify(plan.tasks) })).revision).toBe(1);
    const [saved] = await d.as(cal, 'select count(*)::int as amount, max(day) as last from public.study_tasks');
    // So much time over so long is more than one save holds: the rest is added as the plan is worked, and the practice tests still reach the exam.
    expect(plan.tasks.length).toBeLessThanOrEqual(2500);
    expect(saved).toEqual({ amount: plan.tasks.length, last: plan.tasks.at(-1).day });
    expect(plan.tasks.at(-1).day >= day(505)).toBe(true);
    const [exam] = await d.as(cal, "select id from public.study_tasks where kind = 'practice_test' order by day limit 1"), [other] = await d.as(cal, "select id from public.study_tasks where kind <> 'practice_test' limit 1");
    expect((await d.rpc(cal, 'update_study_task', { p_task: exam.id, p_action: 'complete' })).status).toBe('done');
    await expect(d.rpc(cal, 'update_study_task', { p_task: other.id, p_action: 'complete' })).rejects.toThrow(/Invalid action/);
    await expect(d.rpc(cal, 'save_study_plan', { p_expected: 1, p_today: day(0), p_plan: { engine_version: 2, summary: {} }, p_tasks: JSON.stringify([task('big', 1, { questions: 98 })]) })).rejects.toThrow();
    await expect(d.as(cal, 'update public.study_preferences set practice_day = 7')).rejects.toThrow();
  }, 60_000);
});

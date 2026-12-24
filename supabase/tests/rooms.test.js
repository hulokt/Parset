// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addPerson, connect, openDatabase } from './database.mjs';

const id = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const [ana, ben, cal, dee] = [1, 2, 3, 4].map(id);
let d; let rooms = 10; let keys;

beforeAll(async () => {
  d = await openDatabase({ answerKeys: true });
  for (const [who, handle] of [[ana, 'ana_one'], [ben, 'ben_two'], [cal, 'cal_three'], [dee, 'dee_four']]) await addPerson(d, who, handle);
  await connect(d, ana, ben); await connect(d, ana, cal);
  keys = await d.admin("(select question_id, accepted[1] answer from private.answer_keys where is_choice order by question_id limit 3)");
}, 60_000);
afterAll(() => d.close());

const act = (who, room, command, args = {}) => d.rpc(who, 'study_room_command', { p_room: room, p_command: command, p_args: args });
const look = (who, room) => d.rpc(who, 'study_room_state', { p_room: room });
const wrong = answer => answer === 'A' ? 'B' : 'A';
async function open(mode, invite = [ben], more = {}) {
  const room = id(rooms += 1);
  await d.rpc(ana, 'create_study_room', { p_id: room, p_name: 'Sunday', p_topic: '', p_mode: mode, p_questions: keys.map(k => k.question_id), p_seconds: mode === 'independent' ? 600 : null, p_invite: invite, ...more });
  return room;
}
async function begin(mode, people = [ben]) {
  const room = await open(mode, people);
  for (const person of people) { await act(person, room, 'accept'); await act(person, room, 'ready'); }
  await act(ana, room, 'start');
  return room;
}

describe('getting in', () => {
  it('only connections can be invited, and outsiders learn nothing', async () => {
    await expect(open('together', [dee])).rejects.toThrow(/connections/);
    const room = await open('together');
    await expect(look(dee, room)).rejects.toThrow();
    await expect(act(dee, room, 'accept')).rejects.toThrow();
    await expect(look(dee, id(99))).rejects.toThrow();
    for (const table of ['study_rooms', 'study_room_members', 'study_room_answers', 'study_room_notes']) await expect(d.as(ana, `select * from public.${table}`)).rejects.toThrow(/permission denied/);
    expect(await d.rpc(dee, 'my_study_rooms')).toEqual([]);
  });

  it('an invitation shows the outline, not the questions or the other guests', async () => {
    const room = await open('together', [ben, cal]);
    const invited = await look(ben, room);
    expect(invited).toMatchObject({ my_status: 'invited', questions: 3, host: 'ana_one', people: 1 });
    expect(invited.members).toBeUndefined(); expect(invited.question_ids).toBeUndefined();
    await expect(act(ben, room, 'ready')).rejects.toThrow();
  });

  it('pressing create twice makes one room, and unknown questions are refused', async () => {
    const args = { p_id: id(90), p_name: 'Twice', p_topic: '', p_mode: 'together', p_questions: [keys[0].question_id], p_seconds: null, p_invite: [] };
    await d.rpc(ana, 'create_study_room', args); await d.rpc(ana, 'create_study_room', args);
    expect((await d.rpc(ana, 'my_study_rooms')).filter(room => room.id === id(90))).toHaveLength(1);
    await expect(d.rpc(ben, 'create_study_room', args)).rejects.toThrow();
    await expect(d.rpc(ana, 'create_study_room', { ...args, p_id: id(91), p_questions: ['made-up'] })).rejects.toThrow(/not available/);
  });

  it('waits for everyone to be ready unless the host says otherwise', async () => {
    const room = await open('independent');
    await act(ben, room, 'accept');
    await expect(act(ben, room, 'start')).rejects.toThrow();
    await expect(act(ana, room, 'start')).rejects.toThrow(/ready/);
    expect((await act(ana, room, 'start', { anyway: true })).status).toBe('active');
  });
});

describe('changing the setup in the lobby', () => {
  const set = (who, room, more = {}) => d.rpc(who, 'configure_study_room', { p_room: room, p_mode: 'independent', p_topic: 'Math', p_questions: [keys[1].question_id], p_seconds: 300, ...more });

  it('is for the host, before the start, with real questions', async () => {
    const room = await open('together');
    await act(ben, room, 'accept');
    expect(await set(ana, room)).toMatchObject({ mode: 'independent', topic: 'Math', questions: 1, seconds: 300 });
    expect(await look(ben, room)).toMatchObject({ mode: 'independent', questions: 1 });
    expect((await set(ana, room, { p_mode: 'together' })).seconds).toBeNull();
    await expect(set(ben, room)).rejects.toThrow();
    await expect(set(dee, room)).rejects.toThrow();
    await expect(set(ana, room, { p_questions: ['made-up'] })).rejects.toThrow(/not available/);
    await expect(set(ana, room, { p_questions: [] })).rejects.toThrow(/not available/);
    await act(ben, room, 'ready'); await act(ana, room, 'start');
    await expect(set(ana, room)).rejects.toThrow(/already started/);
    await act(ana, room, 'end');
  });
});

describe('studying independently', () => {
  it('hides everyone\'s answers and marks until they finish, then saves one result each', async () => {
    const room = await begin('independent');
    const mine = await act(ana, room, 'submit', { position: 0, answer: keys[0].answer });
    expect(mine.answers['0']).toEqual({ answer: keys[0].answer, correct: null });
    const his = await look(ben, room);
    expect(his.answers).toEqual({});
    expect(his.members.find(m => m.user_id === ana)).toMatchObject({ answered: 1, correct: null });
    expect(JSON.stringify(his)).not.toContain('email');
    await expect(act(ben, room, 'note', { body: 'it is C' })).rejects.toThrow(/Notes/);
    await act(ben, room, 'submit', { position: 0, answer: wrong(keys[0].answer) });
    await act(ana, room, 'submit', { position: 1, answer: wrong(keys[1].answer) });
    const early = await act(ana, room, 'finish');
    expect(early.status).toBe('active'); expect(early.answers['0'].correct).toBe(true);
    await expect(act(ana, room, 'submit', { position: 2, answer: 'A' })).rejects.toThrow(/finished/);
    const end = await act(ben, room, 'finish');
    expect(end.status).toBe('ended');
    expect(end.group_correct).toBeNull();
    expect(end.members.find(m => m.user_id === ana).correct).toBeNull();
    await act(ana, room, 'share', { on: true });
    expect((await look(ben, room)).members.find(m => m.user_id === ana).correct).toBe(1);
    await act(ana, room, 'end'); await act(ana, room, 'end');
    for (const [who, right, answered] of [[ana, 1, 2], [ben, 0, 1]]) {
      const saved = await d.as(who, "select correct_count, answered_count, total_questions, quiz_number, metadata->>'quiz_type' kind from public.quizzes where legacy_quiz_id = $1", [`room-${room}`]);
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({ correct_count: right, answered_count: answered, total_questions: 3, kind: 'room_independent' });
      expect(saved[0].quiz_number).toBeGreaterThan(0);
      const rows = await d.as(who, 'select outcome from public.study_performance_rows() order by position');
      expect(rows.map(row => row.outcome)).toEqual(who === ana ? ['correct', 'incorrect', 'unanswered'] : ['incorrect', 'unanswered', 'unanswered']);
    }
  });

  it('ends at the server deadline, whoever looks first, and refuses late answers', async () => {
    const room = await begin('independent');
    await act(ana, room, 'submit', { position: 0, answer: keys[0].answer });
    await d.admin("update public.study_rooms set deadline = now() - interval '1 second' where id = $1", [room]);
    expect((await look(ben, room)).status).toBe('ended');
    await expect(act(ana, room, 'submit', { position: 1, answer: 'A' })).rejects.toThrow(/closed/);
    expect(await d.admin('select id from public.quizzes where legacy_quiz_id = $1', [`room-${room}`])).toHaveLength(1);
  });

  it('gives paused time back', async () => {
    const room = await begin('independent');
    const before = (await look(ana, room)).deadline;
    await act(ana, room, 'pause');
    await expect(act(ana, room, 'submit', { position: 0, answer: 'A' })).rejects.toThrow(/closed/);
    await d.admin("update public.study_rooms set paused_at = now() - interval '5 minutes' where id = $1", [room]);
    const after = (await act(ana, room, 'resume')).deadline;
    expect((new Date(after) - new Date(before)) / 6e4).toBeCloseTo(5, 0);
  });
});

describe('working together', () => {
  it('moves in step, reveals after answering, and ignores stale taps', async () => {
    const room = await begin('together', [ben, cal]);
    expect((await look(ben, room)).question_ids).toHaveLength(1);
    await act(ben, room, 'submit', { position: 0, answer: keys[0].answer });
    const waiting = await look(ana, room);
    expect(waiting.picks).toBeNull(); expect(waiting.members.find(m => m.user_id === ben).answered).toBe(1);
    await expect(act(ana, room, 'reveal', { position: 0 })).rejects.toThrow(/still answering/);
    await expect(act(ben, room, 'reveal', { position: 0, anyway: true })).rejects.toThrow();
    await act(ana, room, 'submit', { position: 0, answer: keys[0].answer });
    await act(cal, room, 'submit', { position: 0, answer: wrong(keys[0].answer) });
    const shown = await act(ana, room, 'reveal', { position: 0 });
    expect(shown.picks).toEqual({ [keys[0].answer]: 2, [wrong(keys[0].answer)]: 1 });
    await expect(act(cal, room, 'submit', { position: 0, answer: keys[0].answer })).rejects.toThrow(/closed/);
    await act(ana, room, 'next', { position: 0 });
    expect((await act(ana, room, 'next', { position: 0 })).position).toBe(1);
    await act(ana, room, 'reveal', { position: 1, anyway: true }); await act(ana, room, 'next', { position: 1 });
    await act(ana, room, 'reveal', { position: 2, anyway: true });
    const end = await act(ana, room, 'next', { position: 2 });
    expect(end.status).toBe('ended'); expect(end.group_correct).toEqual([2, 0, 0]);
    const [saved] = await d.as(cal, "select metadata->>'quiz_type' kind from public.quizzes where legacy_quiz_id = $1", [`room-${room}`]);
    expect(saved.kind).toBe('room_together');
  });

  it('keeps the same answer and place after a reload, and a repeated submit changes nothing', async () => {
    const room = await begin('together');
    await Promise.all([1, 2, 3].map(() => act(ben, room, 'submit', { position: 0, answer: 'C' })));
    expect(await look(ben, room)).toMatchObject({ position: 0, answers: { 0: { answer: 'C' } } });
    expect(await d.admin('select 1 from public.study_room_answers where room_id = $1', [room])).toHaveLength(1);
  });
});

describe('leaving, removing and blocking', () => {
  it('hands the room on when the host leaves, and only takes over from an absent host', async () => {
    const room = await begin('together', [ben, cal]);
    await expect(act(ben, room, 'claim_host')).rejects.toThrow(/still here/);
    await d.admin("update public.study_room_members set last_seen_at = now() - interval '3 minutes' where room_id = $1 and role = 'host'", [room]);
    expect((await act(ben, room, 'claim_host')).is_host).toBe(true);
    await act(ben, room, 'leave');
    await expect(look(ben, room)).rejects.toThrow();
    expect((await look(ana, room)).is_host || (await look(cal, room)).is_host).toBe(true);
  });

  it('a removed person loses the room, its messages and its pings', async () => {
    const room = await begin('together');
    await act(ana, room, 'remove', { user_id: ben });
    await expect(look(ben, room)).rejects.toThrow();
    await expect(act(ben, room, 'submit', { position: 0, answer: 'A' })).rejects.toThrow();
    const count = async () => (await d.admin("select 1 from realtime.messages where topic = 'user:' || $1", [ben])).length;
    const before = await count();
    await act(ana, room, 'note', { body: 'just us' });
    expect(await count()).toBe(before);
  });

  it('a block separates the two people and hides their notes', async () => {
    const room = await open('together', [ben, cal]);
    await act(ben, room, 'accept'); await act(cal, room, 'accept');
    await act(cal, room, 'note', { body: 'hello' });
    await d.as(ben, 'insert into public.chat_blocked_users (blocker_id, blocked_id) values (auth.uid(), $1)', [cal]);
    expect((await look(ben, room)).notes).toEqual([]);
    expect((await look(ana, room)).notes).toHaveLength(1);
    await d.as(ben, 'insert into public.chat_blocked_users (blocker_id, blocked_id) values (auth.uid(), $1)', [ana]);
    await expect(look(ben, room)).rejects.toThrow();
    await expect(act(ana, room, 'invite', { user_id: ben })).rejects.toThrow(/connections/);
  });

  it('lets each account listen to its own channel only, and send on none', async () => {
    const heard = topic => d.db.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('realtime.topic', $2, true)", [cal, topic]);
      await tx.exec('set local role authenticated');
      return (await tx.query('select id from realtime.messages')).rows.length;
    });
    expect(await heard(`user:${cal}`)).toBeGreaterThan(0);
    expect(await heard(`user:${ana}`)).toBe(0);
    await expect(d.as(cal, "insert into realtime.messages (topic) values ('user:x')")).rejects.toThrow();
  });
});

describe('the live channel of a room', () => {
  const channel = (who, room, sql) => d.db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('realtime.topic', $2, true)", [who, `room:${room}`]);
    await tx.exec('set local role authenticated');
    return (await tx.query(sql)).rows.length;
  });
  const send = (who, room) => channel(who, room, `insert into realtime.messages (topic, extension) values ('room:${room}', 'broadcast') returning 1`);
  const listen = (who, room) => channel(who, room, `select 1 from realtime.messages where topic = 'room:${room}'`);

  it('is for people who have joined, and nobody else', async () => {
    const room = await open('together', [cal]);
    await send(ana, room);
    expect(await listen(ana, room)).toBeGreaterThan(0);
    for (const outsider of [cal, dee]) { await expect(send(outsider, room)).rejects.toThrow(); expect(await listen(outsider, room)).toBe(0); }
    await act(cal, room, 'accept');
    await send(cal, room);
    await act(ana, room, 'remove', { user_id: cal });
    await expect(send(cal, room)).rejects.toThrow();
  });

  it('stays shut while people are racing on their own, so no answer can be passed along', async () => {
    await d.admin("update public.study_rooms set status = 'closed' where host_id = $1", [ana]); // the limit on open rooms
    const room = await open('independent', [cal]);
    await act(cal, room, 'accept'); await act(cal, room, 'ready');
    await send(cal, room);
    await act(ana, room, 'start');
    await expect(send(cal, room)).rejects.toThrow();
  });
});

describe('grading', () => {
  it('accepts equal numbers written differently', async () => {
    await d.admin("insert into private.answer_keys values ('n', 'Math', 'Algebra', 's', 'Easy', '{3/4}', false)");
    const right = async answer => (await d.admin('select private.grade($1, $2) ok', ['n', answer]))[0].ok;
    expect(await Promise.all(['.75', '0.75', '6/8', '3/4'].map(right))).toEqual([true, true, true, true]);
    expect(await Promise.all(['.74', '3/0', 'abc', ''].map(right))).toEqual([false, false, false, false]);
  });
});

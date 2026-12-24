// @vitest-environment node
// Who may call whom, and who hears it ring. Real SQL and policies in an in-memory database.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addPerson, connect, openDatabase } from './database.mjs';

const id = n => `00000000-0000-4000-8000-00000000000${n}`;
const [ana, ben, cal, dee] = [1, 2, 3, 4].map(id);
let d, chat, group;

beforeAll(async () => {
  d = await openDatabase();
  for (const [who, handle] of [[ana, 'ana_one'], [ben, 'ben_two'], [cal, 'cal_three'], [dee, 'dee_four']]) await addPerson(d, who, handle);
  chat = await connect(d, ana, ben);
  [{ id: group }] = await d.admin("insert into public.chat_conversations (type, name, created_by) values ('group', 'Saturday math', $1) returning id", [ana]);
  for (const [who, status] of [[ana, 'active'], [ben, 'active'], [cal, 'active'], [dee, 'left']]) await d.admin("insert into public.chat_conversation_members (conversation_id, user_id, role, status) values ($1, $2, 'member', $3)", [group, who, status]);
});
afterAll(() => d.close());
beforeEach(() => d.db.exec('delete from realtime.messages; delete from public.chat_blocked_users; delete from private.call_rings; update public.chat_conversation_members set muted = false'));

const signal = (who, where, kind) => d.rpc(who, 'signal_chat_call', { p_conversation: where, p_kind: kind });
const heard = async () => (await d.admin('select topic, event, payload from realtime.messages order by topic')).map(row => [row.topic.slice(5), row.payload.kind]);
const channel = (who, topic, sql) => d.db.transaction(async tx => {
  await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('realtime.topic', $2, true)", [who, topic]);
  await tx.exec('set local role authenticated');
  return (await tx.query(sql)).rows.length;
});
const send = (who, topic) => channel(who, topic, `insert into realtime.messages (topic, extension) values ('${topic}', 'broadcast') returning 1`);

describe('ringing', () => {
  it('reaches the other person with a name, and tells the caller who is in the chat', async () => {
    const result = await signal(ana, chat, 'ring');
    expect(result.people.map(person => person.name).sort()).toEqual(['@ana_one', '@ben_two']);
    const [row, ...rest] = await d.admin('select topic, event, payload from realtime.messages');
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ topic: `user:${ben}`, event: 'call', payload: { conversation_id: chat, kind: 'ring', from: ana, name: '@ana_one', group: null } });
  });
  it('reaches every active member of a group, except those who muted it', async () => {
    await signal(ana, group, 'ring');
    expect(await heard()).toEqual([[ben, 'ring'], [cal, 'ring']]);
    await d.db.exec('delete from realtime.messages');
    await d.admin('update public.chat_conversation_members set muted = true where user_id = $1', [cal]);
    await signal(ana, group, 'ring');
    expect(await heard()).toEqual([[ben, 'ring']]);
  });
  it('is answered quietly: only my own tabs hear that I handled it, and a decline reaches the caller', async () => {
    await signal(ben, chat, 'handled'); expect(await heard()).toEqual([[ben, 'handled']]);
    await d.db.exec('delete from realtime.messages');
    await signal(ben, chat, 'decline'); expect(await heard()).toEqual([[ana, 'decline'], [ben, 'decline']]);
  });
  it('stops after many calls in a row', async () => {
    for (let i = 0; i < 12; i++) await signal(ana, chat, 'ring');
    await expect(signal(ana, chat, 'ring')).rejects.toThrow('a lot of calls');
    await signal(ana, chat, 'cancel'); // hanging up is always allowed
  });
  it('is closed to outsiders, people who left, visitors, and made-up signals', async () => {
    for (const who of [cal, null]) await expect(signal(who, chat, 'ring')).rejects.toThrow();
    await expect(signal(dee, group, 'ring')).rejects.toThrow();
    await expect(signal(ana, chat, 'shout')).rejects.toThrow('Unknown');
    expect(await heard()).toEqual([]);
  });
});

describe('a block', () => {
  it('ends calls both ways in a direct chat', async () => {
    await d.admin('insert into public.chat_blocked_users (blocker_id, blocked_id) values ($1, $2)', [ben, ana]);
    for (const who of [ana, ben]) { await expect(signal(who, chat, 'ring')).rejects.toThrow("can't call"); await expect(send(who, `call:${chat}`)).rejects.toThrow(); }
  });
  it('keeps two people from ringing each other in a shared group', async () => {
    await d.admin('insert into public.chat_blocked_users (blocker_id, blocked_id) values ($1, $2)', [ben, ana]);
    const { people } = await signal(ana, group, 'ring');
    expect(await heard()).toEqual([[cal, 'ring']]);
    expect(people.map(person => person.user_id)).toEqual([ana, cal]);
  });
});

describe('the call channel', () => {
  it('is for active members only', async () => {
    for (const who of [ana, ben]) expect(await send(who, `call:${chat}`)).toBe(1);
    for (const [who, topic] of [[cal, `call:${chat}`], [dee, `call:${group}`], [ana, 'call:not-a-chat'], [ana, `call:${id(9)}`]]) await expect(send(who, topic)).rejects.toThrow();
    expect(await channel(ben, `call:${chat}`, 'select 1 from realtime.messages')).toBeGreaterThan(0);
    expect(await channel(cal, `call:${chat}`, 'select 1 from realtime.messages')).toBe(0);
  });
});

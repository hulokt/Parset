// @vitest-environment node
// The real chat-api actions, over real SQL and policies. Only the realtime provider is replaced, to record who hears what.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { addPerson, openDatabase } from './database.mjs';
import { createFetch } from './rest.mjs';

const heard = vi.hoisted(() => []);
vi.mock('https://esm.sh/ably@2.6.0', () => ({ default: { Rest: class { channels = { get: channel => ({ publish: async (event, data) => { heard.push({ channel, event, data }); } }) }; } } }));

const id = n => `00000000-0000-4000-8000-00000000000${n}`;
const [ana, ben, cal, dee] = [1, 2, 3, 4].map(id);
let d; let admin; let dispatchChatAction;

beforeAll(async () => {
  vi.stubGlobal('Deno', { env: { get: key => ({ ABLY_API_KEY: 'test.key:secret', SUPABASE_URL: 'http://test.local' })[key] } });
  ({ dispatchChatAction } = await import('../functions/_shared/chatApiActions.ts'));
  d = await openDatabase();
  for (const [who, handle] of [[ana, 'ana_one'], [ben, 'ben_two'], [cal, 'cal_three'], [dee, 'dee_four']]) await addPerson(d, who, handle, `${handle}@secret.test`);
  admin = createClient('http://test.local', 'service', { auth: { persistSession: false }, global: { fetch: createFetch(d) } });
}, 60_000);
afterAll(async () => { vi.unstubAllGlobals(); await d.close(); });
beforeEach(() => { heard.length = 0; });

const settle = () => new Promise(done => { setTimeout(done, 60); });
const as = (who, action, payload = {}) => dispatchChatAction({ user: { id: who }, admin, supabase: admin, corsHeaders: {}, network: `net-${who}` }, action, payload);
const befriend = async (a, b, handle) => {
  await as(a, 'requestContact', { target: handle });
  const { direct_requests: [request] } = await as(b, 'fetchRequests');
  return (await as(b, 'respondDirectRequest', { request_id: request.id, action: 'accept' })).conversation_id;
};
let chat;

describe('meeting someone', () => {
  it('answers the same for a real person, a stranger and a blocked one', async () => {
    const real = await as(ana, 'requestContact', { target: '@ben_two', message: 'Hi' });
    expect(real).toEqual({ status: 'sent' });
    expect(await as(ana, 'requestContact', { target: 'no_such_person' })).toEqual(real);
    expect(await as(ana, 'requestContact', { target: 'nobody@secret.test' })).toEqual(real);
    await expect(as(ana, 'requestContact', { target: 'Ben Two' })).rejects.toThrow(/full username/);
    await expect(as(ana, 'searchUsers', { query: 'ben' })).rejects.toThrow(/Unknown action/);
    await settle();
    expect(heard.map(item => item.channel)).toEqual([`chat:user:${ben}:notifications`]);
  });

  it('shows the recipient a username, and the sender only what they typed', async () => {
    const inbox = await as(ben, 'fetchRequests');
    expect(inbox.direct_requests[0]).toMatchObject({ sender_name: '@ana_one', message: 'Hi' });
    expect(inbox.profiles[ana].display_name).toBeNull();
    const mine = await as(ana, 'fetchRequests');
    expect(mine.direct_requests).toEqual([]);
    expect(mine.sent_requests.map(r => r.label).sort()).toEqual(['@ben_two', '@no_such_person', 'n•••@s•••']);
    expect(Object.keys(mine.sent_requests[0]).sort()).toEqual(['created_at', 'id', 'label']);
  });

  it('never tells the sender about a decline', async () => {
    await as(cal, 'requestContact', { target: 'dee_four' });
    await settle(); heard.length = 0;
    const before = await as(cal, 'fetchRequests');
    const { direct_requests: [request] } = await as(dee, 'fetchRequests');
    await expect(as(ben, 'respondDirectRequest', { request_id: request.id, action: 'accept' })).rejects.toThrow(/not found/);
    await as(dee, 'respondDirectRequest', { request_id: request.id, action: 'decline' });
    expect(await as(cal, 'fetchRequests')).toEqual(before);
    expect(heard).toEqual([]);
  });

  it('connects once, even if accept is pressed twice', async () => {
    const { direct_requests: [request] } = await as(ben, 'fetchRequests');
    const both = await Promise.allSettled([1, 2].map(() => as(ben, 'respondDirectRequest', { request_id: request.id, action: 'accept' })));
    expect(both.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    chat = both.find(result => result.status === 'fulfilled').value.conversation_id;
    expect((await as(ana, 'fetchInbox')).conversations).toHaveLength(1);
    expect((await as(ana, 'fetchRequests')).sent_requests.map(r => r.label)).not.toContain('@ben_two');
    expect((await as(ana, 'fetchInbox')).profiles[ben]).toMatchObject({ label: 'ben_two', handle: 'ben_two' });
  });

  it('withdraws a request and says the same whatever happened to it', async () => {
    const { sent_requests: sent } = await as(ana, 'fetchRequests');
    for (const request of sent) expect(await as(ana, 'cancelContact', { id: request.id })).toEqual({ status: 'canceled' });
    expect(await as(cal, 'cancelContact', { id: sent[0].id })).toEqual({ status: 'canceled' });
    expect((await as(ana, 'fetchRequests')).sent_requests).toEqual([]);
  });
});

describe('messages', () => {
  it('reach members only, and carry no email', async () => {
    const { message } = await as(ana, 'sendMessage', { conversation_id: chat, body: 'Hello Ben' });
    expect(heard.map(item => item.channel).sort()).toEqual([ana, ben].map(who => `chat:user:${who}:notifications`));
    for (const action of ['fetchConversation', 'fetchMessagesDelta', 'markRead', 'sendMessage']) await expect(as(cal, action, { conversation_id: chat, body: 'x' }), action).rejects.toThrow('Forbidden');
    await expect(as(ben, 'editMessage', { message_id: message.id, body: 'changed' })).rejects.toThrow('Forbidden');
    const everything = JSON.stringify([heard, await as(ben, 'fetchBootstrap'), await as(ben, 'fetchConversation', { conversation_id: chat })]);
    expect(everything).not.toContain('secret.test');
    expect(everything).toContain('Hello Ben');
  });

  it('lose their text when deleted', async () => {
    const { message } = await as(ana, 'sendMessage', { conversation_id: chat, body: 'regret' });
    heard.length = 0;
    await as(ana, 'deleteMessage', { message_id: message.id });
    expect(JSON.stringify([heard, await as(ben, 'fetchConversation', { conversation_id: chat })])).not.toContain('regret');
  });

  it('can be muted per chat', async () => {
    await as(ben, 'muteConversation', { conversation_id: chat, muted: true });
    expect((await as(ben, 'fetchInbox')).conversations[0].membership.muted).toBe(true);
    await expect(as(cal, 'muteConversation', { conversation_id: chat, muted: true })).rejects.toThrow('Forbidden');
  });
});

describe('groups', () => {
  let group;
  it('take connections only', async () => {
    group = (await as(ana, 'createGroup', { name: 'Sunday' })).conversation.id;
    await expect(as(ana, 'inviteToGroup', { conversation_id: group, invited_user_id: cal })).rejects.toThrow(/connected/);
    const { invite } = await as(ana, 'inviteToGroup', { conversation_id: group, invited_user_id: ben });
    expect(invite.group_name).toBe('Sunday');
    await expect(as(cal, 'respondGroupInvite', { invite_id: invite.id, action: 'accept' })).rejects.toThrow();
    await as(ben, 'respondGroupInvite', { invite_id: invite.id, action: 'accept' });
  });

  it('protect the owner, and a removed person is out', async () => {
    await expect(as(ben, 'removeMember', { conversation_id: group, user_id: ana })).rejects.toThrow('Forbidden');
    await expect(as(ben, 'promoteMember', { conversation_id: group, user_id: ben })).rejects.toThrow('Forbidden');
    await as(ana, 'promoteMember', { conversation_id: group, user_id: ben });
    await expect(as(ben, 'removeMember', { conversation_id: group, user_id: ana })).rejects.toThrow('Forbidden');
    await as(ana, 'removeMember', { conversation_id: group, user_id: ben });
    await settle(); heard.length = 0;
    await as(ana, 'sendMessage', { conversation_id: group, body: 'private now' });
    expect(heard.map(item => item.channel)).toEqual([`chat:user:${ana}:notifications`]);
    await expect(as(ben, 'fetchConversation', { conversation_id: group })).rejects.toThrow('Forbidden');
    await expect(as(ben, 'removeMember', { conversation_id: group, user_id: ana })).rejects.toThrow('Forbidden');
  });
});

describe('ending contact', () => {
  it('a block stops messages without saying so', async () => {
    await as(ben, 'blockUser', { blocked_id: ana });
    await expect(as(ana, 'sendMessage', { conversation_id: chat, body: 'hey' })).rejects.toThrow('Cannot send message');
    const view = await as(ana, 'fetchConversation', { conversation_id: chat });
    expect(view.block_status).toBe('unavailable');
    expect(JSON.stringify(view)).not.toMatch(/blocked_you|blocker/);
    await as(ben, 'unblockUser', { blocked_id: ana });
  });

  it('removing a connection needs a new request to undo', async () => {
    await as(ben, 'deleteDirectChat', { conversation_id: chat });
    await expect(as(ana, 'sendMessage', { conversation_id: chat, body: 'hey' })).rejects.toThrow('Cannot send message');
    expect((await as(ana, 'fetchConversation', { conversation_id: chat })).block_status).toBe('unavailable');
    expect(await befriend(ana, ben, 'ben_two')).toBe(chat);
    expect((await as(ana, 'fetchConversation', { conversation_id: chat })).block_status).toBe('none');
  });
});

// Drives Messages with invented people against a fake server: no real account or database is touched.
// Usage: start the dev server, then  node docs/redesign/messages-check.mjs <outDir> [baseUrl]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [out = 'shots', base = 'http://localhost:5173'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const now = Date.now(), ago = min => new Date(now - min * 60000).toISOString();
const id = n => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const me = '11111111-1111-4111-8111-111111111111';
const user = { id: me, aud: 'authenticated', role: 'authenticated', email: 'sample@example.com', app_metadata: { provider: 'email' }, user_metadata: { first_name: 'Sample', last_name: 'Student' }, created_at: ago(90000) };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(now / 1000) + 86400;
const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: me, exp, role: 'authenticated', email: user.email })}.x`, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: exp, user };
const names = ['Maya Chen', 'Daniel Ortiz', 'Priya Raman', 'Jonah Weiss', 'Amara Okafor', 'Leo Park', 'Sofia Rossi', 'Tariq Aziz'];
const person = i => id(10 + i), people = { [me]: { user_id: me, label: 'Sample Student', handle: 'sample_student' } };
names.forEach((label, i) => { people[person(i)] = { user_id: person(i), label, display_name: label, handle: label.toLowerCase().replace(' ', '_') }; });
const member = (user_id, role = 'member') => ({ user_id, role, status: 'active' });
const msg = (n, conv, sender, body, min, extra = {}) => ({ id: id(500 + n), conversation_id: conv, sender_id: sender, body, created_at: ago(min), attachments: [], sender_name: people[sender].label, ...extra });
const A = id(1), G = id(2), B = id(3), C = id(4), L = id(5);
const threads = {
  [A]: [msg(1, A, person(0), 'Did you finish the transitions drill?', 1500), msg(2, A, me, 'Yes! 9 of 10. The last one got me', 1495), msg(3, A, me, 'It was the "however" trap again', 1494),
    msg(4, A, person(0), 'Same 😭', 60), msg(5, A, person(0), 'I picked "however" when it needed "therefore". This helped: https://example.com/transitions.', 59), msg(6, A, me, '> Maya Chen: I picked "however" when it needed "therefore". This helped: https://example.com/transitions.\n\nOh that makes sense, cause and effect', 40), msg(7, A, person(0), 'Want to do a timed set tonight?', 6), msg(8, A, person(0), '🔥🔥', 5)],
  [G]: [msg(20, G, person(1), 'Who is taking the March test?', 300), msg(21, G, person(2), 'Me', 298), msg(22, G, person(2), 'Registered yesterday', 297), msg(23, G, me, 'Same here', 200, { edited_at: ago(190) }), msg(24, G, person(1), 'wrong chat', 190, { deleted_at: ago(189) }), msg(25, G, person(3), 'Geometry review Saturday at 10?', 120)],
  [B]: [msg(30, B, person(4), 'Thanks for the notes', 4000)], [C]: [],
  [L]: Array.from({ length: 60 }, (_, i) => msg(100 + i, L, i % 3 ? person(5) : me, `Practice note ${i + 1}: check the units before you answer`, 900 - i * 10)),
};
const conv = (cid, type, members, unread, extra = {}) => ({ id: cid, type, members, member_count: members.length, membership: { ...members[0], last_read_at: ago(30) }, unread_count: unread, updated_at: ago(9000), last_message: threads[cid].at(-1) ?? null, ...extra });
const convs = () => [conv(A, 'direct', [member(me), member(person(0))], 2), conv(G, 'group', [member(me, 'owner'), member(person(1), 'admin'), member(person(2)), member(person(3))], 0, { name: 'March test crew', description: 'Study group for the March SAT.', allow_member_invites: true }), conv(B, 'direct', [member(me), member(person(4))], 0), conv(C, 'direct', [member(me), member(person(6))], 0), conv(L, 'direct', [member(me), member(person(5))], 0)];
let blocked = [], failNext = false, n = 900; const calls = [];
const requests = [{ id: id(70), sender_id: person(7), recipient_id: me, status: 'pending', message: 'Hi! We are in the same calculus class. Study together?', created_at: ago(20), sender_name: '@tariq_aziz' }];
let sent = [{ id: id(71), label: '@jonah_weiss', created_at: ago(99) }];
const api = ({ action, payload: p = {} }) => {
  calls.push(action);
  if (action === 'fetchBootstrap') return { conversations: convs(), profiles: people, contacts: [0, 1, 3, 4, 5].map((i, at) => ({ ...people[person(i)], conversation_id: [A, id(6), id(7), B, L][at] })), direct_requests: requests, sent_requests: sent, group_invites: [{ id: id(80), invited_user_id: me, invited_by: person(5), status: 'pending', group_name: 'AP Lit circle', member_count: 5, created_at: ago(400) }], blocked, settings: {} };
  if (action === 'fetchRequests') return { direct_requests: requests, sent_requests: sent, group_invites: [], profiles: people };
  if (action === 'fetchConversation') { const c = convs().find(x => x.id === p.conversation_id); return { conversation: c, members: c.members, messages: threads[c.id], profiles: people, my_membership: c.membership, peer_id: c.type === 'direct' ? c.members[1].user_id : null, block_status: 'none', pending_invites: [], delivery_receipts: [], peer_last_read_at: ago(35) }; }
  if (action === 'sendMessage') { if (failNext) { failNext = false; return { error: 'Network error' }; } return { message: { ...msg(++n, p.conversation_id, me, p.body, 0), attachments: p.attachments ?? [], client_id: p.client_id, created_at: new Date().toISOString() } }; }
  if (action === 'editMessage') { const m = Object.values(threads).flat().find(x => x.id === p.message_id); return { message: { ...(m ?? { id: p.message_id, conversation_id: A, sender_id: me }), body: p.body, edited_at: new Date().toISOString() } }; }
  if (action === 'requestContact') { sent = [{ id: id(72), label: p.target, created_at: ago(0) }, ...sent]; return { status: 'sent' }; }
  if (action === 'cancelContact') { sent = sent.filter(x => x.id !== p.id); return { status: 'canceled' }; }
  if (action === 'fetchContactsForGroupInvite') return { contacts: [{ ...people[person(4)], status: 'can_invite' }] };
  if (action === 'createGroup') return { conversation: { id: G, name: p.name } };
  if (action === 'blockUser') blocked = [{ blocked_id: p.blocked_id }];
  return { status: 'ok', last_read_at: new Date().toISOString() };
};
const browser = await chromium.launch();
const errors = [], results = [];
const check = (name, ok) => { results.push(ok); console.log(ok ? 'ok  ' : 'FAIL', name); };
const open = async (width, height, theme = 'light', touch = false) => {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, hasTouch: touch, isMobile: touch });
  await context.route(u => u.hostname !== 'localhost', route => {
    const req = route.request(), url = new URL(req.url()), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
    if (!url.hostname.endsWith('supabase.co')) return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
    const body = url.pathname.endsWith('/auth/v1/user') ? user : url.pathname.endsWith('/chat-api') ? api(JSON.parse(req.postData() || '{}')) : url.pathname.includes('/functions/') ? {} : url.pathname.endsWith('/user_handles') ? { handle: 'sample_student' } : (req.headers().accept || '').includes('vnd.pgrst.object') ? null : [];
    return route.fulfill({ status: 200, headers, body: JSON.stringify(body) });
  });
  await context.addInitScript(([s, t]) => { localStorage.setItem('satlog-auth', JSON.stringify(s)); localStorage.setItem('satlog:cookieConsent', 'accepted'); if (t === 'dark') localStorage.setItem('satlog-theme', 'dark'); }, [session, theme]);
  const page = await context.newPage(); page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load|ably/i.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.goto(`${base}/messages`, { timeout: 40000 }); if (theme === 'dark') await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await page.locator('.chat-card').first().waitFor({ timeout: 90000 }); await page.waitForTimeout(400);
  return page;
};
const row = (page, name) => page.locator('.chat-card', { hasText: name });
const desktop = async () => {
  const p = await open(1440, 900), shot = name => p.screenshot({ path: `${out}/${name}.png` }), box = p.getByRole('textbox', { name: 'Message', exact: true });
  await shot('d-empty');
  await row(p, 'Maya Chen').click(); await p.locator('.chat-new').waitFor(); await p.waitForTimeout(400);
  check('unread cleared on open', await row(p, 'Maya Chen').locator('em').count() === 0);
  check('quote shown as a reply', await p.locator('.chat-quote b').innerText() === 'Maya Chen');
  await p.locator('.chat-msg', { hasText: 'timed set' }).hover(); await p.waitForTimeout(300); await shot('d-thread');
  await p.locator('.chat-msg', { hasText: 'timed set' }).getByRole('button', { name: 'Reply' }).click();
  await box.fill('Yes, 8pm works'); await p.keyboard.press('Enter');
  check('composer clears at once', await box.inputValue() === '');
  await p.locator('.chat-receipt', { hasText: 'Sent' }).waitFor(); check('reply sent with its quote', await p.locator('.chat-quote', { hasText: 'timed set' }).count() === 1);
  await box.fill('one'); await p.keyboard.press('Enter'); await box.fill('two'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  check('order kept, no duplicates', (await p.locator('.chat-msg .chat-bubble p').allInnerTexts()).slice(-2).join() === 'one,two');
  failNext = true; await box.fill('this one fails'); await p.keyboard.press('Enter'); await p.locator('.chat-msg__failed').waitFor(); await shot('d-failed');
  await p.getByRole('button', { name: 'Try again' }).click(); await p.locator('.chat-msg__failed').waitFor({ state: 'detached' }); check('retry sends the message', await p.locator('.chat-msg', { hasText: 'this one fails' }).count() === 1);
  await p.waitForTimeout(300); await box.press('ArrowUp'); check('up arrow edits the last message', await box.inputValue() === 'this one fails');
  await box.fill('fixed'); await p.keyboard.press('Enter'); await p.locator('.chat-msg__edited').last().waitFor(); check('edit saved', await p.locator('.chat-msg', { hasText: 'fixed' }).count() === 1);
  await p.getByRole('button', { name: 'Add an emoji' }).click(); await p.waitForTimeout(250); await shot('d-emoji'); await p.getByRole('button', { name: '🎯' }).click(); check('emoji inserted', await box.inputValue() === '🎯');
  await p.locator('input[type=file][multiple]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('units') }); await p.locator('.chat-write__files li').waitFor(); check('file attached', true);
  await p.getByRole('button', { name: 'Remove notes.txt' }).click();
  await row(p, 'March test crew').click(); await p.locator('.chat-msg', { hasText: 'Geometry' }).waitFor(); check('draft shown in list', await row(p, 'Maya Chen').innerText().then(t => t.includes('Draft:')));
  await p.getByRole('button', { name: 'Show details' }).click(); await p.waitForTimeout(400); await shot('d-group');
  await p.getByRole('button', { name: 'Add people' }).click(); await p.waitForTimeout(400); await p.getByRole('button', { name: /Amara.*Invite/ }).click(); await p.getByText('Invited', { exact: true }).waitFor(); check('invite from group', calls.includes('inviteToGroup')); await p.keyboard.press('Escape');
  await row(p, 'Leo Park').click(); await p.locator('.chat-msg', { hasText: 'note 60' }).waitFor(); await p.waitForTimeout(400);
  check('long chat opens at the end', await p.locator('.chat-log').evaluate(e => e.scrollHeight - e.scrollTop - e.clientHeight < 90));
  await p.getByRole('button', { name: 'Search this chat' }).click(); await p.getByRole('textbox', { name: 'Search this chat' }).fill('note 7:'); await p.waitForTimeout(900); check('search finds and scrolls', await p.locator('mark').isVisible()); await shot('d-search');
  await p.getByRole('button', { name: 'Go to the latest message' }).click(); await p.waitForTimeout(900); check('jump to latest', await p.locator('.chat-latest').count() === 0);
  await p.locator('.chat-requests-row').click(); await p.waitForTimeout(400); await shot('d-requests'); await p.getByRole('button', { name: 'Decline' }).first().click(); await p.waitForTimeout(400); check('request declined', !(await p.locator('.chat-requests').innerText()).includes('tariq')); await p.getByRole('button', { name: 'Cancel request to @jonah_weiss' }).click(); await p.locator('.chat-sent').waitFor({ state: 'detached' }); check('sent request withdrawn', calls.includes('cancelContact'));
  await p.getByRole('button', { name: 'Back to messages' }).click();
  await p.getByRole('button', { name: 'New message or group' }).click(); await p.getByRole('menuitem', { name: 'New message or connection' }).click(); await p.locator('.chat-add').waitFor(); await p.waitForTimeout(300); await shot('d-new');
  check('no directory to browse', await p.locator('.chat-find li').count() === 5);
  await p.getByRole('textbox', { name: /Exact username/ }).fill('@tariq_aziz'); await p.getByRole('textbox', { name: /Note/ }).fill('Hi!'); await shot('d-ask'); await p.getByRole('button', { name: 'Send request' }).click(); await p.getByRole('heading', { name: 'Request sent' }).waitFor(); check('request sent', calls.includes('requestContact')); await p.keyboard.press('Escape');
  await p.waitForTimeout(300); await p.getByRole('button', { name: 'New message or group' }).click(); await p.getByRole('menuitem', { name: 'New group' }).click(); await p.getByRole('button', { name: 'Create group' }).click(); check('group needs a name', await p.getByText('Give the group a name.').isVisible());
  await p.getByRole('textbox', { name: 'Group name' }).fill('Weekend mocks'); await p.locator('.chat-group-form li label').first().click(); await shot('d-newgroup'); await p.keyboard.press('Escape');
  await p.waitForTimeout(300); await p.getByRole('button', { name: 'Chat options' }).click(); await p.getByRole('menuitem', { name: 'Block' }).click(); await p.waitForTimeout(300); await shot('d-block'); await p.getByRole('button', { name: 'Block', exact: true }).click(); await p.locator('.chat-closed').waitFor(); check('blocking closes the composer', true); await p.waitForTimeout(300); await shot('d-blocked');
  await p.locator('.chat-closed').getByRole('button', { name: 'Unblock' }).click(); await box.waitFor(); check('unblock restores it', true);
  await row(p, 'March').hover(); await p.getByRole('button', { name: 'Options for March test crew' }).click(); await p.getByRole('menuitem', { name: 'Pin to top' }).click(); await p.waitForTimeout(200); check('pin moves to top', (await p.locator('.chat-card__name').first().innerText()) === 'March test crew');
  await p.getByRole('button', { name: 'Open in a small window' }).click(); await p.getByRole('dialog', { name: 'Messages' }).waitFor(); await p.waitForTimeout(900); await shot('d-window'); check('floating window has a close button', await p.getByRole('button', { name: 'Close', exact: true }).isVisible());
  await p.getByRole('button', { name: 'Back to conversations' }).click(); await p.waitForTimeout(300); await shot('d-window-list');
};
const phone = async () => {
  const p = await open(390, 844, 'light', true), shot = name => p.screenshot({ path: `${out}/${name}.png` });
  await shot('m-list'); await row(p, 'Maya').tap(); await p.waitForTimeout(900); await p.locator('.chat-bubble p', { hasText: 'makes sense' }).tap(); await p.waitForTimeout(300); await shot('m-thread');
  check('phone actions open on tap', await p.locator('[data-touched] .chat-msg__tools').isVisible()); check('phone has no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.locator('.chat-thread__who').tap(); await p.waitForTimeout(400); await shot('m-details'); await p.getByRole('button', { name: 'Close details' }).tap(); await p.getByRole('button', { name: 'Back to conversations' }).tap(); check('back returns to the list', await row(p, 'Maya').isVisible());
};
const dark = async () => { const p = await open(1200, 800, 'dark'); await row(p, 'Maya').click(); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/k-thread.png` }); };
for (const run of await Promise.allSettled([desktop(), phone(), dark()])) if (run.status === 'rejected') { results.push(false); console.log('STOPPED', run.reason.message.slice(0, 900)); }
console.log(`${results.filter(Boolean).length}/${results.length} passed`, errors.length ? `\npage errors:\n${[...new Set(errors)].join('\n')}` : '');
await browser.close();
process.exitCode = results.every(Boolean) ? 0 : 1;

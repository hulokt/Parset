// Real app screens with a made-up student, for "Inside Parset" and "Getting started".
//   node docs/redesign/story-shots.mjs <baseUrl> <plan|quiz|room|messages|call>   (the parts can run side by side)   then gallery-images.mjs
import sharp from 'sharp';
import { MIXED_HISTORY, dayFrom, start, uid } from './harness.mjs';
const base = process.argv[2] ?? 'http://localhost:5199', part = process.argv[3], out = 'public/images/homepage/';
const people = { maya: uid(11), leo: uid(12), ...(part === 'messages' ? { nour: uid(13), sam: uid(14) } : {}) }, t = await start({ base, people, connected: [['maya', 'leo'], ...(part === 'messages' ? [['maya', 'nour'], ['maya', 'sam']] : [])] });
const WIDE = { width: 1440, height: 900, scale: 1.5 }, PHONE = { width: 390, height: 780, scale: 2, touch: true };
const save = async (page, name) => { await page.mouse.move(0, 0); await page.waitForTimeout(700); await sharp(await page.screenshot()).webp({ quality: 76, smartSubsample: true }).toFile(`${out}${name}.webp`); console.log(name); };
const both = async (path, ready, name, act = async () => {}) => { for (const [kind, size] of [['screen', WIDE], ['phone', PHONE]]) { const p = await t.open('maya', path, size); await p.locator(ready).first().waitFor({ timeout: 40000 }); await act(p); await save(p, `${kind}-${name}`); await p.context().close(); } };
try {
  if (part === 'plan') {
  await t.practice('maya', [...MIXED_HISTORY.map(set => ({ ...set, daysAgo: set.daysAgo + 1 })), { domain: 'Algebra', n: 18, right: 13, daysAgo: 1, title: 'Algebra practice' }]);
  // Making a plan, kept as the "Getting started" pictures: the page without its sidebar.
  const START = { width: 1160, height: 900, scale: 2 }, crop = async (page, name, selector) => { await page.evaluate(() => document.querySelector('.app-content').scrollTo(0, 0)); await page.mouse.move(0, 0); await page.waitForTimeout(name === 'plan' ? 3600 : 700); const phone = page.viewportSize().width < 500, box = await page.locator(selector).first().boundingBox(), clip = phone ? { x: 0, y: box.y - 28, width: 390, height: 440 } : { x: box.x - 36, y: box.y - 32, width: 860, height: 720 }; await sharp(await page.screenshot({ clip })).webp({ quality: 80, smartSubsample: true }).toFile(`${out}start-${name}${phone ? '-phone' : ''}.webp`); console.log('start', name, phone ? 'phone' : ''); };
  const history = await t.database.admin("select 1 from public.quizzes limit 1"); if (!history.length) throw new Error('no practice saved');
  for (const size of [{ ...PHONE, height: 900 }, START]) {
    const g = await t.open('maya', '/plan?begin=no', size); await g.getByRole('heading', { name: /When is your/ }).waitFor({ timeout: 40000 }); await g.getByRole('button', { name: /^May 1/ }).click(); await crop(g, 'date', '.guide h1');
    await g.getByRole('button', { name: 'Continue' }).click(); await g.getByRole('heading', { name: /What score/ }).waitFor(); await g.getByRole('button', { name: 'Continue' }).click(); await g.getByRole('button', { name: 'Build my plan' }).click(); await g.getByRole('heading', { name: /Your plan to/ }).waitFor(); await crop(g, 'plan', '.guide h1');
    if (size === START) { await g.getByRole('button', { name: /Start this plan|Save my plan/ }).click(); await g.waitForURL(/today|plan/); await g.waitForTimeout(1200); }
    await g.context().close();
  }
  // Five weeks in: the path has a walked part, and earlier sessions are done.
  await t.database.admin("update public.study_plans set summary = jsonb_set(jsonb_set(summary, '{started_on}', to_jsonb($1::text)), '{phases,0,from}', to_jsonb($1::text))", [dayFrom(-37)]);
  await t.database.admin("insert into public.study_tasks select (jsonb_populate_record(s, jsonb_build_object('id', gen_random_uuid(), 'task_key', 'before-' || s.task_key, 'day', s.day - 35, 'status', 'done'))).* from public.study_tasks s where s.day < $1::date and s.kind <> 'practice_test'", [dayFrom(34)]);
  const p = await t.open('maya', '/today', WIDE); await p.locator('.hero .journey').waitFor({ timeout: 40000 }); await p.waitForTimeout(3000); await save(p, 'screen-today');
  const m = await t.open('maya', '/today', PHONE); await m.locator('.hero .journey').waitFor(); await m.waitForTimeout(3000); await save(m, 'phone-today'); await m.context().close();
  await both('/analytics', 'h1', 'analytics', page => page.waitForTimeout(3500));
  await both('/plan', '.plan-map', 'plan', async page => { await page.waitForTimeout(3000); const slider = page.getByRole('slider', { name: 'Week' }); await slider.focus(); for (let i = 0; i < 40 && !await page.locator('.plan-map__facts [data-exam]').count(); i++) await page.keyboard.press('ArrowRight'); await slider.evaluate(node => node.blur()); await page.waitForTimeout(400); });
  // New results give the plan a reason to change.
  await t.practice('maya', [{ domain: 'Geometry and Trigonometry', n: 14, right: 2, daysAgo: 0 }, { domain: 'Algebra', n: 16, right: 16, daysAgo: 0 }, { domain: 'Craft and Structure', n: 12, right: 2, daysAgo: 0 }]);
  for (const size of [START, { ...PHONE, height: 900 }]) {
    const c = await t.open('maya', '/plan?preview=1', size); await c.locator('.plan-changes').waitFor({ timeout: 40000 }); await c.evaluate(() => document.activeElement.blur()); await c.waitForTimeout(700); const box = await c.getByRole('dialog').boundingBox(), phone = size.width < 500, w = box.width - 24; await sharp(await c.screenshot({ clip: { x: box.x + 12, y: box.y + 8, width: w, height: Math.min(box.height - 16, w * (phone ? 440 / 390 : 720 / 860)) } })).resize(phone ? 780 : 1720).webp({ quality: 80, smartSubsample: true }).toFile(`${out}start-adapt${phone ? '-phone' : ''}.webp`); console.log('start adapt'); await c.context().close();
    const q = await t.open('maya', '/today', phone ? size : { ...size, width: 900 }); await q.locator('.hero__actions button').first().click(); await q.waitForURL(/quiz/, { timeout: 40000 }); await q.waitForTimeout(3000); await q.mouse.move(0, 0); await sharp(await q.screenshot({ clip: { x: 0, y: 0, ...(phone ? { width: 390, height: 440 } : { width: 900, height: 753 }) } })).resize(phone ? 780 : 1720).webp({ quality: 80, smartSubsample: true }).toFile(`${out}start-quiz${phone ? '-phone' : ''}.webp`); console.log('start quiz'); await q.context().close();
  }
  const [quiz] = await t.database.admin("select legacy_quiz_id id from public.quizzes where total_questions = 18"); await both(`/history/${quiz.id}`, 'h1', 'result', page => page.waitForTimeout(2500));
  await both('/review-mistakes', 'h1', 'review', page => page.waitForTimeout(2500));
    await p.context().close();
  }
  if (part === 'quiz') for (const [kind, size] of [['screen', WIDE], ['phone', PHONE]]) {
    const p = await t.open('maya', '/today', size); await p.getByText('Try five questions').first().click({ timeout: 40000 }); await p.locator('.exam-footer').waitFor({ timeout: 30000 }); await p.locator('.quiz-passage-text:visible').first().waitFor(); await p.waitForTimeout(900);
    if (kind === 'screen') {
      await p.getByRole('button', { name: 'Highlight', exact: true }).click();
      const box = await p.locator('.quiz-passage-text:visible').first().evaluate(root => { const walk = document.createTreeWalker(root, 4); let node; while ((node = walk.nextNode()) && node.data.trim().length < 120); const range = document.createRange(), line = (from, to) => { range.setStart(node, from); range.setEnd(node, to); return range.getBoundingClientRect(); }; const a = line(20, 21); let end = 21; while (end < node.length - 1 && line(end, end + 1).top - a.top < 6) end++; const b = line(end - 2, end - 1); return { x: a.x, y: a.y + a.height / 2, right: b.right }; });
      await p.mouse.move(box.x + 1, box.y); await p.mouse.down(); await p.mouse.move(box.right, box.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.mouse.click(720, 20);
    }
    await p.locator('.exam-elimination-toggle:visible').first().click(); await p.locator('.exam-answer-row:visible').nth(3).locator('button').last().click(); await p.locator('.study-answer:visible').nth(1).click(); if (kind === 'phone') await p.locator('.quiz-passage-text:visible').first().evaluate(node => node.scrollIntoView({ block: 'start' })); await save(p, `${kind}-quiz`); await p.context().close();
  }
  if (part === 'call') {
    const lines = [['leo', 'The Mars question got me. I keep picking B'], ['maya', 'Look at what they conclude in the last line'], ['leo', 'Can you show me what you mean?'], ['maya', 'Calling you, I will share my screen']], [{ id: chat }] = await t.database.admin('select id from public.chat_conversations');
    lines.forEach(([who, body], i) => t.chat.push({ id: uid(900 + i), conversation_id: chat, sender_id: people[who], body, attachments: [], created_at: new Date(Date.now() - (9 - i) * 6e4).toISOString() }));
    for (const [kind, size] of [['screen', WIDE], ['phone', PHONE]]) {
      const m = await t.open('maya', '/messages'), p = await t.open('leo', '/messages', size);
      // What Maya shares is a real Parset question, drawn onto a canvas because this browser has no desktop to pick from.
      await m.evaluate(async src => { const image = new Image(); image.src = src; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = 1920; canvas.height = 1200; const paint = () => canvas.getContext('2d').drawImage(image, 0, 0, 1920, 1200); paint(); setInterval(paint, 100); navigator.mediaDevices.getDisplayMedia = async () => canvas.captureStream(10); }, `/${out.replace('public/', '')}screen-quiz.webp`);
      for (const [page, name] of [[m, 'leo'], [p, 'maya']]) { await page.locator('.chat-card', { hasText: name }).first().click({ timeout: 40000 }); await page.locator('.chat-msg').first().waitFor(); }
      await m.getByRole('button', { name: 'Call', exact: true }).click(); await p.getByRole('button', { name: 'Answer' }).click(); await m.locator('.call-stage').waitFor(); await m.getByRole('button', { name: 'Share your screen' }).click(); await p.waitForFunction(() => document.querySelector('.call-screen video')?.videoWidth > 1000); if (!await p.locator('.call-stage').count()) await p.getByRole('button', { name: /Open the/ }).first().click(); await p.waitForTimeout(4000); await save(p, `${kind}-call`); await m.context().close(); await p.context().close();
    }
  }
  if (part === 'messages') {
    const say = (chat, lines, ago) => lines.forEach(([who, body], i) => t.chat.push({ id: crypto.randomUUID(), conversation_id: chat, sender_id: people[who], body, attachments: [], created_at: new Date(Date.now() - (ago - i * 1.4) * 6e4).toISOString() }));
    const chats = await t.database.admin('select c.id, array_agg(m.user_id) who from public.chat_conversations c join public.chat_conversation_members m on m.conversation_id = c.id group by c.id'), of = who => chats.find(chat => chat.who.includes(people[who])).id;
    say(of('sam'), [['sam', 'Good luck on Saturday!']], 1500); say(of('nour'), [['maya', 'Did you finish the circles drill?'], ['nour', 'Yes, 9 out of 12. Arc length is still slow for me']], 300);
    say(of('leo'), [['leo', 'Are you doing the reading set today?'], ['maya', 'Yes, after dinner. Ten questions, inference only'], ['maya', 'Those are the ones I keep missing'], ['leo', 'Same. I pick the answer that sounds right and is not in the text'], ['leo', 'Want to do them together?'], ['maya', 'Good idea. I will open a room at 7'], ['leo', 'I will be there']], 14);
    await both('/messages', '.chat-card', 'messages', async page => { await page.locator('.chat-card', { hasText: 'leo' }).first().click(); await page.locator('.chat-msg').first().waitFor(); await page.waitForTimeout(700); });
  }
  if (part !== 'room') throw new Error(`${part} finished`);
  const p = await t.open('maya', '/study-together', WIDE);
  // One room, one shared question, with both people in it.
  await p.getByRole('combobox', { name: 'Topic' }).click({ timeout: 40000 }); await p.getByRole('option', { name: 'Information and Ideas', exact: true }).click(); await p.getByText('5', { exact: true }).first().click(); await p.getByRole('button', { name: '@leo', exact: true }).click(); await p.getByRole('button', { name: 'Open the room' }).click(); await p.locator('.lobby').waitFor();
  const id = p.url().split('/').pop(), leo = await t.open('leo', `/study-together/${id}`); await leo.getByRole('button', { name: 'Join', exact: true }).click({ timeout: 40000 }); await leo.getByRole('button', { name: 'I am ready' }).click(); await p.getByText('Everyone is ready.').waitFor(); await p.getByRole('button', { name: 'Start', exact: true }).click(); await Promise.all([p, leo].map(page => page.locator('.exam-answers').waitFor()));
  const [key] = await t.database.admin('select k.accepted[1] a from public.study_rooms r join private.answer_keys k on k.question_id = r.question_ids[1] where r.id = $1', [id]), right = 'ABCD'.indexOf(key.a);
  await p.locator('.study-answer').nth(right).click(); await leo.locator('.study-answer').nth((right + 1) % 4).click(); await leo.getByLabel('Write a message').fill('I was between two of these.'); await leo.getByLabel('Write a message').press('Enter'); await p.getByText('I was between two').waitFor(); await p.getByLabel('Write a message').fill('Look at the last sentence again.'); await p.getByLabel('Write a message').press('Enter'); await p.getByText('Look at the last sentence').waitFor(); await p.locator('.room-tags li').first().waitFor(); await save(p, 'screen-room');
  const r = await t.open('maya', `/study-together/${id}`, PHONE); await r.locator('.exam-answers').waitFor({ timeout: 40000 }); await r.locator('.room-tags li').first().waitFor({ timeout: 9000 }).catch(() => {}); await save(r, 'phone-room');
} catch (error) { console.log(error.message.slice(0, 800)); let n = 0; for (const c of t.browser.contexts()) for (const pg of c.pages()) await pg.screenshot({ path: `${process.env.SHOTS ?? process.env.TEMP}/story-stopped-${n++}.png` }).catch(() => {}); }
await t.close();

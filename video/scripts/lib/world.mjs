// The invented student every tutorial is recorded with. Everything lives in an in-memory database that disappears afterwards.
import { MIXED_HISTORY, dayFrom, uid } from '../../../docs/redesign/harness.mjs';
export const people = { maya: uid(11), leo: uid(12), nour: uid(13) };
const HISTORY = [
  { domain: 'Algebra', n: 14, right: 6, daysAgo: 38, title: 'Algebra practice' }, { domain: 'Craft and Structure', n: 12, right: 6, daysAgo: 34, title: 'Craft and Structure practice' }, { domain: 'Advanced Math', n: 12, right: 6, daysAgo: 29, title: 'Advanced Math practice' },
  { domain: 'Standard English Conventions', n: 14, right: 9, daysAgo: 24, title: 'Conventions practice' }, { domain: 'Information and Ideas', n: 12, right: 8, daysAgo: 20, title: 'Information and Ideas practice' }, { domain: 'Geometry and Trigonometry', n: 10, right: 5, daysAgo: 15, title: 'Geometry practice' },
  { domain: 'Problem Solving and Data Analysis', n: 10, right: 7, daysAgo: 11, title: 'Data Analysis practice' }, { domain: 'Expression of Ideas', n: 10, right: 7, daysAgo: 8, title: 'Expression of Ideas practice' }, { domain: 'Craft and Structure', n: 12, right: 9, daysAgo: 4, title: 'Craft and Structure practice' }, { domain: 'Algebra', n: 18, right: 14, daysAgo: 1, title: 'Algebra practice' },
];
export { MIXED_HISTORY, dayFrom };

/** Fills in the messages between two people. `ago` is in minutes. */
export async function say(world, a, b, lines, ago) {
  const rows = await world.database.admin('select c.id, array_agg(m.user_id) who from public.chat_conversations c join public.chat_conversation_members m on m.conversation_id = c.id group by c.id'), chat = rows.find(row => row.who.includes(people[a]) && row.who.includes(people[b])).id;
  lines.forEach(([who, body], index) => world.chat.push({ id: crypto.randomUUID(), conversation_id: chat, sender_id: people[who], body, attachments: [], created_at: new Date(Date.now() - (ago - index * 1.4) * 6e4).toISOString() }));
}
/** Makes a plan the way a student does, through the app. */
export async function makePlan(world, started = 0) {
  const page = await world.open('maya', '/plan?begin=no', { width: 1160, height: 900 });
  await page.getByRole('heading', { name: /When is your/ }).waitFor({ timeout: 40000 }); await page.getByRole('button', { name: /^May 1/ }).click(); await page.getByRole('button', { name: 'Continue' }).click(); await page.getByRole('heading', { name: /What score/ }).waitFor(); await page.getByRole('button', { name: 'Continue' }).click(); await page.getByRole('button', { name: 'Build my plan' }).click(); await page.getByRole('heading', { name: /Your plan to/ }).waitFor({ timeout: 30000 }); await page.getByRole('button', { name: /Start this plan|Save my plan/ }).click(); await page.waitForURL(/today|plan/); await page.waitForTimeout(1500); await page.context().close();
  if (started) { // some weeks in: the path has a walked part, and earlier sessions are done
    await world.database.admin("update public.study_plans set summary = jsonb_set(jsonb_set(summary, '{started_on}', to_jsonb($1::text)), '{phases,0,from}', to_jsonb($1::text))", [dayFrom(-started)]);
    await world.database.admin(`insert into public.study_tasks select (jsonb_populate_record(s, jsonb_build_object('id', gen_random_uuid(), 'task_key', 'before-' || s.task_key, 'day', s.day - 35, 'status', 'done'))).* from public.study_tasks s where s.day < $1::date and s.kind <> 'practice_test'`, [dayFrom(34)]);
  }
}
/** `new`: just signed up. `history`: weeks of practice. `months`: practice, a plan that is under way, and messages. */
export async function seed(world, kind) {
  if (kind === 'new') return;
  await world.practice('maya', HISTORY.map(set => ({ ...set, natural: true })));
  // People do not take the same time for every question, or miss only the last ones.
  const answers = await world.database.admin(`select r.id, r.quiz_id, r.is_correct, q.position, k.difficulty from public.quiz_responses r join public.quiz_questions q on q.id = r.quiz_question_id join private.answer_keys k on k.question_id = r.question_id where r.user_id = $1 order by r.quiz_id, q.position`, [people.maya]);
  for (const [index, answer] of answers.entries()) await world.database.admin('update public.quiz_responses set time_spent_seconds = $1 where id = $2', [Math.round((answer.difficulty === 'Hard' ? 96 : answer.difficulty === 'Medium' ? 74 : 52) * (answer.is_correct ? .92 : 1.22) * (.72 + (index * 37 % 23) / 38)), answer.id]);
  for (const quiz of new Set(answers.map(answer => answer.quiz_id))) {
    const mine = answers.filter(answer => answer.quiz_id === quiz), step = [7, 5, 11, 13].find(value => mine.length % value) ?? 1;
    for (const [index, answer] of mine.entries()) await world.database.admin('update public.quiz_questions q set position = $1 from public.quiz_responses r where r.id = $2 and q.id = r.quiz_question_id', [1000 + index * step % mine.length, answer.id]);
    await world.database.admin('update public.quiz_questions set position = position - 1000 where quiz_id = $1', [quiz]);
    await world.database.admin('update public.quizzes set time_spent_seconds = (select sum(time_spent_seconds) from public.quiz_responses where quiz_id = $1) where id = $1', [quiz]);
  }
  if (kind === 'months') await makePlan(world, 37);
  await say(world, 'maya', 'nour', [['maya', 'Did you finish the circles drill?'], ['nour', 'Yes, 9 out of 12. Arc length is still slow for me']], 300);
  await say(world, 'maya', 'leo', [['leo', 'Are you doing the reading set today?'], ['maya', 'Yes, after dinner. Ten questions, inference only'], ['leo', 'Want to do them together?'], ['maya', 'Good idea']], 14);
}

const go = (page, name) => page.getByRole('button', { name, exact: true }).click();
/** A session that has already started, with Leo in it. Maya is the host. Returns its address and Leo's page. */
export async function openRoom(world, { topic = 'Information and Ideas', picks = true } = {}) {
  const maya = await world.open('maya', '/study-together', { width: 1280, height: 800 });
  await maya.getByRole('button', { name: '@leo', exact: true }).click({ timeout: 40000 }); await maya.getByRole('combobox', { name: 'Topic' }).click(); await maya.getByRole('option', { name: topic, exact: true }).click(); await maya.getByText('5', { exact: true }).first().click(); await go(maya, 'Open the room'); await maya.locator('.lobby').waitFor();
  const path = new URL(maya.url()).pathname, leo = await world.open('leo', path, { width: 1280, height: 800 }); await go(leo, 'Join'); await go(leo, 'I am ready'); await maya.getByText('Everyone is ready.').waitFor(); await go(maya, 'Start'); await leo.locator('.exam-answers').waitFor();
  const id = path.split('/').pop(), [key] = await world.database.admin('select k.accepted[1] a from public.study_rooms r join private.answer_keys k on k.question_id = r.question_ids[1] where r.id = $1', [id]), right = 'ABCD'.indexOf(key.a);
  if (picks) { await leo.locator('.study-answer').nth((right + 1) % 4).click(); await leo.getByLabel('Write a message').fill('I was between two of these'); await leo.getByLabel('Write a message').press('Enter'); await leo.waitForTimeout(600); }
  await maya.context().close(); return { path, leo, right };
}

/** Chooses questions in the Question Bank and starts a quiz with them. Used where the quiz itself is what the tutorial shows. */
export async function startQuiz(page, { section = 'Reading & Writing', topic, count = 5 } = {}) {
  await page.goto(new URL('/questionBank', page.url()).href); await page.getByRole('radio', { name: section, exact: true }).click();
  if (topic) { await page.getByRole('combobox', { name: 'Topic' }).click(); await page.getByRole('option', { name: topic }).first().click(); await page.waitForTimeout(500); }
  for (let index = 0; index < count; index++) await page.getByLabel(/^Select question/).nth(index).click({ force: true });
  await go(page, 'Start quiz'); await go(page, 'Continue'); await page.getByRole('dialog').getByRole('button', { name: 'Start quiz' }).click();
  await page.locator('.study-answer:visible').first().waitFor({ timeout: 30000 }); await page.waitForTimeout(900);
}
/** The finished quiz that results and review are shown with. */
export const result = async world => { const [quiz] = await world.database.admin('select legacy_quiz_id id from public.quizzes where total_questions = 18'); return `/history/${quiz.id}`; };
/** Which choice is right for the question on screen: 0 for A. */
export async function rightAnswer(world, page) {
  const id = /ID:\s*(\w+)/.exec(await page.getByText(/SAT ID:/).filter({ visible: true }).first().innerText())[1], [key] = await world.database.admin("select accepted[1] a from private.answer_keys where question_id like '%' || $1 || '%'", [id]);
  if (!key) throw new Error(`No answer for ${id}`); return 'ABCD'.indexOf(key.a);
}

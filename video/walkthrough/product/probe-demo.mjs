// Seeds the demonstration student, then photographs every screen at the recording size and theme, and checks the saved plan.
import { mkdirSync } from 'node:fs';
import { APP, host, start, world_ } from './common.mjs';
import { seedDemo, demoPlan } from './demo.mjs';
import { openPage } from './screen.mjs';
const out = new URL('../work/probe2/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'); mkdirSync(out, { recursive: true });
const site = await host(APP), base = site.url.replace('127.0.0.1', 'localhost');
const world = await start({ base, people: world_.people, connected: [['maya', 'leo'], ['maya', 'nour']] });
console.log(await seedDemo(world));
await demoPlan(world, openPage);
const rows = await world.database.admin("select day::text, sum(minutes)::int m, count(*)::int n, string_agg(kind, ',') k from public.study_tasks where status = 'planned' group by day order by day limit 9");
console.log(rows.map(row => `${row.day} ${row.m}min ${row.n} sessions ${row.k}`).join('\n'));
console.log((await world.database.admin("select status, count(*)::int from public.study_tasks group by status")).map(r => `${r.status}:${r.count}`).join(' '), (await world.database.admin('select count(*)::int from public.quiz_responses'))[0].count, 'answers');
const [quiz] = await world.database.admin('select legacy_quiz_id id from public.quizzes where total_questions = 18 and quiz_number = (select max(quiz_number) from public.quizzes)');
for (const [name, path] of [['home', '/today'], ['plan', '/plan'], ['analytics', '/analytics'], ['history', '/history'], ['results', `/history/${quiz.id}`], ['calendar', '/calendar'], ['review', '/review-mistakes'], ['bank', '/questionBank'], ['drills', '/drills'], ['rooms', '/study-together']]) {
  const page = await openPage(world, path); await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}${name}.png` });
  if (name === 'home') console.log(await page.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, theme: document.documentElement.dataset.theme, zoom: getComputedStyle(document.body).zoom, rootTransform: getComputedStyle(document.getElementById('root')).transform })));
  await page.context().close();
}
if (world.errors.length) console.log('page errors', [...new Set(world.errors)].join(' ').slice(0, 600));
await world.close(); await site.close();

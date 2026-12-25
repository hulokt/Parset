// What happens on screen. Each beat is one paragraph of narration.json (by id) and the actions performed while it is spoken.
// `note` is a short annotation at the bottom for the length of the beat. Camera moves stay small: the default is the whole desktop.
// `seed`: 'demo' (history and plan, the default), 'report' (a first day) or 'none'.
import { googleOn } from '../../tutorials/05-calendar.mjs';
import { rightAnswer, say, startQuiz } from '../../scripts/lib/world.mjs';
import { openPage } from './screen.mjs';

const tick = (page, i) => page.locator('label.ps-check').nth(i + 1);
const chat = (page, name) => page.locator('.chat-card', { hasText: name }).first();
const near = { most: 1.22, room: 1.06 };
/** Leo's "screen": a picture of the demo app drawn on a canvas, because a headless browser has no desktop to pick. */
const picture = page => page.evaluate(async src => { const image = new Image(); image.src = src; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = 1920; canvas.height = 1080; const paint = () => canvas.getContext('2d').drawImage(image, 0, 0, 1920, 1080); paint(); setInterval(paint, 100); navigator.mediaDevices.getDisplayMedia = async () => canvas.captureStream(10); }, '/leo-screen.png');

/** The finished set the results screens open: yesterday's, the most recent. */
const latest = async world => { const [quiz] = await world.database.admin('select id, legacy_quiz_id from public.quizzes order by completed_at desc limit 1'); return { ...quiz, path: `/history/${quiz.legacy_quiz_id}` }; };

/** A sample coaching report in the app's own format, written from that set's real records. */
async function sampleCoaching(world) {
  const quiz = await latest(world);
  const rows = await world.database.admin('select q.position, k.skill, k.difficulty, r.is_correct from public.quiz_responses r join public.quiz_questions q on q.id = r.quiz_question_id join private.answer_keys k on k.question_id = r.question_id where r.quiz_id = $1 order by q.position', [quiz.id]);
  const wrong = rows.filter(row => !row.is_correct), hard = wrong.filter(row => row.difficulty === 'Hard').length;
  const skills = [...new Set(wrong.map(row => row.skill))].map(skill => ({ skill, missed: wrong.filter(row => row.skill === skill), all: rows.filter(row => row.skill === skill) })).sort((a, b) => b.missed.length / b.all.length - a.missed.length / a.all.length);
  const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];
  const report = { version: 'parset_coaching_v4', prompt_revision: 6, headline: `${skills[0].skill} cost the most on this set.`,
    letter: `You got ${rows.length - wrong.length} of ${rows.length}, which is above your usual accuracy. Every easy question was right.\n\n${words[hard][0].toUpperCase() + words[hard].slice(1)} of your ${words[wrong.length]} misses were hard questions, and those also took you the longest. Start with ${skills[0].skill.toLowerCase()}, where you missed ${skills[0].missed.length} of ${skills[0].all.length}.`,
    patterns: skills.slice(0, 2).map(({ skill, missed }, i) => ({ skill, title: i ? 'Checking the last step' : 'Setting up before solving', what_happened: i ? 'The setup was right, but the final operation slipped.' : 'The quantities were mixed up before the arithmetic began.', trap: null, technique: i ? 'Put your value back into the original statement.' : 'Write down what each letter counts before you start.', question_numbers: missed.map(row => row.position + 1) })),
    plan: [{ skill: skills[0].skill, difficulty: 'Medium', question_count: 8, goal: 'Six of eight, writing the setup first.' }, { skill: skills[0].skill, difficulty: 'Hard', question_count: 5, goal: 'Three of five without rushing.' }],
    limitations: null };
  world.answers['quiz-ai-analysis'] = async () => { await new Promise(done => setTimeout(done, 900)); return { ai_analysis_json: report }; };
  return { path: quiz.path };
}

const friends = async world => {
  await say(world, 'maya', 'nour', [['maya', 'Did you finish the circles drill?'], ['nour', 'Yes, 9 out of 12. Arc length is still slow for me']], 300);
  await say(world, 'maya', 'leo', [['leo', 'Are you doing the reading set today?'], ['maya', 'Yes, after dinner. Ten questions, inference only'], ['leo', 'Want to do them together?'], ['maya', 'Good idea']], 14);
};
const other = async (world, path, ready) => { const leo = await openPage(world, path, { name: 'leo', width: 1280, height: 720 }); await leo.locator(ready).first().waitFor({ timeout: 40000 }); return leo; };

export default [
  { id: 'home', chapter: 'Home dashboard', path: '/today', ready: '.hero .journey', beats: [
    { id: 'home1', note: 'Demonstration account · made-up practice history and scores', do: async ({ move, word, heading }) => { await word('Maya'); await move(heading(/Good/), [.9, .5]); } },
    { id: 'home2', gap: .9, do: async ({ page, move, word }) => { await move(page.locator('.hero__actions .ps-btn').first()); await word('list'); await move([1310, 250]); await word('two'); await move([1310, 640]); } },
    { id: 'home3', gap: .9, do: async ({ page, word, move, scroll, heading, look }) => { await scroll(page.locator('.trend'), 1200); await word('twelve'); await look(page.locator('.trend__now'), near); await move(page.locator('.trend__lead')); await word('backward'); await look(null); await move(page.locator('.trend-chart svg'), [.6, .45]); await word('goal'); await move(page.locator('.trend__lead')); } },
  ] },

  { id: 'report', chapter: 'Score report and study plan', seed: 'report', path: '/plan?begin=yes', ready: '.guide-drop', beats: [
    { id: 'report1', do: async ({ page, move, word, press, cut, report }) => { await word('drop'); await move(page.getByText('Upload my score reports')); await press().catch(() => {}); await cut(async () => { await page.locator('.guide-drop input').setInputFiles(report.pdf); await page.getByRole('dialog').getByText('Check what we read').waitFor(); await page.waitForTimeout(700); }); } },
    { id: 'report2', note: 'PDF.js in the browser · score bands read from the drawn boxes', pdf: 'bars', do: async ({ page, move, word }) => { await word('For', 0, .1); await move(page.getByRole('dialog'), [.3, .4]); await word('counts'); await move(page.getByRole('dialog'), [.6, .55]); } },
    { id: 'report3', note: 'SAT, PSAT/NMSQT, PSAT 10 and PSAT 8/9', gap: 2.4, do: async ({ page, move, word, scroll, click, btn, heading }) => { await word('checked'); await move(page.getByRole('dialog'), [.6, .35]); await word('fixed', 0, .4); await scroll(page.getByRole('dialog').getByText('Geometry and Trigonometry'), 1100); await word('reader'); await click(btn('Confirm scores')); await heading('We have your scores').waitFor(); await click(btn('Continue')); await heading(/When is your/).waitFor(); await click(btn(/^May 1/)); } },
    { id: 'report4', gap: 1.4, do: async ({ page, click, btn, word, heading, move, look }) => { await click(btn('Continue')); await heading(/What score/).waitFor(); const slider = page.getByRole('slider', { name: 'Goal score' }); await move(slider); await word('goal'); await slider.fill('1550'); await word('three'); await click(btn('Continue')); await heading(/How much time/).waitFor(); await word('takes'); await click(btn(/^Intensive/)); await look(page.locator('.guide-paces'), near); } },
    { id: 'report5', gap: 1.2, do: async ({ page, cut, btn, look, heading, word, scroll }) => { await look(null); await cut(async () => { await btn('Build my plan').click(); await heading(/Your plan to/).waitFor({ timeout: 30000 }); await page.waitForTimeout(1600); }); await word('study'); await scroll(heading('Your first days'), 1300); } },
    { id: 'report6', note: '8 domains · 29 skills · first attempts · 45-day half-life', gap: .8, do: async ({ page, cut, scroll, word, move, btn }) => { await move(page.locator('.setup-plan li').first(), [.3, .5]); await word('hard'); await scroll(520, 2000); await word('older'); await move(page.locator('.setup-plan li').nth(1), [.4, .5]); await cut(async () => { await btn(/Start this plan|Save my plan/).click(); await page.waitForURL(url => !url.search.includes('begin')); await page.waitForTimeout(2500); await page.goto(new URL('/plan', page.url()).href); await page.locator('.plan-map').waitFor(); await page.waitForTimeout(1500); }); } },
    { id: 'report7', note: 'Session length follows your median time per question', gap: 1.4, do: async ({ page, click, word, look, move }) => { await move(page.locator('.plan-map'), [.2, .2]); await word('pace'); await click(page.locator('.plan-map__open')); await word('math'); await move([1200, 600]); } },
  ] },

  { id: 'adapt', chapter: 'The plan adapts to results', path: '/today', ready: '.home-offer', before: async world => { await world.practice('maya', [{ domain: 'Standard English Conventions', n: 30, right: 4, daysAgo: 0, title: 'Conventions practice' }]); }, beats: [
    { id: 'adapt1', do: async ({ page, move, word, look, click }) => { await word('noticed'); await look(page.locator('.home-offer'), near); await move(page.locator('.home-offer'), [.3, .5]); await word('asking'); await click(page.getByRole('link', { name: 'See what changes' })); await page.getByRole('dialog').getByText('What would change').waitFor(); await look(null); } },
    { id: 'adapt2', note: 'Replanning keeps finished, started and pinned sessions', gap: 1.4, do: async ({ page, move, word, look, click, btn }) => { const dialog = page.getByRole('dialog'); await look(dialog, near); await word('Standard'); await move(dialog.getByText('Standard English Conventions'), [.9, .5]); await word('out'); await move(dialog.getByText('Craft and Structure'), [.9, .5]); await word('finished'); await move(dialog.getByText('Finished, started and pinned'), [.6, .5]); await word('stays'); await click(btn('Update sessions')); await look(null); } },
  ] },

  { id: 'bank', chapter: 'Question bank and custom practice', path: '/questionBank', ready: '[role=combobox]', beats: [
    { id: 'bank1', note: '2,985 questions · previews load first, full text on demand', do: async ({ move, word, page, click }) => { await word('questions'); await move(page.getByRole('combobox', { name: 'Topic' }), [.5, .5]); await word('preview'); await move([700, 260]); await word('loaded'); await click(page.getByRole('radio', { name: 'Math', exact: true })); } },
    { id: 'bank2', do: async ({ page, click, choose, word, cut }) => { await cut(async () => { await page.getByRole('combobox', { name: 'Topic', exact: true }).click(); await page.getByRole('option', { name: 'Algebra', exact: true }).first().click(); await page.waitForTimeout(500); }); await choose('Difficulty', 'Medium'); await choose('Skill', 'Linear functions'); await word('Ticking'); for (let i = 0; i < 2; i++) await click(tick(page, i)); } },
    { id: 'bank3', gap: .8, do: async ({ page, click, btn, look, move, word, key, go }) => { await click(btn('Start quiz')); await look(page.getByRole('dialog'), near); await word('practice', 0, .3); await move(page.getByRole('dialog'), [.3, .45]); await word('test'); await move(page.getByRole('dialog'), [.7, .45]); await word('Drills', 0, .9); await look(null); await key('Escape'); await go('/drills', 'h2'); await move([960, 560]); } },
    { id: 'quiz1', chapter: 'Inside a quiz', note: 'Time on each question is recorded', do: async ({ page, cut, click, word, world, move }) => { await cut(async () => { await startQuiz(page, { section: 'Math', topic: 'Algebra', count: 4 }); }); const right = await rightAnswer(world, page); await word('cross'); await click(page.locator('.exam-elimination-toggle:visible').first()); await click(page.locator('.exam-answer-row:visible').nth((right + 2) % 4).locator('button').last()); await word('flag'); await click(page.locator('.quiz-question-toolbar__chip:visible').first()); await word('timed'); await move([960, 80]); } },
    { id: 'quiz2', gap: 1.6, do: async ({ page, click, btn, word, scroll, world }) => { await click(page.locator('.study-answer:visible').nth(await rightAnswer(world, page)), [.4, .5]); await click(btn('Check Answer')); await word('explanation'); await scroll(page.locator('.quiz-explanation-panel__title:visible').first(), 800); } },
  ] },

  { id: 'results', chapter: 'Results and mistake review', before: sampleCoaching, ready: '.pc-zone', beats: [
    { id: 'results1', do: async ({ page, look, word, move, heading }) => { await move(heading('Algebra practice'), [.8, .5]); await word('fourteen'); await look([448, 200, 760, 190], near); await move([660, 260]); await word('above'); await move([700, 330]); } },
    { id: 'results2', gap: 1, do: async ({ page, look, word, move, scroll, heading, click }) => { await look(null); await move(page.getByText('8 of 8 correct')); await word('hard'); await move(page.getByText('0 of 3 correct')); await word('slowest'); await move([1500, 840]); await word('Clicking', 0, .9); await scroll(heading('Pacing'), 900); const bar = page.locator('.pc-time__bar[aria-label*="incorrect"]').first(); await click(bar); await word('answer'); await scroll(page.getByRole('heading', { name: 'Explanation' }).first(), 900); } },
    { id: 'results3', note: 'Spaced review after 2, 6, 14 and 30 days', gap: .9, do: async ({ go, move, word }) => { await go('/review-mistakes', '[role=tab]'); await word('Review'); await move([700, 260]); await word('comes'); await move([960, 700]); } },
  ] },

  { id: 'analytics', chapter: 'Performance analytics', path: '/analytics', ready: '.pc-zone', beats: [
    { id: 'analytics1', do: async ({ page, move, word, click }) => { await move([560, 300]); await word('eleven'); await move([1500, 300]); await word('cut'); await click(page.getByRole('radio', { name: '30 days' })); await word('thirty'); await click(page.getByRole('radio', { name: 'All', exact: true })); } },
    { id: 'analytics2', gap: .8, do: async ({ look, move, word }) => { await look([446, 424, 836, 290], near); await move([620, 580]); await word('split'); await move([840, 540]); await word('shades'); await move([1060, 520]); await word('Pacing'); await look(null); await move([1500, 620]); await word('allows'); await move([1640, 600]); } },
    { id: 'analytics3', gap: .9, do: async ({ page, scroll, click, word, move }) => { await scroll(page.locator('.pc-zone', { hasText: 'Algebra' }).first(), 1100); await word('topic'); await click(page.locator('.pc-zone', { hasText: 'Algebra' }).first(), [.3, .5]); await word('plain'); await move([960, 620]); await word('separate'); await move([960, 760]); } },
  ] },

  { id: 'calendar', chapter: 'Calendar and Google Calendar', before: async world => { world.answers['google-calendar'] = googleOn; }, path: '/calendar', ready: '.month__number', beats: [
    { id: 'calendar1', gap: .8, do: async ({ page, move, word, click, type, look }) => { await word('calendar'); await move([800, 500]); await word('notes'); await click(page.locator('.note-field__text').first()); await look(page.locator('.day-notes'), { most: 1.3, room: 1.1 }); await type('Review arc length before Friday', 40); } },
    { id: 'calendar2', note: 'Demo calendar entries', gap: .9, do: async ({ page, look, click, move, word, key }) => { await look(null); await click(page.locator('.calendar__google')); await page.getByRole('dialog').getByText('Swim team').waitFor(); await look(page.getByRole('dialog'), near); await word('classes'); await move(page.getByRole('dialog').getByText('Swim team')); await word('easier', 0, .6); await look(null); await key('Escape'); await move([800, 600]); } },
  ] },

  { id: 'rooms', chapter: 'Multiplayer rooms', seed: 'none', path: '/study-together', ready: 'h2', before: async world => ({ leo: await other(world, '/today', '.sidebar, nav') }), beats: [
    { id: 'rooms1', note: 'Up to six people in a room', do: async ({ move, word, btn }) => { await word('six'); await move(btn('@leo'), [.3, .5]); await word('Leo'); await move(btn('@leo'), [.8, .5]); } },
    { id: 'rooms2', gap: .9, do: async ({ page, click, btn, choose, leo, move, word }) => { await click(btn('@leo')); await choose('Topic', 'Information and Ideas'); await click(page.getByText('5', { exact: true }).first()); await click(btn('Open the room')); await page.locator('.lobby').waitFor(); void (async () => { await leo.getByRole('button', { name: 'Join', exact: true }).first().click({ timeout: 20000 }); await leo.getByRole('button', { name: 'I am ready', exact: true }).click(); })().catch(() => {}); await page.getByText('Everyone is ready.').waitFor({ timeout: 25000 }); await word('lobby'); await move(page.locator('.lobby'), [.3, .4]); } },
    { id: 'rooms3', note: 'Answers are graded in Postgres, not in the browser', gap: 1, do: async ({ page, click, btn, leo, word, look, world, move }) => { await click(btn('Start')); await page.locator('.exam-answers').first().waitFor({ timeout: 20000 }); await leo.locator('.exam-answers').first().waitFor({ timeout: 20000 }); const id = new URL(page.url()).pathname.split('/').pop(), [key] = await world.database.admin('select k.accepted[1] a from public.study_rooms r join private.answer_keys k on k.question_id = r.question_ids[1] where r.id = $1', [id]), right = 'ABCD'.indexOf(key.a); await leo.locator('.study-answer').nth((right + 1) % 4).click(); await click(page.locator('.study-answer').nth(right), [.4, .5]); await word('pick'); await move(page.locator('.study-answer').nth((right + 1) % 4), [.6, .5]); await word('reveal'); await click(btn('Reveal answers')); await word('database'); await look(page.locator('.exam-answers').first(), near); } },
    { id: 'rooms4', note: 'Supabase Realtime sends a change signal; clients refetch', gap: 1, do: async ({ look, word, move, click, go, page }) => { await look(null); await move([1100, 420]); await word('fetches'); await move([960, 640]); await word('Race', 0, 1.1); await go('/study-together', 'h2'); await click(page.getByRole('radio', { name: 'Race the clock' })); } },
  ] },

  { id: 'call', chapter: 'Voice calls and screen sharing', seed: 'none', path: '/messages', ready: '.chat-card', before: async world => { await friends(world); const leo = await other(world, '/messages', '.chat-card'); await chat(leo, 'maya').click(); await picture(leo); return { leo }; }, beats: [
    { id: 'call1', note: 'WebRTC, browser to browser · call audio muted in this video', gap: 2.2, do: async ({ page, click, btn, word, leo }) => { await click(chat(page, 'leo')); await click(btn('Call')); await leo.getByRole('button', { name: 'Answer', exact: true }).click({ timeout: 15000 }); await page.locator('.call-stage time').waitFor(); await word('screen'); await leo.getByRole('button', { name: 'Share your screen', exact: true }).click(); await page.waitForFunction(() => document.querySelector('.call-screen video')?.videoWidth > 0, null, { timeout: 15000 }); } },
  ] },

  { id: 'coach', chapter: 'AI coaching', before: sampleCoaching, ready: '.pc-zone', beats: [
    { id: 'coach1', note: 'Sample report text · the live app calls a hosted model from a Supabase Edge Function', do: async ({ page, scroll, click, btn, word }) => { await scroll(page.locator('#coach-title'), 1200); await word('server'); if (await btn('Write my report').count()) await click(btn('Write my report')); await page.locator('.coach-letter').waitFor(); await word('language'); await scroll(page.locator('.coach-letter'), 700); } },
    { id: 'coach2', note: 'Sample report text', gap: 1, do: async ({ page, scroll, move, word }) => { await scroll(page.getByRole('heading', { name: 'The mistakes to fix first' }), 900); await word('questions'); await move(page.getByRole('button', { name: /^Go to question/ }).first()); await word('sample', 0, .5); await scroll(page.getByRole('heading', { name: 'Your next three sessions' }), 900); } },
  ] },

  { id: 'close', chapter: 'parset.org', path: '/today', ready: '.hero .journey', end: 3.2, beats: [
    { id: 'close1', do: async ({ move, word }) => { await word('tour'); await move([1600, 800]); } },
  ] },
];

const category = 'Your progress', dots = page => page.locator('.pc-card', { has: page.getByRole('heading', { name: 'Speed and accuracy by skill' }) }).locator('.pc-card__surface').first(), zone = page => page.locator('.pc-zone').first();
export default [
  {
    id: 'analytics', title: 'Navigating the analytics dashboard', category, path: '/analytics', ready: '.pc-zone', poster: { line: 2, into: .30, frame: [420, 90, 1300] }, page: '/analytics', open: 'Open Analytics',
    description: 'The numbers, the dates, the filters, and the report you can download.',
    beats: [
      { say: 'The Analytics dashboard summarizes your practice across completed sessions. Start with the metrics at the top.', do: async ({ look, word, move }) => { await word('metrics'); await look([284, 110, 960, 130], { most: 1.3, room: 1.02 }); await move([330, 170]); } },
      { say: 'These include your accuracy, questions practiced, completed sessions, and study time.', do: async ({ move, word }) => { await word('questions'); await move([575, 170]); await word('sessions'); await move([800, 170]); await word('study'); await move([1100, 170]); } },
      { say: 'Use the date range to focus on recent activity or see your full practice history.', do: async ({ page, look, click, word }) => { await look(null); await word('recent'); await click(page.getByRole('radio', { name: '30 days' })); await word('full'); await click(page.getByRole('radio', { name: 'All', exact: true })); } },
      { say: 'The trend chart shows your answers over time. Green represents correct answers, red represents incorrect answers, and the shades indicate difficulty.', do: async ({ look, move, word }) => { await look([290, 270, 620, 280], { most: 1.6 }); await word('green'); await move([692, 400]); await word('red'); await move([692, 450]); } },
      { say: 'Open Filters to narrow the report by section, topic, or question difficulty.', do: async ({ look, click, btn, word, key, page }) => { await look(null); await click(btn('Filters')); await word('section'); await click(page.getByRole('combobox', { name: 'Section', exact: true })); await word('difficulty'); await key('Escape'); await key('Escape'); } },
      { say: "If you'd like to share your progress with a teacher or tutor, you can download a PDF report.", do: async ({ click, btn, look, word }) => { await word('download'); await click(btn('Download report')); await look([780, 40, 460, 260], { most: 1.6 }); }, gap: .9 },
    ],
  },
  {
    id: 'strengths', title: 'Finding your strengths and weaknesses', category, path: '/analytics', ready: '.pc-zone', poster: { line: 1, into: .70, frame: [60, 170, 1360] }, page: '/analytics', open: 'Open Analytics',
    description: 'Go from a topic to the exact skill that needs work, and start practicing it.',
    beats: [
      { say: 'Open the topic breakdown in Analytics to find areas for practice.', do: async ({ scroll, page }) => { await scroll(zone(page), 1000); } },
      { say: 'Each dot indicates your performance on that topic. Farther right corresponds to a higher accuracy.', do: async ({ page, look, move, word }) => { const box = await page.locator('.pc-zone', { hasText: 'Algebra' }).first().boundingBox(); await look([300, Math.max(0, box.y - 60), 620, 330], { most: 1.6 }); await word('dot'); await move([box.x + box.width * .55, box.y + 20]); } },
      { say: "Expand a topic to see its individual skills. This gives you a more specific idea of where you're having trouble.", do: async ({ page, click, word }) => { await word('expand'); await click(page.locator('.pc-zone', { hasText: 'Craft and Structure' }).first(), [.3, .5]); } },
      { say: 'The highlighted insights flag skills that have improved or declined in recent practice.', do: async ({ look, scroll, heading, move, word }) => { await look(null); await scroll(heading('What stands out'), 1100); await word('improved'); await move([700, 400]); await word('declined'); await move([1190, 400]); } },
      { say: 'Under What to practice next, select Practice to start a session for the recommended skill.', do: async ({ scroll, heading, page, move, word }) => { await scroll(heading('What to practice next'), 800); await word('select'); await move(page.locator('.app-content').getByRole('link', { name: /^Practice / }).first()); }, gap: .9 },
    ],
  },
  {
    id: 'pacing', title: 'Accuracy, completion and pacing', category, path: '/analytics', ready: '.pc-zone', poster: { line: 3, into: .37, frame: [430, 40, 1300] }, page: '/analytics', open: 'Open Analytics',
    description: 'See whether you are fast enough for the real test, and where the time goes.',
    beats: [
      { say: "Open the pacing section in Analytics to see how much time you're spending on questions.", do: async ({ look, move, word }) => { await word('time'); await look([935, 270, 310, 350], { most: 1.8 }); await move([1090, 430]); } },
      { say: 'The bars show your typical answer times. The reference line gives you a test-pace benchmark for comparison.', do: async ({ move, word }) => { await word('line'); await move([1110, 388]); } },
      { say: 'Compare Reading and Writing with Math separately, since the two sections have different time limits.', do: async ({ page, click, word }) => { await word('reading'); await click(page.getByRole('radio', { name: 'Reading & Writing' }).first()); } },
      { say: 'In this chart, each dot represents a skill. Farther right means longer answer times, and higher means greater accuracy.', do: async ({ page, look, scroll, card, move, word }) => { await look(null); await scroll(card('Speed and accuracy by skill'), 1200); await word('dot'); await move(dots(page), [.2, .45]); await word('right'); await move(dots(page), [.85, .45]); await word('higher'); await move(dots(page), [.5, .1]); } },
      { say: 'Quick, incorrect answers may suggest rushing. Longer times with low accuracy may indicate a skill that needs practice.', do: async ({ page, move, word }) => { await word('quick'); await move(dots(page), [.2, .75]); await word('longer'); await move(dots(page), [.85, .75]); } },
      { say: 'Staying power shows how accuracy changes during longer sessions. If it declines, consider taking a break.', do: async ({ scroll, card, move, word, look }) => { await scroll(card('Staying power'), 1000); await look(card('Staying power'), { most: 1.5 }); await word('declines'); await move(card('Staying power'), [.72, .4]); }, gap: .8 },
    ],
  },
  {
    id: 'improvement', title: 'Tracking improvement over time', category, path: '/analytics', ready: '.pc-zone', poster: { line: 1, into: .60, frame: [400, 90, 1360] }, page: '/analytics', open: 'Open Analytics',
    description: 'The charts that show whether the work is paying off.',
    beats: [
      { say: 'In Analytics, scroll to Progress to see how your performance has changed over time.', do: async ({ scroll, card }) => { await scroll(card('Accuracy by section'), 1500); } },
      { say: 'Accuracy by section tracks Reading and Writing and Math separately, so you can compare their trends.', do: async ({ look, move, word, card }) => { await look(card('Accuracy by section'), { most: 1.3, room: 1.35 }); await word('trends'); await move(card('Accuracy by section'), [.6, .3]); } },
      { say: 'Skills on the move compares earlier results with recent ones. The ring shows the earlier result, and the dot shows the latest.', do: async ({ look, move, word, card }) => { await look(card('Skills on the move'), { most: 1.6, room: 1.08 }); await word('ring'); await move(card('Skills on the move'), [.6, .3]); } },
      { say: "Below that, you'll see your completed sessions alongside your average performance.", do: async ({ look, scroll, card, move, word }) => { await look(null); await scroll(card('Every session score'), 900); await look(card('Every session score'), { most: 1.4, room: 1.08 }); await word('average'); await move(card('Every session score'), [.66, .4]); } },
      { say: 'Look for a longer-term trend rather than judging progress from one session.', do: async ({ move, word, card }) => { await word('trend'); await move(card('Every session score'), [.12, .55]); await word('progress', 0, .4); await move(card('Every session score'), [.52, .55]); await word('session'); await move(card('Every session score'), [.9, .5]); } },
      { say: "If you've completed a practice test, add the score on Home to keep track of your test results too.", do: async ({ go, cut, btn, move, page, look }) => { await look(null); await go('/today', '.hero .journey'); await cut(async () => { await btn('Add scores').scrollIntoViewIfNeeded(); await page.waitForTimeout(400); }); await move(btn('Add scores')); }, gap: .8 },
    ],
  },
];

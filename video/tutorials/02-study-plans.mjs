const category = 'Study plans';
export default [
  {
    id: 'score-report', title: 'Importing your SAT score report', category, seed: 'new', path: '/plan?begin=yes', ready: '.guide-how, h1:has-text("scores")', poster: { line: 0, into: 0, frame: [400, 130, 1300] }, page: '/plan', open: 'Open your study plan',
    description: 'Upload the PDF from College Board so your plan starts from your real level.',
    beats: [
      { say: 'You can use an existing SAT score report to help set up your study plan.', do: async ({ move, word }) => { await word('existing'); await move([540, 330]); } },
      { say: 'To get the report, sign in to your College Board account, open your scores, and download the PDF.', do: async ({ page, click, btn, look, word, scroll }) => { await click(btn('Where do I find the PDF?')); await page.waitForTimeout(250); await scroll(600, 700); await word('sign', 0, .3); await look([270, 180, 680, 440], { most: 1.35, room: 1.05 }); } },
      { say: 'Select the PDF here. You can also add reports from previous test dates.', do: async ({ page, move, click, look, word, cut, report, scroll }) => { await look(null); await scroll(-900, 600); await word('select', 0, .5); await move(page.getByText('Upload my score reports')); await word('add'); const wait = page.waitForEvent('filechooser'); await click(page.getByText('Upload my score reports')); const chooser = await wait; await cut(async () => { await chooser.setFiles(report.pdf); await page.getByRole('dialog').getByText('Check what we read').waitFor(); await page.waitForTimeout(700); }); } },
      { say: 'Parset extracts the scores and the performance information from the report.', do: async ({ look }) => { await look([284, 40, 700, 260], { most: 1.45 }); } },
      { say: 'Check that the numbers match your PDF. You can correct anything that was misread.', do: async ({ page, move, word, look, scroll }) => { await word('numbers'); await move(page.getByRole('dialog').getByRole('spinbutton').or(page.getByRole('dialog').getByRole('textbox')).nth(1)); await word('correct'); await look(null); await scroll(page.getByRole('dialog').getByText('Geometry and Trigonometry'), 1100); } },
      { say: "Once you've checked the information, select Confirm.", do: async ({ click, btn }) => { await click(btn('Confirm scores')); } },
      { say: 'Parset uses the results to help prioritize your first study sessions.', do: async ({ heading, look, move, btn, word }) => { await heading('We have your scores').waitFor(); await look([284, 180, 640, 330], { most: 1.4 }); await word('first'); await look(null); await move(btn('Continue')); }, gap: .7 },
    ],
  },
  {
    id: 'first-plan', title: 'Generating your first study plan', category, seed: 'new', path: '/today', ready: '.hero', poster: { line: 4, into: .39, frame: [400, 90, 1300] }, page: '/plan', open: 'Open your study plan',
    description: 'Four short questions, and you have a plan that runs up to test day.',
    beats: [
      { say: "To create a study plan, start by telling Parset whether you've taken the SAT before.", do: async ({ look, word }) => { await word('whether'); await look([300, 160, 960, 330], { most: 1.25, room: 1.02 }); } },
      { say: "If you haven't, you can start with a short assessment to establish a baseline.", do: async ({ click, btn, look, word, page, heading }) => { await word("haven't"); await click(btn(/^Not yet/)); await look(null); await heading(/When is your/).waitFor(); void page; } },
      { say: 'Choose your test date here. The registration deadlines are listed alongside the dates.', do: async ({ click, btn, word, move }) => { await word('choose'); await move(btn(/^March 6/)); await word('registration'); await click(btn(/^May 1/)); } },
      { say: "Enter the score you're aiming for so Parset can tailor the amount of suggested practice.", do: async ({ click, btn, word, heading }) => { await click(btn('Continue')); await heading(/What score/).waitFor(); await word('tailor'); await click(btn('1400')); } },
      { say: 'Now choose how much time you can realistically spend studying and which days work for you.', do: async ({ click, btn, move, word, heading, page, scroll }) => { await click(btn('Continue')); await heading(/How much time/).waitFor(); await word('choose'); await move(btn(/^Intensive/)); await word('days'); await click(btn(/^Steady/)); await click(btn(/^Set each day myself/)); await scroll(page.locator('.setup-week'), 700); } },
      { say: "Here's your schedule of sessions and practice tests leading up to the SAT.", do: async ({ page, cut, btn, look, heading, word }) => { await cut(async () => { await btn('Build my plan').click(); await heading(/Your plan to/).waitFor({ timeout: 30000 }); await page.waitForTimeout(1300); }); await word('sessions'); await look([284, 280, 640, 300], { most: 1.5 }); } },
      { say: "Review the first few days, then start the plan whenever you're ready.", do: async ({ look, scroll, heading, click, btn, word }) => { await look(null); await scroll(heading('Your first days'), 1200); await word('start'); await click(btn('Start this plan')); }, gap: 1.2 },
    ],
  },
  {
    id: 'daily-recommendations', title: 'Understanding daily recommendations', category, path: '/today', ready: '.hero .journey', poster: { line: 2, into: .32, frame: [420, 40, 1300] }, page: '/today', open: 'See today’s sessions',
    description: 'Why Parset picks the sessions it picks, and what to do when one does not fit.',
    beats: [
      { say: 'Your recommended sessions appear on Home, with a short explanation of why each was selected.', do: async ({ move, word }) => { await word('appear'); await move([1040, 210]); } },
      { say: 'This session targets a skill where recent practice suggests you could use more work.', do: async ({ look, move, word }) => { await look([284, 150, 640, 240], { most: 1.6, room: 1.05 }); await word('where'); await move([560, 235]); } },
      { say: "You'll also see sessions for skills you haven't practiced much, so the plan covers more than your current weaknesses.", do: async ({ look, scroll, page, move, word, btn }) => { await look(null); await scroll(page.locator('.home-day'), 900); await word('see'); await move(page.locator('.task-list li').first(), [.3, .4]); await word('covers'); await move(page.locator('.task-list li').nth(1), [.3, .4]); void btn; } },
      { say: "Previously missed questions are scheduled for another attempt after a gap, to check whether you've retained what you learned.", do: async ({ scroll, heading, move, word, look }) => { await scroll(heading('Mistakes to try again'), 900); await word('gap'); await move([370, 420]); void look; } },
      { say: 'Open the session menu to reschedule it, pin it to a particular day, or skip it.', do: async ({ scroll, page, click, move, word, btn, item }) => { await scroll(page.locator('.home-day'), 900); await word('open', 0, .5); await click(btn(/^Options for/)); await word('reschedule'); await move(item('Move to another day')); await word('pin'); await move(item('Pin to this day')); await word('skip'); await move(item('Skip')); } },
      { say: 'As your results change, Parset can suggest adjustments to upcoming sessions. You can see what changes before you update.', do: async ({ key, go }) => { await key('Escape'); await go('/plan', '.plan-map'); }, gap: .7 },
    ],
  },
  {
    id: 'adjust-schedule', title: 'Adjusting your study schedule', category, path: '/plan', ready: '.plan-map', poster: { line: 0, into: .57, frame: [440, 60, 1300] }, page: '/plan', open: 'Open your study plan',
    description: 'Move a session, change your test date or study days, or pause the whole plan.',
    beats: [
      { say: "Open Study Plan to see what's coming up beyond this week.", do: async ({ move, word }) => { await word('coming'); await move([700, 430]); } },
      { say: 'Move along the timeline to browse future weeks. The numbered stops mark full practice tests.', do: async ({ move, word }) => { await move([840, 420]); await word('numbered'); await move([980, 390]); await word('tests'); await move([1080, 390]); } },
      { say: 'Select a week for details.', do: async ({ click, page, move, btn }) => { await move([1140, 480]); await move(btn(/^Open /)); await page.waitForTimeout(150); await click(btn('Open this week')); } },
      { say: 'To reschedule a session, open its menu and select a different day. That keeps it on your chosen date.', do: async ({ page, click, btn, item, word, look }) => { await click(btn(/^Options for/)); await word('select'); await click(item('Move to another day')); await look(page.getByRole('dialog'), { most: 1.5 }); await word('keeps'); await click(page.getByRole('dialog').getByRole('button', { name: 'Cancel' })); await look(null); } },
      { say: 'Use Change plan for larger adjustments, such as a different SAT date, score goal, or study schedule.', do: async ({ go, click, btn, word, heading, scroll }) => { await go('/plan', '.plan-map'); await click(btn('Change plan')); await heading(/When is your/).waitFor(); await word('goal'); await click(btn('Continue')); await word('different'); await click(btn('Continue')); await scroll(btn(/^Set each day myself/), 700); } },
      { say: 'You can also pause your plan if you need to take time away from studying.', do: async ({ go, click, btn, item, word, move }) => { await go('/plan', '.plan-map'); await word('pause', 0, .5); await click(btn('More plan options')); await move(item('Pause plan')); }, gap: .8 },
    ],
  },
];

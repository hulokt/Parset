export default [
  {
    id: 'account', title: 'Setting up your account', category: 'Getting started', path: '/today', ready: '.hero .journey', poster: { line: 4, into: .08, frame: [400, 90, 1300] }, page: '/account/preferences', open: 'Open your account',
    description: 'Your photo and name, light or dark, who can find you, and which emails you get.',
    beats: [
      { say: 'Click your profile in the bottom left to open the account menu.', do: async ({ click, btn, look, word }) => { await word('bottom'); await click(btn('Account menu')); await look([0, 280, 420, 440], { most: 1.6, room: 1 }); } },
      { say: 'Your username is right here. You can copy it to share with someone you know.', do: async ({ page, click, word }) => { await word('copy'); await click(page.getByRole('menu').getByRole('button', { name: /^Copy your username/ })); } },
      { say: "Switch between light, dark, or your device's appearance setting.", do: async ({ page, click, word, look }) => { await word('dark'); await click(page.getByRole('radio', { name: 'Dark' })); await look(null); await word('device'); await click(page.getByRole('radio', { name: 'Light' })); } },
      { say: 'Open Account settings to update your photo, display name, and bio.', do: async ({ click, item, page, move, word }) => { await click(item('Account settings')); await word('photo'); await move(page.getByText('Upload photo')); await word('name'); await move(page.getByPlaceholder('Your name as shown in Parset')); } },
      { say: 'Under Messages, you can control who can contact you. Friends can find you using your exact username.', do: async ({ page, click, look, word, move }) => { await click(page.locator('.account-nav__item', { hasText: 'Messages' })); await word('control'); await look([560, 300, 460, 300], { most: 1.5 }); await move(page.getByText('Let people add me by username')); } },
      { say: "The Notifications tab lets you choose which emails you'd like to receive.", do: async ({ page, click, look, word, move }) => { await look(null); await click(page.locator('.account-nav__item', { hasText: 'Notifications' })); await word('choose'); await move(page.getByText('Weekly digest').first()); }, gap: .7 },
    ],
  },
  {
    id: 'dashboard', title: 'Understanding your dashboard', category: 'Getting started', path: '/today', ready: '.hero .journey', poster: { line: 5, into: .01, frame: [420, 330, 1330] }, page: '/today', open: 'Go to Home',
    description: 'What each part of Home tells you, from your next session to your topics.',
    beats: [
      { say: "Here's a quick look at your Home dashboard.", do: async ({ move, page, word }) => { await word('dashboard'); await move(page.locator('.hero h2').first(), [.3, .5]); } },
      { say: "At the top is your next study session, including the skill you'll practice, the number of questions, and an estimated duration.", do: async ({ look, move, word, page }) => { await look([284, 150, 640, 240], { most: 1.6, room: 1.05 }); await word('skill'); await move([560, 235]); await word('number'); await move([430, 300]); await word('estimated'); await move(page.locator('.hero__actions .ps-btn').first()); } },
      { say: 'The timeline shows the path to your SAT date. These circles mark your scheduled full practice tests.', do: async ({ look, word, move }) => { await look([400, 380, 860, 260], { most: 1.45, room: 1.02 }); await word('timeline'); await move([520, 500]); await word('SAT'); await move([1130, 470]); await word('circles'); await move([800, 520]); } },
      { say: 'Scroll down to your weekly schedule and select a day.', do: async ({ look, scroll, heading, click, page, word }) => { await look(null); await scroll(heading('This week'), 900); await word('select'); await click(page.locator('[aria-label*=" sessions,"]').nth(2)); } },
      { say: "Below that, you'll find mistakes to revisit, practice test scores, and study rooms you can join.", do: async ({ scroll, heading, move, word, btn }) => { await scroll(heading('Mistakes to try again'), 900); await word('revisit'); await move(btn(/^Review \d/)); await word('scores'); await move(btn('Add scores')); await word('room'); await move(heading('Study Together')); } },
      { say: "The topic breakdown at the bottom shows how you're doing across the skills you've practiced.", do: async ({ scroll, heading, move, word, btn }) => { await scroll(heading('Your topics'), 900); await word('doing'); await move(btn(/^Information and Ideas/)); await word('skills'); await move(btn(/^Advanced Math/)); }, gap: .7 },
    ],
  },
];

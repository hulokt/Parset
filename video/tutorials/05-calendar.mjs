import { dayFrom } from '../scripts/lib/world.mjs';
const category = 'Calendar', day = (page, offset) => { const at = new Date(`${dayFrom(offset)}T12:00`), name = at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); return page.getByRole('button', { name: new RegExp(`^${name}, `) }).first(); };
const iso = (offset, hour) => { const at = new Date(`${dayFrom(offset)}T00:00`); at.setHours(hour); return at.toISOString(); };
export const googleOff = async ({ action }) => action === 'status' ? { configured: true, connected: false } : {};
let preferences = { selected: ['school', 'team'], busyOnly: false, destination: 'school' };
export const googleOn = async ({ action, ...rest }) => {
  if (action === 'preferences') { const { action: _, ...next } = rest; preferences = { ...preferences, ...next }; }
  if (action === 'list') return { calendars: [{ id: 'school', summary: 'School', accessRole: 'owner', canWrite: true }, { id: 'team', summary: 'Swim team', accessRole: 'owner', canWrite: true }] };
  if (action === 'events') return { events: [['school', 'Chemistry test', 1, 10], ['team', 'Swim practice', 2, 17], ['school', 'Essay due', 5, 9], ['team', 'Swim practice', -2, 17], ['school', 'History quiz', -5, 11], ['team', 'Swim practice', -5, 17]].map(([calendarId, title, offset, hour], index) => ({ id: String(index), calendarId, title: preferences.busyOnly ? 'Busy' : title, start: iso(offset, hour), end: iso(offset, hour + 1), allDay: false })) };
  return { configured: true, connected: true, account: 'maya@example.test', readPermission: true, canWrite: true, preferences };
};
export default [
  {
    id: 'planning-sessions', title: 'Planning study sessions', category, path: '/calendar', ready: '.month__number', poster: { line: 0, into: .6, frame: [430, 90, 1300] }, page: '/calendar', open: 'Open the Calendar',
    description: 'Your plan is already in the calendar. Add your own events around it.',
    beats: [
      { say: 'Your planned study sessions appear automatically in the Calendar.', do: async ({ move, word }) => { await word('automatically'); await move([560, 330]); } },
      { say: 'Green marks completed sessions, and blue marks upcoming ones. Select a day to see the details on the right.', do: async ({ page, click, word, look }) => { await word('select'); await click(day(page, 1)); await word('details'); await look([860, 80, 400, 330], { most: 1.5 }); } },
      { say: 'You can open a planned session directly from its details.', do: async ({ page, move, word }) => { await word('open'); await move(page.locator('.calendar__day').getByRole('button', { name: /^Start/ }).first()); } },
      { say: 'Switch between the month, week, day, and agenda views to see your schedule at a different scale.', do: async ({ page, look, click, word }) => { await look(null); await word('switch', 0, .5); await click(page.getByRole('radio', { name: 'Week' })); await word('agenda'); await click(page.getByRole('radio', { name: 'Agenda' })); } },
      { say: 'Click New event and enter a title and time.', do: async ({ page, click, btn, look, word, type }) => { await click(page.getByRole('radio', { name: 'Month' })); await word('new', 0, .6); await click(btn('New event')); await look(page.getByRole('dialog'), { most: 1.3, room: 1.04 }); await click(page.getByRole('dialog').locator('input.ps-input').first()); await type('Math club'); } },
      { say: 'For a regular event, choose a repeat schedule before saving.', do: async ({ page, choose, click, word, look }) => { await word('repeat', 0, .9); await choose('Repeat', 'Weekly for 12 weeks'); await word('saving', 0, .5); await look(null); await click(page.getByRole('dialog').getByRole('button', { name: 'Save' })); }, gap: 1.2 },
    ],
  },
  {
    id: 'daily-notes', title: 'Using daily notes', category, path: '/calendar', ready: '.month__number', poster: { line: 3, into: .03, frame: [620, 330, 1300] }, page: '/calendar', open: 'Open the Calendar',
    description: 'A page for every day, for formulas, questions and reminders.',
    beats: [
      { say: "Select a date in the Calendar to open that day's notes on the right.", do: async ({ look, move, word }) => { await word('notes'); await look([860, 430, 400, 270], { most: 1.8 }); await word('right'); await move([1050, 620]); } },
      { say: 'Click here to jot down a formula or a question for later.', do: async ({ page, click, type, word }) => { await click(page.locator('.note-field__text').first()); await word('formula', 0, .8); await type('Arc length = angle × radius', 40); } },
      { say: 'Use the formatting controls for lists, text colors, and highlights.', do: async ({ page, click, key, type, word }) => { await key('Enter'); await click(page.locator('.note-field').getByRole('button', { name: /bullet|^list/i }).first()); await word('color'); await type('Ask about question 12', 36); } },
      { say: 'Select Expand if you need more room to write.', do: async ({ page, look, click, word }) => { await word('expand', 0, .6); await look(null); await click(page.locator('.note-field').getByRole('button', { name: /larger|expand|bigger|full/i }).first()); } },
      { say: 'Your notes save as you work, so you can return to them by selecting the same date again.', do: async ({ page, key, click, word, look }) => { await key('Escape'); await word('save'); await click(day(page, -2)); await word('return'); await click(day(page, 0)); await look([860, 430, 400, 270], { most: 1.8 }); }, gap: 1 },
    ],
  },
  {
    id: 'google-calendar', title: 'Connecting Google Calendar', category, before: async world => { world.answers['google-calendar'] = googleOff; }, path: '/calendar', ready: '.month__number', poster: { line: 2, into: .41, frame: [320, 0, 1300] }, page: '/calendar', open: 'Open the Calendar',
    description: 'See your classes and plans beside your study sessions.',
    beats: [
      { say: 'You can connect Google Calendar to view your own schedule alongside your Parset study sessions.', do: async ({ page, move, word }) => { await word('google'); await move(page.locator('.calendar__google')); } },
      { say: 'Select Google Calendar at the top, click Connect, and sign in to approve the requested permissions.', do: async ({ page, click, look, move, word, btn }) => { await word('top', 0, .5); await click(page.locator('.calendar__google')); await look(page.getByRole('dialog'), { most: 1.6 }); await word('connect'); await move(btn('Connect Google Calendar')); } },
      { say: 'Choose which calendars to display in Parset.', do: async ({ page, cut, word, move, world }) => { await cut(async () => { world.answers['google-calendar'] = googleOn; await page.reload(); await page.locator('.calendar__google[data-state="on"]').waitFor({ timeout: 30000 }); await page.waitForTimeout(1200); await page.locator('.calendar__google').click(); await page.getByText('Swim team').waitFor(); await page.waitForTimeout(500); }); await word('calendars'); await move(page.getByRole('dialog').getByText('Swim team')); } },
      { say: 'You can choose to show busy times without displaying event details.', do: async ({ page, move, word }) => { await word('busy'); await move(page.getByText('Hide titles and show only busy times')); } },
      { say: 'Your calendar view can now help you find available time for your study sessions.', do: async ({ look, key, move, word }) => { await look(null); await key('Escape'); await word('available'); await move([640, 420]); } },
      { say: 'If you enable event syncing and grant the required permission, new events can also appear in Google Calendar.', do: async ({ page, click, btn, look, move, word }) => { await click(btn('New event')); await look(page.getByRole('dialog'), { most: 1.3, room: 1.04 }); await word('google'); await move(page.getByRole('combobox', { name: 'Save to' })); }, gap: .9 },
    ],
  },
];

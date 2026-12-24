// Quiz History, calendar notes, account, admin reports and sign-up.  node docs/redesign/pages-check.mjs <outDir> [baseUrl] [links|notes|account|signup|history]
import { mkdirSync } from 'node:fs';
import { checker, start } from './harness.mjs';
const [out = 'shots', base = 'http://localhost:5199', only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { check, failed } = checker(), t = await start({ base }), shot = (page, name, fullPage = false) => page.screenshot({ path: `${out}/${name}.png`, fullPage });
const SKILLS = ['Algebra', 'Craft and Structure', 'Information and Ideas', 'Advanced Math'];
const history = async () => {
  await t.practice('cam', [{ domain: 'Algebra', n: 5, right: 4, daysAgo: 1 }]);
  await t.practice('ben', Array.from({ length: 190 }, (_, index) => ({ domain: SKILLS[index % 4], n: 1, right: index % 3 ? 1 : 0, daysAgo: Math.floor(index / 2), title: index === 2 ? 'A very long quiz title that somebody typed in full before starting a mixed review of everything they missed since September' : undefined })));
  let p = await t.open('ana', '/history'); await p.getByText('No quizzes yet').waitFor({ timeout: 40000 }); check('history: none', true); await p.context().close();
  p = await t.open('cam', '/history'); await p.locator('.history-month').waitFor(); await p.waitForTimeout(500); await shot(p, 'history-one'); await p.context().close();
  p = await t.open('ben', '/history'); await p.locator('.history-month').first().waitFor({ timeout: 30000 }); await p.waitForTimeout(800); await shot(p, 'history-many');
  const rows = () => p.locator('.history-month li').count(); check('history: shows 40 first', await rows() === 40, String(await rows()));
  await p.getByRole('button', { name: /^Show \d+ more/ }).click(); check('history: shows more', await rows() === 80, String(await rows()));
  await p.getByLabel('Search quizzes').fill('zzz'); await p.getByText('No quizzes match').waitFor(); await shot(p, 'history-nomatch'); await p.getByRole('button', { name: 'Clear search' }).click(); check('history: search clears', await rows() === 40);
  await p.context().close();
  p = await t.open('ben', '/history', { width: 390, height: 844, touch: true, theme: 'dark' }); await p.locator('.history-month').first().waitFor({ timeout: 30000 }); await p.waitForTimeout(600); await shot(p, 'history-mobile'); check('history: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.context().close();
};
const notes = async () => {
  const p = await t.open('ana', '/calendar'); await p.locator('.note-field, .calendar-notes, [contenteditable]').first().waitFor({ timeout: 40000 }).catch(() => {}); await p.waitForTimeout(800); await shot(p, 'calendar');
  const bold = p.getByRole('button', { name: 'Bold' }).first(); await bold.hover(); await p.waitForTimeout(700); await shot(p, 'notes-tooltip');
  await p.getByRole('button', { name: 'Italic' }).first().hover(); await p.waitForTimeout(500); await shot(p, 'notes-tooltip-2');
  const editor = p.locator('[contenteditable="true"]').first(); await editor.click(); await p.keyboard.type('Bring a calculator'); await p.keyboard.press('Control+A'); await bold.click(); check('notes: bold works', /<(b|strong)|font-weight/i.test(await editor.innerHTML()), await editor.innerHTML());
  await p.getByRole('button', { name: /color/i }).first().click(); await p.waitForTimeout(400); await shot(p, 'notes-color'); await p.context().close();
};
const account = async () => {
  await t.database.admin('insert into public.admins (user_id) values ($1) on conflict do nothing', [t.people.ben]);
  await t.database.admin("insert into public.abuse_reports (reporter_id, subject_id, context, context_id, reason, details, evidence) values ($1,$2,'chat',gen_random_uuid(),'spam','Keeps sending this','Buy answers here')", [t.people.ana, t.people.cam]);
  let p = await t.open('ben', '/adminQuestionLog'); await p.getByRole('button', { name: /Reports from students/ }).click({ timeout: 40000 }); await p.waitForTimeout(400); await shot(p, 'admin-reports');
  await p.getByLabel('What was done').fill('Warned'); await p.getByRole('button', { name: 'Close report' }).click(); await p.getByText('No reports from students are open.').waitFor(); check('admin closes a report', (await t.database.admin("select resolution from public.abuse_reports"))[0].resolution === 'Warned'); await p.context().close();
  p = await t.open('ana', '/account/preferences'); await p.waitForTimeout(1500); check('the tour is not in the account pages', await p.getByRole('button', { name: /tour/i }).count() === 0);
  await p.goto(`${base}/account/data`); const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Export All Data/ }).click()]); const text = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8'); check('export includes study data', 'score_reports' in JSON.parse(text)); await shot(p, 'account-data'); await p.context().close();
};
const signup = async () => {
  const p = await t.open('cam', '/signup', { guest: true }); await p.getByLabel('Email address').fill('cam@example.test', { timeout: 40000 }); await shot(p, 'signup-1'); await p.getByRole('button', { name: 'Continue', exact: true }).click();
  await p.getByLabel('First name').fill('Cam'); await p.getByLabel('Last name').fill('Reed'); await p.locator('input[name=password]').fill('correct-horse-9A'); await shot(p, 'signup-2');
  p.control.refuse = true; await p.getByRole('button', { name: 'Create account' }).click(); await p.getByLabel('Account setup').getByText('Creating your account').waitFor(); await p.waitForTimeout(150); await shot(p, 'signup-creating'); await p.getByText('We couldn’t create your account').waitFor(); check('sign-up error keeps what was typed', await p.getByLabel('First name').inputValue() === 'Cam'); await shot(p, 'signup-error');
  p.control.refuse = false; await p.getByRole('button', { name: 'Create account' }).click(); await p.getByLabel('Account setup').getByText('Open the link we sent').waitFor(); await shot(p, 'signup-confirm'); await p.reload(); await p.getByLabel('Account setup').getByText('Open the link we sent').waitFor(); check('reload keeps the waiting screen', true);
  p.control.slow = 1200; await p.goto(`${base}/auth/callback?code=abc`); await p.getByRole('heading', { name: 'Setting up your account' }).waitFor(); await p.waitForTimeout(500); await shot(p, 'signup-callback'); await p.waitForURL(/\/today/, { timeout: 30000 }); check('confirmation lands on Home', true); await p.locator('.hero').waitFor({ timeout: 30000 }); check('preferences exist after sign-up', (await t.database.admin('select 1 from public.study_preferences where user_id=$1', [t.people.cam])).length === 1); await shot(p, 'signup-home');
  await p.context().close();
};
const links = async () => {
  for (const [kind, size] of [['desk', {}], ['phone', { width: 390, height: 844, touch: true }]]) {
    const p = await t.open('ana', '/questionBank', size); await p.locator('.q-row').nth(2).waitFor({ timeout: 40000 }); for (let i = 0; i < 3; i++) await p.locator('.q-row input').nth(i).check(); await p.waitForTimeout(300); await shot(p, `bank-bar-${kind}`);
    check(`bank: bar fits (${kind})`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.q-table__bar').scrollWidth <= document.querySelector('.q-table__bar').clientWidth + 1));
    await p.getByRole('button', { name: 'Study together' }).click(); await p.getByRole('dialog').waitFor(); await p.waitForTimeout(400); await shot(p, `bank-room-${kind}`); check(`bank: opens a new room with the questions (${kind})`, /3 questions/.test(await p.getByRole('dialog').innerText()), (await p.getByRole('dialog').innerText()).slice(0, 200)); await p.context().close();
  }
  const p = await t.open('ana', '/messages'); await p.getByText('ben').first().click({ timeout: 40000 }); await p.waitForTimeout(800); await p.getByRole('button', { name: 'Study together', exact: true }).click(); await p.waitForURL(/study-together/).catch(() => {}); check('messages: opens a new room', /study-together/.test(p.url()) || await p.getByRole('dialog').count() === 1); await p.context().close();
};
for (const [name, run] of Object.entries({ links, notes, account, signup, history })) if (!only || only === name) try { await run(); } catch (error) { check(`${name} finished`, false, error.message.slice(0, 600)); for (const c of t.browser.contexts()) { for (const pg of c.pages()) await pg.screenshot({ path: `${out}/stopped-${name}.png` }).catch(() => {}); await c.close(); } }
check('no page errors', !t.errors.length, [...new Set(t.errors)].join('\n').slice(0, 2500));
await t.close(); process.exit(failed.length ? 1 : 0);

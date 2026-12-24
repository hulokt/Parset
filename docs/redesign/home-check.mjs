// Home and the study plan, in the states a student can be in.  node docs/redesign/home-check.mjs <outDir> [baseUrl]
import { mkdirSync } from 'node:fs';
import { MIXED_HISTORY, checker, dayFrom, start } from './harness.mjs';
const [out = 'shots', base = 'http://localhost:5199'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { check, failed } = checker(), t = await start({ base }), shot = (page, name, full = true) => page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
const tall = { height: 1700 };
try {
  let p;
  await t.practice('ben', MIXED_HISTORY);
  p = await t.open('ben', '/today', tall); await p.locator('.standing').waitFor({ timeout: 30000 }); await p.waitForTimeout(500); await shot(p, 'home-history');
  check('history still leads to a plan', await p.getByRole('heading', { name: 'Have you taken the SAT before?' }).count() === 1);
  await p.getByRole('button', { name: /Not yet/ }).click(); for (const [title, next] of [[/When is your/, 'Continue'], [/What score/, 'Continue'], [/How much time/, 'Build my plan'], [/Your plan to/, 'Start this plan']]) { await p.getByRole('heading', { name: title }).waitFor(); await p.getByRole('button', { name: next }).click(); }
  await p.locator('.hero .journey').waitFor(); await p.waitForTimeout(700); await p.locator('.standing li button').nth(4).click(); await p.waitForTimeout(400); await shot(p, 'home-active');
  await p.goto(`${base}/plan?preview=1`); await p.locator('.plan-changes').waitFor(); await p.waitForTimeout(300); await shot(p, 'plan-changes', false); await p.context().close();
  p = await t.open('ben', '/today', { width: 390, height: 844, touch: true, theme: 'dark' }); await p.locator('.week').waitFor({ timeout: 30000 }); await p.waitForTimeout(600);
  await p.evaluate(() => { const c = document.querySelector('.app-content'); document.querySelector('.app-shell').style.height = 'auto'; document.querySelector('.app-main').style.height = 'auto'; c.style.overflow = 'visible'; }); await shot(p, 'home-mobile-dark');
  check('no sideways scroll on a phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.context().close();
  const states = [['tomorrow', dayFrom(1)], ['testday', dayFrom(0)], ['after', dayFrom(-2)]];
  for (const [name, day] of states) { await t.database.admin('update public.study_preferences set sat_date = $1 where user_id = $2', [day, t.people.ben]); p = await t.open('ben', '/today'); await p.locator('.hero').waitFor({ timeout: 30000 }); await p.waitForTimeout(1200); await shot(p, `home-${name}`, false); console.log('     ', name, '->', (await p.locator('.app-content').innerText()).slice(0, 330).replace(/\n+/g, ' | ')); await p.context().close(); }
  await t.database.admin('update public.study_preferences set sat_date = null where user_id = $1', [t.people.ben]); await t.database.rpc(t.people.ben, 'set_study_plan_status', { p_status: 'paused' });
  p = await t.open('ben', '/today'); await p.getByRole('heading', { name: 'Your plan is paused' }).waitFor(); check('paused plan', true); await p.context().close();
  p = await t.open('cam', '/today', { old: true }); await p.waitForTimeout(2500); await shot(p, 'home-unavailable', false); check('says plans are off before the database update', await p.getByText('not switched on yet').count() === 1);
} catch (error) { check('finished without stopping', false, error.message.slice(0, 700)); for (const c of t.browser.contexts()) for (const pg of c.pages()) await pg.screenshot({ path: `${out}/stopped.png` }).catch(() => {}); }
check('no page errors', !t.errors.length, [...new Set(t.errors)].join('\n').slice(0, 2500));
await t.close(); process.exit(failed.length ? 1 : 0);

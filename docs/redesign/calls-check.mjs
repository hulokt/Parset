// Calls and screen sharing between two and three browsers.  node docs/redesign/calls-check.mjs <flow|sizes|phone|desk> <outDir> [baseUrl]
import { mkdirSync } from 'node:fs';
import { checker, start } from './harness.mjs';
const [part, out, base = 'http://localhost:5199'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const { check, failed } = checker(), t = await start({ base }), shot = (p, name) => p.screenshot({ path: `${out}/${name}.png` });
const chat = async (page, name) => { await page.locator('.chat-card', { hasText: name }).first().click(); await page.locator('.chat-thread__head').waitFor(); };
const button = (page, name) => page.getByRole('button', { name, exact: true }), wide = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const playing = (page, where = '.call-screen video') => page.waitForFunction(selector => { const video = document.querySelector(selector); return video && video.videoWidth > 0 && video.currentTime > 0; }, where, { timeout: 15000 }).then(() => true, () => false);
const go = (page, path) => page.evaluate(to => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); }, path);
/** Everything the small control sits on that it should not. */
const covered = page => page.evaluate(() => { const pill = document.querySelector('.call-pill').getBoundingClientRect(); return [...document.querySelectorAll('.exam-answer-row, .exam-footer, .chat-write, .chat-thread__head, .rail, .shell-bar, .quiz-main-header')].filter(item => { const box = item.getBoundingClientRect(); return box.width && box.left < pill.right && box.right > pill.left && box.top < pill.bottom && box.bottom > pill.top; }).map(item => item.className); });
const mics = page => page.evaluate(() => window.__mics ?? 0);
const spy = context => context.addInitScript(() => { const media = navigator.mediaDevices, ask = media.getUserMedia.bind(media); media.getUserMedia = (...args) => { window.__mics = (window.__mics ?? 0) + 1; return ask(...args); }; });
try {
  const ana = await t.open('ana', '/messages'); await spy(ana.context()); await ana.reload();
  if (part === 'flow') {
    const ben = await t.open('ben', '/today'); await ben.locator('.hero').waitFor({ timeout: 60000 }); await spy(ben.context()); await ben.reload(); await ben.locator('.hero').waitFor();
    await ana.locator('.chat-home').waitFor({ timeout: 60000 }); await shot(ana, 'home'); await chat(ana, 'ben'); await shot(ana, 'chat-before'); check('no microphone before a call', await mics(ana) === 0 && await ana.locator('.call-btn').count() === 0);
    await button(ana, 'Call').click(); await ana.locator('.call-stage[data-phase="outgoing"]').waitFor(); await ana.waitForTimeout(500); await shot(ana, 'calling');
    const ring = ben.locator('.ring-card'); await ring.waitFor(); await ben.waitForTimeout(500); await shot(ben, 'ringing'); check('the ring names the caller', /@ana/.test(await ring.innerText()), await ring.innerText()); check('ringing does not open the microphone', await mics(ben) === 0);
    await button(ben, 'Decline').click(); await ana.getByText('can’t talk right now').waitFor(); check('a decline reaches the caller', await ana.locator('.call-stage').count() === 0); await shot(ana, 'declined');

    await button(ana, 'Call').click(); await ring.waitFor(); await button(ben, 'Answer').click();
    await ben.locator('.call-stage time').waitFor(); await ana.locator('.call-stage time').waitFor(); await ana.waitForTimeout(400); await shot(ben, 'connected'); check('both sides are connected in the call window', await ana.locator('.call-tile').count() === 2);
    await button(ben, 'Turn microphone off').click(); await ana.locator('.call-tile', { hasText: 'ben' }).getByLabel('Microphone off').waitFor(); check('muting shows on the other side', true); check('and stays connected', await ben.locator('.call-stage[data-phase="connected"]').count() === 1);
    await button(ben, 'Turn microphone on').click(); await ana.getByLabel('Microphone off', { exact: true }).waitFor({ state: 'detached' }); check('the microphone opened once', await mics(ben) === 1, String(await mics(ben)));
    await button(ben, 'Microphone and speaker').click(); await ben.locator('.call-devices .ps-item').nth(1).waitFor(); await ben.waitForTimeout(250); await shot(ben, 'devices'); await ben.locator('.call-devices .ps-item').nth(1).click(); await ben.waitForTimeout(700); check('another microphone keeps the call', await ben.locator('.call-stage[data-phase="connected"]').count() === 1 && await mics(ben) === 2);

    await button(ana, 'Share your screen').click(); await button(ana, 'Stop sharing').waitFor(); check('the shared screen plays for the other person', await playing(ben)); await ben.waitForTimeout(500); await shot(ben, 'watching'); await shot(ana, 'sharing');
    check('one screen at a time', await ben.locator('.call-bar [aria-disabled]').count() === 1);
    await ben.locator('.rail-link', { hasText: 'Analytics' }).click(); await ben.waitForURL(/analytics/); check('a page change shrinks the call and keeps the screen', await playing(ben, '.call-pill video')); await ben.waitForTimeout(900); await shot(ben, 'pill-page');
    await button(ben, 'Hide the shared screen').click(); await ben.locator('.call-pill video').waitFor({ state: 'detached' }); await button(ben, 'Show screen').click(); check('a hidden screen comes back', await playing(ben, '.call-pill video'));
    await ben.waitForTimeout(600); const pill = ben.locator('.call-pill'), before = await pill.boundingBox(); await ben.mouse.move(before.x + 20, before.y + before.height - 8); await ben.mouse.down(); await ben.mouse.move(before.x - 380, before.y - 300, { steps: 8 }); await ben.mouse.up(); await ben.waitForTimeout(500); const after = await pill.boundingBox(); check('it can be moved', after.x < before.x - 100, JSON.stringify([before, after])); check('and never sits on the navigation', !(await covered(ben)).length, String(await covered(ben)));
    await button(ben, 'Open the call').click(); check('it opens again', await playing(ben)); await ben.keyboard.press('Escape'); check('Escape makes it small', await ben.locator('.call-stage').count() === 0 && await pill.count() === 1);
    await go(ben, '/messages'); await chat(ben, 'ana'); await ben.locator('.call-strip').waitFor(); await ben.waitForTimeout(400); await shot(ben, 'strip'); check('one set of controls inside the chat', await pill.count() === 0 && await button(ben, 'End call').count() === 1);
    await button(ana, 'Stop sharing').click(); await ben.locator('.call-strip video').waitFor({ state: 'detached' }); check('stopping removes it', true);
    await button(ben, 'Share your screen').click(); check('the person who answered can share too', await playing(ana)); await button(ben, 'Stop sharing your screen').click();

    ana.control.drop(); await ben.waitForTimeout(600); const kept = await ben.locator('.call-strip time').count() === 1; await ben.waitForTimeout(5500); check('a dropped channel does not interrupt the call', kept && await ana.locator('.call-stage time').count() === 1 && await ben.locator('.call-strip time').count() === 1);
    await button(ben, 'End call').click(); await ana.getByText('Call ended.').waitFor(); check('ending it ends it for both', await ana.locator('.call-stage').count() === 0);
    await button(ana, 'Call').click(); await ring.waitFor(); await button(ana, 'Cancel call').click(); await ben.getByText('Missed call').waitFor(); await shot(ben, 'missed'); await button(ben, 'Call back').click();
    await ana.locator('.ring-card').waitFor(); await button(ana, 'Answer').click(); await ana.locator('.call-stage time').waitFor(); check('calling back works', true); await button(ana, 'End call').click(); await ben.getByText('Call ended.').waitFor();
  } else for (const [width, theme] of [[390, 'light'], [390, 'dark'], [768, 'light'], [1024, 'dark'], [1440, 'dark']].filter(([width]) => part === 'sizes' || (part === 'phone') === (width < 800))) {
    const phone = await t.open('ben', '/messages', { width, height: 844, touch: width < 800, theme }); await chat(phone, 'ana'); await button(phone, 'Call').click(); await phone.locator('.call-stage').waitFor(); await ana.locator('.ring-card').waitFor(); await button(ana, 'Answer').click(); await phone.locator('.call-stage time').waitFor(); await phone.waitForTimeout(400); await shot(phone, `call-${width}-${theme}`);
    if (width === 390) check('a phone is not offered sharing', await button(phone, 'Share your screen').count() === 0);
    await button(ana, 'Share your screen').click(); check(`watching at ${width}, ${theme}`, await playing(phone)); await phone.waitForTimeout(400); await shot(phone, `screen-${width}-${theme}`); check(`fits at ${width}`, await wide(phone));
    await go(phone, '/today'); await phone.locator('.call-pill').waitFor(); if (width === 390) { await shot(phone, `bar-${width}-${theme}`); await button(phone, 'Show screen').click(); } await phone.waitForTimeout(1100); await shot(phone, `pill-${width}-${theme}`); check(`pill fits at ${width} and covers nothing`, await wide(phone) && !(await covered(phone)).length, String(await covered(phone)));
    await button(ana, 'End call').click(); await phone.getByText('Call ended.').waitFor(); await phone.context().close();
  }
} catch (error) { check('finished without stopping', false, error.message.slice(0, 900)); let n = 0; for (const c of t.browser.contexts()) for (const pg of c.pages()) await shot(pg, `stopped-${n++}`).catch(() => {}); }
check('no page errors', !t.errors.length, [...new Set(t.errors)].join('\n').slice(0, 2500));
await t.close(); process.exit(failed.length ? 1 : 0);

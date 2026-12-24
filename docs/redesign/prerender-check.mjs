// The finished website, with and without JavaScript, served the way GitHub Pages does.  npm run build && node docs/redesign/prerender-check.mjs [outDir]
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { informationPages, staticPublicPaths, authPages } from '../../src/publicSite/metadata.js';
import { host } from './static-host.mjs';
const [out] = process.argv.slice(2); if (out) mkdirSync(out, { recursive: true });
const failed = [], check = (name, ok, detail = '') => { console.log(ok ? 'ok   ' : 'FAIL ', name, ok ? '' : String(detail).slice(0, 700)); if (!ok) failed.push(name); };
const site = await host('dist'), browser = await chromium.launch();
const pages = ['/', '/home/', ...staticPublicPaths.filter(path => !Object.hasOwn(authPages, path)).map(path => `${path}/`)];
const words = text => text.replace(/\s+/g, ' ').trim();
const open = async (path, options = {}, before) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options }), page = await context.newPage(), errors = [], requests = [];
  await context.route(url => !url.href.startsWith(site.url), route => route.abort());
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(message.text())) errors.push(message.text()); });
  page.on('request', request => requests.push(request.url().replace(site.url, '')));
  if (before) await page.addInitScript(before);
  await page.goto(site.url + path, { waitUntil: options.until ?? 'load' });
  return { page, errors, requests, close: () => context.close() };
};
const hydrated = page => page.waitForFunction(() => { const has = node => node && Object.keys(node).some(key => key.startsWith('__reactProps$')); return has(document.querySelector('h1')) && [...document.querySelectorAll('footer')].every(has); }, null, { timeout: 15000 });
try {
  // 1. The files themselves
  const html = readFileSync('dist/index.html', 'utf8'), body = html.slice(html.indexOf('<div id="root"')), plain = words(body.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&'));
  check('home file has one h1 and its sections', (body.match(/<h1/g) ?? []).length === 1 && (body.match(/<h2/g) ?? []).length >= 7, `${(body.match(/<h2/g) ?? []).length} h2`);
  for (const text of ['SAT preparation, on your terms.', 'Explore your SAT study tools', 'Getting started', 'From students and educators', 'Is Parset free?', 'See the pricing page', 'Ready for your next SAT?']) check(`home file says "${text}"`, plain.toLowerCase().includes(text.toLowerCase()));
  for (const link of ['/pricing', '/features', '/study-plans', '/practice-tests', '/help', '/signup', '/login']) check(`home file links to ${link}`, body.includes(`href="${link}"`) || body.includes(`href="${link}/"`));
  const parts = path => { const text = readFileSync(`dist${path}index.html`, 'utf8'); return { path, text, title: text.match(/<title>(.*?)<\/title>/)[1], canonical: text.match(/rel="canonical" href="([^"]+)"/)?.[1], h1: (text.match(/<h1/g) ?? []).length }; };
  const files = pages.map(parts);
  check('every public page has one heading, a title and its own address', files.every(file => file.h1 === 1 && file.title && file.canonical), files.filter(file => file.h1 !== 1 || !file.canonical).map(file => `${file.path} ${file.h1} ${file.canonical}`).join(', '));
  check('no two pages share a title', new Set(files.slice(1).map(file => file.title)).size === files.length - 1);
  check('nothing waits to be moved into place', files.every(file => !/<template|hidden id="S:/.test(file.text)));
  check('private pages stay empty', [...Object.keys(authPages).map(path => `${path}/`), '/app/'].every(path => readFileSync(`dist${path}index.html`, 'utf8').includes('<div id="root"></div>')));
  const map = readFileSync('dist/sitemap.xml', 'utf8'); check('every indexed page is in the sitemap', files.filter(file => !/noindex/.test(file.text)).every(file => map.includes(`<loc>${file.canonical}</loc>`)), files.filter(file => !/noindex/.test(file.text) && !map.includes(`<loc>${file.canonical}</loc>`)).map(file => file.path).join(' '));

  // 2. The same words with and without JavaScript, on a computer and on a phone
  const compare = async (path, size) => {
    const quiet = await open(path, { ...size, javaScriptEnabled: false }), live = await open(path, { ...size, reducedMotion: 'reduce' });
    await live.page.evaluate(() => { document.querySelector('h1').dataset.kept = 'yes'; }); await hydrated(live.page); await live.page.waitForTimeout(250);
    const read = page => page.locator('main').first().evaluate(node => node.textContent), [a, b] = [words(await read(quiet.page)), words(await read(live.page))];
    const hidden = await quiet.page.locator('main :is(h1, h2, h3, p, dd, li)').evaluateAll(nodes => nodes.filter(node => { if (node.closest('[aria-hidden="true"], .ps-sr, dialog, .voices__bar') || !node.textContent.trim()) return false; for (let n = node; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.opacity === '0' || s.visibility === 'hidden' || s.display === 'none') return true; } return !node.getClientRects().length; }).map(node => node.textContent.trim().slice(0, 50))).catch(error => [error.message]);
    const problems = [a !== b && 'words differ', hidden.length && `hidden without scripts: ${hidden.slice(0, 5).join(' / ')}`, live.errors.length && live.errors.join(' | '), await live.page.locator('h1').getAttribute('data-kept') !== 'yes' && 'page was drawn again', await quiet.page.evaluate?.(() => 0).catch(() => 0)].filter(Boolean);
    if (out && !size.isMobile) await quiet.page.screenshot({ path: `${out}/nojs${path.replace(/\//g, '-')}.png`, fullPage: true });
    if (out && size.isMobile && path === '/') await quiet.page.screenshot({ path: `${out}/nojs-phone.png`, fullPage: true });
    await quiet.close(); await live.close(); return problems.length ? `${path} (${size.isMobile ? 'phone' : 'computer'}): ${problems.join('; ')}` : '';
  };
  const jobs = pages.flatMap(path => [[path, {}], [path, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]), bad = [];
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) { const problem = await compare(...jobs.shift()); if (problem) bad.push(problem); } }));
  check(`all ${pages.length} public pages read the same without JavaScript, and React keeps them as they are`, !bad.length, `\n      ${bad.join('\n      ')}`);

  // 3. Addresses that belong to the app
  const land = async (path, before, ready) => { const app = await open(path, {}, before); await app.page.waitForFunction(ready, null, { timeout: 20000 }).catch(() => {}); const state = await app.page.evaluate(() => ({ at: location.pathname + location.search + location.hash, home: Boolean(document.querySelector('.home')), text: document.body.innerText.slice(0, 200), shown: getComputedStyle(document.documentElement).visibility })); await app.close(); return { ...state, errors: app.errors, requests: app.requests.filter(url => /^\/(?!branding|images)/.test(url)) }; };
  const started = () => document.querySelector('#root:not([data-page])')?.children.length > 0;
  let state = await land('/today', null, () => /login/.test(location.pathname)); check('a private page asks a visitor to sign in', /^\/login/.test(state.at) && state.shown === 'visible', JSON.stringify(state));
  state = await land('/?/calendar&x=1~and~y=2', null, () => /login/.test(location.pathname)); check('an old app link still works', /^\/login/.test(state.at), JSON.stringify(state));
  state = await land('/login/', null, () => Boolean(document.querySelector('form'))); check('sign in opens', /Welcome back/i.test(state.text) && !state.home, JSON.stringify(state));
  state = await land('/?code=abc123&state=x', null, started); check('a sign-in return reaches the app once, and never the home page', state.requests.some(url => /^\/app\/\?\/&code=abc123~and~state=x$/.test(url)) && !state.requests.some(url => /homepageEntry/.test(url)), JSON.stringify([state.at, state.requests.slice(0, 6)]));
  state = await land('/#access_token=t&type=recovery', null, started); check('a sign-in return in the # part reaches the app', !state.requests.some(url => /homepageEntry/.test(url)) && state.requests.some(url => /appEntry/.test(url)), JSON.stringify(state));
  state = await land('/', () => sessionStorage.setItem('satlog:quiz:q1:resumeRoute', '/quiz/q1'), started); check('an unfinished quiz still opens the app', state.requests.some(url => /appEntry/.test(url)) && !state.requests.some(url => /homepageEntry/.test(url)), JSON.stringify(state));
  state = await land('/app/', null, () => Boolean(document.querySelector('h1'))); check('/app/ alone is the home page', state.at === '/' && state.home, JSON.stringify(state));
  state = await land('/nothing-here', null, () => Boolean(document.querySelector('h1'))); check('an unknown address is not found', /not found|find/i.test(state.text), JSON.stringify(state));

  // 4. Using the page before and after React arrives
  const early = await open('/', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, until: 'commit' }); await early.page.locator('.home-nav__menu').click(); await early.page.locator('.home-menu[open]').waitFor({ timeout: 8000 }).then(() => check('the menu opens even when pressed at once', true), () => check('the menu opens even when pressed at once', false));
  check('early press causes no errors', !early.errors.length, early.errors.join(' | ')); await early.close();
  const home = await open('/'); await hydrated(home.page); await home.page.waitForTimeout(600);
  const pictures = home.requests.filter(url => /hero-library(?!-mobile)|wordmark/.test(url)); check('the hero photo and wordmark are fetched once', pictures.length === 2, pictures.join(' '));
  check('no stylesheet is fetched on the home page', !home.requests.some(url => /\.css/.test(url)), home.requests.filter(url => /\.css/.test(url)).join(' '));
  check('no Supabase or app code on the home page', !home.requests.some(url => /appEntry|supabase/.test(url)));
  await home.page.locator('#faq').scrollIntoViewIfNeeded(); const question = home.page.locator('#faq button').nth(1), was = await question.getAttribute('aria-expanded'); await question.click(); check('questions open and close', await question.getAttribute('aria-expanded') !== was);
  await home.page.evaluate(() => scrollTo(0, 0)); await home.page.getByRole('link', { name: 'Get started' }).first().click(); await home.page.waitForURL(/signup/); check('Get started leads to sign up', true);
  await home.page.goto(site.url, { waitUntil: 'load' }); await home.page.waitForFunction(() => navigator.serviceWorker?.ready, null, { timeout: 8000 }); await home.page.reload(); await hydrated(home.page); await home.page.waitForTimeout(400); await home.page.reload(); await hydrated(home.page);
  const kept = await home.page.evaluate(async () => (await (await caches.open('parset-files-1')).keys()).map(item => new URL(item.url).pathname)); check('only finished files are kept for later visits', kept.length > 3 && kept.every(path => /^\/assets\//.test(path)), kept.join(' '));
  check('no errors on the home page', !home.errors.length, home.errors.join(' | ')); await home.close();
  const dark = await open('/pricing/', { colorScheme: 'dark' }); check('a dark page is dark before React', await dark.page.evaluate(() => document.documentElement.dataset.theme) === 'dark'); await hydrated(dark.page); check('dark page: no errors, light logo', !dark.errors.length && await dark.page.locator('header .parset-logo').first().evaluate(node => /white/.test(getComputedStyle(node).content + node.currentSrc)), dark.errors.join(' | ')); if (out) await dark.page.screenshot({ path: `${out}/pricing-dark.png` }); await dark.close();
  const slow = await open('/', { reducedMotion: 'no-preference' }); check('the page is laid out in full once started', await slow.page.waitForFunction(() => !('firstScreen' in document.documentElement.dataset) && document.querySelector('#faq').getBoundingClientRect().height > 300, null, { timeout: 8000 }).then(() => true, () => false)); await slow.close();
} catch (error) { check('finished without stopping', false, error.stack.slice(0, 900)); }
await browser.close(); await site.close(); console.log(failed.length ? `${failed.length} failed` : 'All passed'); process.exit(failed.length ? 1 : 0);

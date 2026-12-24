import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { getPublicMeta, staticPublicPaths } from '../publicSite/metadata';
import { brand, currentBrandText } from './brand';
import { routes } from '../app/routes';

const read = path => readFileSync(path, 'utf8');

it('uses Parset in public titles, the package and the installed app', () => {
  expect(brand.name).toBe('Parset');
  expect(brand.slug).toBe('parset');
  expect(JSON.parse(read('package.json')).name).toBe(brand.slug);
  expect(brand.metadata.title).toContain(brand.name);
  for (const path of staticPublicPaths) expect(getPublicMeta(path).title).toContain(brand.name);
  const manifest = JSON.parse(read('public/manifest.json'));
  expect(manifest).toMatchObject({ name: brand.name, short_name: brand.name });
  const assets = [brand.favicon, brand.touchIcon, brand.metadata.image, ...Object.values(brand.marks),
    ...Object.values(brand.logos), ...Object.values(brand.smallLogos),
    ...manifest.icons.map(icon => icon.src)];
  for (const path of assets) expect(existsSync(join('public', path)), path).toBe(true);
});

it('keeps static production URLs in sync with the app and Edge Functions', () => {
  expect(brand.origin).toBe('https://parset.org');
  expect(JSON.parse(read('package.json')).homepage).toBe(brand.origin);
  expect(read('public/CNAME').trim()).toBe(new URL(brand.origin).hostname);
  expect(read('public/auth-callback-redirect.html')).toContain(brand.origin);
  for (const file of ['sitemap.xml', 'robots.txt', 'llms.txt', '.well-known/ard.json', '.well-known/ai-catalog.json']) {
    const urls = read(`public/${file}`).match(/https:\/\/[^\s"<>)]*/g);
    expect(urls, file).toBeTruthy();
    for (const url of urls) expect(new URL(url).origin, file).toBe(brand.origin);
  }
});

it('returns GitHub Pages sign-ins to the production callback and preserves local callbacks', () => {
  const html = read('public/auth-callback-redirect.html');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const run = origin => {
    let target;
    const location = {
      origin, hostname: new URL(origin).hostname, search: '?code=sample', hash: '#state',
      replace: url => { target = url; },
    };
    runInNewContext(script, { location });
    return target;
  };
  expect(run('https://example.github.io')).toBe('https://parset.org/auth/callback?code=sample#state');
  expect(run('http://localhost:5173')).toBe('http://localhost:5173/auth/callback?code=sample#state');
});

it('lets GitHub Pages reopen every signed-in route on refresh', () => {
  const source = read('public/404.html').match(/const appRoute = \/(.+)\/;/)[1], appRoute = new RegExp(source);
  for (const path of [routes.authCallback, routes.resetPassword, routes.selector, routes.drills, routes.messages, routes.calendar, routes.accountSection('preferences'), routes.historyById('1'), routes.quizById('1')])
    expect(appRoute.test(path), path).toBe(true);
});

it('updates old product names in generated text without changing unrelated words', () => {
  expect(currentBrandText("PESCO's study plan. Thinklytics and Thinkyltics.")).toBe("Parset's study plan. Parset and Parset.");
  expect(currentBrandText('Hello, Alex Pescovitz.')).toBe('Hello, Alex Pescovitz.');
});

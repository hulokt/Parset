// Opens pages of the demo account and saves screenshots.  node tour/probe.mjs name=path ...
import { mkdirSync } from 'node:fs';
import { APP, WORK, host, start } from './common.mjs';
import { chats, demoPlan, everyone, seedDemo } from './demo.mjs';
import { openPage } from './screen.mjs';
const site = await host(APP), base = site.url.replace('127.0.0.1', 'localhost'), at = Date.now();
const world = await start({ base, people: everyone, connected: [['maya', 'leo'], ['maya', 'nour'], ['maya', 'sam']] });
mkdirSync(`${WORK}probe`, { recursive: true });
console.log(await seedDemo(world), Date.now() - at, 'ms'); await demoPlan(world, openPage); await chats(world); console.log('plan', Date.now() - at, 'ms');
await Promise.all(process.argv.slice(2).map(async arg => { const [name, path] = arg.split('='); const page = await openPage(world, `/${path}`); await page.waitForTimeout(6000); await page.screenshot({ path: `${WORK}probe/${name}.png` }); }));
console.log([...new Set(world.errors)].slice(0, 6), Date.now() - at, 'ms'); await world.close(); await site.close();

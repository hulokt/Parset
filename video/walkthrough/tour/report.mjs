// The made-up score report the student uploads: her first real SAT, 1210. Built the way the app's own tests build theirs.
import { build } from 'esbuild';
import { SCORES } from './demo.mjs';
import { dayFrom } from '../../scripts/lib/world.mjs';
const file = new URL('../../../src/features/study/report/fixtures.js', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const { outputFiles } = await build({ entryPoints: [file], bundle: true, format: 'esm', write: false }), { makePdf, reportPage } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const first = SCORES[0], date = new Date(`${dayFrom(-first.daysAgo)}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export const pdf = { name: 'SAT score report.pdf', mimeType: 'application/pdf', buffer: Buffer.from(makePdf([reportPage({ date, total: first.reading + first.math, reading: first.reading, math: first.math, bands: first.bands })])) };

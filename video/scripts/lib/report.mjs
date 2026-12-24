// A made-up score report, built the same way the app's own tests build theirs. No student's report is used.
import { build } from 'esbuild';
const file = new URL('../../../src/features/study/report/fixtures.js', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const { outputFiles } = await build({ entryPoints: [file], bundle: true, format: 'esm', write: false }), { makePdf, reportPage } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
export const pdf = { name: 'SAT score report.pdf', mimeType: 'application/pdf', buffer: Buffer.from(makePdf([reportPage({ date: 'November 7, 2026' })])) };

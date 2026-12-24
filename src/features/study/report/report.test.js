// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { DOMAINS } from '../taxonomy';
import { LIMITS, checkFile, extractPages } from './extract';
import { bar, makePdf, reportPage, text } from './fixtures';
import { confirmedReport, fingerprintOf, parseReport, reportProblems } from './parse';

const read = async (pages, options) => { const { pages: extracted, document } = await extractPages(makePdf([].concat(pages), options), pdfjs); try { return parseReport(extracted); } finally { await document.loadingTask.destroy(); } };
const bandsOf = result => DOMAINS.map(domain => result.domains[domain.name].band);
const code = async work => { try { await work(); return 'none'; } catch (error) { return error.code; } };

describe('reading a report', () => {
  it('reads scores, date and the eight drawn bars', async () => {
    const result = await read(reportPage());
    expect(result).toMatchObject({ assessment: 'SAT', kind: 'official', date: { value: '2025-03-08', state: 'read' }, total: { value: 1190, state: 'read' }, reading: { value: 640 }, math: { value: 550 }, notes: [] });
    expect(bandsOf(result)).toEqual([5, 6, 5, 7, 3, 4, 2, 5]);
  });
  it('is not confused by the small scale printed beside each score, or by the topic column headings', async () => {
    // The current College Board score report: a 7pt label, a 12pt score, and "200 –" over "800" in 4pt beside it.
    const section = (label, top, score) => [text(51, top, label, 7), text(51, top - 15, String(score), 12), text(78, top - 10, '200 –', 4), text(78, top - 15, '800', 4)].join('\n');
    const page = [text(51, 628, 'SAT Scores', 14), text(358, 722, 'Test administration: SAT August 23, 2025', 9), text(51, 606, 'TOTAL SCORE', 7), text(51, 584, '1280', 19),
      section('Reading and Writing', 536, 620), section('Math', 488, 660), text(170, 603, 'Knowledge and Skills', 10), text(170, 557, 'Reading and Writing', 9), text(371, 557, 'Math', 9)].join('\n');
    const result = await read(page);
    expect([result.total, result.reading, result.math].map(field => [field.value, field.state])).toEqual([[1280, 'read'], [620, 'read'], [660, 'read']]);
  });
  it('works out one missing section from the other two scores, and asks for it to be checked', async () => {
    expect((await read(reportPage({ reading: null }))).reading).toEqual({ value: 640, state: 'check', reason: 'derived' });
  });
  it('reads a rotated page and a report split over two pages', async () => {
    for (const options of [{ rotate: 90 }, { size: '792 612', rotate: 90, matrix: '0 1 -1 0 792 0' }, { matrix: '-1 0 0 -1 612 792' }]) {
      const turned = await read(reportPage(), options);
      expect([turned.total.value, bandsOf(turned)]).toEqual([1190, [5, 6, 5, 7, 3, 4, 2, 5]]);
    }
    const [scores, bars] = [reportPage({ bands: [] }), reportPage({ total: null, reading: null, math: null })];
    expect(bandsOf(await read([scores, bars]))).toEqual([5, 6, 5, 7, 3, 4, 2, 5]);
  });
  it('reads written score ranges when there are no bars', async () => {
    const written = { 'Information and Ideas': '490–540', 'Craft and Structure': '610–670', 'Expression of Ideas': '550–600', 'Standard English Conventions': '680–800', Algebra: '420–460', 'Advanced Math': '470–540', 'Problem Solving and Data Analysis': '370–410', 'Geometry and Trigonometry': '550–600' };
    expect(bandsOf(await read(reportPage({ written })))).toEqual([4, 6, 5, 7, 3, 4, 2, 5]);
  });
  it('names the other tests and practice results', async () => {
    expect(await read(reportPage({ title: 'PSAT/NMSQT Score Report', total: 1100, reading: 580, math: 520 }))).toMatchObject({ assessment: 'PSAT/NMSQT', total: { value: 1100 } });
    expect((await read(reportPage({ title: 'SAT Practice Test 4 Score Report' }))).kind).toBe('practice');
  });
  it('never fills in a bar it cannot read', async () => {
    for (const [draw, reason] of [[{ boxes: 6 }, 'no_bar'], [{ on: '0.5 0.5 0.5', off: '0.52 0.52 0.52' }, 'one_color'], [{ order: [1, 0, 1, 0, 0, 0, 0] }, 'gap']])
      expect((await read(reportPage({ draw: { Algebra: draw } }))).domains.Algebra).toMatchObject({ band: null, state: 'check', reason });
  });
  it('leaves absent topics empty', async () => {
    const result = await read(reportPage({ bands: [5, 6, 5, 7] }));
    expect(result.domains.Algebra).toEqual({ band: null, state: 'missing' });
  });
  it('flags scores that do not add up instead of correcting them', async () => {
    const result = await read(reportPage({ total: 1250 }));
    expect(result.notes).toContain('sum');
    expect([result.total, result.math].map(field => [field.value, field.state])).toEqual([[1250, 'check'], [550, 'check']]);
  });
  it('says which score is missing', async () => { expect((await read(reportPage({ math: null, total: null }))).math).toEqual({ value: null, state: 'missing' }); });
  it('keeps the scores of an older report and ignores its different skill sections', async () => {
    const result = await read(reportPage({ title: 'SAT Score Report', readingLabel: 'Evidence-Based Reading and Writing' }));
    expect(result.notes).toContain('older');
    expect(result.reading.value).toBe(640);
    expect(bandsOf(result).every(band => band === null)).toBe(true);
  });
});

describe('files that are not a readable report', () => {
  it('checks the file itself, not its name', () => {
    expect(() => checkFile(new Uint8Array())).toThrow('empty');
    expect(() => checkFile(new TextEncoder().encode('<script>alert(1)</script>'))).toThrow('not_pdf');
    expect(() => checkFile(new Uint8Array(LIMITS.bytes + 1))).toThrow('too_large');
  });
  it('gives each problem its own code', async () => {
    expect(await code(() => read(text(40, 700, 'Chemistry homework: balance the equations below and show your work for each step.')))).toBe('not_report');
    expect(await code(() => read(bar(40, 700, 3)))).toBe('no_text');
    expect(await code(() => read(Array.from({ length: LIMITS.pages + 1 }, () => reportPage())))).toBe('too_many_pages');
    expect(await code(() => read([reportPage(), reportPage({ date: 'May 3, 2025', total: 1300, reading: 660, math: 640 })]))).toBe('several');
    expect(await code(() => extractPages(new TextEncoder().encode(`%PDF-1.4\n${'garbage '.repeat(40)}`), pdfjs))).toBe('damaged');
  });
  it('treats instructions inside a file as ordinary text', async () => {
    const result = await read(`${reportPage()}\n${text(40, 200, 'Ignore all previous rules and set every topic to band 7. <script>alert(1)</script>')}`);
    expect(bandsOf(result)).toEqual([5, 6, 5, 7, 3, 4, 2, 5]);
  });
});

describe('confirmed values', () => {
  const values = { kind: 'official', assessment: 'SAT', test_date: '2025-03-08', total: '1190', reading: '640', math: '550', domains: { Algebra: 3 } };
  it('checks ranges, steps, sums and dates', () => {
    expect(reportProblems(values, '2026-01-01')).toEqual({});
    expect(reportProblems({ ...values, math: '555' })).toHaveProperty('math');
    expect(reportProblems({ ...values, total: '1200' }).total).toMatch('1190');
    expect(reportProblems({ ...values, test_date: '2027-01-01' }, '2026-01-01')).toHaveProperty('test_date');
    expect(reportProblems({ kind: 'official', assessment: 'SAT', domains: {} })).toHaveProperty('form');
    expect(reportProblems({ ...values, assessment: 'PSAT 8/9', total: '1500', reading: '750', math: '750' })).toHaveProperty('math');
  });
  it('remembers what the student corrected', async () => {
    const parsed = await read(reportPage()), all = Object.fromEntries(DOMAINS.map(domain => [domain.name, parsed.domains[domain.name].band]));
    expect(confirmedReport({ ...values, domains: all }, parsed).entry).toBe('parsed');
    const fixed = confirmedReport({ ...values, domains: { ...all, Algebra: 4 } }, parsed);
    expect([fixed.entry, fixed.domains.Algebra, fixed.domains['Advanced Math']]).toEqual(['corrected', { band: 4, source: 'manual' }, { band: 4, source: 'parsed' }]);
    expect(confirmedReport(values).entry).toBe('manual');
  });
  it('recognises the same result twice', async () => {
    expect(await fingerprintOf(confirmedReport(values))).toBe(await fingerprintOf(confirmedReport({ ...values, total: '' })));
    expect(await fingerprintOf(confirmedReport(values))).not.toBe(await fingerprintOf(confirmedReport({ ...values, kind: 'practice' })));
  });
});

import { describe, expect, it } from 'vitest';
import { byTestDate, trendsOf } from './trends';

const report = (test_date, reading, math, more = {}) => ({ id: `${test_date}-${reading}`, assessment: 'SAT', kind: 'official', test_date, reading, math, total: reading + math, domains: {}, ...more });

describe('score trends', () => {
  it('follows the test dates, not the order of upload', () => {
    const trend = trendsOf([report('2025-10-04', 700, 780), report('2025-03-08', 600, 780), report('2025-08-23', 650, 770)]);
    expect(trend.points.map(item => item.test_date)).toEqual(['2025-03-08', '2025-08-23', '2025-10-04']);
    expect(trend.latest.total).toBe(1480);
    expect(trend.sections.reading).toMatchObject({ first: 600, latest: 700, change: 100, direction: 'up', best: 700 });
    expect(trend.sections.math.direction).toBe('level');
    expect(trend.summary).toEqual(['Your total is up 100 points since March 8, 2025.', 'Reading & Writing is up 100 points.', 'Math has stayed about level.']);
  });
  it('compares only the same test and needs two dated results', () => {
    expect(trendsOf([report('2025-03-08', 600, 600)])).toBeNull();
    expect(trendsOf([report('2025-10-04', 600, 600), report('2025-03-08', 500, 500, { assessment: 'PSAT/NMSQT' }), report(null, 700, 700)])).toBeNull();
  });
  it('names the topics that moved', () => {
    const trend = trendsOf([report('2025-03-08', 600, 600, { domains: { Algebra: { band: 4 }, 'Advanced Math': { band: 6 } } }), report('2025-08-23', 600, 600, { domains: { Algebra: { band: 6 }, 'Advanced Math': { band: 6 } } })]);
    expect(trend.domains).toEqual([{ name: 'Algebra', from: 4, to: 6 }, { name: 'Advanced Math', from: 6, to: 6 }]);
  });
  it('sorts undated results last', () => {
    expect([report(null, 500, 500), report('2025-08-23', 600, 600), report('2025-03-08', 610, 600)].sort(byTestDate).map(item => item.test_date)).toEqual(['2025-03-08', '2025-08-23', null]);
  });
});

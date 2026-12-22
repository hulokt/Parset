import { describe, expect, it } from 'vitest';
import { highlights, makeClock, positionBuckets, practiceMix, runningTotal, SAT_MIX, skillMovers, skillScatter, speedBuckets, studyRhythm, timeByOutcome } from './insights';

const row = (over = {}) => ({ section: 'Math', domain: 'Algebra', skill: 'Linear functions', difficulty: 'Easy', outcome: 'correct', active_seconds: 95, position: 1, activity_at: '2026-01-05T09:00:00Z', ...over });

describe('analytics insights', () => {
  it('reads the weekday and hour in the student time zone', () => {
    expect(makeClock('UTC')('2026-01-05T00:30:00Z')).toEqual({ weekday: 0, hour: 0 });
    expect(makeClock('America/New_York')('2026-01-05T00:30:00Z')).toEqual({ weekday: 6, hour: 19 });
    expect(makeClock('Not/AZone')('nonsense')).toBeNull();
  });
  it('puts answers in the right weekday and part of the day, ignoring blanks', () => {
    const rhythm = studyRhythm([row(), row({ outcome: 'incorrect' }), row({ outcome: 'unanswered' })], makeClock('UTC'));
    expect(rhythm[0].cells[0]).toMatchObject({ day: 'Monday', answered: 2, accuracy: 50 });
    expect(rhythm.slice(1).every(part => part.count === 0 && part.accuracy === null)).toBe(true);
  });
  it('measures speed against the pace of each section', () => {
    const [fast, , slower] = speedBuckets([row({ active_seconds: 40 }), row({ section: 'Reading & Writing', active_seconds: 71, outcome: 'incorrect' }), row({ active_seconds: null })]);
    expect(fast).toMatchObject({ count: 1, accuracy: 100 });
    expect(slower).toMatchObject({ count: 1, accuracy: 0 });
  });
  it('groups positions, with everything past the last group together', () => {
    const groups = positionBuckets([row({ position: 5 }), row({ position: 6, outcome: 'incorrect' }), row({ position: 40 })]);
    expect(groups.map(group => group.count)).toEqual([1, 1, 0, 0, 1]);
    expect(groups.at(-1).label).toBe('21+');
  });
  it('compares the earlier half of a skill with the later half', () => {
    const list = Array.from({ length: 10 }, (_, index) => row({ outcome: index < 5 ? 'incorrect' : 'correct', activity_at: `2026-01-${10 + index}T09:00:00Z` }));
    expect(skillMovers([...list].reverse())[0]).toMatchObject({ before: 0, after: 100, change: 100, count: 10 });
    expect(skillMovers(list.slice(0, 9))).toEqual([]);
  });
  it('leaves skills with little practice or no timing off the scatter', () => {
    expect(skillScatter([row(), row()])).toEqual([]);
    expect(skillScatter(Array.from({ length: 5 }, () => row({ active_seconds: null })))).toEqual([]);
    expect(skillScatter(Array.from({ length: 5 }, () => row()))[0]).toMatchObject({ ratio: 1, accuracy: 100 });
  });
  it('adds up answers over time and splits time by outcome', () => {
    expect(runningTotal([{ rows: [row(), row({ outcome: 'unanswered' })] }, { rows: [] }, { rows: [row()] }]).map(item => item.total)).toEqual([1, 1, 2]);
    expect(timeByOutcome([row({ active_seconds: 30 }), row({ active_seconds: 90, outcome: 'incorrect' })])[0]).toMatchObject({ right: 30, wrong: 90 });
  });
  it('compares the practice mix with the test, whose shares add up to 100', () => {
    for (const shares of Object.values(SAT_MIX)) expect(Object.values(shares).reduce((sum, value) => sum + value, 0)).toBe(100);
    expect(practiceMix([row(), row({ domain: 'Advanced Math' })], 'Math').map(item => item.share)).toEqual([50, 50, 0, 0]);
    expect(practiceMix([], 'Math')[0].share).toBeNull();
  });
  it('says nothing until there is enough practice', () => { expect(highlights(Array.from({ length: 29 }, () => row()), makeClock('UTC'))).toEqual([]); });
});

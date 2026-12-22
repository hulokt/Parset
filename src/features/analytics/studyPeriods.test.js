import { describe, expect, it } from 'vitest';
import { difficultySplit, outcomePeriods, periodStarts, describeTopics, previousRange, rangeFigures, sectionLabel, studyTime, timeByDifficulty, weakestSkills, weekStart } from './studyPerformance';

const day = value => value?.slice(0, 10);
const row = (activity_at, outcome, difficulty, active_seconds, extra = {}) => ({ activity_at, outcome, difficulty, active_seconds, section: 'Math', domain: 'Algebra', skill: 'Linear functions', ...extra });

describe('periods', () => {
  it('uses days for a short range, then weeks, fortnights and months, never more than twelve', () => {
    expect(periodStarts('2026-12-15', '2026-12-21')).toMatchObject({ unit: 'day', starts: { length: 7 } });
    expect(periodStarts('2026-11-22', '2026-12-21').unit).toBe('week');
    expect(periodStarts('2026-09-23', '2026-12-21').unit).toBe('fortnight');
    expect(periodStarts('2024-01-10', '2026-12-21')).toMatchObject({ unit: 'month', step: 3, starts: { length: 12 } });
  });
  it('starts weeks on Monday, including for a Sunday', () => {
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
  });
  it('compares with an equally long range that does not overlap', () => {
    expect(previousRange('2026-12-15', '2026-12-21')).toEqual({ from: '2026-12-08', to: '2026-12-14' });
    expect(previousRange(null, '2026-12-21')).toBeNull();
  });
  it('splits outcomes by difficulty, keeps quiet weeks, and ignores rows out of range', () => {
    const rows = [row('2026-12-01T10:00:00Z', 'correct', 'Hard', 100), row('2026-12-02T10:00:00Z', 'incorrect', null, 50), row('2026-12-20T10:00:00Z', 'unanswered', 'Easy', null), row('2026-10-01T10:00:00Z', 'correct', 'Easy', 10)];
    const periods = outcomePeriods(rows, day, '2026-12-01', '2026-12-21');
    expect(periods).toHaveLength(4);
    expect(periods[0]).toMatchObject({ total: 2, correct: { Hard: 1 }, incorrect: { Unrated: 1 }, timing: { median: 75 } });
    expect(periods[1]).toMatchObject({ total: 0, timing: null });
    expect(periods[2]).toMatchObject({ unanswered: 1 });
    expect(periods.reduce((sum, period) => sum + period.total, 0)).toBe(3);
  });
  it('handles an empty set', () => expect(difficultySplit([])).toMatchObject({ total: 0, unanswered: 0 }));
});

describe('time and weak skills', () => {
  it('formats study time in hours and minutes', () => {
    expect([0, 46, 74, 120, 1380, 27125, 7200].map(studyTime)).toEqual(['0s', '46s', '1m 14s', '2m', '23m', '7h 32m', '2h']);
    expect(studyTime(3599)).toBe('1h');
    expect(studyTime(null)).toBe('—');
  });
  it('returns averages and shares by difficulty without inventing missing levels', () => {
    const result = timeByDifficulty([row('', 'correct', 'Easy', 30), row('', 'correct', 'Hard', 90)]);
    expect(result.mean).toBe(60);
    expect(result.levels.map(level => level.mean)).toEqual([30, null, 90]);
    expect(result.levels.map(level => level.share)).toEqual([.25, 0, .75]);
    expect(timeByDifficulty([]).mean).toBeNull();
  });
  it('recommends only weak skills with enough graded answers', () => {
    const many = (skill, correct, wrong) => [...Array(correct).fill('correct'), ...Array(wrong).fill('incorrect')].map(outcome => row('', outcome, 'Easy', 1, { skill }));
    const result = weakestSkills([...many('A', 1, 4), ...many('B', 0, 2), ...many('C', 9, 1), ...many('D', 3, 3)]);
    expect(result.map(item => item.skill)).toEqual(['A', 'D']);
  });
  it('recognises both section names', () => expect(['Math', 'Reading and Writing', 'reading', undefined].map(sectionLabel)).toEqual(['Math', 'Reading & Writing', 'Reading & Writing', null]));
});

describe('range figures and session names', () => {
  const quiz = (quiz_id, date, outcomes, session_seconds) => outcomes.map(outcome => row(date, outcome, 'Easy', 10, { quiz_id, completed_at: date, session_seconds }));
  it('counts elapsed time once per full session and keeps ranges separate', () => {
    const rows = [...quiz('a', '2026-12-20T09:00:00Z', ['correct', 'incorrect'], 300), ...quiz('b', '2026-12-01T09:00:00Z', ['correct'], 60)];
    const counts = new Map([['a', 2], ['b', 1]]);
    expect(rangeFigures(rows, day, '2026-12-15', '2026-12-21', counts)).toMatchObject({ time: 300, stats: { accuracy: 50, answered: 2 }, sessions: { length: 1 } });
    expect(rangeFigures(rows, day, '', '2026-12-21', counts)).toMatchObject({ time: 360, sessions: { length: 2 } });
    expect(rangeFigures(rows.slice(1), day, '', '2026-12-21', counts).sessions.map(session => session.full)).toEqual([false, true]);
  });
  it('names a session after the narrowest shared topic', () => {
    expect(describeTopics([row('', '', '', 1)])).toEqual({ title: 'Linear functions', detail: 'Algebra' });
    expect(describeTopics([row('', '', '', 1), row('', '', '', 1, { domain: 'Geometry', skill: 'Circles' })])).toEqual({ title: 'Math', detail: 'Algebra, Geometry' });
    expect(describeTopics([])).toEqual({ title: null, detail: '' });
  });
});

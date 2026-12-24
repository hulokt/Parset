import { describe, expect, it } from 'vitest';
import { aggregateActivity, makeDayKey, practiceProgress, shiftDay, streaks, summarizeOutcomes, timingStats } from './studyPerformance';

describe('study performance definitions', () => {
  it('uses separate denominators for score, accuracy, and completion', () => {
    const rows = ['correct','unanswered','unanswered','unanswered'].map(outcome => ({ outcome }));
    expect(summarizeOutcomes(rows)).toMatchObject({ score: 25, accuracy: 100, completion: 25, incorrect: 0 });
    expect(summarizeOutcomes([{ outcome: 'unanswered' }])).toMatchObject({ score: 0, accuracy: null, completion: 0 });
    expect(summarizeOutcomes(['correct','incorrect','ungraded'].map(outcome => ({ outcome })))).toMatchObject({ score: 50, accuracy: 50, completion: 100 });
    expect(summarizeOutcomes([{ outcome: 'ungraded' }])).toMatchObject({ score: null, accuracy: null, completion: 100 });
  });

  it('keeps historical missing timing out of personal ranges', () => {
    expect(timingStats([{ active_seconds: null }])).toBeNull();
    expect(timingStats([null, 10, 30, 50, 70].map(active_seconds => ({ active_seconds }))))
      .toMatchObject({ count: 4, median: 40, lower: 25, upper: 55 });
  });

  it('attributes study activity using calendar days through DST', () => {
    const key = makeDayKey('America/New_York');
    expect(key('2026-03-08T04:30:00Z')).toBe('2026-03-07');
    expect(key('2026-03-08T05:30:00Z')).toBe('2026-03-08');
    expect(shiftDay('2026-03-08', 1)).toBe('2026-03-09');
    const days = aggregateActivity([
      { quiz_id: 'q', outcome: 'unanswered', activity_at: '2026-03-08T04:30:00Z', completed_at: '2026-03-08T13:30:00Z', active_seconds: null, session_seconds: 90 },
      { quiz_id: 'q', outcome: 'correct', activity_at: '2026-03-08T13:30:00Z', completed_at: '2026-03-08T13:30:00Z', active_seconds: 12, session_seconds: 90 },
    ], key, () => true);
    expect([...days.keys()]).toEqual(['2026-03-08']);
    expect(days.get('2026-03-08')).toMatchObject({ sessions: 1, time: 90, questions: 1 });
    expect(streaks(days, '2026-03-09')).toEqual({ current: 1, longest: 1, active: 1 });
  });

  it('counts a recovery only after a later correct answer', () => {
    const make = (source, outcome, activity_at) => ({ source, question_key: 'one', outcome, activity_at });
    expect(practiceProgress([
      make('catalog','incorrect','2026-12-13'), make('catalog','correct','2026-12-14'), make('user','incorrect','2026-12-15'),
    ])).toEqual({ unique: 2, gradedLatest: 2, correctLatest: 1, missed: 2, retried: 1, recovered: 1 });
  });
});

import { describe, expect, it, vi } from 'vitest';
vi.mock('../../lib/supabaseClient', () => ({ supabase: {} }));
const { milestones, rankOf } = await import('./rankModel');

describe('rank model', () => {
  it('starts at level 1 with nothing earned', () => {
    expect(rankOf(0)).toMatchObject({ level: 1, into: 0, toNext: 100, tier: { title: 'Rookie' }, levelsToTier: 4 });
    expect(rankOf(undefined).level).toBe(1);
  });
  it('moves up a level every 100 points and names the tier', () => {
    expect(rankOf(400)).toMatchObject({ level: 5, tier: { title: 'Beginner' } });
    expect(rankOf(999)).toMatchObject({ level: 10, into: 99, toNext: 1, tier: { title: 'Intermediate' } });
    expect(rankOf(8000)).toMatchObject({ tier: { title: 'Legend' }, nextTier: null, levelsToTier: 0 });
  });
  it('measures progress from the last goal to the next', () => {
    const [questions, quizzes] = milestones({ questions: 175, quizzes: 999 });
    expect(questions).toMatchObject({ reached: 2, goal: 250, progress: 50, done: false });
    expect(quizzes).toMatchObject({ done: true, progress: 100 });
  });
});

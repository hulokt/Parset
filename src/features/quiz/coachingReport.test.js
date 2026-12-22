import { describe, expect, it } from 'vitest';
import { parseCoachingReport } from '../../../supabase/functions/quiz-ai-analysis/reportSchema.ts';
import { buildStudentHistory, compareSkills, explanationFor } from '../../../supabase/functions/quiz-ai-analysis/studentHistory.ts';

const pattern = { skill: 'Transitions', title: 'Picking contrast', what_happened: 'The second claim follows from the first.', trap: null, technique: 'Name the relationship first.', question_numbers: [2] };
const report = { headline: 'Transitions cost the most points.', letter: 'Hey Maya, you missed two.\n\nBoth were transitions.', patterns: [pattern], plan: [{ skill: 'Transitions', difficulty: 'Medium', question_count: 10, goal: 'Eight of ten.' }], limitations: null };
const parse = (changes = {}) => parseCoachingReport(JSON.stringify({ ...report, ...changes }), new Set([1, 2, 3]), new Set(['Transitions', 'Boundaries']));

describe('parseCoachingReport', () => {
  it('keeps the report when one reference is wrong', () => {
    const result = parse({ patterns: [{ ...pattern, question_numbers: [2, 99] }, { ...pattern, question_numbers: [99] }] });
    expect(result.letter).toBe('Hey Maya, you missed two.\n\nBoth were transitions.');
    expect(result.patterns).toHaveLength(1);
    expect(result.patterns[0].question_numbers).toEqual([2]);
  });
  it('drops practice for a skill that is not in the quiz and keeps the rest', () => {
    expect(parse({ plan: [{ ...report.plan[0], skill: 'Circles' }, { ...report.plan[0], skill: 'boundaries', question_count: 90 }] }).plan).toEqual([{ ...report.plan[0], skill: 'Boundaries', question_count: 20 }]);
  });
  it('drops entries with links or markup but allows inequalities', () => {
    expect(parse({ patterns: [{ ...pattern, technique: 'See https://example.com' }] }).patterns).toEqual([]);
    expect(parse({ limitations: '<b>Slow</b>' }).limitations).toBeNull();
    expect(parse({ limitations: 'When x < 4 and y > 2 you took longer.' }).limitations).toContain('x < 4');
  });
  it('accepts a long letter', () => expect(parse({ letter: 'word '.repeat(700) }).letter.length).toBeGreaterThan(3000));
  it('fails only without a usable letter', () => {
    expect(parse({ letter: ' ' })).toBeNull();
    expect(parseCoachingReport('not json', new Set(), new Set())).toBeNull();
    expect(parse({ patterns: 'none', plan: undefined })).toMatchObject({ patterns: [], plan: [] });
  });
});

const quiz = (n, outcomes, skill = 'Transitions') => outcomes.map(outcome => ({ quiz_id: `q${n}`, completed_at: `2026-11-${String(n).padStart(2, '0')}T10:00:00Z`, skill, difficulty: 'Medium', outcome, active_seconds: 60 }));
const C = 'correct', X = 'incorrect';

describe('student history', () => {
  it('is null without earlier quizzes', () => expect(buildStudentHistory([], ['Transitions'])).toBeNull());
  it('reports change between older and recent sessions', () => {
    const rows = [quiz(1, [X, X, X, X]), ...[2, 3, 4, 5, 6].map(n => quiz(n, [C, C]))].flat();
    const history = buildStudentHistory(rows, ['Transitions', 'Boundaries']);
    expect(history.skills).toEqual([{ skill: 'Transitions', attempts: 14, accuracy_percent: 71, recent_accuracy_percent: 100, change_points: 100 }]);
    expect(history.usual_seconds).toEqual({ Medium: 60 });
  });
  it('lists a skill as a repeated miss only across three quizzes', () => {
    const rows = [quiz(1, [X]), quiz(2, [X]), quiz(3, [X, C]), quiz(3, [X, X, X], 'Boundaries')].flat();
    expect(buildStudentHistory(rows, []).repeated_misses).toEqual([{ skill: 'Transitions', missed_questions: 3, quizzes: 3 }]);
  });
  it('follows up on the skills of an earlier report', () => {
    const rows = [quiz(1, [X, X]), quiz(2, [C, C, C])].flat();
    const history = buildStudentHistory(rows, [], { completed_at: '2026-11-01T10:00:00Z', report: { next_practice: { skills: ['Transitions'] } } });
    expect(history.earlier_priorities).toEqual([{ skill: 'Transitions', accuracy_then_percent: 0, accuracy_since_percent: 100, attempts_since: 3 }]);
  });
  it('compares only skills with enough answers on both sides', () => {
    const history = buildStudentHistory([quiz(1, [C, C, X, X]), quiz(1, [C], 'Boundaries')].flat(), ['Transitions', 'Boundaries']);
    const now = [{ skill: 'Transitions', outcome: C }, { skill: 'Transitions', outcome: C }, { skill: 'Boundaries', outcome: X }];
    expect(compareSkills(history, now)).toEqual([{ skill: 'Transitions', before_accuracy: 50, quiz_accuracy: 100, before_attempts: 4, quiz_attempts: 2 }]);
  });
  it('includes the part of the explanation about the chosen answer', () => {
    const text = `Choice B is the best answer. ${'x'.repeat(600)} Choice C is incorrect. It reverses the claim.`;
    expect(explanationFor(text, 'C')).toContain('It reverses the claim.');
    expect(explanationFor('Short.', 'C')).toBe('Short.');
  });
});

import { describe, it, expect } from 'vitest';
import { parseAnswerChoicesPaste } from '../../lib/parseAnswerChoicesPaste';

describe('parseAnswerChoicesPaste', () => {
  it('returns null for non-matching or single-line paste', () => {
    expect(parseAnswerChoicesPaste('just some text')).toBeNull();
    expect(parseAnswerChoicesPaste('A. only one')).toBeNull();
    expect(parseAnswerChoicesPaste('')).toBeNull();
  });

  it('parses A. B. style with quotes and long lines', () => {
    const raw = `A. "You have not known what you are, you have slumber'd upon yourself / all your life, / Your eyelids have been the same as closed most of the time."
B. "These immense meadows, these interminable rivers, you are immense / and interminable as they."
C. "I should have made my way straight to you long ago, / I should have blabb'd nothing but you, I should have chanted nothing / but you."
D. "I will leave all and come and make the hymns of you, / None has understood you, but I understand you."`;
    const r = parseAnswerChoicesPaste(raw);
    expect(r).not.toBeNull();
    expect(r!.A.startsWith('"You have not known')).toBe(true);
    expect(r!.B.includes('immense meadows')).toBe(true);
    expect(r!.C.includes('blabb')).toBe(true);
    expect(r!.D.includes('hymns of you')).toBe(true);
  });

  it('parses optional period and space variants', () => {
    const raw = `A 33 meters tall.
B 47 meters tall.
C 40 meters tall.
D 60 meters tall.`;
    const r = parseAnswerChoicesPaste(raw);
    expect(r).toEqual({
      A: '33 meters tall.',
      B: '47 meters tall.',
      C: '40 meters tall.',
      D: '60 meters tall.',
    });
  });

  it('parses A) and mixed casing', () => {
    const raw = `a) first
B) second`;
    const r = parseAnswerChoicesPaste(raw);
    expect(r).toEqual({ A: 'first', B: 'second' });
  });
});

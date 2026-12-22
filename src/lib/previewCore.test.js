import { describe, expect, it } from 'vitest';
import { cleanPreviewText, computePreviewText, decodeHtmlEntities, humanizeMathAlttext } from './previewCore';

describe('decodeHtmlEntities', () => {
  it('decodes named, decimal and hex entities and keeps their case', () => {
    expect(decodeHtmlEntities('&Aacute;lvarez, Neul&auml;nder, &#8804; &#x1F600; &rsquo;')).toBe('Álvarez, Neuländer, ≤ 😀 ’');
    expect(decodeHtmlEntities('&aacute;&Aacute; &pi;&Pi; &Prime;&prime;')).toBe('áÁ πΠ ″′');
  });
  it('leaves unknown entities alone', () => expect(decodeHtmlEntities('A&T; &#0;')).toBe('A&T; &#0;'));
});

describe('humanizeMathAlttext', () => {
  it.each([
    ['8 x plus 2 equals 0', '8x + 2 = 0'],
    ['g left parenthesis x right parenthesis equals 3', 'g(x) = 3'],
    ['StartFraction x Over 2 EndFraction equals 5', 'x/2 = 5'],
    ['StartFraction x plus 1 Over 2 EndFraction', '(x + 1)/2'],
    ['left parenthesis 1 comma negative 3 right parenthesis', '(1, −3)'],
    ['x squared plus StartRoot 5 EndRoot', 'x² + √(5)'],
    ['dollar sign 36', '$36'],
    ['x less than or equals 4', 'x ≤ 4'],
  ])('%s', (alt, text) => expect(humanizeMathAlttext(alt)).toBe(text));
});

describe('computePreviewText', () => {
  it('starts at the beginning of the passage', () => {
    expect(computePreviewText('<p>Objects move in regular ways. These are called kinematic variables.</p>', '<p>Which choice?</p>', 'Reading and Writing')).toBe('Objects move in regular ways. These are called kinematic variables.');
  });
  it('drops the spoken word for a blank', () => {
    expect(computePreviewText('<p>She was <span aria-hidden="true">______</span><span class="sr-only">blank</span> by it.</p>', '', 'Reading and Writing')).toBe('She was ______ by it.');
    expect(cleanPreviewText('She was ______ blank by Neul&auml;nder.')).toBe('She was ______ by Neuländer.');
  });
  it('keeps maths and leaves figures out', () => {
    expect(computePreviewText('', '<figure><svg><text>7</text></svg></figure><p>What is <math alttext="x"><mi>x</mi></math> when <math alttext="y equals 2"><mi>y</mi></math>?</p>', 'Math')).toBe('What is x when y = 2?');
  });
  it('skips the sentence every notes question starts with', () => {
    expect(computePreviewText('<p>While researching a topic, a student has taken the following notes:</p><ul><li>Moss grows slowly.</li></ul>', '', 'Reading and Writing')).toBe('Moss grows slowly.');
  });
  it('shortens at a word', () => {
    const text = computePreviewText('word '.repeat(60), '', 'Reading and Writing');
    expect(text.length).toBeLessThanOrEqual(161);
    expect(text).toMatch(/word…$/);
  });
  it('keeps inequalities in stored previews', () => expect(cleanPreviewText('If x < 4 and y &gt; 2')).toBe('If x < 4 and y > 2'));
});

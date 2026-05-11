import { describe, it, expect } from 'vitest';
import { reflowPreservingParagraphBreaks } from '../../lib/reflowSoftWrappedText';

describe('reflowPreservingParagraphBreaks', () => {
  it('joins soft-wrapped lines inside a paragraph', () => {
    const raw = `First sentence starts
and continues here.
Second sentence.`;
    expect(reflowPreservingParagraphBreaks(raw)).toBe(
      'First sentence starts and continues here. Second sentence.'
    );
  });

  it('keeps blank-line paragraph breaks', () => {
    const raw = `Paragraph one line a
line b.

Paragraph two.`;
    expect(reflowPreservingParagraphBreaks(raw)).toBe('Paragraph one line a line b.\n\nParagraph two.');
  });
});

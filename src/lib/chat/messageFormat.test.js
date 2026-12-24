import { describe, expect, it } from 'vitest';
import { dayLabel, isEmojiOnly, linkParts, parseQuote, previewText, quotePrefix } from './messageFormat';

describe('message format', () => {
  it('round-trips a reply, and quotes only the reply when answering one', () => {
    const first = `${quotePrefix('Maya: Chen', { body: 'Line one\nline two' })}Sure`;
    expect(parseQuote(first)).toEqual({ name: 'Maya  Chen', quote: 'Line one line two', text: 'Sure' });
    expect(parseQuote(quotePrefix('Me', { body: first }) + 'ok').quote).toBe('Sure');
    expect(parseQuote('> not a reply').name).toBeNull();
  });
  it('previews replies, attachments and deleted messages', () => {
    expect(previewText({ body: '> Maya: hi\n\nhello  there' })).toBe('hello there');
    expect(previewText({ body: '' })).toBe('Attachment');
    expect(previewText({ body: 'x', deleted_at: 'now' })).toBe('Message deleted');
  });
  it('links only http addresses and leaves punctuation outside', () => {
    expect(linkParts('See https://a.org/b. ok')).toEqual(['See ', { href: 'https://a.org/b' }, '. ok']);
    expect(linkParts('javascript:alert(1)')).toEqual(['javascript:alert(1)']);
  });
  it('recognises emoji-only messages', () => {
    expect(isEmojiOnly('🔥🔥')).toBe(true);
    expect(isEmojiOnly('12')).toBe(false);
    expect(isEmojiOnly('ok 🔥')).toBe(false);
  });
  it('names recent days', () => {
    const now = new Date(2026, 2, 10, 9);
    expect(dayLabel(new Date(2026, 2, 10, 1), now)).toBe('Today');
    expect(dayLabel(new Date(2026, 2, 9, 23), now)).toBe('Yesterday');
  });
});

// How message text is stored and shown: quotes, links, previews and unsent drafts.

export const MESSAGE_MAX = 2000;

// Unsent text survives switching conversations, minimising and page changes. Memory only.
export const drafts = new Map();
export const draftKey = (userId, conversationId) => `${userId}:${conversationId}`;

const QUOTE = /^> ([^\n]{1,80}?): ([^\n]*)\n\n([\s\S]*)$/;

/** Replies carry their quote as the first line, so older clients still read them as text. */
export function parseQuote(body) {
  const match = QUOTE.exec(body || '');
  return match ? { name: match[1], quote: match[2], text: match[3] } : { name: null, quote: null, text: body || '' };
}

const shorten = (text, max) => text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

export function quotePrefix(name, message) {
  const { text } = parseQuote(message.body);
  const label = String(name || 'Someone').replace(/[:\n]/g, ' ').trim().slice(0, 80) || 'Someone';
  return `> ${label}: ${shorten(text.replace(/\s+/g, ' ').trim(), 120) || 'Attachment'}\n\n`;
}

export function previewText(message) {
  if (!message) return '';
  if (message.deleted_at) return 'Message deleted';
  return parseQuote(message.body).text.replace(/\s+/g, ' ').trim() || 'Attachment';
}

/** Splits text into plain strings and { href } parts. Only http and https become links. */
export function linkParts(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
    const href = match[0].replace(/[).,!?;:'\]]+$/, '');
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push({ href });
    last = match.index + href.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export const isEmojiOnly = text => /^(?:[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\s]){1,14}$/u.test(text) && /\p{Extended_Pictographic}/u.test(text);

export function dayLabel(date, now = new Date()) {
  const start = value => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((start(now) - start(date)) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return date.toLocaleDateString(undefined, { weekday: 'long' });
  return date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
}

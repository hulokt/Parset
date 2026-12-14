/**
 * Join soft line wraps (single newlines) into spaces while keeping real paragraph breaks.
 * Export copy often uses one newline per wrapped line inside a paragraph; blank-line
 * runs mark actual paragraph boundaries.
 *
 * @param {string} text
 * @returns {string}
 */
export function reflowPreservingParagraphBreaks(text) {
  if (text == null || typeof text !== 'string') return '';
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  return normalized
    .split(/\n\s*\n+/)
    .map((block) =>
      block
        .split(/\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((b) => b.length > 0)
    .join('\n\n');
}

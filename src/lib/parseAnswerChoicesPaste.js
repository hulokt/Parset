/**
 * Parse multiline clipboard text with A–D line prefixes into per-choice answer text.
 * Supports "A. …", "A) …", "A: …", and "A …" (letter + whitespace + rest).
 * Returns null if fewer than two lines match, so normal single-line pastes are unchanged.
 *
 * @param {string} raw
 * @returns {Record<'A'|'B'|'C'|'D', string> | null}
 */
export function parseAnswerChoicesPaste(raw) {
  if (raw == null || typeof raw !== 'string') return null;
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return null;

  const updates = {};
  let matchCount = 0;
  const re = /^\s*([A-Da-d])(?:[\.\)\:]\s*|\s+)([\s\S]*)$/;

  for (const line of lines) {
    const m = line.match(re);
    if (!m) continue;
    const letter = m[1].toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(letter)) continue;
    updates[letter] = (m[2] ?? '').trim();
    matchCount++;
  }

  if (matchCount < 2) return null;
  return updates;
}

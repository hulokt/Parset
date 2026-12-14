// Need at least two labeled lines — single-line paste should stay in the plain answer field.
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

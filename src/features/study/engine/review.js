// Spaced review, worked out from the attempts themselves so it can never drift from the student's history.
import { daysBetween, shiftDay } from '../../analytics/studyPerformance';
import { CONFIG } from './config';

/** Every question that was missed, when to try it again, and whether it has been remembered long enough to stop. */
export function reviewItems(attempts) {
  const items = new Map();
  for (const attempt of attempts) {
    if (attempt.outcome !== 'correct' && attempt.outcome !== 'incorrect') continue;
    const item = items.get(attempt.key);
    if (attempt.outcome === 'incorrect') items.set(attempt.key, { key: attempt.key, skill: attempt.skill, domain: attempt.domain, step: 0, misses: (item?.misses ?? 0) + 1, last: attempt.day });
    // A right answer on the same day only shows the explanation was read, and a shared one shows even less.
    else if (item && attempt.evidence !== 'assisted' && daysBetween(item.last, attempt.day) >= 1) items.set(attempt.key, { ...item, step: item.step + 1, last: attempt.day });
  }
  return [...items.values()].map(item => {
    const gap = CONFIG.review.intervals[item.step];
    return gap ? { ...item, state: item.step ? 'returning' : 'missed', due: shiftDay(item.last, gap) } : { ...item, state: 'retained', due: null };
  }).sort((a, b) => String(a.due).localeCompare(String(b.due)) || b.misses - a.misses || a.key.localeCompare(b.key));
}

export const dueOn = (items, day) => items.filter(item => item.due && item.due <= day);

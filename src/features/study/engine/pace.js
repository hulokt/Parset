// Three fixed weekly schedules to choose from. A starting point, never a promise.
import { daysBetween } from '../../analytics/studyPerformance';

/* About 20 hours for each 100 points. Only used to say when a goal is large for the time left. An engineering default, not a prediction. */
const HOURS_PER_POINT = .2;

/** Monday first. */
export const PACES = [
  { value: 'light', label: 'Light', day_minutes: [30, 30, 0, 30, 0, 30, 0] },
  { value: 'steady', label: 'Steady', day_minutes: [60, 60, 60, 60, 60, 0, 0] },
  { value: 'strong', label: 'Intensive', day_minutes: [120, 120, 120, 120, 120, 120, 0] },
].map(pace => { const study = pace.day_minutes.filter(Boolean); return { ...pace, usual: study[0], days: study.length, week: study.reduce((sum, minutes) => sum + minutes, 0) }; });

export function suggestPaces({ today, satDate, goal, current }) {
  const weeks = Math.max(1, (satDate ? daysBetween(today, satDate) : 84) / 7);
  const gap = goal && current ? Math.max(0, goal - current) : null;
  return { gap, weeks: Math.round(weeks), tight: (gap ?? 0) * HOURS_PER_POINT > PACES[2].week / 60 * weeks, options: PACES.map(pace => ({ ...pace, hours: Math.round(pace.week * weeks / 60) })) };
}

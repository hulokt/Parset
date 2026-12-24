// Three weekly schedules to choose from, sized by the points wanted and the time left. A starting point, never a promise.
import { daysBetween } from '../../analytics/studyPerformance';

/* About 20 hours for each 100 points, kept inside sensible limits. An engineering default, not a prediction. */
const HOURS_PER_POINT = .2, UNKNOWN_HOURS = 40, HOURS = [12, 110], WEEKLY = [150, 600], LIMITS = [90, 780];
const between = (value, [low, high]) => Math.min(high, Math.max(low, value));
const five = value => Math.round(value / 5) * 5;

/** Spreads a week's minutes over study days, with the longest day on Saturday. Monday first. */
export function spread(minutes, days) {
  const shapes = { 3: [0, 1, 0, 1, 0, 1.4, 0], 4: [1, 0, 1, 0, 1, 1.4, 0], 5: [1, 1, 1, 1, 0, 1.4, 0], 6: [1, 1, 1, 1, 1, 1.4, 0] }, shape = shapes[days], total = shape.reduce((sum, value) => sum + value, 0);
  return shape.map(value => value ? between(five(minutes * value / total), [15, 150]) : 0);
}

export function suggestPaces({ today, satDate, goal, current }) {
  const left = satDate ? daysBetween(today, satDate) : 84, weeks = Math.max(1, left / 7);
  const gap = goal && current ? Math.max(0, goal - current) : null;
  const wanted = (gap == null ? UNKNOWN_HOURS : between(gap * HOURS_PER_POINT, HOURS)) * 60 / weeks, base = between(wanted, WEEKLY);
  const option = (value, label, share, days) => {
    const day_minutes = spread(between(base * share, LIMITS), days), week = day_minutes.reduce((sum, minutes) => sum + minutes, 0);
    return { value, label, day_minutes, week, days, usual: day_minutes[day_minutes.findIndex(Boolean)], long: day_minutes[5], hours: Math.round(week * weeks / 60) };
  };
  const days = base < 330 ? 5 : 6;
  return { gap, weeks: Math.round(weeks), tight: wanted > WEEKLY[1], options: [option('light', 'Light', .65, Math.max(3, days - 1)), option('steady', 'Steady', 1, days), option('strong', 'Intensive', 1.45, Math.min(6, days + 1))] };
}

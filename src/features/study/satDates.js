// The SAT dates a student can choose. Read from College Board's own page on December 22, 2026:
// https://satsuite.collegeboard.org/sat/dates-deadlines
import { daysBetween } from '../analytics/studyPerformance';

export const DATES_URL = 'https://satsuite.collegeboard.org/sat/dates-deadlines';
/** `register` and `late` are the regular and late registration deadlines. "Anticipated" dates can still change. */
export const SAT_DATES = [
  { date: '2027-03-06', register: '2027-02-19', late: '2027-02-23' },
  { date: '2027-05-01', register: '2027-04-16', late: '2027-04-20' },
  { date: '2027-06-05', register: '2027-05-21', late: '2027-05-25' },
  ...['2027-08-28', '2027-09-18', '2027-10-09', '2027-11-06', '2027-12-04', '2028-03-04', '2028-05-06', '2028-06-03'].map(date => ({ date, anticipated: true })),
];
/** Schools give the SAT on a weekday of their own choosing inside these windows. */
export const SCHOOL_WINDOWS = [{ from: '2027-03-01', to: '2027-04-30' }];

export const upcomingDates = today => SAT_DATES.filter(item => item.date > today).map(item => ({ ...item, days: daysBetween(today, item.date), closed: Boolean(item.late && item.late < today) }));
export const schoolWindow = today => SCHOOL_WINDOWS.find(item => item.to > today) ?? null;
export const isSchoolDay = date => { const day = new Date(`${date}T12:00:00Z`).getUTCDay(); return day > 0 && day < 6 && SCHOOL_WINDOWS.some(item => date >= item.from && date <= item.to); };
export const isSatDate = date => SAT_DATES.some(item => item.date === date) || isSchoolDay(date);

/** The first date that leaves about ten weeks to study and can still be booked. */
export const suggestedDate = today => { const open = upcomingDates(today).filter(item => !item.closed); return (open.find(item => item.days >= 63) ?? open.at(-1))?.date ?? null; };

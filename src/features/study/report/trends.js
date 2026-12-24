// How saved results moved over time. Order always comes from the date of the test, never from when it was added.
import { DOMAINS, MATH, READING } from '../taxonomy';

/** A section score moves about this much between two sittings on its own, so smaller changes are called level. */
export const NOISE = { total: 30, reading: 20, math: 20 };

export const byTestDate = (a, b) => (a.test_date ?? '9999').localeCompare(b.test_date ?? '9999') || String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''));
const dayName = day => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function sectionOf(points, field) {
  const values = points.map(item => item[field]).filter(value => value != null);
  if (values.length < 2) return null;
  const first = values[0], latest = values.at(-1), change = latest - first;
  return { first, latest, change, best: Math.max(...values), direction: Math.abs(change) <= NOISE[field] ? 'level' : change > 0 ? 'up' : 'down' };
}

const sentence = (name, section, since = '') => section.direction === 'level' ? `${name} has stayed about level${since}.` : `${name} is ${section.direction} ${Math.abs(section.change)} points${since}.`;

/** @returns null until the newest test has at least two dated results. */
export function trendsOf(reports) {
  const dated = reports.filter(item => item.test_date && (item.total != null || item.reading != null || item.math != null)).sort(byTestDate);
  const points = dated.filter(item => item.assessment === dated.at(-1)?.assessment);
  if (points.length < 2) return null;
  const sections = { total: sectionOf(points, 'total'), reading: sectionOf(points, 'reading'), math: sectionOf(points, 'math') };
  const domains = DOMAINS.flatMap(({ name }) => {
    const bands = points.map(item => Number(item.domains?.[name]?.band)).filter(Boolean);
    return bands.length > 1 ? [{ name, from: bands[0], to: bands.at(-1) }] : [];
  });
  const summary = [
    sections.total && sentence('Your total', sections.total, ` since ${dayName(points[0].test_date)}`),
    sections.reading && sentence(READING, sections.reading),
    sections.math && sentence(MATH, sections.math),
  ].filter(Boolean);
  return { assessment: points[0].assessment, points, latest: points.at(-1), sections, domains, summary };
}

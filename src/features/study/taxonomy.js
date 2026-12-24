// The eight SAT content domains and the skills in the Question Bank, in one place for reports, plans and rooms.
import { MATH_QUESTION_TYPES_BY_DOMAIN, READING_WRITING_QUESTION_TYPES_BY_DOMAIN } from '../../lib/constants/satDomains';

export const READING = 'Reading & Writing';
export const MATH = 'Math';

/* Share of each section and usual question counts, from College Board's digital SAT specifications.
   These weigh recommendations only. They never describe a particular test or a student's result. */
export const TAXONOMY_VERSION = 1;
export const DOMAINS = [
  { name: 'Information and Ideas', section: READING, weight: .26, usual: [12, 14] },
  { name: 'Craft and Structure', section: READING, weight: .28, usual: [13, 15] },
  { name: 'Expression of Ideas', section: READING, weight: .20, usual: [8, 12] },
  { name: 'Standard English Conventions', section: READING, weight: .26, usual: [11, 15] },
  { name: 'Algebra', section: MATH, weight: .35, usual: [13, 15] },
  { name: 'Advanced Math', section: MATH, weight: .35, usual: [13, 15] },
  { name: 'Problem Solving and Data Analysis', section: MATH, weight: .15, usual: [5, 7] },
  { name: 'Geometry and Trigonometry', section: MATH, weight: .15, usual: [5, 7] },
].map(domain => ({ ...domain, skills: (domain.section === MATH ? MATH_QUESTION_TYPES_BY_DOMAIN : READING_WRITING_QUESTION_TYPES_BY_DOMAIN)[domain.name] }));

const fold = text => String(text ?? '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
const domainByName = new Map(DOMAINS.map(domain => [fold(domain.name), domain]));
const skillByName = new Map(DOMAINS.flatMap(domain => domain.skills.map(skill => [fold(skill), { skill, domain }])));

export const findDomain = name => domainByName.get(fold(name)) ?? null;
export const findSkill = name => skillByName.get(fold(name)) ?? null;
/** The one spelling of a skill. Unknown names are kept, trimmed, and never guessed at. */
export const cleanSkill = name => findSkill(name)?.skill ?? String(name ?? '').trim();

/* Skills Insight bands for the SAT, 2026 edition. A band is a position on the score scale, not a percentage. */
const READING_BANDS = ['below 370', '370–410', '420–480', '490–540', '550–600', '610–670', '680–800'];
const MATH_BANDS = ['below 370', '370–410', '420–460', '470–540', '550–600', '610–670', '680–800'];
export const bandsFor = section => section === MATH ? MATH_BANDS : READING_BANDS;
export const bandRange = (domainName, band) => { const domain = findDomain(domainName); return domain ? bandsFor(domain.section)[band - 1] ?? null : null; };
/** The band whose range matches this text, or null when it is not exactly one of the published ranges. */
export function bandFromRange(section, text) {
  const wanted = String(text).replace(/[‐-―-]/g, '–').replace(/\s/g, '').toLowerCase();
  if (/^(200–3[56]0|<370|below370)$/.test(wanted)) return 1;
  const index = bandsFor(section).findIndex(range => range.replace(/\s/g, '') === wanted);
  return index < 0 ? null : index + 1;
}

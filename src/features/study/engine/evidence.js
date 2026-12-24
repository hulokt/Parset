// Turns raw attempts and a confirmed report into a learning profile. Pure: the same input always gives the same profile.
import { daysBetween } from '../../analytics/studyPerformance';
import { DOMAINS, MATH, READING, bandRange, findDomain, findSkill } from '../taxonomy';
import { CONFIG } from './config';

const decay = (days, halfLife) => Math.pow(.5, Math.max(0, days) / halfLife);
const graded = outcome => outcome === 'correct' || outcome === 'incorrect';
const tally = () => ({ graded: 0, correct: 0, recentGraded: 0, recentCorrect: 0, effective: 0, right: 0, wrong: 0, repeats: 0, assisted: 0, unanswered: 0, ungraded: 0, last: null, levels: {} });

/** Attempts in time order, each marked by what it can tell us about the student working alone. */
export function classifyAttempts(rows, { dayKey, resolveKey = key => key }) {
  const seen = new Set();
  return rows.filter(row => row.question_key).map(row => ({
    key: `${row.source === 'user' ? 'user' : 'catalog'}:${resolveKey(row.question_key)}`,
    skill: findSkill(row.skill)?.skill ?? null, domain: findSkill(row.skill)?.domain.name ?? findDomain(row.domain)?.name ?? null,
    difficulty: row.difficulty, outcome: row.outcome, at: String(row.activity_at ?? ''), day: dayKey(row.activity_at), session: row.legacy_id ?? row.quiz_id, type: row.session_type, seconds: row.active_seconds,
  })).filter(row => row.day)
    .sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key))
    .map(row => {
      const first = !seen.has(row.key);
      seen.add(row.key);
      const evidence = row.outcome === 'unanswered' ? 'unanswered' : !graded(row.outcome) ? 'ungraded'
        : row.type === 'room_together' ? 'assisted' : first ? 'independent' : 'repeat';
      return { ...row, evidence };
    });
}

function add(into, attempt, today) {
  const { evidence: rules } = CONFIG;
  if (attempt.evidence !== 'independent') { into[{ repeat: 'repeats', assisted: 'assisted', unanswered: 'unanswered', ungraded: 'ungraded' }[attempt.evidence]]++; return; }
  const age = daysBetween(attempt.day, today), weight = decay(age, rules.halfLifeDays), right = attempt.outcome === 'correct';
  into.graded++; into.correct += right ? 1 : 0; into.effective += weight;
  if (age <= rules.recentDays) { into.recentGraded++; into.recentCorrect += right ? 1 : 0; }
  into[right ? 'right' : 'wrong'] += weight * ((right ? rules.correct : rules.incorrect)[attempt.difficulty] ?? 1);
  const level = into.levels[attempt.difficulty] ??= { graded: 0, correct: 0 };
  level.graded++; level.correct += right ? 1 : 0;
  if (!into.last || attempt.day > into.last) into.last = attempt.day;
}

function judge(item) {
  const { evidence: rules } = CONFIG, known = rules.known;
  const estimate = (rules.prior + item.right) / (2 * rules.prior + item.right + item.wrong);
  const status = !item.graded ? 'unknown' : item.effective < known ? 'early' : estimate < rules.weakBelow ? 'weak' : estimate < rules.strongFrom ? 'developing' : 'strong';
  const confidence = !item.graded ? 'none' : item.effective < known ? 'low' : item.effective < rules.solid ? 'medium' : 'high';
  return { ...item, estimate: item.graded ? estimate : null, status, confidence };
}

/* The report can say where to look first. It never becomes a percentage or a statement about one skill. */
function reportSignal(domain, report, today) {
  if (!report || !['SAT', 'PSAT/NMSQT', 'PSAT 10', 'PSAT 8/9'].includes(report.assessment ?? 'SAT')) return null;
  const { report: rules } = CONFIG;
  const fresh = report.test_date ? decay(daysBetween(report.test_date, today), rules.halfLifeDays) : rules.undated;
  const band = Number(report.domains?.[domain.name]?.band) || null;
  if (band) return { band, range: report.assessment === 'SAT' ? bandRange(domain.name, band) : null, need: (7 - band) / 6 * fresh * rules.influence, fresh, basis: 'band' };
  const score = domain.section === MATH ? report.math : report.reading;
  if (!score) return null;
  const top = { SAT: 800, 'PSAT/NMSQT': 760, 'PSAT 10': 760, 'PSAT 8/9': 720 }[report.assessment ?? 'SAT'];
  return { band: null, range: null, need: Math.max(0, top - score) / 600 * fresh * rules.influence * rules.sectionOnly, fresh, basis: 'section', score };
}

export function buildProfile({ rows = [], report = null, today, dayKey, resolveKey }) {
  const attempts = classifyAttempts(rows, { dayKey, resolveKey }).filter(attempt => attempt.day <= today);
  const skillTally = new Map(DOMAINS.flatMap(domain => domain.skills.map(skill => [skill, tally()])));
  const domainTally = new Map(DOMAINS.map(domain => [domain.name, tally()]));
  let unmapped = 0;
  for (const attempt of attempts) {
    if (!attempt.domain) { unmapped++; continue; }
    add(domainTally.get(attempt.domain), attempt, today);
    if (attempt.skill) add(skillTally.get(attempt.skill), attempt, today);
  }
  const domains = DOMAINS.map(domain => {
    const skills = domain.skills.map(skill => ({ name: skill, domain: domain.name, section: domain.section, ...judge(skillTally.get(skill)) }));
    const practice = judge(domainTally.get(domain.name)), signal = reportSignal(domain, report, today);
    const measured = skills.filter(skill => skill.graded > 0).length, sure = ['medium', 'high'].includes(practice.confidence);
    const conflict = signal?.band && sure ? (signal.band >= CONFIG.report.highBand && practice.status === 'weak' ? 'practice_lower'
      : signal.band <= CONFIG.report.lowBand && practice.status === 'strong' ? 'practice_higher' : null) : null;
    return { name: domain.name, section: domain.section, weight: domain.weight, ...practice, skills, coverage: { measured, total: skills.length }, report: signal, conflict };
  });
  const all = domains.reduce((sum, domain) => ({ graded: sum.graded + domain.graded, correct: sum.correct + domain.correct, repeats: sum.repeats + domain.repeats, assisted: sum.assisted + domain.assisted, unanswered: sum.unanswered + domain.unanswered }), { graded: 0, correct: 0, repeats: 0, assisted: 0, unanswered: 0 });
  const seen = new Map();
  for (const attempt of attempts) seen.set(attempt.key, attempt.day);
  return { today, attempts, domains, skills: domains.flatMap(domain => domain.skills), totals: { ...all, unmapped }, seen, pace: personalPace(attempts),
    measuredDomains: domains.filter(domain => domain.graded >= CONFIG.evidence.domainKnown).length, hasReport: domains.some(domain => domain.report), last: attempts.at(-1)?.day ?? null };
}

/** The student's own seconds per question, used only when there is enough timing to trust it. */
function personalPace(attempts) {
  const { pace, paceRange, paceSample } = CONFIG.plan, result = {};
  for (const section of [READING, MATH]) {
    const times = attempts.filter(item => item.outcome !== 'unanswered' && Number(item.seconds) > 5 && findDomain(item.domain)?.section === section).slice(-60).map(item => Number(item.seconds)).sort((a, b) => a - b);
    const median = times.length >= paceSample ? times[Math.floor(times.length / 2)] : pace[section];
    result[section] = Math.round(Math.min(pace[section] * paceRange[1], Math.max(pace[section] * paceRange[0], median)));
  }
  return result;
}

/** The student's own choices and confirmed report. Any difference here calls for a new plan. */
export function evidenceKey({ preferences = {}, report }) {
  const parts = [report?.id ?? '-', JSON.stringify(report?.domains ?? {}), report?.total ?? '', report?.reading ?? '', report?.math ?? '', report?.test_date ?? '',
    preferences.sat_date ?? 'open', (preferences.day_minutes ?? []).join('.'), preferences.focus ?? 'balanced', preferences.practice_day === undefined ? 5 : preferences.practice_day ?? 'none'];
  return `v1-${hash(parts.join('|')).toString(36)}-${hash(parts.reverse().join('|')).toString(36)}`;
}

const LETTER = { unknown: 'u', early: 'u', weak: 'w', developing: 'd', strong: 's' };
/** What the plan believed about each skill, then whether each domain had been looked at. */
export const skillLetters = profile => `${profile.skills.map(skill => LETTER[skill.status]).join('')}.${profile.domains.map(domain => domain.graded >= CONFIG.evidence.domainKnown ? 1 : 0).join('')}`;

/** True when results moved enough to matter. One answer near a boundary does not reshuffle the week. */
export function evidenceShift(before, profile) {
  if (!before) return true;
  const { weakBelow, strongFrom } = CONFIG.evidence, margin = .04, [skills, domains] = before.split('.');
  if (domains !== skillLetters(profile).split('.')[1]) return true;
  let learned = 0;
  return profile.skills.some((skill, index) => {
    const was = skills[index], now = LETTER[skill.status];
    if (was === now || now === 'u') return false;
    if (was === 'u') return now === 'w' || ++learned >= 3;
    return was === 'w' ? skill.estimate > weakBelow + margin : was === 's' ? skill.estimate < strongFrom - margin : skill.estimate < weakBelow - margin || skill.estimate > strongFrom + margin;
  });
}

/** FNV-1a. Gives stable ordering without Math.random. */
export function hash(text) {
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) { value ^= text.charCodeAt(index); value = Math.imul(value, 16777619); }
  value ^= value >>> 15; value = Math.imul(value, 2246822507); value ^= value >>> 13;
  return value >>> 0;
}

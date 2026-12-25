import { describe, expect, it } from 'vitest';
import { getAllCatalogPreviews } from '../../../lib/localCatalog';
import { daysBetween, shiftDay } from '../../analytics/studyPerformance';
import { DOMAINS, MATH, READING, findSkill } from '../taxonomy';
import { CONFIG } from './config';
import { buildProfile, evidenceKey } from './evidence';
import { suggestPaces } from './pace';
import { isSatDate, suggestedDate, upcomingDates } from '../satDates';
import { TEST, buildPlan, explainChange, matchVoluntary, minutesFor, replanReason, startingCheck, suggestNow, weekday } from './planner';
import { dueOn, reviewItems } from './review';
import { selectQuestions } from './select';

const today = '2026-12-22'; // a Tuesday
const bank = getAllCatalogPreviews();
const dayKey = value => value ? String(value).slice(0, 10) : null;
const bySkill = new Map();
for (const item of bank) { const name = findSkill(item.questionType)?.skill; if (!bySkill.has(name)) bySkill.set(name, []); bySkill.get(name).push(item); }
const prefs = extra => ({ sat_date: '2027-03-13', day_minutes: [30, 30, 30, 30, 30, 0, 0], focus: 'balanced', ...extra });
let session = 0;
/** `right` of `total` first attempts on a skill, `ago` days ago. */
function answers(skill, right, total, { ago = 1, from = 0, difficulty = 'Medium', ...extra } = {}) {
  session++;
  return bySkill.get(skill).slice(from, from + total).map((question, index) => ({ quiz_id: `q${session}`, legacy_id: `q${session}`, question_key: question.id, source: 'catalog', section: question.section, domain: question.domain, skill: question.questionType,
    difficulty, outcome: index < right ? 'correct' : 'incorrect', activity_at: `${shiftDay(today, -ago)}T15:0${index % 10}:00Z`, completed_at: `${shiftDay(today, -ago)}T16:00:00Z`, active_seconds: null, session_type: 'practice', ...extra }));
}
const profileOf = (rows = [], report = null) => buildProfile({ rows, report, today, dayKey });
const planOf = (rows = [], { report = null, preferences = prefs(), kept = [], questions = bank, previous } = {}) => { const profile = profileOf(rows, report); return { profile, ...buildPlan({ profile, report, preferences, kept, questions, previous }) }; };
const report = bands => ({ id: 'r1', assessment: 'SAT', test_date: '2026-12-05', reading: 700, math: 450, total: 1150, domains: Object.fromEntries(DOMAINS.map((domain, index) => [domain.name, { band: bands[index] }]).filter(([, value]) => value.band)) });
const minutesIn = (plan, test) => plan.tasks.filter(test).reduce((sum, task) => sum + task.minutes, 0);
const broadHistory = () => DOMAINS.flatMap(domain => domain.skills.filter(skill => bySkill.get(skill)?.length > 20).flatMap(skill => answers(skill, 5, 8)));

/** Rules every plan must keep, whatever the evidence. */
function check(plan, preferences = prefs(), kept = []) {
  const perDay = {};
  for (const task of [...plan.tasks, ...kept.filter(item => item.status !== 'skipped')]) perDay[task.day] = (perDay[task.day] ?? 0) + task.minutes;
  for (const task of plan.tasks) {
    if (task.kind === 'practice_test') { expect(weekday(task.day)).toBe(preferences.practice_day ?? 5); expect(plan.tasks.filter(item => item.day === task.day)).toHaveLength(1); }
    else expect(perDay[task.day]).toBeLessThanOrEqual(preferences.day_minutes[weekday(task.day)]);
    expect(task.day >= today).toBe(true);
    if (preferences.sat_date) expect(task.day < preferences.sat_date).toBe(true);
    expect(task.questions).toBeGreaterThan(0);
    expect(task.reason.length).toBeGreaterThan(10);
    expect(task.reason).not.toMatch(/undefined|NaN|null|guarantee/);
    expect(task.title.length).toBeLessThan(160);
  }
  expect(new Set([...plan.tasks, ...kept].map(task => task.task_key)).size).toBe(plan.tasks.length + kept.length);
  const keys = plan.tasks.flatMap(task => task.objective.keys ?? []);
  expect(new Set(keys).size).toBe(keys.length);
}

describe('evidence', () => {
  it('keeps unknown apart from weak', () => {
    const profile = profileOf();
    expect(profile.skills.every(skill => skill.status === 'unknown' && skill.estimate === null)).toBe(true);
    expect(profile.domains.every(domain => domain.estimate === null && domain.confidence === 'none')).toBe(true);
  });
  it('does not call one wrong answer a weakness', () => {
    const skill = profileOf(answers('Boundaries', 0, 1)).skills.find(item => item.name === 'Boundaries');
    expect([skill.status, skill.confidence]).toEqual(['early', 'low']);
  });
  it('counts a repeated question once and keeps repeats separate', () => {
    const rows = [...answers('Boundaries', 5, 5, { ago: 9 }), ...answers('Boundaries', 5, 5, { ago: 5 }), ...answers('Boundaries', 5, 5, { ago: 2 })];
    const skill = profileOf(rows).skills.find(item => item.name === 'Boundaries');
    expect([skill.graded, skill.repeats]).toEqual([5, 10]);
  });
  it('lets recent answers outweigh old ones that disagree', () => {
    const rows = [...answers('Boundaries', 8, 8, { ago: 200 }), ...answers('Boundaries', 1, 8, { ago: 2, from: 10 })];
    expect(profileOf(rows).skills.find(item => item.name === 'Boundaries').status).toBe('weak');
  });
  it('does not let easy successes hide misses on harder questions', () => {
    const easy = profileOf([...answers('Boundaries', 8, 8, { difficulty: 'Easy' }), ...answers('Boundaries', 2, 6, { from: 10, difficulty: 'Medium' })]).skills.find(item => item.name === 'Boundaries');
    const medium = profileOf([...answers('Boundaries', 8, 8), ...answers('Boundaries', 2, 6, { from: 10 })]).skills.find(item => item.name === 'Boundaries');
    expect(easy.estimate).toBeLessThan(medium.estimate);
    expect(easy.status).not.toBe('strong');
  });
  it('leaves blank, ungraded and shared answers out of the estimate', () => {
    const profile = profileOf([...answers('Boundaries', 0, 6, { outcome: 'unanswered' }), ...answers('Boundaries', 0, 6, { from: 6, outcome: 'ungraded' }), ...answers('Boundaries', 6, 6, { from: 12, session_type: 'room_together' })]);
    const skill = profile.skills.find(item => item.name === 'Boundaries');
    expect([skill.status, skill.unanswered, skill.ungraded, skill.assisted, skill.graded]).toEqual(['unknown', 6, 6, 6, 0]);
  });
  it('treats missing, zero and absurd times as unknown pace', () => {
    for (const seconds of [null, 0, 2]) expect(profileOf(answers('Boundaries', 20, 30, { active_seconds: seconds })).pace[READING]).toBe(CONFIG.plan.pace[READING]);
    expect(profileOf(answers('Boundaries', 20, 30, { active_seconds: 6 })).pace[READING]).toBeGreaterThan(40);
  });
  it('counts rows it cannot map without guessing a topic', () => {
    const rows = answers('Boundaries', 2, 4).map(row => ({ ...row, skill: 'Something new', domain: 'Elsewhere' }));
    const profile = profileOf(rows);
    expect([profile.totals.unmapped, profile.totals.graded]).toEqual([4, 0]);
  });
  it('keeps report bands ordinal and shows when practice disagrees', () => {
    const rows = answers('Linear functions', 12, 12, { ago: 1 });
    const algebra = profileOf(rows, report([6, 6, 6, 6, 2, 5, 5, 5])).domains.find(domain => domain.name === 'Algebra');
    expect(algebra.report.band).toBe(2);
    expect(algebra.conflict).toBe('practice_higher');
    expect(profileOf([], report([6, 6, 6, 6, 2, 5, 5, 5])).skills.every(skill => skill.estimate === null)).toBe(true);
  });
  it('ignores answers from the future', () => { expect(profileOf(answers('Boundaries', 2, 4, { ago: -3 })).totals.graded).toBe(0); });
});

describe('spaced review', () => {
  const attempt = (day, outcome, evidence = 'repeat') => ({ key: 'catalog:1', skill: 'Boundaries', domain: 'Standard English Conventions', day, outcome, evidence });
  it('widens the gap after each delayed success and starts over after a miss', () => {
    const at = list => reviewItems(list)[0];
    expect(at([attempt('2026-12-01', 'incorrect')]).due).toBe('2026-12-03');
    expect(at([attempt('2026-12-01', 'incorrect'), attempt('2026-12-01', 'correct')]).due).toBe('2026-12-03');
    expect(at([attempt('2026-12-01', 'incorrect'), attempt('2026-12-03', 'correct')]).due).toBe('2026-12-09');
    expect(at([attempt('2026-12-01', 'incorrect'), attempt('2026-12-03', 'correct'), attempt('2026-12-09', 'incorrect')])).toMatchObject({ due: '2026-12-11', misses: 2, state: 'missed' });
    expect(at([attempt('2026-11-01', 'incorrect'), attempt('2026-11-03', 'correct'), attempt('2026-11-09', 'correct'), attempt('2026-11-23', 'correct'), attempt('2026-12-23', 'correct')]).state).toBe('retained');
  });
  it('does not advance on a shared or blank answer', () => {
    expect(reviewItems([attempt('2026-12-01', 'incorrect'), attempt('2026-12-04', 'correct', 'assisted'), attempt('2026-12-05', 'unanswered', 'unanswered')])[0].due).toBe('2026-12-03');
  });
  it('finds what is due on a day', () => { expect(dueOn(reviewItems([attempt('2026-12-01', 'incorrect')]), '2026-12-02')).toHaveLength(0); });
});

describe('plans', () => {
  it('starts a new student with a check of all eight topics, then breadth', () => {
    const plan = planOf();
    check(plan);
    const diagnostic = plan.tasks.filter(task => task.kind === 'diagnostic');
    expect(new Set(diagnostic.flatMap(task => task.objective.domains)).size).toBe(8);
    expect(diagnostic.reduce((sum, task) => sum + task.questions, 0)).toBeLessThanOrEqual(24);
    expect(plan.tasks[0].kind).toBe('diagnostic');
  });
  it('gives both sections real time when a report shows Math low and Reading high', () => {
    const plan = planOf(broadHistory().map(row => ({ ...row, activity_at: '2026-10-01T10:00:00Z' })), { report: report([7, 7, 7, 7, 2, 3, 5, 5]) });
    check(plan);
    const math = minutesIn(plan, task => task.objective.section === MATH), reading = minutesIn(plan, task => task.objective.section === READING);
    expect(reading / (math + reading)).toBeGreaterThan(.3);
    expect(math).toBeGreaterThan(reading);
  });
  it('uses report bands only for the domains they name, and says so', () => {
    const plan = planOf([], { report: report([7, 7, 7, 7, 2, 7, 7, 7]) });
    check(plan);
    const cited = plan.tasks.filter(task => task.objective.basis === 'report');
    expect(cited.length).toBeGreaterThan(0);
    expect(cited.every(task => task.objective.domain === 'Algebra' && /band 2 of 7/.test(task.reason) && !/%/.test(task.reason))).toBe(true);
  });
  it.each([['equal bands', report([4, 4, 4, 4, 4, 4, 4, 4])], ['missing bands', report([4, 0, 4, 0, 3, 0, 0, 0])], ['section scores only', report([])], ['all high', report([7, 7, 7, 7, 7, 7, 7, 7])], ['all low', report([1, 1, 1, 1, 1, 1, 1, 1])]])('makes a balanced plan from a report with %s', (_, value) => {
    const plan = planOf([], { report: value });
    check(plan);
    expect(new Set(plan.tasks.map(task => task.objective.section).filter(Boolean)).size).toBe(2);
  });
  it('probes the other topics when history covers only one', () => {
    const plan = planOf(answers('Linear functions', 10, 15));
    check(plan);
    const probed = new Set(plan.tasks.filter(task => task.kind === 'diagnostic').flatMap(task => task.objective.domains));
    expect(probed.size).toBe(7);
    expect(probed.has('Algebra')).toBe(false);
  });
  it('skips the starting check for a student with enough history and mixes the kinds of work', () => {
    const plan = planOf(broadHistory());
    check(plan);
    const kinds = plan.summary.kinds, total = kinds.targeted + kinds.breadth + (kinds.review ?? 0);
    expect(kinds.diagnostic).toBeUndefined();
    expect(kinds.targeted / total).toBeGreaterThan(.3);
    expect(kinds.review / total).toBeGreaterThan(.08);
    expect(kinds.checkpoint).toBeGreaterThan(0);
  });
  it('keeps every topic in reach and caps one weak topic', () => {
    const weakAlgebra = DOMAINS.flatMap(domain => domain.skills.filter(skill => bySkill.get(skill)?.length > 20).flatMap(skill => answers(skill, domain.name === 'Algebra' ? 1 : 7, 8)));
    const plan = planOf(weakAlgebra);
    check(plan);
    const algebra = minutesIn(plan, task => task.objective.domain === 'Algebra'), practice = plan.summary.minutes;
    expect(algebra).toBeGreaterThan(0);
    expect(algebra / practice).toBeLessThan(.5);
    const perSkill = {};
    for (const task of plan.tasks.filter(item => item.objective.skill)) perSkill[task.objective.skill] = (perSkill[task.objective.skill] ?? 0) + 1;
    expect(Math.max(...Object.values(perSkill))).toBeLessThan(plan.tasks.length / 5);
    for (const task of plan.tasks.filter(item => item.objective.skill)) expect(plan.tasks.filter(item => item.objective.skill === task.objective.skill && item.day > shiftDay(task.day, -7) && item.day <= task.day).length).toBeLessThanOrEqual(CONFIG.plan.skillPerWeek);
  });
  it('gives a strong student harder mixed work, not only weaknesses', () => {
    const plan = planOf(DOMAINS.flatMap(domain => domain.skills.filter(skill => bySkill.get(skill)?.length > 20).flatMap(skill => answers(skill, 12, 12))));
    check(plan);
    expect(plan.tasks.filter(task => task.objective.basis === 'strong').every(task => task.objective.levels[0] === 'Hard')).toBe(true);
    expect(plan.tasks.some(task => task.kind === 'breadth')).toBe(true);
  });
  it('quotes only counts that are in the evidence', () => {
    const plan = planOf(broadHistory());
    for (const task of plan.tasks.filter(item => item.objective.basis === 'practice')) expect(task.reason).toContain('5 of 8');
  });
  it('respects the section the student asked to focus on, without dropping the other', () => {
    const preferences = prefs({ focus: 'math' }), plan = planOf(broadHistory(), { preferences });
    check(plan, preferences);
    const math = plan.summary.sections[MATH] / plan.summary.minutes;
    expect(math).toBeGreaterThan(.58); expect(math).toBeLessThan(.95);
  });
});

describe('time and dates', () => {
  it('fits ten minutes a day', () => {
    const preferences = prefs({ day_minutes: [10, 10, 10, 10, 10, 10, 10] }), plan = planOf([], { preferences });
    check(plan, preferences);
    expect(plan.tasks.length).toBeGreaterThan(10);
  });
  it('says so when a day is too short for one question', () => { expect(planOf([], { preferences: prefs({ practice_day: null, day_minutes: [1, 1, 1, 1, 1, 1, 1] }) })).toMatchObject({ tasks: [], summary: { notes: expect.arrayContaining(['short_days']) } }); });
  it('leaves rest days empty, apart from the practice tests the student asked for', () => {
    expect(planOf().tasks.some(task => weekday(task.day) >= 5 && task.kind !== 'practice_test')).toBe(false);
    expect(planOf([], { preferences: prefs({ practice_day: null }) }).tasks.some(task => weekday(task.day) >= 5)).toBe(false);
  });
  it('gives a light session only when the test is tomorrow', () => {
    const preferences = prefs({ sat_date: '2026-12-23', day_minutes: Array(7).fill(120) }), plan = planOf(broadHistory(), { preferences });
    check(plan, preferences);
    expect(plan.tasks).toHaveLength(1);
    expect(plan.tasks[0].kind).toBe('light');
    expect(plan.tasks[0].minutes).toBeLessThanOrEqual(15);
  });
  it('plans nothing on test day or after it', () => {
    expect(planOf([], { preferences: prefs({ sat_date: today }) })).toMatchObject({ tasks: [], blocked: 'test_day' });
    expect(planOf([], { preferences: prefs({ sat_date: '2026-12-01' }) })).toMatchObject({ tasks: [], blocked: 'date_passed' });
    expect(planOf([], { preferences: prefs({ day_minutes: Array(7).fill(0) }) })).toMatchObject({ tasks: [], blocked: 'no_days' });
  });
  it.each(['2027-03-06', '2027-05-01', '2027-06-05', '2027-08-28', '2028-03-04', '2028-06-03'])('fills every study day from today to a test on %s', sat_date => {
    for (const rows of [[], broadHistory()]) {
      const preferences = prefs({ sat_date }), plan = planOf(rows, { preferences }), days = new Set(plan.tasks.map(task => task.day));
      check(plan, preferences);
      for (let day = today; day < sat_date; day = shiftDay(day, 1)) if (preferences.day_minutes[weekday(day)]) expect(days.has(day), day).toBe(true);
      expect(plan.summary.milestones.some(item => item.kind === 'test')).toBe(true);
      expect(plan.tasks.length).toBeLessThan(2500);
      expect(JSON.stringify(plan.summary).length).toBeLessThan(15000);
    }
  });
  it('keeps eight weeks ahead without a test date, and no countdown', () => {
    const preferences = prefs({ sat_date: null }), plan = planOf([], { preferences });
    check(plan, preferences);
    expect(daysBetween(today, plan.tasks.at(-1).day)).toBeGreaterThan(50);
    expect(plan.summary.milestones.some(item => item.kind === 'test')).toBe(false);
  });
  it('plans the longest time quickly at two hours a day', () => {
    const preferences = prefs({ sat_date: '2028-06-03', day_minutes: Array(7).fill(120) }), started = performance.now(), plan = planOf(broadHistory(), { preferences });
    if (process.env.SHOW) console.log(`${Math.round(performance.now() - started)} ms, ${plan.tasks.length} tasks`);
    expect(performance.now() - started).toBeLessThan(2500);
    check(plan, preferences);
    expect(plan.tasks.length).toBeLessThan(2500);
  });
  it('spaces full practice tests and keeps the last days free of them', () => {
    const tests = planOf().tasks.filter(task => task.kind === 'practice_test').map(task => task.day);
    expect(tests.length).toBeGreaterThan(2);
    expect(tests.every(day => daysBetween(day, '2027-03-13') >= 6 && daysBetween(today, day) >= 10)).toBe(true);
    tests.slice(1).forEach((day, index) => expect(daysBetween(tests[index], day)).toBeGreaterThanOrEqual(14));
    expect(planOf([], { preferences: prefs({ practice_day: null }) }).tasks.some(task => task.kind === 'practice_test')).toBe(false);
    expect(planOf().tasks.find(task => task.kind === 'practice_test')).toMatchObject(TEST);
    for (const sat_date of ['2027-05-01', '2027-08-28', '2028-06-03']) {
      const all = planOf([], { preferences: prefs({ sat_date }) }).tasks.filter(task => task.kind === 'practice_test').map(task => task.day);
      expect(daysBetween(today, all[0])).toBeLessThanOrEqual(56); expect(all.length).toBeGreaterThan(3); expect(all.length).toBeLessThanOrEqual(7);
    }
  });
  it('starts on the day it is made, even on a rest day', () => {
    const preferences = prefs({ day_minutes: [30, 0, 30, 0, 30, 0, 0] }), plan = planOf([], { preferences });
    expect(plan.tasks[0]).toMatchObject({ day: today, kind: 'diagnostic' });
    expect(planOf([], { preferences, previous: { started_on: '2026-12-01' } }).tasks[0].day).toBe('2026-12-23');
  });
  it('moves through phases in order, up to the day before the test', () => {
    for (const sat_date of ['2026-12-24', '2026-12-27', '2027-01-09', '2027-03-06', '2027-08-28']) {
      const { phases } = planOf([], { preferences: prefs({ sat_date }) }).summary;
      expect(phases[0].from).toBe(today); expect(phases.at(-1).to).toBe(shiftDay(sat_date, -1));
      phases.slice(1).forEach((phase, index) => expect(phase.from).toBe(shiftDay(phases[index].to, 1)));
    }
    expect(planOf([], { preferences: prefs({ sat_date: '2027-08-28' }) }).summary.phases.map(phase => phase.name)).toEqual(['foundation', 'strengthen', 'practice', 'final']);
  });
  it('gets harder on a skill as it comes back, and says which session it is', () => {
    const plan = planOf([], { preferences: prefs({ sat_date: '2027-08-28' }) }), seen = new Map();
    for (const task of plan.tasks.filter(item => item.objective.skill)) {
      const before = seen.get(task.objective.skill) ?? [];
      if (before.length) { expect(task.reason).toContain(`Session ${before.length + 1}`); expect(task.reason).not.toMatch(/not tried/); }
      seen.set(task.objective.skill, [...before, task]);
    }
    const long = [...seen.values()].filter(list => list.length > 3);
    expect(long.length).toBeGreaterThan(5);
    expect(long.every(list => list[0].objective.levels[0] !== 'Hard' && list.at(-1).objective.levels[0] === 'Hard')).toBe(true);
    expect(seen.size).toBeGreaterThan(24);
  });
  it('keeps review, checkpoints, topics and both sections in every month', () => {
    const plan = planOf(broadHistory(), { preferences: prefs({ sat_date: '2027-08-28' }) });
    for (let from = shiftDay(today, 28); daysBetween(from, '2027-08-28') > 28; from = shiftDay(from, 28)) {
      const month = plan.tasks.filter(task => task.day >= from && task.day < shiftDay(from, 28)), kinds = new Set(month.map(task => task.kind));
      for (const kind of ['targeted', 'breadth', 'review', 'checkpoint']) expect(kinds.has(kind), `${kind} from ${from}`).toBe(true);
      const math = month.filter(task => task.objective.section === MATH).length, reading = month.filter(task => task.objective.section === READING).length;
      expect(Math.min(math, reading) / (math + reading)).toBeGreaterThan(.25);
    }
  });
});

describe('choosing a date and a pace', () => {
  it('offers only official dates that are still ahead, and a school day only inside its window', () => {
    expect(upcomingDates(today)[0].date).toBe('2027-03-06');
    expect(upcomingDates('2027-03-06')[0].date).toBe('2027-05-01');
    expect(upcomingDates('2027-02-24')[0].closed).toBe(true);
    expect(upcomingDates(today).every(item => weekday(item.date) === 5)).toBe(true);
    expect([suggestedDate(today), suggestedDate('2027-01-20')]).toEqual(['2027-03-06', '2027-05-01']);
    expect([isSatDate('2027-03-13'), isSatDate('2027-03-06'), isSatDate('2027-04-07'), isSatDate('2027-04-10')]).toEqual([false, true, true, false]);
  });
  it('offers three fixed schedules: two, five and twelve hours a week', () => {
    for (const [satDate, goal] of [[null, null], ['2027-03-06', 1550], ['2028-06-03', 1200]]) {
      const { options } = suggestPaces({ today, satDate, goal, current: 1100 });
      expect(options.map(option => [option.label, option.usual, option.days, option.week])).toEqual([['Light', 30, 4, 120], ['Steady', 60, 5, 300], ['Intensive', 120, 6, 720]]);
      for (const option of options) expect(option.day_minutes.filter(Boolean)).toEqual(Array(option.days).fill(option.usual));
    }
    expect(suggestPaces({ today, satDate: '2026-12-30', goal: 1600, current: 900 }).tight).toBe(true);
  });
});

/** Planned minutes on each of the first `days` study days. A full test is its own appointment, so these plans have none. */
const totals = (plan, preferences, days = 21) => Array.from({ length: days }, (_, index) => shiftDay(today, index)).filter(day => preferences.day_minutes[weekday(day)])
  .map(day => ({ day, available: preferences.day_minutes[weekday(day)], planned: plan.tasks.filter(task => task.day === day).reduce((sum, task) => sum + task.minutes, 0) }));
/** Within one short session of the time asked for, and never over it. */
const filled = days => { for (const { day, available, planned } of days) { expect(planned, day).toBeLessThanOrEqual(available); expect(planned, day).toBeGreaterThanOrEqual(available - 6); } };
const dated = (day_minutes, extra = {}) => prefs({ day_minutes, practice_day: null, ...extra });

describe('filling the time the student has', () => {
  for (const [name, history] of [['a new student', () => []], ['a student with a long history', () => broadHistory()]]) {
    it.each([30, 60, 120, 180])(`plans %i minutes a day for ${name}`, minutes => {
      const preferences = dated(Array(7).fill(minutes)), plan = planOf(history(), { preferences });
      check(plan, preferences);
      filled(totals(plan, preferences));
    });
  }
  it('fills six three-hour days and keeps the seventh free', () => {
    const preferences = dated([180, 180, 180, 180, 180, 180, 0]), plan = planOf(broadHistory(), { preferences });
    check(plan, preferences);
    filled(totals(plan, preferences, 24));
    expect(plan.tasks.some(task => weekday(task.day) === 6)).toBe(false);
    // Eighteen hours a week gets through the whole bank in about five weeks. Days it cannot fill are reported.
    expect(plan.summary.notes).toContain('unfilled');
  });
  it('does it without repeating a skill on the same day or making one session long', () => {
    const preferences = dated(Array(7).fill(180)), plan = planOf(broadHistory(), { preferences });
    for (const { day } of totals(plan, preferences)) {
      const names = plan.tasks.filter(task => task.day === day && task.objective.type !== 'review').map(task => task.title);
      expect(new Set(names).size, day).toBe(names.length);
    }
    expect(Math.max(...plan.tasks.map(task => task.minutes))).toBeLessThanOrEqual(75);
  });
  it('has real, distinct questions for every one of those sessions', () => {
    const rows = broadHistory(), preferences = dated([180, 180, 180, 180, 180, 180, 0], { sat_date: '2027-03-13' }), plan = planOf(rows, { preferences }), seen = new Map(plan.profile.seen);
    for (const task of plan.tasks) {
      const result = selectQuestions({ objective: task.objective, count: task.questions, questions: bank, seen, today: task.day, seed: `me:${task.task_key}` });
      expect(result.questions.length, `${task.day} ${task.title}`).toBe(task.questions);
      for (const item of result.questions) seen.set(item.key, task.day);
    }
  }, 60000);
  it('counts a finished session toward the day and fills the rest', () => {
    const rows = broadHistory(), preferences = dated(Array(7).fill(120)), first = planOf(rows, { preferences });
    const done = { ...first.tasks[0], status: 'done' }, again = planOf(rows, { preferences, kept: [done] });
    check(again, preferences, [done]);
    const rest = again.tasks.filter(task => task.day === today).reduce((sum, task) => sum + task.minutes, 0);
    expect(done.minutes + rest).toBeGreaterThanOrEqual(114); expect(done.minutes + rest).toBeLessThanOrEqual(120);
  });
  it('fills the days left in a week that was partly worked', () => {
    const rows = broadHistory(), preferences = dated(Array(7).fill(120)), kept = [3, 2, 1].map(ago => ({ task_key: `done${ago}`, day: shiftDay(today, -ago), status: 'done', kind: 'targeted', minutes: 120, objective: { section: MATH } }));
    filled(totals(planOf(rows, { preferences, kept }), preferences, 7));
  });
  it('follows a change to an existing plan', () => {
    const rows = broadHistory(), before = dated(Array(7).fill(30)), after = dated(Array(7).fill(120)), first = planOf(rows, { preferences: before });
    expect(replanReason({ plan: { status: 'active', engine_version: first.engine_version, evidence_key: first.evidence_key, summary: first.summary }, tasks: first.tasks.map(task => ({ ...task, status: 'planned' })), today, key: evidenceKey({ preferences: after }), preferences: after, profile: first.profile })).toBe('settings');
    filled(totals(planOf(rows, { preferences: after }), after));
  });
  it('says how much time is left over when there is nothing honest to put in it', () => {
    const preferences = dated(Array(7).fill(180)), plan = planOf([], { preferences, questions: bySkill.get('Boundaries').slice(0, 12) });
    expect(plan.summary.notes).toContain('unfilled');
    expect(plan.summary.unfilled).toBeGreaterThan(100);
    check(plan, preferences);
  });
  it('stays inside what one save may hold, however much time there is', () => {
    const plan = planOf(broadHistory(), { preferences: dated(Array(7).fill(180), { sat_date: '2028-06-03' }) });
    expect(plan.tasks.length).toBeLessThanOrEqual(2500);
    expect(JSON.stringify(plan.tasks).length).toBeLessThan(2800000);
  });
});

describe('changes over time', () => {
  const saved = (plan, status = {}) => plan.tasks.map((task, index) => ({ id: `t${index}`, status: 'planned', pinned: false, ...task, ...status[index] }));
  it('gives the same plan for the same input', () => {
    const rows = broadHistory();
    expect(planOf(rows).tasks).toEqual(planOf(rows.slice().reverse()).tasks);
  });
  it('builds around finished, started and pinned tasks', () => {
    const rows = broadHistory(), first = planOf(rows), tasks = saved(first, { 0: { status: 'done' }, 1: { status: 'in_progress' }, 3: { pinned: true } });
    const kept = [tasks[0], tasks[1], tasks[3]], second = planOf(rows, { kept });
    check(second, prefs(), kept);
  });
  it('does not pile up a missed week', () => {
    const rows = broadHistory(), missed = Array.from({ length: 10 }, (_, index) => ({ task_key: `old${index}`, day: shiftDay(today, -3), kind: 'targeted', minutes: 30, status: 'missed', objective: {} }));
    expect(planOf(rows, { kept: missed }).tasks).toEqual(planOf(rows).tasks);
  });
  it('replans for meaningful evidence, missed days and a short horizon only', () => {
    const rows = broadHistory(), preferences = prefs(), first = planOf(rows), tasks = saved(first), plan = { status: 'active', engine_version: first.engine_version, evidence_key: first.evidence_key, summary: first.summary };
    const key = evidenceKey({ preferences }), base = { plan, tasks, today, key, preferences, profile: first.profile };
    expect(replanReason(base)).toBeNull();
    expect(replanReason({ ...base, profile: profileOf([...rows, ...answers('Boundaries', 1, 1, { ago: 0, from: 30 })]) })).toBeNull();
    expect(replanReason({ ...base, profile: profileOf([...rows, ...answers('Boundaries', 14, 14, { ago: 0, from: 30 })]) })).toBe('evidence');
    expect(replanReason({ ...base, key: evidenceKey({ preferences: prefs({ sat_date: '2027-05-01' }) }) })).toBe('settings');
    expect(evidenceKey({ preferences, report: report([1, 2, 3, 4, 5, 6, 7, 1]) })).not.toBe(evidenceKey({ preferences, report: report([1, 2, 3, 4, 5, 6, 7, 2]) }));
    expect(replanReason({ ...base, today: shiftDay(today, 1) })).toBe('missed');
    expect(replanReason({ ...base, tasks: tasks.map(task => ({ ...task, status: task.day < '2027-01-02' ? 'done' : task.status })), today: '2027-01-02' })).toBeNull();
    const open = prefs({ sat_date: null }), rolling = planOf(rows, { preferences: open }), later = '2027-01-22';
    const rollingBase = { plan: { status: 'active', engine_version: rolling.engine_version, evidence_key: rolling.evidence_key, summary: rolling.summary }, tasks: saved(rolling).map(task => ({ ...task, status: task.day < later ? 'done' : 'planned' })), key: evidenceKey({ preferences: open }), preferences: open, profile: rolling.profile };
    expect(replanReason({ ...rollingBase, today: '2027-01-02' })).toBeNull();
    expect(replanReason({ ...rollingBase, today: later })).toBe('horizon');
    const next = planOf(rows, { preferences: open, previous: { ...rolling.summary, started_on: '2026-11-20' } });
    expect(next.summary.started_on).toBe('2026-11-20'); expect(next.summary.phases.at(-1)).toMatchObject({ name: 'strengthen' });
    expect(replanReason({ ...base, plan: { ...plan, status: 'paused' }, today: shiftDay(today, 1) })).toBeNull();
  });
  it('explains a real shift and stays quiet about a small one', () => {
    expect(explainChange({ minutes: 100, domains: { Algebra: 10, 'Craft and Structure': 40 } }, { minutes: 100, domains: { Algebra: 40, 'Craft and Structure': 10 } })).toMatch(/more time on Algebra and less on Craft and Structure/);
    expect(explainChange({ minutes: 100, domains: { Algebra: 30 } }, { minutes: 100, domains: { Algebra: 33 } })).toBeNull();
  });
  it('credits matching practice once', () => {
    const rows = answers('Boundaries', 6, 10, { ago: 0 }), { attempts } = profileOf(rows);
    const task = id => ({ id, day: today, status: 'planned', questions: 8, objective: { skill: 'Boundaries' } });
    expect(matchVoluntary({ tasks: [task('a'), task('b')], attempts, today })).toEqual([{ task: 'a', session: rows[0].legacy_id }]);
    expect(matchVoluntary({ tasks: [{ ...task('a'), questions: 12 }], attempts, today })).toEqual([]);
    expect(matchVoluntary({ tasks: [task('a')], attempts: attempts.map(item => ({ ...item, type: 'room_together' })), today })).toEqual([]);
    expect(matchVoluntary({ tasks: [task('a'), { id: 'x', status: 'done', session_key: rows[0].legacy_id }], attempts, today })).toEqual([]);
  });
});

describe('choosing questions', () => {
  // Walks the whole plan the way a student would, so every session is checked against what was already answered by then.
  it.each([['a new student', () => []], ['a student with history', broadHistory]])('fills every session until August for %s with real, distinct questions from the right topic', (_, history) => {
    const rows = history(), preferences = prefs({ sat_date: '2027-08-28' }), plan = planOf(rows, { preferences }), ids = new Set(bank.map(item => String(item.id))), seen = new Map(plan.profile.seen);
    for (const task of plan.tasks.filter(item => item.kind !== 'practice_test')) {
      const result = selectQuestions({ objective: task.objective, count: task.questions, questions: bank, seen, today: task.day, seed: `me:${task.task_key}` });
      expect(result.questions.length, `${task.day} ${task.title}`).toBe(task.questions);
      expect(new Set(result.questions.map(item => item.id)).size).toBe(task.questions);
      expect(result.questions.every(item => ids.has(item.id))).toBe(true);
      if (task.objective.type === 'skill') expect(result.questions.every(item => item.skill === task.objective.skill)).toBe(true);
      for (const item of result.questions) seen.set(item.key, task.day);
    }
  }, 60000);
  it('is repeatable for a seed and different for another student', () => {
    const pick = seed => selectQuestions({ objective: startingCheck().objective, count: 16, questions: bank, today, seed }).questions.map(item => item.id);
    expect(pick('a')).toEqual(pick('a')); expect(pick('a')).not.toEqual(pick('b'));
  });
  it('covers all eight topics in the starting check, short or long', () => {
    for (const [length, size] of [['short', 8], ['standard', 16], ['full', 24]]) {
      const { objective } = startingCheck({ length }), { questions } = selectQuestions({ objective, count: size, questions: bank, today, seed: 'a' });
      const counts = {}; for (const item of questions) counts[item.domain] = (counts[item.domain] ?? 0) + 1;
      expect(Object.values(counts)).toEqual(Array(8).fill(size / 8));
    }
  });
  it('relaxes the level, then repeats, and never invents questions', () => {
    const few = bySkill.get('Boundaries').slice(0, 4), objective = { type: 'skill', skill: 'Boundaries', levels: ['Hard'] };
    const all = selectQuestions({ objective, count: 10, questions: few, today, seed: 'a' });
    expect([all.questions.length, all.short]).toEqual([4, true]);
    const seen = new Map(few.map((item, index) => [`catalog:${item.id}`, index < 2 ? shiftDay(today, -40) : today]));
    const again = selectQuestions({ objective, count: 10, questions: few, seen, today, seed: 'a' });
    expect([again.questions.length, again.relaxed.includes('repeat')]).toEqual([2, true]);
  });
  it('drops retired review questions and tops up on the same skill', () => {
    const real = bySkill.get('Boundaries')[0], result = selectQuestions({ objective: { type: 'review', keys: [`catalog:${real.id}`, 'catalog:gone'], skills: ['Boundaries'] }, count: 5, questions: bank, today, seed: 'a' });
    expect(result.questions).toHaveLength(5);
    expect(result.questions[0].id).toBe(String(real.id));
    expect(result.questions.every(item => item.skill === 'Boundaries')).toBe(true);
    expect(result.relaxed).toContain('retired');
  });
  it('plans nothing from an empty bank and copes with a tiny one', () => {
    expect(planOf([], { questions: [] })).toMatchObject({ tasks: [], blocked: 'no_questions' });
    expect(suggestNow({ profile: profileOf(), questions: [] })).toBeNull();
    const tiny = bySkill.get('Boundaries').slice(0, 6), plan = planOf([], { questions: tiny });
    check(plan);
    expect(plan.tasks.every(task => !task.objective.skill || task.objective.skill === 'Boundaries')).toBe(true);
  });
  it('always has a next step without a plan', () => {
    expect(suggestNow({ profile: profileOf(), questions: bank }).kind).toBe('diagnostic');
    const next = suggestNow({ profile: profileOf(broadHistory()), questions: bank });
    expect(next.questions).toBeGreaterThan(2);
    expect(next.minutes).toBe(minutesFor(next.questions, next.objective.section));
    expect(startingCheck().minutes).toBeLessThanOrEqual(30);
  });
});

it.skipIf(!process.env.SHOW)('prints a sample plan', () => {
  for (const [name, plan] of [['new', planOf()], ['history', planOf(broadHistory())], ['report', planOf([], { preferences: prefs({ sat_date: '2027-08-28', day_minutes: [30, 30, 30, 0, 30, 45, 0] }), report: report([5, 4, 6, 6, 2, 3, 5, 5]) })]]) {
    console.log(name, plan.profile.skills.filter(skill => !(bySkill.get(skill.name)?.length > 3)).map(skill => skill.name));
    console.log(plan.tasks.map(task => `${task.day} ${task.kind} ${task.title} ${task.questions}q ${task.minutes}m — ${task.reason}`).join('\n'), plan.summary);
  }
});

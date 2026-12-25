// Fills every day a student has with real tasks, from today to the test. No randomness, no network, no language model.
import { DOMAINS, MATH, READING, findDomain } from '../taxonomy';
import { CONFIG, ENGINE_VERSION } from './config';
import { evidenceKey, evidenceShift, skillLetters } from './evidence';
import { dueOn, reviewItems } from './review';
import { inventoryOf, share, unseenIn } from './select';

const P = CONFIG.plan;
const OPEN = ['planned', 'in_progress', 'done'];
/* A long plan asks about the same few hundred days many thousand times, so each date is worked out once. */
const numbers = new Map(), names = new Map();
const numberOf = day => { let value = numbers.get(day); if (value === undefined) { value = Math.round(Date.parse(`${day}T12:00:00Z`) / 86400000 - .5); numbers.set(day, value); } return value; };
const shiftDay = (day, amount) => { const value = numberOf(day) + amount; let name = names.get(value); if (!name) { name = new Date(value * 86400000).toISOString().slice(0, 10); names.set(value, name); } return name; };
const daysBetween = (from, to) => numberOf(to) - numberOf(from);
/** Monday is 0. */
export const weekday = day => (numberOf(day) + 3) % 7;
const count = (value, word) => `${value} ${word}${value === 1 ? '' : 's'}`;
const DAY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const dayName = day => DAY.format(new Date(`${day}T12:00:00Z`));
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export const secondsFor = (section, pace = P.pace) => (section === MATH ? pace[MATH] : section === READING ? pace[READING] : (pace[MATH] + pace[READING]) / 2) + P.reviewSeconds;
const checkSeconds = (section, pace) => secondsFor(section, pace) - P.reviewSeconds + P.checkSeconds;
export const minutesFor = (questions, section, pace) => Math.max(1, Math.ceil(questions * secondsFor(section, pace) / 60));

/** "7 of 10" from recent independent answers when there are enough of them, otherwise from all of them. */
export function record(item) {
  return item.recentGraded >= CONFIG.evidence.known ? { correct: item.recentCorrect, graded: item.recentGraded, recent: true } : { correct: item.correct, graded: item.graded, recent: false };
}

/** Which phase the plan is in, and why it may hold nothing. */
export function planWindow({ today, preferences, days = null }) {
  const date = preferences.sat_date || null, left = date ? daysBetween(today, date) : null;
  const minutes = preferences.day_minutes ?? [];
  if (left != null && left < 0) return { days: [], left, blocked: 'date_passed' };
  if (left === 0) return { days: [], left, blocked: 'test_day' };
  if (!minutes.some(value => value > 0)) return { days: [], left, blocked: 'no_days' };
  const length = Math.min(P.maxDays, days ?? left ?? P.openDays, left ?? Infinity);
  return { left, blocked: null, days: Array.from({ length }, (_, index) => shiftDay(today, index)) };
}

/**
 * How the time is divided. The start is remembered, so the phases move forward as the weeks pass instead of starting over.
 * @returns {Array<{name: string, from: string, to: string}>}
 */
export function planPhases({ today, preferences, left, start }) {
  const first = start && start <= today ? start : today, rules = P.phases;
  if (left == null) {
    const turn = shiftDay(first, rules.openFoundation), end = shiftDay(today, P.openDays - 1);
    return [{ name: 'foundation', from: first, to: shiftDay(turn, -1) }, { name: 'strengthen', from: turn, to: end }].filter(phase => phase.to >= phase.from);
  }
  const end = preferences.sat_date, length = daysBetween(first, end), final = shiftDay(end, -Math.min(P.finalDays, length));
  const practice = shiftDay(end, -Math.min(length, Math.max(P.finalDays, Math.min(rules.practiceMax, Math.round(length * rules.practice)))));
  const strengthen = shiftDay(first, Math.round(daysBetween(first, practice) * rules.foundation));
  return [['foundation', first, strengthen], ['strengthen', strengthen, practice], ['practice', practice, final], ['final', final, end]].map(([name, from, to]) => ({ name, from, to: shiftDay(to, -1) })).filter(phase => phase.to >= phase.from);
}
export const phaseOn = (phases, day) => phases.find(phase => day >= phase.from && day <= phase.to)?.name ?? phases.at(-1)?.name ?? 'foundation';

/** Days for a full practice test, on the weekday the student chose. The last one leaves a week to learn from it. */
export function practiceTestDays({ today, preferences, left, start, kept = [] }) {
  const wanted = preferences.practice_day === undefined ? 5 : preferences.practice_day;
  if (wanted == null) return [];
  const back = day => shiftDay(day, -((weekday(day) - wanted + 7) % 7)), near = (a, b) => Math.abs(daysBetween(a, b));
  const held = kept.filter(task => task.kind === 'practice_test' && (['done', 'skipped'].includes(task.status) || task.pinned)).map(task => task.day), days = [];
  if (left == null) for (let day = back(shiftDay(start ?? today, 27)); daysBetween(today, day) < P.openDays; day = shiftDay(day, 28)) days.push(day);
  else {
    // Close together near the test, then spread evenly back to the first weeks, so an early one shows where the student stands.
    let day = back(shiftDay(preferences.sat_date, -P.testGap));
    const close = P.testEvery.length, early = daysBetween(start ?? today, shiftDay(day, -P.testEvery.reduce((sum, gap) => sum + gap, 0))) - P.firstTest;
    const step = Math.max(28, 7 * Math.ceil(early / Math.max(1, P.testMax - close - 1) / 7));
    for (let index = 0; index < P.testMax && day > today; index++) { days.push(day); day = shiftDay(day, -(P.testEvery[index] ?? step)); }
  }
  // Soon after starting there is little to measure yet, unless the test itself is close.
  return days.sort().filter((day, index, all) => daysBetween(start ?? today, day) >= (all.length === 1 ? 2 : 10) && day > today && !held.some(other => near(other, day) < 8));
}

function mixFor(profile) {
  const measured = profile.domains.filter(domain => domain.graded >= CONFIG.evidence.domainKnown);
  const strong = measured.length >= 6 && measured.every(domain => domain.status === 'strong');
  return strong ? () => P.strongMix : phase => P.phaseMix[phase] ?? P.phaseMix.practice;
}

function sectionShares(profile, focus) {
  if (focus === 'reading' || focus === 'math') return { [READING]: focus === 'reading' ? P.focusShare : 1 - P.focusShare, [MATH]: focus === 'math' ? P.focusShare : 1 - P.focusShare };
  const need = section => profile.domains.filter(domain => domain.section === section).reduce((sum, domain) => sum + domain.weight * domainNeed(domain), 0);
  const shift = Math.max(-P.sectionShift, Math.min(P.sectionShift, (need(MATH) - need(READING)) * .4));
  return { [READING]: .5 - shift, [MATH]: .5 + shift };
}

/** Practice speaks louder than a report as it grows. An unknown domain is a reason to look, not a weakness. */
export function domainNeed(domain) {
  const trust = { none: 0, low: .3, medium: .75, high: 1 }[domain.confidence];
  const shown = domain.estimate == null ? 0 : 1 - domain.estimate;
  return trust * shown + (1 - trust) * (domain.report?.need ?? .4);
}

/** Difficulty for the first planned session on a skill and the ones after it. Each step up is only planned: new answers replace it. */
function ladderFor(skill) {
  if (skill.status === 'strong') return [['Hard', 'Medium']];
  if (skill.status === 'weak') return [['Easy', 'Medium'], ['Easy', 'Medium'], ['Medium', 'Easy'], ['Medium', 'Hard'], ['Hard', 'Medium']];
  const medium = skill.levels?.Medium, ready = skill.status === 'developing' && medium?.graded >= 4 && medium.correct / medium.graded >= .75;
  return ready ? [['Medium', 'Hard'], ['Hard', 'Medium']] : [['Medium', 'Easy'], ['Medium', 'Easy'], ['Medium', 'Hard'], ['Hard', 'Medium']];
}

/* ---- Candidates ---------------------------------------------------------- */

function skillCandidates(profile, inventory, today, planned) {
  return profile.domains.flatMap(domain => domain.skills.map(skill => {
    const unseen = unseenIn(inventory, skill.name, profile.seen);
    const pool = inventory.bySkill.get(skill.name) ?? [];
    if (pool.length < P.questions.min) return null;
    const base = { type: 'skill', skill: skill.name, domain: domain.name, section: domain.section, ladder: ladderFor(skill), unseen, pool: pool.length, seenOn: pool.map(item => profile.seen.get(item.key)).filter(Boolean) };
    const relevance = domain.weight / .25, stale = skill.last ? daysBetween(skill.last, today) : null, done = record(skill);
    const score = `${done.correct} of ${done.graded}`, where = done.recent ? 'in recent practice' : 'so far';
    if (skill.status === 'weak' || skill.status === 'developing') {
      const sure = skill.confidence === 'high' ? 1 : .85;
      return { ...base, intent: 'targeted', score: relevance * (1 - skill.estimate) * 2 * sure, basis: 'practice',
        reason: `You got ${score} right on this skill ${where}. More practice here should help most.` };
    }
    // The report covers domains, so its skills are worth checking, not yet known to be weak.
    if ((skill.status === 'unknown' || skill.status === 'early') && domain.report?.band && domain.report.band <= CONFIG.report.lowBand + 1 && !(domain.confidence === 'high' && domain.status === 'strong'))
      return { ...base, intent: 'targeted', score: relevance * domain.report.need, basis: 'report',
        reason: `Your report puts ${domain.name} in band ${domain.report.band} of 7. These questions check whether this skill is part of that.` };
    if (skill.status === 'unknown') return { ...base, intent: 'breadth', score: relevance * (.9 + (domain.report?.need ?? 0) * .3), basis: 'unknown', reason: 'You have not tried this skill yet.' };
    if (skill.status === 'early') return { ...base, intent: 'breadth', score: relevance * .8, basis: 'early', reason: `We only have ${count(skill.graded, 'first answer')} on this skill. A few more will show how well you know it.` };
    return { ...base, intent: 'breadth', score: relevance * Math.min(.9, .25 + (stale ?? 0) / 60), basis: 'strong', reason: `You do well here: ${score} right ${where}. A short set with harder questions keeps it fresh.` };
  }).filter(Boolean)).concat([READING, MATH].filter(section => (profile.totals.graded >= P.checkpointFrom / 2 || planned > P.openDays / 2) && DOMAINS.some(domain => domain.section === section && inventory.byDomain.has(domain.name))).map(section => ({
    type: 'mixed', skill: null, name: `mixed ${section}`, domain: null, section, ladder: [['Medium', 'Hard', 'Easy']], unseen: Infinity, pool: Infinity, intent: 'breadth', score: .45, basis: 'mixed',
    reason: 'Topics are mixed here, as they are on the test, so you also practice choosing the method.',
  })));
}

/* ---- Schedule ------------------------------------------------------------ */

/**
 * @param kept tasks already saved that the plan must respect: done, started, skipped or pinned.
 * @returns {{tasks: Array, summary: object, engine_version: number, evidence_key: string, blocked: string|null}}
 */
export function buildPlan({ profile, preferences = {}, report = null, questions = [], kept = [], today = profile.today, previous = null, days = null }) {
  const inventory = inventoryOf(questions), window = planWindow({ today, preferences, days }), notes = [];
  const start = previous?.started_on && previous.started_on <= today ? previous.started_on : today, phases = window.blocked ? [] : planPhases({ today, preferences, left: window.left, start });
  const key = evidenceKey({ profile, preferences, report });
  const finish = (tasks, extra = {}) => ({ tasks, blocked: window.blocked, engine_version: ENGINE_VERSION, evidence_key: key,
    summary: { ...describe({ tasks, kept, profile, window, preferences, today, notes, previous, start, phases }), ...extra } });
  if (window.blocked) return finish([]);
  if (!inventory.byDomain.size) { window.blocked = 'no_questions'; return finish([]); }

  const mixOn = mixFor(profile), shares = sectionShares(profile, preferences.focus);
  const candidates = skillCandidates(profile, inventory, today, window.days.length), items = reviewItems(profile.attempts).filter(item => inventory.byKey.has(item.key));
  const usedKeys = new Set(kept.map(task => task.task_key)), usedReview = new Set(kept.filter(task => OPEN.includes(task.status)).flatMap(task => task.objective?.keys ?? []));
  const placed = kept.filter(task => OPEN.includes(task.status) && task.day >= shiftDay(today, -7)).map(asPlaced);
  const probes = diagnosticQueue(profile, inventory, kept);
  const skillsIn = new Map([...inventory.byDomain].map(([name, list]) => [name, [...new Set(list.map(item => item.skill))]]));
  const tasks = [], limited = new Set(), testDays = new Set(practiceTestDays({ today, preferences, left: window.left, start, kept }));
  // What the plan has already used of each skill: how often, on which days, and how many new questions.
  const uses = new Map(), useOf = name => { if (!uses.has(name)) uses.set(name, { days: [], planned: 0, asked: 0, drawn: [] }); return uses.get(name); };
  for (const task of placed) if (task.name) useOf(task.name).days.push(task.day);
  const draw = (name, day, amount) => { const use = useOf(name); use.asked += amount; use.drawn.push([day, amount]); };
  // Mixed sets take questions from every skill in their topics, so they count too, with a little to spare.
  const drain = ({ objective, questions: size }, day) => {
    if (objective.type === 'skill') return draw(objective.skill, day, size);
    const names = objective.skills?.length ? null : objective.domains ?? (objective.rolling ? DOMAINS.map(domain => domain.name) : []);
    if (!names) { for (const name of objective.skills) draw(name, day, size / objective.skills.length); return; }
    const weight = names.reduce((sum, name) => sum + findDomain(name).weight, 0);
    for (const name of names) { const skills = skillsIn.get(name) ?? []; for (const skill of skills) draw(skill, day, 1.3 * size * findDomain(name).weight / weight / skills.length); }
  };
  let answered = profile.totals.graded, lastReview = placed.filter(task => task.kind === 'review').map(task => task.day).sort().at(-1) ?? null;
  let checkpoint = placed.filter(task => task.kind === 'checkpoint').at(-1)?.day ?? null, lastCheckpointSection = null, short = 0, unfilled = 0;

  for (const day of window.days) {
    // The first session is on the day the plan is made, even when that is usually a rest day.
    const usual = Number(preferences.day_minutes[weekday(day)]) || 0, total = usual || (day === start && day === today ? Math.min(...preferences.day_minutes.filter(value => value > 0)) : 0), held = placed.filter(task => task.day === day);
    // A full test takes the whole session of that day, however long the day usually is.
    if (testDays.has(day) && !held.length) { const saved = { task_key: `${day}:practice_test:bluebook`, day, position: 0, ...practiceTest([...testDays].indexOf(day), testDays.size) }; if (!usedKeys.has(saved.task_key)) { usedKeys.add(saved.task_key); tasks.push(saved); placed.push(asPlaced(saved)); answered += saved.questions; continue; } }
    if (!total || tasks.length >= P.maxTasks) continue;
    let budget = total - held.reduce((sum, task) => sum + task.minutes, 0);
    const eve = window.left != null && daysBetween(day, preferences.sat_date) === 1, final = window.left != null && daysBetween(day, preferences.sat_date) <= P.finalDays;
    if (eve) budget = Math.min(budget, P.lightMinutes);
    // The day is filled by time. A short day is still split, so it is not all one kind of work.
    const slots = Math.max((total < 25 ? 1 : total < 55 ? 2 : total < 100 ? 3 : 4) - held.length, Math.ceil(budget / P.sessionMinutes));
    let position = held.length;
    const phase = phaseOn(phases, day), week = placed.filter(task => task.day > shiftDay(day, -7) && task.day <= day), recent = placed.filter(task => task.day >= shiftDay(day, -7) && task.day <= day);
    const place = task => {
      const base = `${day}:${task.kind}:${slug(task.objective.skill ?? task.objective.section ?? 'mixed')}`;
      let name = base, copy = 2;
      while (usedKeys.has(name)) name = `${base}:${copy++}`;
      usedKeys.add(name);
      const saved = { task_key: name, day, position: position++, ...task };
      const mark = asPlaced(saved);
      tasks.push(saved); placed.push(mark); week.push(mark); recent.push(mark); budget -= saved.minutes; answered += saved.questions;
      if (mark.name) { const use = useOf(mark.name); use.days.push(day); use.planned++; }
      drain(saved, day);
      if (saved.kind === 'review') lastReview = day;
    };
    for (let slot = 0; slot < (eve ? 1 : slots + 8); slot++) {
      const least = secondsFor(null, profile.pace) * (position ? P.questions.min : .9) / 60;
      const room = eve ? budget : budget / Math.max(1, Math.min(slots - slot, Math.floor(budget / least)));
      if (room < least) { if (!held.length && !slot) short++; break; }
      const fits = (section, limit) => Math.min(limit, Math.floor(room * 60 / secondsFor(section, profile.pace)));
      const review = () => reviewTask({ items, day, used: usedReview, fits, profile })
        ?? (daysBetween(today, day) >= P.rollingReview && (!lastReview || daysBetween(lastReview, day) >= P.rollingReview) ? rollingReview({ fits, profile }) : null);
      if (eve) { place(lightTask({ review: review(), fits, profile })); continue; }
      // The starting check may use the whole day, so it is one sitting whenever it fits.
      if (probes.length && !final) { const task = diagnosticTask(probes, budget, profile); if (task) { place(task); continue; } }
      const studied = slot ? 0 : new Set(placed.filter(task => task.day <= day).map(task => task.day)).size;
      if (!slot && !final && answered >= P.checkpointFrom && !week.some(task => task.kind === 'practice_test') && (!checkpoint || daysBetween(checkpoint, day) >= P.checkpointEvery) && studied >= 2) {
        const section = lastCheckpointSection === READING || (lastCheckpointSection == null && shares[MATH] > shares[READING]) ? MATH : READING;
        const size = Math.min(P.questions.checkpoint, Math.floor(budget * 60 / secondsFor(section, profile.pace)));
        if (size >= P.checkpointMin) { checkpoint = day; lastCheckpointSection = section; place(checkpointTask(section, size, profile)); continue; }
      }
      const intent = pickIntent({ placed: recent, mix: final ? P.finalMix : mixOn(phase) });
      let task = null;
      for (const wanted of intent) {
        if (wanted === 'review') task = review();
        else task = practiceTask({ intent: wanted, candidates, week, day, shares, fits, profile, limited, useOf });
        if (task) break;
      }
      if (!task) break;
      place(task);
    }
    if (!eve && budget >= P.leftover) unfilled += budget;
  }
  if (short) notes.push('short_days');
  if (limited.size) notes.push('few_questions');
  if (candidates.length < profile.skills.length) notes.push('skills_out');
  if (unfilled) notes.push('unfilled');
  return finish(tasks, { unfilled });
}

const asPlaced = task => ({ day: task.day, kind: task.kind, minutes: task.minutes, section: task.objective?.section ?? null, domain: task.objective?.domain ?? null, skill: task.objective?.skill ?? null,
  name: task.objective?.skill ?? (task.objective?.basis === 'mixed' ? `mixed ${task.objective.section}` : null) });

function pickIntent({ placed, mix }) {
  const spent = { targeted: 0, breadth: 0, review: 0 };
  for (const task of placed) if (task.kind in spent) spent[task.kind] += task.minutes;
  const total = spent.targeted + spent.breadth + spent.review;
  return Object.keys(mix).map(name => [name, mix[name] * (total + 20) - spent[name]]).sort((a, b) => b[1] - a[1]).map(entry => entry[0]);
}

const nameOf = item => item.skill ?? item.name;
/** Questions a skill can still give on a day: all of them, less the ones answered or planned too recently to repeat. */
function roomFor(item, day, use) {
  if (item.unseen === Infinity) return Infinity;
  const recent = shiftDay(day, -P.refillDays);
  while (use.drawn.length && use.drawn[0][0] <= recent) use.drawn.shift();
  const left = Math.floor(item.pool - item.seenOn.filter(seen => seen > recent).length - use.drawn.reduce((sum, entry) => sum + entry[1], 0));
  return left - P.poolMargin >= P.questions.min ? left - P.poolMargin : 0;
}
const usedUp = (item, use) => item.unseen !== Infinity && item.unseen - use.asked < P.questions.min;

function practiceTask({ intent, candidates, week, day, shares, fits, profile, limited, useOf }) {
  const rooms = new Map(), room = item => { if (!rooms.has(item)) rooms.set(item, roomFor(item, day, useOf(nameOf(item)))); return rooms.get(item); };
  const time = section => week.filter(task => task.section === section).reduce((sum, task) => sum + task.minutes, 0), total = time(READING) + time(MATH) + 20;
  const sections = [READING, MATH].sort((a, b) => (shares[b] * total - time(b)) - (shares[a] * total - time(a)) || (a === READING ? -1 : 1));
  // The section that is behind decides first. Within it the wanted kind of work comes first, then the other kind.
  const pools = [candidates.filter(item => item.section === sections[0] && item.intent === intent), candidates.filter(item => item.section === sections[0]), candidates.filter(item => item.intent === intent), candidates];
  // A topic over its share waits until nothing else fits.
  // A week with hours to fill may return to a skill more often, after everything else has been offered.
  for (const [pool, strict, limit = P.skillPerWeek] of [...pools.map(pool => [pool, true]), ...pools.map(pool => [pool, false]), [candidates, false, P.skillPerBusyWeek]]) {
    const section = pool[0]?.section, spent = time(section);
    // Never the same skill twice in one day, and only so often in a week.
    const open = pool.filter(item => { const mine = week.filter(task => task.name === nameOf(item)); return mine.length < limit && !mine.some(task => task.day === day) && room(item) > 0; });
    const capped = open.filter(item => { if (!item.domain) return true; const mine = week.filter(task => task.domain === item.domain).reduce((sum, task) => sum + task.minutes, 0); return spent < 60 ? mine <= 30 : mine / spent <= P.domainCap; });
    const choice = (strict ? capped : open).map(item => {
      const used = useOf(nameOf(item)).days.filter(other => other <= day), near = used.some(other => daysBetween(other, day) <= 1);
      const domainUse = item.domain ? week.filter(task => task.domain === item.domain).length : 0;
      return { item, value: item.score / (1 + used.length) / (1 + domainUse * .5) * (near ? P.repeatPenalty : 1) * (usedUp(item, useOf(nameOf(item))) ? P.usedUpPenalty : 1) };
    }).sort((a, b) => b.value - a.value || nameOf(a.item).localeCompare(nameOf(b.item)))[0]?.item;
    if (!choice) continue;
    const use = useOf(nameOf(choice)), levels = choice.ladder[Math.min(use.planned, choice.ladder.length - 1)];
    const size = Math.min(fits(choice.section, choice.intent === 'breadth' ? P.questions.breadth : P.questions.max), room(choice));
    if (size < 1) continue;
    if (usedUp(choice, use)) limited.add(choice.skill);
    if (choice.type === 'mixed') return { kind: 'breadth', title: `Mixed ${choice.section === MATH ? 'Math' : 'Reading & Writing'}`, reason: choice.reason, questions: size, minutes: minutesFor(size, choice.section, profile.pace),
      objective: { type: 'mixed', section: choice.section, domains: DOMAINS.filter(domain => domain.section === choice.section).map(domain => domain.name), levels, basis: 'mixed' } };
    return { kind: choice.intent, title: choice.skill, reason: reasonFor(choice, use.planned, levels), questions: size, minutes: minutesFor(size, choice.section, profile.pace),
      objective: { type: 'skill', skill: choice.skill, domain: choice.domain, section: choice.section, levels, basis: choice.basis } };
  }
  return null;
}

/** Later sessions on a skill say where they sit, so the tenth does not claim the skill is untried. */
function reasonFor(item, before, levels) {
  if (!before) return item.reason;
  const step = `Session ${before + 1} on this skill${levels[0] === 'Hard' ? ', with harder questions' : ''}.`;
  if (item.basis === 'report') return `${item.reason.split('. ')[0]}. ${step}`;
  return ['unknown', 'early'].includes(item.basis) ? `${step} Coming back after a gap helps it stick.` : `${item.reason} ${step}`;
}

/** Planned before anyone knows what will be missed. The questions are chosen from what is due when it starts. */
function rollingReview({ fits, profile }) {
  const questions = fits(null, CONFIG.review.perTask);
  return questions < 1 ? null : { kind: 'review', title: 'Review recent mistakes', reason: 'Questions you miss before this day come back here. We choose them when you start.', questions, minutes: minutesFor(questions, null, profile.pace), objective: { type: 'review', section: null, keys: [], skills: [], rolling: true, basis: 'review' } };
}

export const TEST = { questions: 98, minutes: 134 };
function practiceTest(index, total) {
  return { kind: 'practice_test', title: 'Full practice test', ...TEST, reason: index === total - 1 && total > 1 ? 'Your last full test before the real one, with time left to learn from it. Take it in Bluebook, then add your scores.'
    : `A full, timed test in College Board’s free Bluebook app. Add your scores afterwards and the plan uses them.`, objective: { type: 'bluebook', section: null, basis: 'bluebook' } };
}

function reviewTask({ items, day, used, fits, profile }) {
  const due = dueOn(items, day).filter(item => !used.has(item.key));
  if (!due.length) return null;
  // One section at a time keeps the session focused; the section with more waiting goes first.
  const bySection = section => due.filter(item => (findDomain(item.domain)?.section ?? READING) === section);
  const section = bySection(MATH).length > bySection(READING).length ? MATH : READING, size = fits(section, P.questions.max);
  const chosen = bySection(section).slice(0, Math.min(CONFIG.review.perTask, size));
  if (!chosen.length) return null;
  for (const item of chosen) used.add(item.key);
  const skills = [...new Set(chosen.map(item => item.skill).filter(Boolean))], total = Math.min(size, Math.max(chosen.length, skills.length ? CONFIG.review.fillTo : 0)), extra = total - chosen.length;
  const again = chosen.filter(item => item.state === 'returning').length;
  const first = again === chosen.length ? `${count(again, 'question')} you got right on a second try ${again === 1 ? 'is' : 'are'} due for one more check` : `${count(chosen.length, 'question')} you missed ${chosen.length === 1 ? 'is' : 'are'} ready to try again`;
  return { kind: 'review', title: `Review ${section === MATH ? 'Math' : 'Reading & Writing'} mistakes`, questions: total, minutes: minutesFor(total, section, profile.pace),
    reason: `${first}. ${extra ? `The set adds ${count(extra, 'new question')} on the same ${skills.length === 1 ? 'skill' : 'skills'}.` : 'A gap before retrying shows what you really remember.'}`,
    objective: { type: 'review', section, keys: chosen.map(item => item.key), skills, basis: 'review' } };
}

function lightTask({ review, fits, profile }) {
  if (review) return { ...review, kind: 'light', title: 'Light review before test day', reason: 'Your test is tomorrow. A few familiar questions are enough, then rest.' };
  const questions = Math.max(1, fits(null, 6));
  return { kind: 'light', title: 'Light review before test day', reason: 'Your test is tomorrow. A few easier questions are enough, then rest.', questions, minutes: minutesFor(questions, null, profile.pace), objective: { type: 'mixed', domains: DOMAINS.map(domain => domain.name), levels: ['Easy'], basis: 'final' } };
}

function checkpointTask(section, size, profile) {
  return { kind: 'checkpoint', title: `${section === MATH ? 'Math' : 'Reading & Writing'} checkpoint`, questions: size, minutes: minutesFor(size, section, profile.pace),
    reason: 'A timed set across every topic in the section. It shows whether your practice holds up when topics are mixed.',
    objective: { type: 'mixed', section, domains: DOMAINS.filter(domain => domain.section === section).map(domain => domain.name), levels: ['Medium', 'Hard', 'Easy'], seconds: Math.round(size * P.pace[section]), basis: 'checkpoint' } };
}

/* ---- Starting point ------------------------------------------------------ */

/** The domains that still need a first look, sections alternating. Students with enough history skip this. */
export function diagnosticQueue(profile, inventory, kept = []) {
  const covered = new Set(kept.filter(task => task.kind === 'diagnostic' && OPEN.includes(task.status)).flatMap(task => task.objective?.domains ?? []));
  const missing = profile.domains.filter(domain => domain.graded < CONFIG.evidence.domainKnown && !covered.has(domain.name) && inventory.byDomain.has(domain.name));
  if (profile.totals.graded >= P.diagnosticSkip && missing.length <= 1) return [];
  const need = domain => (domain.report?.band && domain.report.band <= CONFIG.report.lowBand + 1) ? 1 : 0;
  const lists = [READING, MATH].map(section => missing.filter(domain => domain.section === section).sort((a, b) => need(b) - need(a) || (b.report?.need ?? 0) - (a.report?.need ?? 0)));
  const queue = [];
  for (let index = 0; index < 4; index++) for (const list of lists) if (list[index]) queue.push({ name: list[index].name, section: list[index].section, questions: (need(list[index]) ? P.diagnosticProbe : P.diagnosticPer) - list[index].graded });
  return queue;
}

function diagnosticTask(queue, minutes, profile) {
  const size = Math.min(24, Math.floor(minutes * 60 / checkSeconds(null, profile.pace))), chosen = [];
  let total = 0;
  while (queue.length && (total + queue[0].questions <= size || (!chosen.length && size >= 1))) { const next = queue.shift(), questions = Math.min(next.questions, Math.max(1, size)); chosen.push({ ...next, questions }); total += questions; }
  if (!chosen.length) return null;
  const sections = new Set(chosen.map(item => item.section)), section = sections.size === 1 ? chosen[0].section : null, reported = chosen.some(item => profile.domains.find(domain => domain.name === item.name)?.report?.band);
  return { kind: 'diagnostic', title: chosen.length === 8 ? 'Starting check' : `Starting check: ${count(chosen.length, 'topic')}`, questions: total, minutes: Math.max(1, Math.ceil(total * checkSeconds(null, profile.pace) / 60)),
    reason: reported ? 'Your report gives a level for each topic. These questions show which skills need the work. This is not an SAT score.' : 'A few questions from each topic show where to begin. This is not an SAT score.',
    objective: { type: 'diagnostic', section, domains: chosen.map(item => item.name), per: Object.fromEntries(chosen.map(item => [item.name, item.questions])), basis: 'diagnostic' } };
}

/** A starting check the student can take at once, with or without a plan. `length` is 'full' (24), 'standard' (16) or 'short' (8). */
export function startingCheck({ length = 'standard', pace } = {}) {
  const questions = { full: 24, standard: 16, short: 8 }[length];
  return { kind: 'diagnostic', title: 'Starting check', questions, minutes: Math.ceil(questions * checkSeconds(null, pace) / 60), reason: 'A few questions from each topic show where to begin. This is not an SAT score.',
    objective: { type: 'diagnostic', section: null, domains: DOMAINS.map(domain => domain.name), per: Object.fromEntries(DOMAINS.map(domain => [domain.name, questions / 8])), levels: ['Medium', 'Easy', 'Hard'], basis: 'diagnostic' } };
}

/* ---- One suggestion without a plan ---------------------------------------- */

/** The most useful thing to do right now, for students who have not made a plan. */
export function suggestNow({ profile, questions, preferences = {} }) {
  const inventory = inventoryOf(questions);
  if (!inventory.byDomain.size) return null;
  if (profile.totals.graded < P.diagnosticSkip) return startingCheck({ pace: profile.pace });
  const plan = buildPlan({ profile, questions, preferences: { ...preferences, sat_date: null, day_minutes: [25, 25, 25, 25, 25, 25, 25], practice_day: null }, days: 2 });
  return plan.tasks[0] ?? null;
}

/* ---- What the student is told -------------------------------------------- */

export const BLUEBOOK = 'https://satsuite.collegeboard.org/practice/bluebook';

function describe({ tasks, kept, profile, window, preferences, today, notes, previous, start, phases }) {
  const upcoming = [...tasks, ...kept.filter(task => task.status === 'planned' && task.day >= today)], minutes = upcoming.reduce((sum, task) => sum + task.minutes, 0);
  const domains = {}, kinds = {}, sections = { [READING]: 0, [MATH]: 0 };
  for (const task of upcoming) {
    kinds[task.kind] = (kinds[task.kind] ?? 0) + task.minutes;
    const names = task.objective?.domain ? [[task.objective.domain, 1]] : task.objective?.domains?.length ? share(100, task.objective.domains.map(name => [name, task.objective.per?.[name] ?? findDomain(name).weight])).map(([name, part]) => [name, part / 100]) : [];
    for (const [name, part] of names) domains[name] = Math.round((domains[name] ?? 0) + task.minutes * part);
    if (task.objective?.section) sections[task.objective.section] += task.minutes;
    else { sections[READING] += task.minutes / 2; sections[MATH] += task.minutes / 2; }
  }
  const left = window.left, milestones = [];
  for (const task of tasks.filter(item => item.kind === 'checkpoint').slice(0, 2)) milestones.push({ kind: 'checkpoint', day: task.day, title: task.title });
  for (const task of upcoming.filter(item => item.kind === 'practice_test')) milestones.push({ kind: 'practice_test', day: task.day, title: task.title });
  if (left > 0) milestones.push({ kind: 'test', day: preferences.sat_date, title: 'SAT' });
  milestones.sort((a, b) => a.day.localeCompare(b.day));
  return { made_on: today, started_on: start, phases, phase: phaseOf(profile, left), minutes, tasks: upcoming.length, domains, kinds, sections: Object.fromEntries(Object.entries(sections).map(([name, value]) => [name, Math.round(value)])),
    milestones, notes, evidence: { graded: profile.totals.graded, report: profile.hasReport }, skills: skillLetters(profile), change: explainChange(previous, { domains, minutes }) };
}

export function phaseOf(profile, left) {
  if (left != null && left <= P.finalDays) return 'final';
  if (profile.measuredDomains < 6) return 'baseline';
  if (left != null && left <= 14) return 'mixed';
  return profile.domains.some(domain => ['weak', 'developing'].includes(domain.status)) ? 'foundation' : 'mixed';
}

/** One plain sentence about a real difference between two plans, or null when nothing worth saying changed. */
export function explainChange(previous, next) {
  if (!previous?.minutes || !next.minutes) return null;
  const part = (plan, name) => (plan.domains?.[name] ?? 0) / plan.minutes;
  const moves = DOMAINS.map(domain => [domain.name, part(next, domain.name) - part(previous, domain.name)]).sort((a, b) => b[1] - a[1]);
  const [up, gain] = moves[0], [down, loss] = moves.at(-1);
  if (gain < .08) return null;
  return `Your upcoming sessions now spend more time on ${up}${loss < -.08 ? ` and less on ${down}` : ''}. Finished sessions stay as they are.`;
}

/* ---- Lifecycle ----------------------------------------------------------- */

/** Whether to work out new sessions, and why. */
export function replanReason({ plan, tasks, today, key, preferences, profile }) {
  if (!plan || plan.status !== 'active') return null;
  if (preferences.sat_date && preferences.sat_date <= today) return null;
  if (plan.engine_version !== ENGINE_VERSION) return 'engine';
  if (plan.evidence_key !== key) return 'settings';
  if (evidenceShift(plan.summary?.skills, profile)) return 'evidence';
  if (tasks.some(task => task.status === 'planned' && task.day < today)) return 'missed';
  const last = tasks.filter(task => OPEN.includes(task.status)).reduce((latest, task) => task.day > latest ? task.day : latest, today);
  // The plan already reaches the test. Without a date it is topped up once a month of it has gone by.
  const short = preferences.sat_date ? daysBetween(last, preferences.sat_date) > 8 : daysBetween(today, last) < P.openDays / 2;
  return short && (plan.summary?.made_on ?? '') < today ? 'horizon' : null;
}

/** Practice the student chose alone that already does a planned task. Each session can count once. */
export function matchVoluntary({ tasks, attempts, today }) {
  const taken = new Set(tasks.map(task => task.session_key).filter(Boolean)), sessions = new Map();
  for (const attempt of attempts) {
    if (attempt.day !== today || attempt.outcome === 'unanswered' || attempt.type === 'room_together' || !attempt.session || taken.has(String(attempt.session)) || !attempt.skill) continue;
    const name = `${attempt.session}|${attempt.skill}`;
    sessions.set(name, (sessions.get(name) ?? 0) + 1);
  }
  const matches = [];
  for (const task of tasks.filter(item => item.status === 'planned' && item.day === today && item.objective?.skill)) {
    const found = [...sessions].find(([name, answered]) => name.endsWith(`|${task.objective.skill}`) && answered >= task.questions && !taken.has(name.split('|')[0]));
    if (found) { const session = found[0].split('|')[0]; taken.add(session); matches.push({ task: task.id, session }); }
  }
  return matches;
}

export const OUTCOME_LABELS = { correct: 'Correct', incorrect: 'Incorrect', unanswered: 'Unanswered', ungraded: 'Ungraded' };
export const percent = (part, total) => total > 0 ? Math.round(100 * part / total) : null;
export const duration = seconds => seconds == null ? '—' : seconds < 60 ? `${Math.round(seconds)}s` : `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;

export function questionOutcome(question) {
  if (question.userAnswer == null || String(question.userAnswer).trim() === '') return 'unanswered';
  if (question.isCorrect == null) return 'ungraded';
  return question.isCorrect ? 'correct' : 'incorrect';
}

export function summarizeOutcomes(rows, outcomeOf = row => row.outcome) {
  const counts = { correct: 0, incorrect: 0, unanswered: 0, ungraded: 0 };
  for (const row of rows) counts[outcomeOf(row)]++;
  const answered = counts.correct + counts.incorrect + counts.ungraded;
  const graded = counts.correct + counts.incorrect;
  return { ...counts, total: rows.length, answered, graded,
    score: percent(counts.correct, rows.length - counts.ungraded),
    accuracy: percent(counts.correct, graded), completion: percent(answered, rows.length) };
}

export function groupRows(rows, keyOf) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row) || 'Unclassified';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}

export function timingStats(rows) {
  const values = rows.map(row => row.active_seconds).filter(value => value != null && Number.isFinite(Number(value)) && Number(value) >= 0)
    .map(Number).sort((a, b) => a - b);
  if (!values.length) return null;
  const total = values.reduce((sum, value) => sum + value, 0);
  const quantile = fraction => {
    const index = (values.length - 1) * fraction;
    const low = Math.floor(index);
    return values[low] + (values[Math.ceil(index)] - values[low]) * (index - low);
  };
  return { count: values.length, total, mean: total / values.length, median: quantile(.5), lower: quantile(.25), upper: quantile(.75) };
}

export function makeDayKey(timeZone) {
  let format;
  const setup = zone => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
  try { format = setup(timeZone); } catch { format = setup(undefined); }
  return value => value && Number.isFinite(new Date(value).valueOf()) ? format.format(new Date(value)) : null;
}

export function shiftDay(key, days) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function aggregateActivity(rows, dayKey, fullSession = () => false, inRange = () => true) {
  const days = new Map();
  const completed = new Set();
  const getDay = day => {
    if (!days.has(day)) days.set(day, { day, correct: 0, incorrect: 0, ungraded: 0, questions: 0, sessions: 0, time: 0, quizIds: new Set() });
    return days.get(day);
  };
  for (const row of rows) {
    const date = dayKey(row.activity_at);
    const timed = row.active_seconds != null && Number(row.active_seconds) > 0;
    if (date && (row.outcome !== 'unanswered' || timed)) {
      const day = getDay(date);
      day.quizIds.add(row.quiz_id);
      if (row.outcome !== 'unanswered') { day.questions++; day[row.outcome]++; }
      if (timed && !fullSession(row)) day.time += Number(row.active_seconds);
    }
    const completion = dayKey(row.completed_at);
    if (completion && inRange(completion) && !completed.has(row.quiz_id)) {
      completed.add(row.quiz_id);
      const day = getDay(completion);
      day.sessions++;
      day.quizIds.add(row.quiz_id);
      if (fullSession(row)) day.time += Number(row.session_seconds) || 0;
    }
  }
  return days;
}

export function streaks(days, today) {
  const active = [...days.keys()].filter(day => day <= today).sort();
  let longest = 0, run = 0, prior;
  for (const day of active) {
    run = prior && shiftDay(prior, 1) === day ? run + 1 : 1;
    longest = Math.max(run, longest);
    prior = day;
  }
  const current = prior === today || prior === shiftDay(today, -1) ? run : 0;
  return { current, longest, active: active.length };
}

export function practiceProgress(attempts) {
  const unique = new Map();
  for (const attempt of attempts) {
    if (!attempt.question_key) continue;
    const key = `${attempt.source}:${attempt.question_key}`;
    if (!unique.has(key)) unique.set(key, []);
    unique.get(key).push(attempt);
  }
  let gradedLatest = 0, correctLatest = 0, missed = 0, retried = 0, recovered = 0;
  for (const history of unique.values()) {
    history.sort((a, b) => new Date(a.activity_at) - new Date(b.activity_at));
    const graded = history.filter(row => ['correct', 'incorrect'].includes(row.outcome));
    if (graded.length) gradedLatest++;
    if (graded.at(-1)?.outcome === 'correct') correctLatest++;
    const firstMiss = graded.findIndex(row => row.outcome === 'incorrect');
    if (firstMiss < 0) continue;
    missed++;
    if (history.some(row => new Date(row.activity_at) > new Date(graded[firstMiss].activity_at))) retried++;
    if (graded.some(row => row.outcome === 'correct' && new Date(row.activity_at) > new Date(graded[firstMiss].activity_at))) recovered++;
  }
  return { unique: unique.size, gradedLatest, correctLatest, missed, retried, recovered };
}

/* ---- Period, difficulty and comparison helpers for the chart kit ------- */

/** Published digital SAT timing: 64 min / 54 questions and 70 min / 44 questions. */
export const SAT_PACE = { 'Reading & Writing': 71, Math: 95 };
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
export const sectionLabel = section => /math/i.test(section || '') ? 'Math' : /read|writ|english|verbal/i.test(section || '') ? 'Reading & Writing' : null;

/** "7h 32m" for totals, "46s" / "1m 14s" below ten minutes. */
export function studyTime(seconds) {
  if (seconds == null) return '—';
  const total = Math.round(seconds);
  if (total < 60) return `${total}s`;
  if (total < 600) return `${Math.floor(total / 60)}m${total % 60 ? ` ${total % 60}s` : ''}`;
  const minutes = Math.round(total / 60);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`;
}

export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
/** Monday of the week that holds `key`. */
export const weekStart = key => shiftDay(key, -((new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7));

/** The equally long range that ends the day before `from`. */
export function previousRange(from, to) {
  if (!from || !to) return null;
  const length = daysBetween(from, to) + 1;
  return { from: shiftDay(from, -length), to: shiftDay(from, -1) };
}

/** Consecutive periods covering the range: days, weeks, fortnights or months, never more than `max`. */
export function periodStarts(from, to, max = 12) {
  const span = daysBetween(from, to) + 1;
  if (span <= Math.min(max, 10)) return { unit: 'day', starts: Array.from({ length: span }, (_, index) => shiftDay(from, index)) };
  const first = weekStart(from);
  const weeks = Math.floor(daysBetween(first, to) / 7) + 1;
  for (const [unit, size] of [['week', 1], ['fortnight', 2]]) {
    const count = Math.ceil(weeks / size);
    if (count <= max) return { unit, starts: Array.from({ length: count }, (_, index) => shiftDay(first, index * size * 7)) };
  }
  const [year, month] = from.split('-').map(Number);
  const [endYear, endMonth] = to.split('-').map(Number);
  const months = (endYear - year) * 12 + endMonth - month + 1;
  const step = Math.ceil(months / max);
  return { unit: 'month', step, starts: Array.from({ length: Math.ceil(months / step) }, (_, index) => {
    const at = year * 12 + month - 1 + index * step;
    return `${Math.floor(at / 12)}-${String(at % 12 + 1).padStart(2, '0')}-01`;
  }) };
}

const emptySplit = () => ({ Hard: 0, Medium: 0, Easy: 0, Unrated: 0 });
export function difficultySplit(rows) {
  const split = { correct: emptySplit(), incorrect: emptySplit(), unanswered: 0, ungraded: 0, total: rows.length };
  for (const row of rows) {
    if (row.outcome === 'unanswered' || row.outcome === 'ungraded') split[row.outcome]++;
    else split[row.outcome][DIFFICULTIES.includes(row.difficulty) ? row.difficulty : 'Unrated']++;
  }
  return split;
}

/** One entry per period, including quiet ones, so gaps in practice stay visible. */
export function outcomePeriods(rows, dayKey, from, to, max = 12) {
  const { unit, starts } = periodStarts(from, to, max);
  const buckets = starts.map((start, index) => ({ start, end: index + 1 < starts.length ? shiftDay(starts[index + 1], -1) : to, rows: [] }));
  for (const row of rows) {
    const day = dayKey(row.activity_at);
    if (!day || day < from || day > to) continue;
    buckets.findLast(bucket => bucket.start <= day)?.rows.push(row);
  }
  return buckets.map(bucket => ({ ...bucket, unit, ...difficultySplit(bucket.rows), timing: timingStats(bucket.rows) }));
}

/** Average seconds and share of the time spent, for each difficulty. */
export function timeByDifficulty(rows) {
  const overall = timingStats(rows);
  return { mean: overall?.mean ?? null, count: overall?.count ?? 0, levels: DIFFICULTIES.map(difficulty => {
    const timing = timingStats(rows.filter(row => row.difficulty === difficulty));
    return { difficulty, mean: timing?.mean ?? null, count: timing?.count ?? 0, share: overall?.total ? (timing?.total ?? 0) / overall.total : 0 };
  }) };
}

/** Skills with enough graded answers to act on, weakest first. */
export function weakestSkills(rows, { minimum = 5, limit = 3, below = 80 } = {}) {
  return [...groupRows(rows.filter(row => row.skill), row => `${row.section}|${row.domain}|${row.skill}`).values()]
    .map(group => ({ section: group[0].section, domain: group[0].domain, skill: group[0].skill, ...summarizeOutcomes(group), timing: timingStats(group) }))
    .filter(group => group.graded >= minimum && group.accuracy < below)
    .sort((a, b) => a.accuracy - b.accuracy || b.graded - a.graded).slice(0, limit);
}

/** Everything the headline needs for one date range. `fullCounts` maps quiz_id to its total question count. */
export function rangeFigures(rows, dayKey, from, to, fullCounts) {
  const inRange = day => !!day && (!from || day >= from) && day <= to;
  const matching = rows.filter(row => inRange(dayKey(row.activity_at)));
  const sessions = [...groupRows(matching, row => row.quiz_id)].filter(([, group]) => inRange(dayKey(group[0].completed_at)))
    .map(([id, group]) => ({ id, rows: group, day: dayKey(group[0].completed_at), completedAt: group[0].completed_at, full: fullCounts.get(id) === group.length, ...summarizeOutcomes(group) }))
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)));
  const timedSessions = new Set(sessions.filter(session => session.full && session.rows[0].session_seconds != null).map(session => session.id));
  const days = aggregateActivity(matching, dayKey, row => timedSessions.has(row.quiz_id), inRange);
  return { rows: matching, sessions, days, stats: summarizeOutcomes(matching), time: [...days.values()].reduce((sum, day) => sum + day.time, 0) };
}

/** A useful name for a quiz the student never named: its skill, topic or section. */
export function describeTopics(rows) {
  const names = key => [...new Set(rows.map(row => row[key]).filter(Boolean))];
  const skills = names('skill'), domains = names('domain'), sections = names('section');
  const title = skills.length === 1 ? skills[0] : domains.length === 1 ? domains[0] : sections.length === 1 ? sections[0] : rows.length ? 'Mixed practice' : null;
  const detail = skills.length === 1 ? domains[0] : domains.length === 1 ? `${skills.length} skills` : domains.length > 2 ? `${domains[0]}, ${domains[1]} and ${domains.length - 2} more` : domains.join(', ');
  return { title, detail: detail || '' };
}

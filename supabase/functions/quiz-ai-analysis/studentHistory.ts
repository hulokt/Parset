export type HistoryRow = { quiz_id: string; completed_at: string; skill: string | null; difficulty: string | null; outcome: string; active_seconds: number | string | null };
export type EarlierReport = { completed_at: string; report: unknown };
type QuizSkill = { skill: string | null; outcome: string };

const RECENT_SESSIONS = 5;
const MIN_ATTEMPTS = 4;

function accuracy(rows: Array<{ outcome: string }>): number | null {
  const graded = rows.filter(row => row.outcome !== "ungraded");
  return graded.length ? Math.round(100 * graded.filter(row => row.outcome === "correct").length / graded.length) : null;
}

/** Skills an earlier report asked the student to practise. */
function prioritySkills(value: unknown): string[] {
  const report = value && typeof value === "object" ? value as Record<string, any> : {};
  const found = [
    ...(Array.isArray(report.patterns) ? report.patterns.map((item: any) => item?.skill) : []),
    ...(Array.isArray(report.plan) ? report.plan.map((item: any) => item?.skill) : []),
    ...(Array.isArray(report.next_practice?.skills) ? report.next_practice.skills : []),
  ].filter((skill): skill is string => typeof skill === "string" && skill.length > 0);
  return [...new Set(found)].slice(0, 3);
}

/**
 * Aggregates from quizzes finished before this one. Returns null without any.
 * `rows` holds only the signed-in student's own answers.
 */
export function buildStudentHistory(rows: HistoryRow[], quizSkills: string[], earlier: EarlierReport | null = null) {
  if (!rows.length) return null;
  const finished = new Map<string, number>();
  for (const row of rows) finished.set(row.quiz_id, Date.parse(row.completed_at));
  const sessions = [...finished].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const recent = new Set(sessions.slice(0, RECENT_SESSIONS));

  const bySkill = new Map<string, HistoryRow[]>();
  for (const row of rows) if (row.skill) bySkill.set(row.skill, [...(bySkill.get(row.skill) ?? []), row]);

  const skills = [...new Set(quizSkills)].flatMap(skill => {
    const all = bySkill.get(skill);
    if (!all) return [];
    const latest = all.filter(row => recent.has(row.quiz_id)), older = all.filter(row => !recent.has(row.quiz_id));
    const recentAccuracy = latest.length >= MIN_ATTEMPTS ? accuracy(latest) : null, olderAccuracy = older.length >= MIN_ATTEMPTS ? accuracy(older) : null;
    return [{ skill, attempts: all.length, accuracy_percent: accuracy(all), recent_accuracy_percent: recentAccuracy,
      change_points: recentAccuracy != null && olderAccuracy != null ? recentAccuracy - olderAccuracy : null }];
  });

  const repeated_misses = [...bySkill].map(([skill, list]) => {
    const missed = list.filter(row => row.outcome === "incorrect");
    return { skill, missed_questions: missed.length, quizzes: new Set(missed.map(row => row.quiz_id)).size };
  }).filter(item => item.quizzes >= 3).sort((a, b) => b.missed_questions - a.missed_questions).slice(0, 5);

  const usual_seconds = Object.fromEntries(["Easy", "Medium", "Hard"].flatMap(level => {
    const times = rows.filter(row => row.difficulty === level && row.active_seconds != null).map(row => Number(row.active_seconds)).filter(value => value > 0);
    return times.length >= MIN_ATTEMPTS ? [[level, Math.round(times.reduce((sum, value) => sum + value, 0) / times.length)]] : [];
  }));

  const since = earlier ? Date.parse(earlier.completed_at) : NaN;
  const earlier_priorities = Number.isFinite(since) ? prioritySkills(earlier!.report).map(skill => {
    const list = bySkill.get(skill) ?? [];
    const before = list.filter(row => Date.parse(row.completed_at) <= since), after = list.filter(row => Date.parse(row.completed_at) > since);
    return { skill, accuracy_then_percent: accuracy(before), accuracy_since_percent: accuracy(after), attempts_since: after.length };
  }) : [];

  return { sessions: sessions.length, questions: rows.length, accuracy_percent: accuracy(rows), skills, repeated_misses, usual_seconds, earlier_priorities };
}

/** This quiz beside earlier results, for skills with enough answers to compare. */
export function compareSkills(history: ReturnType<typeof buildStudentHistory>, quiz: QuizSkill[]) {
  return (history?.skills ?? []).flatMap(item => {
    const now = quiz.filter(row => row.skill === item.skill), quiz_accuracy = accuracy(now);
    return item.attempts >= MIN_ATTEMPTS && item.accuracy_percent != null && now.length >= 2 && quiz_accuracy != null
      ? [{ skill: item.skill, before_accuracy: item.accuracy_percent, quiz_accuracy, before_attempts: item.attempts, quiz_attempts: now.length }] : [];
  }).sort((a, b) => Math.abs(b.quiz_accuracy - b.before_accuracy) - Math.abs(a.quiz_accuracy - a.before_accuracy)).slice(0, 4);
}

const clip = (value: string, max: number) => value.length <= max ? value : `${value.slice(0, max)}…`;

/** The start of an explanation, plus the part about the choice the student picked. */
export function explanationFor(explanation: string, answer: unknown, lead = 420, about = 360): string {
  const letter = /^[A-D]$/i.test(String(answer ?? "").trim()) ? String(answer).trim().toUpperCase() : null;
  const at = letter ? explanation.search(new RegExp(`Choice ${letter} (is|may|does|results|can)`)) : -1;
  return at >= lead ? `${clip(explanation, lead)} ${clip(explanation.slice(at), about)}` : clip(explanation, lead + about);
}

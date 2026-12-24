// Everything Home and the plan page show, worked out from the student's own records.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { canonicalCatalogIdForWrite, getAllCatalogPreviews } from '../../lib/localCatalog';
import { hydrateFullQuestionsInOrderForQuiz } from '../../lib/questionDetailFetch';
import { daysBetween, makeDayKey } from '../analytics/studyPerformance';
import { usePerformanceRows } from '../analytics/usePerformanceRows';
import { buildProfile, evidenceKey } from './engine/evidence';
import { buildPlan, matchVoluntary, replanReason, suggestNow } from './engine/planner';
import { dueOn, reviewItems } from './engine/review';
import { selectQuestions } from './engine/select';
import { activeReport, attachSession, creditTask, refreshStudy, savePlan, StudyError, useStudyStore } from './studyStore';

/** Tasks a new plan has to respect. Open sessions from past days are left behind, not carried forward. */
export const keptTasks = (tasks, today) => tasks.filter(task => task.status !== 'planned' || task.pinned || task.day < today).map(task => task.status === 'planned' && task.day < today ? { ...task, status: 'missed' } : task);

function useToday(zone) {
  const [today, setToday] = useState(() => makeDayKey(zone)(new Date()));
  useEffect(() => {
    const check = () => setToday(makeDayKey(zone)(new Date()));
    check();
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [zone]);
  return today;
}

export default function useStudy({ onStartQuiz, onResumeQuiz } = {}) {
  const { user } = useAuth(), userId = user?.id;
  const store = useStudyStore(userId), { status, preferences, reports, plan, tasks } = store;
  const history = usePerformanceRows(userId), questions = getAllCatalogPreviews();
  const zone = preferences?.time_zone || Intl.DateTimeFormat().resolvedOptions().timeZone, today = useToday(zone);
  const report = activeReport(reports);
  const profile = useMemo(() => buildProfile({ rows: history.rows, report, today, dayKey: makeDayKey(zone), resolveKey: canonicalCatalogIdForWrite }), [history.rows, report, today, zone]);
  const review = useMemo(() => reviewItems(profile.attempts), [profile]);
  const due = useMemo(() => dueOn(review, today), [review, today]);
  const suggestion = useMemo(() => history.loading ? null : suggestNow({ profile, questions, preferences: preferences ?? {} }), [history.loading, profile, questions, preferences]);
  const [notice, setNotice] = useState(null);

  const preview = useCallback((changes = {}, reportOverride) => buildPlan({ profile: reportOverride === undefined ? profile : buildProfile({ rows: history.rows, report: reportOverride, today, dayKey: makeDayKey(zone), resolveKey: canonicalCatalogIdForWrite }), report: reportOverride === undefined ? report : reportOverride,
    preferences: { ...preferences, ...changes }, questions, kept: keptTasks(tasks, today), today, previous: plan?.summary ?? null }), [profile, history.rows, report, preferences, questions, tasks, today, plan, zone]);

  const ready = status === 'ready' && !history.loading && !history.error;
  const reason = ready ? replanReason({ plan, tasks, today, key: evidenceKey({ preferences, report }), preferences, profile }) : null;
  // A real change of direction is offered. Routine upkeep, such as a new day, just happens.
  const offer = reason === 'evidence' && plan?.summary?.phase !== 'baseline' ? 'evidence' : null;
  const tried = useRef('');
  useEffect(() => {
    if (!reason || offer) return;
    const attempt = `${userId}:${plan.revision}:${today}:${reason}`;
    if (tried.current === attempt) return;
    tried.current = attempt;
    const missed = tasks.filter(task => task.status === 'planned' && task.day < today).length, built = preview();
    savePlan(userId, built, today).then(result => {
      if (result !== 'saved') return;
      if (reason === 'missed' && missed) setNotice(`We moved on from ${missed === 1 ? 'a session' : `${missed} sessions`} you did not get to and kept your next days the same length.`);
      else if (built.summary.change) setNotice(built.summary.change);
    }).catch(() => {});
  }, [reason, offer, userId, plan, tasks, today, preview]);

  // Practice the student chose alone can already cover a planned session.
  const credited = useRef(new Set());
  useEffect(() => {
    if (!ready || !plan) return;
    const matches = matchVoluntary({ tasks, attempts: profile.attempts, today }).filter(match => !credited.current.has(`${match.task}:${match.session}`));
    if (!matches.length) return;
    matches.forEach(match => credited.current.add(`${match.task}:${match.session}`));
    void Promise.all(matches.map(match => creditTask(userId, match.task, match.session))).then(results => { if (results.some(Boolean)) { setNotice('Practice you did on your own covered a planned session, so we marked it done.'); void refreshStudy(userId); } });
  }, [ready, plan, tasks, profile, today, userId]);

  // Quizzes finished since the plan was loaded.
  const finished = history.rows.length;
  useEffect(() => { if (status === 'ready' && plan) void refreshStudy(userId); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const [starting, setStarting] = useState(null), inFlight = useRef(false);
  const start = useCallback(async task => {
    if (inFlight.current) return;
    inFlight.current = true; setStarting(task.id ?? task.kind);
    try {
      if (task.status === 'in_progress' && task.session_key) { await onResumeQuiz({ id: task.session_key }); return; }
      if (task.kind === 'practice_test') return;
      const waiting = task.objective.rolling ? due.slice(0, task.questions) : null;
      const objective = waiting ? { ...task.objective, keys: waiting.map(item => item.key), skills: [...new Set(waiting.map(item => item.skill).filter(Boolean))] } : task.objective;
      const picked = selectQuestions({ objective, count: task.questions, questions, seen: profile.seen, today, seed: `${userId}:${task.task_key ?? `${today}:${task.kind}:${profile.totals.graded}`}` });
      if (!picked.questions.length) throw new StudyError('There are no new questions left for this session. Skip it or choose another topic in the Question Bank.');
      const full = await hydrateFullQuestionsInOrderForQuiz(picked.questions.map(({ id, origin }) => ({ id, origin })));
      if (!full.length) throw new StudyError('The questions could not be loaded. Check your connection and try again.');
      const timed = task.kind === 'checkpoint', sections = [...new Set(full.map(question => question.section))], domains = [...new Set(full.map(question => question.domain))], types = [...new Set(full.map(question => question.questionType))];
      await onStartQuiz(full, {
        quizTitle: task.title, quizType: { diagnostic: 'diagnostic', checkpoint: 'checkpoint', review: 'review' }[task.kind] ?? 'plan', startedFrom: 'home',
        quizMode: timed || task.kind === 'diagnostic' ? 'testing' : 'practice',
        ...(timed ? { timerType: 'countdown', durationMinutes: Math.max(1, Math.round((task.objective.seconds ?? task.minutes * 60) / 60)) } : {}),
        categories: { section: sections.length === 1 ? sections[0] : 'Mixed', domain: domains.length === 1 ? domains[0] : 'Mixed', questionType: types.length === 1 ? types[0] : 'Mixed' },
      }, task.id ? quiz => attachSession(userId, task.id, quiz.id) : undefined);
    } finally { inFlight.current = false; setStarting(null); }
  }, [onStartQuiz, onResumeQuiz, questions, profile, due, today, userId]);

  const generate = useCallback(async (changes = {}) => {
    const built = preview(changes);
    const result = await savePlan(userId, built, today);
    if (result === 'stale') throw new StudyError('Your plan changed on another device. This page now shows the latest version.');
    return built;
  }, [preview, userId, today]);

  return { user, userId, status, saved: store.saved, preferences, reports, report, plan, tasks, today, zone, profile, review, due, suggestion, questions,
    loading: status === 'loading' || history.loading, historyError: history.error, refreshHistory: history.refresh,
    daysLeft: preferences?.sat_date ? daysBetween(today, preferences.sat_date) : null, offer, notice, clearNotice: () => setNotice(null), preview, generate, start, starting };
}

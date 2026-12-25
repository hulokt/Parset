// The signed-in student's preferences, reports, plan and tasks. One copy for every page that shows them.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { isMissingFeature } from '../../lib/identity';
import { makeDayKey, shiftDay } from '../analytics/studyPerformance';
import { fingerprintOf } from './report/parse';
import { PACES } from './engine/pace';

const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const DEFAULT_PREFERENCES = { sat_date: null, goal_total: null, goal_reading: null, goal_math: null, day_minutes: PACES[1].day_minutes, start_time: null, practice_day: 5, focus: 'balanced', starting_point: null, setup_state: 'new', setup_step: 0, tour: {} };
const EMPTY = { userId: null, status: 'loading', preferences: null, reports: [], plan: null, tasks: [] };

let state = EMPTY, pending = null;
const listeners = new Set();
const set = next => { state = next; listeners.forEach(notify => notify()); };
const patch = (userId, changes) => { if (state.userId === userId) set({ ...state, ...changes }); };
const subscribe = notify => { listeners.add(notify); return () => listeners.delete(notify); };
export const studySnapshot = () => state;
export const watchStudy = subscribe;

export class StudyError extends Error {}
function explain(error, fallback) {
  if (isMissingFeature(error)) return new StudyError('Study plans are not available yet. Your practice and history keep working.');
  if (error?.code === '22023' && error.message) return new StudyError(error.message);
  return new StudyError(fallback);
}
const orThrow = ({ data, error }, fallback) => { if (error) throw explain(error, fallback); return data; };

export const studyDay = zone => makeDayKey(zone || zoneHere())(new Date());

const TASK_FIELDS = 'id,plan_id,plan_revision,task_key,day,position,kind,title,reason,objective,questions,minutes,status,pinned,session_key,completed_at', PAGE = 1000;
/** A plan can hold more days than one reply is allowed to carry. */
async function loadTasks(userId, since) {
  const rows = [];
  for (let from = 0; from < 6 * PAGE; from += PAGE) {
    const { data, error } = await supabase.from('study_tasks').select(TASK_FIELDS).eq('user_id', userId).gte('day', since).order('day').order('position').order('id').range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return { data: rows, error: null };
}

export function loadStudy(userId, { quiet = false } = {}) {
  if (pending?.userId === userId) return pending.promise;
  if (state.userId !== userId) set({ ...EMPTY, userId });
  else if (!quiet && state.status !== 'ready') patch(userId, { status: 'loading' });
  const request = { userId };
  pending = request;
  request.promise = (async () => {
    // Marks finished sessions first, so the tasks below are already up to date. Safe to repeat.
    const synced = await supabase.rpc('sync_study_tasks');
    if (isMissingFeature(synced.error)) return patch(userId, { status: 'unavailable', preferences: { ...DEFAULT_PREFERENCES, time_zone: zoneHere() } });
    const since = shiftDay(studyDay(), -240);
    const [preferences, reports, plan, tasks] = await Promise.all([
      supabase.from('study_preferences').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('score_reports').select('*').eq('user_id', userId).order('test_date', { ascending: false }).order('created_at', { ascending: false }).limit(50),
      supabase.from('study_plans').select('*').eq('user_id', userId).in('status', ['active', 'paused']).maybeSingle(),
      loadTasks(userId, since),
    ]);
    const error = synced.error || preferences.error || reports.error || plan.error || tasks.error;
    if (error) return patch(userId, { status: isMissingFeature(error) ? 'unavailable' : state.status === 'ready' ? 'ready' : 'error', preferences: state.preferences ?? { ...DEFAULT_PREFERENCES, time_zone: zoneHere() } });
    patch(userId, { status: 'ready', saved: Boolean(preferences.data), preferences: { ...DEFAULT_PREFERENCES, time_zone: zoneHere(), ...preferences.data, start_time: preferences.data?.start_time?.slice(0, 5) ?? null }, reports: reports.data ?? [], plan: plan.data ?? null, tasks: tasks.data ?? [] });
  })().catch(() => patch(userId, { status: state.status === 'ready' ? 'ready' : 'error', preferences: state.preferences ?? { ...DEFAULT_PREFERENCES, time_zone: zoneHere() } }))
    .finally(() => { if (pending === request) pending = null; });
  return request.promise;
}

export function clearStudy() { pending = null; set(EMPTY); }

/** Reads the store and loads it for this account when needed. */
export function useStudyStore(userId) {
  const current = useSyncExternalStore(subscribe, studySnapshot, studySnapshot);
  useEffect(() => { if (userId && (state.userId !== userId || state.status === 'error')) void loadStudy(userId); }, [userId]);
  return current.userId === userId && userId ? current : EMPTY;
}

const refresh = userId => loadStudy(userId, { quiet: true });

let behind = false;
const withoutPracticeDay = ({ practice_day, ...row }) => { void practice_day; return row; };
/** What the older server accepts: three weeks, 90 sessions, no full practice tests. */
const fitted = (tasks, today) => behind ? tasks.filter(task => task.kind !== 'practice_test' && task.day <= shiftDay(today, 21)).slice(0, 90) : tasks;

export async function savePreferences(userId, changes) {
  const before = state.preferences, next = { ...before, ...changes };
  const { created_at, updated_at, ...row } = next; void created_at; void updated_at;
  patch(userId, { preferences: next });
  const write = values => supabase.from('study_preferences').upsert({ ...values, user_id: userId, time_zone: values.time_zone || zoneHere(), start_time: values.start_time || null }, { onConflict: 'user_id' });
  let { error } = await write(behind ? withoutPracticeDay(row) : row);
  // A server that has not had the newest migration yet. Settings still save; practice tests wait for it.
  if (error?.code === 'PGRST204' && /practice_day/.test(error.message)) { behind = true; patch(userId, { preferences: { ...next, practice_day: null } }); ({ error } = await write(withoutPracticeDay(row))); }
  if (error) { patch(userId, { preferences: before }); throw explain(error, 'Your settings could not be saved. Check your connection and try again.'); }
  patch(userId, { saved: true });
}

/* ---- Reports ------------------------------------------------------------- */

/** Saves confirmed values. A result that is already saved is returned as a duplicate, never stored twice. */
export async function saveReport(userId, row, id = null) {
  const fingerprint = await fingerprintOf(row), values = { ...row, fingerprint };
  const query = id ? supabase.from('score_reports').update(values).eq('id', id).eq('user_id', userId) : supabase.from('score_reports').insert({ ...values, user_id: userId });
  const { data, error } = await query.select('id,test_date').single();
  if (error?.code === '23505') return { duplicate: true };
  if (error) throw explain(error, 'Your scores could not be saved. Check your connection and try again.');
  const active = activeReport(state.reports);
  // The newest result leads unless the student picked another one.
  if (!id && (!active || !active.test_date || (data.test_date && data.test_date >= active.test_date))) orThrow(await supabase.rpc('set_baseline_report', { p_report: data.id }), 'Your scores were saved, but could not be made active.');
  await refresh(userId);
  return { id: data.id };
}
export async function deleteReport(userId, id) { orThrow(await supabase.from('score_reports').delete().eq('id', id).eq('user_id', userId), 'The report could not be deleted. Try again.'); await refresh(userId); }
export async function chooseReport(userId, id) { orThrow(await supabase.rpc('set_baseline_report', { p_report: id }), 'That could not be changed. Try again.'); await refresh(userId); }

/** The report the plan listens to: the chosen one, otherwise the most recent. */
export const activeReport = reports => reports.find(report => report.is_baseline) ?? reports[0] ?? null;

/* ---- Plan ---------------------------------------------------------------- */

let saving = null;
/** @returns {'saved'|'stale'} stale when another tab or device changed the plan first */
export function savePlan(userId, built, today) {
  if (saving) return saving;
  saving = (async () => {
    const result = orThrow(await supabase.rpc('save_study_plan', { p_expected: state.plan?.revision ?? 0, p_today: today, p_plan: { engine_version: built.engine_version, evidence_key: built.evidence_key, summary: built.summary }, p_tasks: fitted(built.tasks, today) }), 'Your plan could not be saved. Check your connection and try again.');
    await refresh(userId);
    return result.error === 'stale' ? 'stale' : 'saved';
  })().finally(() => { saving = null; });
  return saving;
}
export async function setPlanStatus(userId, status) { orThrow(await supabase.rpc('set_study_plan_status', { p_status: status }), 'Your plan could not be changed. Try again.'); await refresh(userId); }
export async function changeTask(userId, id, action, day = null) {
  const result = orThrow(await supabase.rpc('update_study_task', { p_task: id, p_action: action, p_day: day }), 'That session could not be changed. Try again.');
  if (result?.error === 'after_test') throw new StudyError('Choose a day before your test.');
  await refresh(userId);
}
/** Ties a quiz to its task. Returns the session that won if another device started first. */
export async function attachSession(userId, taskId, sessionId) {
  const winner = orThrow(await supabase.rpc('start_study_task', { p_task: taskId, p_session: String(sessionId) }), 'The session could not be linked to your plan.');
  void refresh(userId);
  return winner;
}
export async function creditTask(userId, taskId, sessionId) {
  const { data, error } = await supabase.rpc('credit_study_task', { p_task: taskId, p_session: String(sessionId) });
  return !error && data === true;
}
export async function planHistory(userId) { return orThrow(await supabase.from('study_plans').select('id,status,revision,created_at,updated_at,summary').eq('user_id', userId).order('created_at', { ascending: false }).limit(12), 'Your earlier plans could not be loaded.'); }
export const refreshStudy = refresh;

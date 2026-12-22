import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { getQuizResponsesRevision } from '../../hooks/useRelationalData';
import { supabase } from '../../lib/supabaseClient';
import { MATH_DOMAINS } from '../../lib/constants/satDomains';

const PAGE = 500;
// Practice finished on another device still shows up without a reload.
const MAX_AGE = 30 * 60_000;
const EMPTY = { userId: null, rows: null, revision: -1, loadedAt: 0, error: false };

/* One copy of the rows for the whole app. Pages read it as they open; it is fetched again
   only after a quiz is finished, edited or deleted, which is what raises the revision. */
let store = EMPTY;
let pending = null;
const listeners = new Set();
const publish = next => { store = next; listeners.forEach(listener => listener()); };
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const snapshot = () => store;

export const canonicalDomain = name => name === 'Problem-Solving and Data Analysis' ? MATH_DOMAINS.PROBLEM_SOLVING_AND_DATA_ANALYSIS : name;

// Two official questions spell this skill with a small t.
export const canonicalSkill = name => name === 'Cross-text Connections' ? 'Cross-Text Connections' : name;

async function fetchRows() {
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.rpc('study_performance_rows').range(offset, offset + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows.map(row => ({ ...row, domain: canonicalDomain(row.domain), skill: canonicalSkill(row.skill) }));
  }
}

export function loadPerformanceRows(userId, { force = false } = {}) {
  const revision = getQuizResponsesRevision(userId);
  if (pending?.userId === userId && pending.revision === revision) return pending.promise;
  if (!force && store.userId === userId && store.rows && store.revision === revision && Date.now() - store.loadedAt < MAX_AGE) return Promise.resolve();
  if (store.userId !== userId) publish({ ...EMPTY, userId });
  else if (store.error) publish({ ...store, error: false });
  const request = { userId, revision };
  pending = request;
  request.promise = fetchRows().then(rows => {
    if (pending === request) publish({ userId, rows, revision, loadedAt: Date.now(), error: false });
  }).catch(() => {
    if (pending === request) publish({ ...store, error: !store.rows });
  }).finally(() => { if (pending === request) pending = null; });
  return request.promise;
}

export function clearPerformanceRows() {
  pending = null;
  publish(EMPTY);
}

/** Every question the signed-in student was assigned in a completed session. */
export function usePerformanceRows(userId) {
  const state = useSyncExternalStore(subscribe, snapshot, snapshot);
  const revision = userId ? getQuizResponsesRevision(userId) : 0;
  useEffect(() => { if (userId) void loadPerformanceRows(userId); }, [userId, revision]);
  const refresh = useCallback(() => { if (userId) void loadPerformanceRows(userId, { force: true }); }, [userId]);
  const current = state.userId === userId ? state : EMPTY;
  return { rows: current.rows ?? NONE, loading: !current.rows && !current.error, error: current.error, refresh };
}
const NONE = [];

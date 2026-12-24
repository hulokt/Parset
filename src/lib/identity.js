// The signed-in account's own username, shared by onboarding, Messages, Study Together and Account.
import { useSyncExternalStore } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from './supabaseClient';

/** True when the server has not received this release's database update yet. */
export const isMissingFeature = error => ['PGRST202', 'PGRST205', '42P01', '42883', '3F000'].includes(error?.code);

export const HANDLE_RULE = /^[a-z][a-z0-9_]{2,19}$/;
export const HANDLE_HINT = '3 to 20 letters, numbers or underscores, starting with a letter.';
export const cleanHandle = text => String(text ?? '').trim().replace(/^@/, '').toLowerCase();
export const handleProblem = text => {
  const handle = cleanHandle(text);
  return !HANDLE_RULE.test(handle) || /__|_$/.test(handle) ? HANDLE_HINT : null;
};

let state = { userId: null, status: 'loading', handle: null };
const listeners = new Set();
const set = next => { state = next; listeners.forEach(notify => notify()); };
const subscribe = notify => { listeners.add(notify); return () => listeners.delete(notify); };

export async function loadHandle(userId) {
  set({ userId, status: 'loading', handle: null });
  const { data, error } = await supabase.from('user_handles').select('handle').eq('user_id', userId).maybeSingle();
  if (state.userId !== userId) return;
  // Everyone gets a username the first time they sign in. They can change it whenever they like.
  const made = !error && !data ? await supabase.rpc('ensure_handle') : null;
  if (state.userId !== userId) return;
  set({ userId, status: error ? isMissingFeature(error) ? 'unavailable' : 'error' : 'ready', handle: data?.handle ?? made?.data ?? null });
}

/** { status: loading | ready | unavailable | error, handle } */
export function useHandle() {
  const { user } = useAuth();
  const current = useSyncExternalStore(subscribe, () => state);
  if (user?.id && state.userId !== user.id) queueMicrotask(() => { if (state.userId !== user.id) loadHandle(user.id).catch(() => set({ userId: user.id, status: 'error', handle: null })); });
  return current.userId === user?.id ? current : { userId: user?.id, status: 'loading', handle: null };
}

export async function claimHandle(text) {
  const problem = handleProblem(text);
  if (problem) throw new Error(problem);
  const { data, error } = await supabase.rpc('claim_handle', { p_handle: cleanHandle(text) });
  if (error) throw new Error(isMissingFeature(error) ? 'Usernames are not available yet.' : 'Your username could not be saved. Try again.');
  if (data.error === 'taken') throw new Error('That username is not available. Try another.');
  if (data.error === 'cooldown') throw new Error(`You can change it again on ${new Date(data.available_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.`);
  if (data.error) throw new Error(HANDLE_HINT);
  set({ ...state, status: 'ready', handle: data.handle });
  return data.handle;
}

export const REPORT_REASONS = [
  { value: 'harassment', label: 'Harassment or bullying' }, { value: 'unsafe', label: 'Threats or unsafe behavior' }, { value: 'spam', label: 'Spam or scams' },
  { value: 'impersonation', label: 'Pretending to be someone else' }, { value: 'cheating', label: 'Sharing real test content' }, { value: 'other', label: 'Something else' },
];
export async function reportAbuse({ context, contextId, subjectId, reason, details, itemId }) {
  const { error } = await supabase.rpc('report_abuse', { p_context: context, p_context_id: contextId, p_subject: subjectId, p_reason: reason, p_details: details || null, p_item: itemId ?? null });
  if (error) throw new Error(isMissingFeature(error) ? 'Reporting is not available yet. You can still block them.' : error.code === '22023' ? error.message : 'Your report could not be sent. Try again.');
}

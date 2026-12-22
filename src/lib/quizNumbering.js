// Next quiz number from server RPC; falls back when migration is not deployed yet.
import { supabase } from './supabaseClient';

export function normalizeQuizNumber(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

/**
 * Atomically allocate the next quiz number for the signed-in user (server-side).
 * Falls back to client-side max+1 when the migration/RPC is not deployed yet.
 * @param {string} [userId]
 * @param {() => number} [clientFallback]
 * @returns {Promise<number>}
 */
export async function fetchNextQuizNumber(userId, clientFallback) {
  try {
    const { data, error } = await supabase.rpc('get_next_quiz_number', {
      p_user_id: userId ?? undefined,
    });
    if (error) throw error;
    const n = normalizeQuizNumber(data);
    if (n === null) {
      throw new Error('Invalid quiz number from server');
    }
    return n;
  } catch (err) {
    if (typeof clientFallback === 'function') {
      const n = normalizeQuizNumber(clientFallback());
      if (n !== null) return n;
    }
    throw err;
  }
}

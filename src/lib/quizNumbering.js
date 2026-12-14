// Next quiz number from server RPC; falls back when migration is not deployed yet.
import { supabase } from './supabaseClient';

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
    const n = Number(data);
    if (!Number.isFinite(n) || n < 1) {
      throw new Error('Invalid quiz number from server');
    }
    return Math.round(n);
  } catch (err) {
    if (typeof clientFallback === 'function') {
      const n = Number(clientFallback());
      if (Number.isFinite(n) && n >= 1) return Math.round(n);
    }
    throw err;
  }
}

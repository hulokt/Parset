import { supabase } from '../../lib/supabaseClient';

const messages = {
  calendar_not_configured: 'Google Calendar is awaiting workspace setup.',
  calendar_reconnect: 'Reconnect Google Calendar to continue.',
  calendar_permission: 'Google has not granted access to this calendar.',
  calendar_write_permission: 'Enable event creation in Google Calendar settings first.',
  calendar_version_conflict: 'This event changed in Google Calendar. Refresh before making another edit.',
  calendar_rate_limit: 'Google Calendar is busy. Try again in a moment.',
  calendar_invalid_range: 'The end must be later than the start.',
};

// Reading the calendar again a moment later gives the same answer, so opening the page reuses it.
const READS = new Set(['status', 'list', 'events']), KEEP = 10 * 60_000, kept = new Map();
export const forgetGoogleCalendar = () => kept.clear();

export function googleCalendar(action, payload = {}) {
  if (!READS.has(action)) return request(action, payload).finally(forgetGoogleCalendar);
  const key = JSON.stringify([action, payload]), found = kept.get(key);
  if (found && Date.now() - found.at < KEEP) return found.answer;
  const answer = request(action, payload);
  kept.set(key, { at: Date.now(), answer });
  answer.catch(() => { if (kept.get(key)?.answer === answer) kept.delete(key); });
  return answer;
}

async function request(action, payload) {
  const { data, error } = await supabase.functions.invoke('google-calendar', { body: { action, ...payload } });
  if (!error) return data;
  let code;
  try { code = (await error.context?.json())?.code; } catch { /* unavailable */ }
  throw new Error(messages[code] || 'Google Calendar could not complete that request.', { cause: code });
}

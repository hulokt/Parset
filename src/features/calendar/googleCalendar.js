import { supabase } from '../../lib/supabaseClient';

const messages = {
  calendar_not_configured: 'Google Calendar is awaiting workspace setup.',
  calendar_reconnect: 'Reconnect Google Calendar to continue.',
  calendar_permission: 'Google has not granted access to this calendar.',
  calendar_write_permission: 'Enable event creation in Google Calendar settings first.',
  calendar_version_conflict: 'This event changed in Google Calendar. Refresh before making another edit.',
  calendar_rate_limit: 'Google Calendar is busy. Try again in a moment.',
  calendar_invalid_range: 'The end must be later than the start.',
  calendar_connect_failed: 'Google Calendar could not be connected. Try again.',
};

// Ties a connection to the tab that started it.
const CONNECT_KEY = 'parset:google-calendar-connect';

// Reading the calendar again a moment later gives the same answer, so opening the page reuses it.
const READS = new Set(['status', 'list', 'events']), KEEP = 10 * 60_000, kept = new Map();
export const forgetGoogleCalendar = () => kept.clear();

export function googleCalendar(action, payload = {}) {
  if (action === 'connect') return request(action, payload).then(answer => { sessionStorage.setItem(CONNECT_KEY, answer.browserKey); return answer; }).finally(forgetGoogleCalendar);
  if (!READS.has(action)) return request(action, payload).finally(forgetGoogleCalendar);
  const key = JSON.stringify([action, payload]), found = kept.get(key);
  if (found && Date.now() - found.at < KEEP) return found.answer;
  const answer = request(action, payload);
  kept.set(key, { at: Date.now(), answer });
  answer.catch(() => { if (kept.get(key)?.answer === answer) kept.delete(key); });
  return answer;
}

/**
 * Finishes a connection when Google has just sent this browser back. Returns null otherwise.
 * The one-time code is taken off the address bar before anything else happens.
 */
export function finishGoogleCalendar() {
  const found = new URLSearchParams(window.location.hash.slice(1));
  if (found.get('googleCalendar') !== 'finish') return null;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  const browserKey = sessionStorage.getItem(CONNECT_KEY);
  sessionStorage.removeItem(CONNECT_KEY);
  // No key means this browser never asked to connect, so the link came from somewhere else.
  if (!browserKey) return Promise.reject(new Error(messages.calendar_connect_failed));
  return googleCalendar('finish', { state: found.get('gcState'), code: found.get('gcCode'), browserKey });
}

async function request(action, payload) {
  const { data, error } = await supabase.functions.invoke('google-calendar', { body: { action, ...payload } });
  if (!error) return data;
  let code;
  try { code = (await error.context?.json())?.code; } catch { /* unavailable */ }
  throw new Error(messages[code] || 'Google Calendar could not complete that request.', { cause: code });
}

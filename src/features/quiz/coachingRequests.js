import { hasStoredAiAnalysis } from '../../lib/dataAccess/relationalMappers';
import { buildAiAnalysisRequestPayload } from '../../lib/quizAiAnalysisClient';
import { patchQuizDetailCachedAi } from '../../lib/quizDetailCache';
import { supabase } from '../../lib/supabaseClient';
import { COACHING_VERSION } from './coachingVersion';

export const COACHING_ERROR = 'Coaching is unavailable right now.';
const MESSAGES = {
  quiz_database_lookup: 'The coaching service could not find this session. Try again shortly.',
  provider_rate_limit: 'Coaching is receiving too many requests. Try again in a moment.',
  rate_limit: 'You’ve reached the coaching limit. Try again later.',
  provider_timeout: 'The coaching request timed out. You can retry it.',
  provider_output: 'The coaching response was incomplete. You can retry it.',
  generation_in_progress: 'A report is already being generated. Check again in a moment.',
  database_update: 'The quiz changed while its report was being written. You can retry it.',
};
const fail = message => Object.assign(new Error(message), { coachingMessage: message });
const inFlight = new Map();

async function send(quiz, { force, userId }) {
  const { resolved_questions: resolved } = await buildAiAnalysisRequestPayload(Array.isArray(quiz.questions) ? quiz.questions : []);
  const { data, error } = await supabase.functions.invoke('quiz-ai-analysis', { body: {
    ...(quiz.relationalId ? { quiz_id: String(quiz.relationalId) } : {}),
    legacy_quiz_id: String(quiz.legacyQuizId ?? quiz.legacy_quiz_id ?? quiz.id),
    report_version: COACHING_VERSION,
    force: Boolean(force),
    ...(resolved.length ? { resolved_questions: resolved } : {}),
  } });
  if (error) {
    const response = error.context, detail = await response?.json?.().catch(() => null);
    if (response?.status === 401 || response?.status === 403) throw fail('Your session could not be verified. Sign in again if retrying fails.');
    throw fail(MESSAGES[detail?.stage] ?? COACHING_ERROR);
  }
  const report = data?.ai_analysis_json;
  if (data?.error || !hasStoredAiAnalysis(report)) throw fail(COACHING_ERROR);
  // Kept even when the student has already left the page, so opening the result again shows it at once.
  if (userId && quiz.relationalId) patchQuizDetailCachedAi(userId, String(quiz.relationalId), report);
  return report;
}

/** Leaving a result and opening it again joins the request that is already running. */
export function requestCoaching(quiz, options) {
  const key = `${options.userId}:${quiz.id}`;
  const running = inFlight.get(key);
  if (running) return running;
  const request = send(quiz, options).finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

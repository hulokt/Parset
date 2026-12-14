// Client for analytics-report-analysis edge function (PDF AI summary).
import { supabaseUrl, supabaseAnonKey } from './supabaseClient';

/**
 * @param {{ accessToken: string, analyticsAiInput: object }} args
 * @returns {Promise<{ analysis: string, generatedAt: string, model?: string }>}
 */
export async function fetchAnalyticsReportAnalysis({ accessToken, analyticsAiInput }) {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase configuration for analytics report analysis.');
  }
  const response = await fetch(`${supabaseUrl}/functions/v1/analytics-report-analysis`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ analytics_ai_input: analyticsAiInput }),
  });

  const data = await response.json().catch(() => null);

  if (response.status === 404) {
    throw new Error('Analytics report analysis service is not deployed (404).');
  }
  if (!response.ok) {
    const stage = data?.stage ? `[${data.stage}] ` : '';
    const provider =
      typeof data?.provider_message === 'string' && data.provider_message
        ? `${data.provider_message.slice(0, 400)} `
        : '';
    const core = data?.message || data?.error || `HTTP ${response.status}`;
    throw new Error(`${stage}${provider}${core}`.trim());
  }
  if (data?.error) {
    const stage = data?.stage ? `[${data.stage}] ` : '';
    throw new Error(`${stage}${String(data.error)}`.trim());
  }

  const analysis = typeof data?.analysis === 'string' ? data.analysis.trim() : '';
  if (!analysis) {
    throw new Error('Empty analysis in response');
  }

  return {
    analysis,
    generatedAt: typeof data?.generatedAt === 'string' ? data.generatedAt : new Date().toISOString(),
    model: typeof data?.model === 'string' ? data.model : undefined,
  };
}

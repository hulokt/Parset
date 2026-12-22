const DEFAULT_MODEL = "openai/gpt-oss-120b";
const REQUEST_TIMEOUT_MS = 45_000;
const MAX_RETRY_DELAY_MS = 1_500;

export function getGroqModel() {
  return Deno.env.get("GROQ_MODEL")?.trim() || DEFAULT_MODEL;
}

export function groqFailureStage(status: number) {
  if ([400, 403, 404].includes(status)) return "provider_configuration";
  if (status === 401) return "provider_auth";
  if (status === 429) return "provider_rate_limit";
  if (status === 408 || status === 504) return "provider_timeout";
  return "provider_unavailable";
}

export async function requestGroqCompletion(key: string, body: Record<string, unknown>) {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const send = () => fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key.trim()}`, "Content-Type": "application/json" },
    signal,
    body: JSON.stringify(body),
  });

  const response = await send();
  if (![408, 429, 500, 502, 503, 504].includes(response.status)) return response;

  const retryAfter = response.headers.get("Retry-After");
  if (response.status === 429 && !retryAfter) return response;
  const seconds = Number(retryAfter);
  const delay = retryAfter
    ? Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now()
    : 350;
  if (!Number.isFinite(delay) || delay > MAX_RETRY_DELAY_MS) return response;

  await response.body?.cancel();
  await new Promise(resolve => setTimeout(resolve, Math.max(0, delay)));
  return send();
}

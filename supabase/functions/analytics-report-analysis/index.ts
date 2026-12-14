/**
 * Generates a short analytics narrative from pre-aggregated report JSON.
 * Authenticated users only; calls Groq with a fixed system prompt.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  THINKLYTICS_ANALYTICS_REPORT_AI_SYSTEM,
  buildAnalyticsReportUserPrompt,
} from "./prompt.ts";

const CORS_ALLOWLIST = new Set<string>([
  "https://thinklytics.org",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowOrigin = CORS_ALLOWLIST.has(origin) ? origin : "https://thinklytics.org";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Vary": "Origin",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-my-custom-header, prefer",
  };
}

/** Keep in sync with `supabase/functions/quiz-ai-analysis/index.ts`. */
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function stripMarkdownish(s: string): string {
  return s
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .trim();
}

function clampWords(text: string, maxWords: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t) return "";
  const words = t.split(" ");
  if (words.length <= maxWords) return t;
  return words.slice(0, maxWords).join(" ");
}

Deno.serve(async (req: Request) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const groqKey = Deno.env.get("GROQ_API_KEY");

    if (!authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          stage: "request_auth_header",
          code: "MISSING_OR_INVALID_AUTHORIZATION",
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!supabaseUrl || !supabaseAnonKey) {
      return new Response(
        JSON.stringify({ error: "Supabase env missing", stage: "server_config" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (!groqKey?.trim()) {
      return new Response(
        JSON.stringify({ error: "GROQ_API_KEY not configured", stage: "server_config" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // User-scoped Supabase client — RLS applies via the forwarded Bearer token.
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) {
      return new Response(
        JSON.stringify({
          error: "Invalid session",
          stage: "supabase_auth_getUser",
          auth_code: (userErr as { code?: string } | null)?.code ?? null,
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const rawBody = await req.text().catch(() => "");
    if (rawBody.length > 24_000) {
      return new Response(
        JSON.stringify({ error: "Request too large", stage: "request_body" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let body: Record<string, unknown> = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid JSON", stage: "request_body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const input = body.analytics_ai_input;
    if (!isPlainObject(input)) {
      return new Response(
        JSON.stringify({ error: "analytics_ai_input object required", stage: "request_body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const payloadJson = JSON.stringify(input);
    if (payloadJson.length > 20_000) {
      return new Response(
        JSON.stringify({ error: "analytics_ai_input too large", stage: "request_body" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const userContent = buildAnalyticsReportUserPrompt(payloadJson);

    // Groq uses the server API key, not the user's session token.
    const groqRes = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: THINKLYTICS_ANALYTICS_REPORT_AI_SYSTEM },
          { role: "user", content: userContent },
        ],
        temperature: 0.2,
        max_tokens: 560,
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      console.error("analytics-report-analysis Groq error", groqRes.status, errText);
      return new Response(
        JSON.stringify({
          error: "AI analysis failed",
          stage: "groq_request",
          provider_status: groqRes.status,
          provider_message: errText.slice(0, 400),
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const groqJson = await groqRes.json();
    let raw = String(groqJson?.choices?.[0]?.message?.content ?? "").trim();
    raw = stripMarkdownish(raw);
    const analysis = clampWords(raw, 260);
    const generatedAt = new Date().toISOString();

    if (!analysis) {
      return new Response(
        JSON.stringify({
          error: "Empty model response",
          stage: "groq_parse",
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({
        analysis,
        generatedAt,
        model: MODEL,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("analytics-report-analysis unexpected", e);
    const corsHeaders = corsHeadersFor(req);
    return new Response(
      JSON.stringify({
        error: e instanceof Error ? e.message : "Server error",
        stage: "unexpected",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

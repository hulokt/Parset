import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { THINKLYTICS_AI_ANALYSIS_V2_SYSTEM } from "./prompt_v2.ts";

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

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

const STEM_STORE_CLIP = 200;
const EXPLANATION_STORE_CLIP = 200;
const CHOICE_CLIP = 80;
const DIAGNOSTIC_CLIP = 120;
const ANSWER_CHOICE_JSON_CLIP = 180;

function clip(text: string, max: number): string {
  if (!text) return "";
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max)}…`;
}

function stripHtmlish(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function snapStr(s: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = s[k];
    if (v !== undefined && v !== null && String(v).trim() !== "") return String(v);
  }
  return "";
}

function clipAnswerChoices(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    if (Array.isArray(raw)) {
      const out: Record<string, string> = {};
      (raw as unknown[]).forEach((v, i) => {
        out[String.fromCharCode(65 + i)] = clip(stripHtmlish(String(v ?? "")), CHOICE_CLIP);
      });
      return Object.keys(out).length ? out : null;
    }
    return null;
  }
  const out: Record<string, string> = {};
  let budget = 480;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const piece = clip(stripHtmlish(String(v ?? "")), CHOICE_CLIP);
    if (piece.length > budget) break;
    out[k] = piece;
    budget -= piece.length;
  }
  return Object.keys(out).length ? out : null;
}

function isMathSection(section: string): boolean {
  return /math/i.test(section);
}

function fastMissThresholdSec(section: string): number {
  return isMathSection(section) ? 95 : 75;
}

function slowThresholdSec(section: string): number {
  return fastMissThresholdSec(section);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function hasRequiredAnalysisShape(obj: Record<string, unknown>): boolean {
  if (typeof obj.version !== "string" || !obj.version.trim()) return false;
  if (!isPlainObject(obj.overall)) return false;
  if (!Array.isArray(obj.score_cards)) return false;
  if (!Array.isArray(obj.strengths)) return false;
  if (!Array.isArray(obj.priority_growth_areas)) return false;
  if (!Array.isArray(obj.domain_breakdown)) return false;
  if (!Array.isArray(obj.question_type_breakdown)) return false;
  if (!isPlainObject(obj.timing_analysis)) return false;
  if (!isPlainObject(obj.study_plan)) return false;
  if (!isPlainObject(obj.student_friendly_summary)) return false;
  return true;
}

function repairJsonString(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
  }
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start !== -1 && end > start) s = s.slice(start, end + 1);
  return s.trim();
}

function tryParseJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "parse error" };
  }
}

function emptyTimingAnalysis(avg: number | null) {
  return {
    total_time_summary: "",
    average_time_per_question_seconds: avg,
    pacing_label: "not_enough_data" as const,
    fast_miss_pattern: "",
    slow_miss_pattern: "",
    timing_advice: "",
  };
}

function buildFallbackAnalysis(
  reason: string,
  summary: {
    score_percent: number | null;
    total_questions: number;
    correct_count: number | null;
    time_spent_seconds: number | null;
  },
  pre: ReturnType<typeof computePrecomputedStats>,
): Record<string, unknown> {
  const scoreLine =
    summary.score_percent != null
      ? `Score about ${summary.score_percent}% (${summary.correct_count ?? "?"}/${
        summary.total_questions
      }).`
      : "Score data unavailable.";
  return {
    version: "thinklytics_ai_analysis_v2",
    parse_failed: true,
    parse_error: reason,
    overall: {
      headline: "Analysis could not be fully structured",
      score_summary: scoreLine,
      main_pattern:
        "The model response was missing fields or invalid JSON. Your quiz results are still saved.",
      confidence: "low",
      confidence_reason: reason,
    },
    score_cards: [],
    strengths: [],
    priority_growth_areas: [],
    domain_breakdown: [],
    question_type_breakdown: [],
    timing_analysis: {
      ...emptyTimingAnalysis(pre.average_seconds_per_question),
      timing_advice: "Try generating the analysis again from quiz history.",
    },
    study_plan: {
      next_24_hours: [],
      next_7_days: [],
      next_quiz_strategy: ["Open Thinklytics quiz history and tap Generate analysis again."],
    },
    student_friendly_summary: {
      short_message:
        "We saved your quiz, but the AI coach output could not be structured. Generate again for a full dashboard.",
      one_thing_to_fix_first: "",
      one_thing_to_keep_doing: "",
    },
    missed_questions_review: [],
    flagged_questions_review: [],
    mistake_patterns: [],
    recommended_drills: [],
    ui_sections: [],
    precomputed_snapshot: pre,
  };
}

type QuestionRow = {
  position: number;
  question_id: string;
  section: string | null;
  domain: string | null;
  question_type: string | null;
  difficulty: string | null;
  stem_excerpt: string;
  explanation_excerpt: string | null;
  answer_choices: Record<string, string> | null;
  user_answer: unknown;
  correct_answer: unknown;
  is_correct: boolean | null;
  time_spent_seconds: number | null;
  was_flagged: boolean;
};

function isSlowQuestion(q: QuestionRow): boolean {
  const t = q.time_spent_seconds;
  if (typeof t !== "number" || t < 0) return false;
  return t > slowThresholdSec(q.section ?? "");
}

function computePrecomputedStats(rows: QuestionRow[], totalQuestions: number, totalTime: number | null) {
  const withTime = rows.filter((r) => typeof r.time_spent_seconds === "number" && r.time_spent_seconds! >= 0);
  const avgTime =
    withTime.length > 0
      ? Math.round(withTime.reduce((a, r) => a + (r.time_spent_seconds as number), 0) / withTime.length)
      : totalQuestions > 0 && totalTime != null && totalTime >= 0
      ? Math.round(totalTime / totalQuestions)
      : null;

  type Bucket = { attempted: number; correct: number };
  const bump = (m: Map<string, Bucket>, key: string, correct: boolean) => {
    const k = key.trim() || "Unknown";
    const cur = m.get(k) ?? { attempted: 0, correct: 0 };
    cur.attempted++;
    if (correct) cur.correct++;
    m.set(k, cur);
  };

  const bySection = new Map<string, Bucket>();
  const byDomain = new Map<string, Bucket>();
  const byQType = new Map<string, Bucket>();
  const byDiff = new Map<string, Bucket>();

  for (const r of rows) {
    const correct = r.is_correct === true;
    const sec = r.section ?? "Unknown";
    const dom = r.domain ?? "Unknown";
    const qt = r.question_type ?? "Unknown";
    const diff = r.difficulty ?? "Unknown";
    if (r.is_correct === true || r.is_correct === false) {
      bump(bySection, sec, correct);
      bump(byDomain, dom, correct);
      bump(byQType, qt, correct);
      bump(byDiff, diff, correct);
    }
  }

  const toAccuracy = (m: Map<string, Bucket>) =>
    [...m.entries()].map(([key, { attempted, correct }]) => ({
      key,
      attempted,
      correct,
      accuracy_percent: attempted ? Math.round((correct / attempted) * 1000) / 10 : 0,
    }));

  const missed = rows
    .filter((r) => r.is_correct === false)
    .map((r) => ({
      question_number: r.position,
      question_id: r.question_id,
      section: r.section,
      domain: r.domain,
      question_type: r.question_type,
      difficulty: r.difficulty,
      time_spent_seconds: r.time_spent_seconds,
      was_flagged: r.was_flagged,
    }));

  const slow = [...rows]
    .filter((r) => typeof r.time_spent_seconds === "number")
    .sort((a, b) => (b.time_spent_seconds as number) - (a.time_spent_seconds as number))
    .slice(0, 8)
    .map((r) => ({
      question_number: r.position,
      section: r.section,
      domain: r.domain,
      question_type: r.question_type,
      is_correct: r.is_correct,
      time_spent_seconds: r.time_spent_seconds,
    }));

  const fastMissed: typeof missed = [];
  for (const r of rows) {
    if (r.is_correct !== false) continue;
    const t = r.time_spent_seconds;
    if (typeof t !== "number" || t < 0) continue;
    const th = fastMissThresholdSec(r.section ?? "");
    if (t < th) {
      fastMissed.push({
        question_number: r.position,
        question_id: r.question_id,
        section: r.section,
        domain: r.domain,
        question_type: r.question_type,
        difficulty: r.difficulty,
        time_spent_seconds: t,
        was_flagged: r.was_flagged,
      });
    }
  }

  const flaggedCorrect = rows
    .filter((r) => r.was_flagged && r.is_correct === true)
    .map((r) => ({
      question_number: r.position,
      section: r.section,
      domain: r.domain,
      question_type: r.question_type,
      time_spent_seconds: r.time_spent_seconds,
    }));

  const flaggedMissed = rows
    .filter((r) => r.was_flagged && r.is_correct === false)
    .map((r) => ({
      question_number: r.position,
      section: r.section,
      domain: r.domain,
      question_type: r.question_type,
      time_spent_seconds: r.time_spent_seconds,
    }));

  return {
    average_seconds_per_question: avgTime,
    accuracy_by_section: toAccuracy(bySection),
    accuracy_by_domain: toAccuracy(byDomain),
    accuracy_by_question_type: toAccuracy(byQType),
    accuracy_by_difficulty: toAccuracy(byDiff),
    missed_questions: missed,
    slow_questions: slow,
    fast_missed_questions: fastMissed,
    flagged_correct: flaggedCorrect,
    flagged_missed: flaggedMissed,
  };
}

function fillAnalysisShape(
  candidate: Record<string, unknown>,
  fallback: Record<string, unknown>,
): Record<string, unknown> {
  const o: Record<string, unknown> = { ...candidate };
  if (typeof o.version !== "string" || !o.version.trim()) o.version = fallback.version as string;
  if (!isPlainObject(o.overall)) o.overall = fallback.overall;
  if (!Array.isArray(o.score_cards)) o.score_cards = fallback.score_cards;
  if (!Array.isArray(o.strengths)) o.strengths = fallback.strengths;
  if (!Array.isArray(o.priority_growth_areas)) {
    o.priority_growth_areas = fallback.priority_growth_areas;
  }
  if (!Array.isArray(o.domain_breakdown)) o.domain_breakdown = fallback.domain_breakdown;
  if (!Array.isArray(o.question_type_breakdown)) {
    o.question_type_breakdown = fallback.question_type_breakdown;
  }
  if (!isPlainObject(o.timing_analysis)) o.timing_analysis = fallback.timing_analysis;
  if (!isPlainObject(o.study_plan)) o.study_plan = { ...fallback.study_plan as object };
  else {
    const sp = o.study_plan as Record<string, unknown>;
    if (!Array.isArray(sp.next_24_hours)) sp.next_24_hours = [];
    if (!Array.isArray(sp.next_7_days)) sp.next_7_days = [];
    if (!Array.isArray(sp.next_quiz_strategy)) sp.next_quiz_strategy = [];
  }
  if (!isPlainObject(o.student_friendly_summary)) {
    o.student_friendly_summary = fallback.student_friendly_summary;
  }
  if (!Array.isArray(o.missed_questions_review)) o.missed_questions_review = [];
  if (!Array.isArray(o.flagged_questions_review)) o.flagged_questions_review = [];
  if (!Array.isArray(o.mistake_patterns)) o.mistake_patterns = [];
  if (!Array.isArray(o.recommended_drills)) o.recommended_drills = [];
  if (!Array.isArray(o.ui_sections)) o.ui_sections = [];
  return o;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  console.log("quiz-ai-analysis deployed version", "v2-compact-payload-2026-05-03");

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const groqKey = Deno.env.get("GROQ_API_KEY");

    console.log("quiz-ai-analysis debug", {
      hasAuthHeader: Boolean(authHeader?.trim()),
      authBearerShape: authHeader.startsWith("Bearer ") ? "bearer" : "invalid",
      hasGroqKey: Boolean(groqKey?.trim()),
      groqUrl: GROQ_URL,
      model: MODEL,
    });

    if (!authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          stage: "request_auth_header",
          code: "MISSING_OR_INVALID_AUTHORIZATION",
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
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

    // Defensive body size limit (should only include legacy_quiz_id).
    const rawBody = await req.text().catch(() => "");
    if (rawBody.length > 10_000) {
      return new Response(
        JSON.stringify({ error: "Request too large", stage: "request_body" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const body = rawBody ? JSON.parse(rawBody) : {};
    const legacyQuizId = body?.legacy_quiz_id != null ? String(body.legacy_quiz_id) : "";
    if (!legacyQuizId) {
      return new Response(
        JSON.stringify({ error: "legacy_quiz_id required", stage: "request_body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (legacyQuizId.length > 64) {
      return new Response(
        JSON.stringify({ error: "legacy_quiz_id invalid", stage: "request_body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Per-user hourly limit (simple abuse control).
    const hourAgoIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count: recentCount } = await supabase
      .from("quizzes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("ai_analysis_json", "is", null)
      .gte("updated_at", hourAgoIso);
    if (Number(recentCount ?? 0) >= 8) {
      return new Response(
        JSON.stringify({
          error: "Too many requests",
          stage: "rate_limit",
          retry_after_seconds: 3600,
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Retry-After": "3600",
          },
        },
      );
    }

    const { data: quizRow, error: qErr } = await supabase
      .from("quizzes")
      .select(
        "id, user_id, legacy_quiz_id, quiz_number, status, score, total_questions, correct_count, time_spent_seconds, completed_at, metadata, updated_at, ai_analysis_json",
      )
      .eq("user_id", user.id)
      .eq("legacy_quiz_id", legacyQuizId)
      .maybeSingle();

    if (qErr) throw qErr;
    if (!quizRow) {
      return new Response(
        JSON.stringify({ error: "Quiz not found", stage: "quiz_database_lookup" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (quizRow.status !== "completed") {
      return new Response(
        JSON.stringify({ error: "Quiz is not completed", stage: "quiz_status" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Lightweight abuse control: if analysis was just generated, ask the client to wait.
    if (quizRow.ai_analysis_json && quizRow.updated_at) {
      const updatedMs = Date.parse(String(quizRow.updated_at));
      if (!Number.isNaN(updatedMs) && Date.now() - updatedMs < 2 * 60 * 1000) {
        return new Response(
          JSON.stringify({
            error: "Too many requests",
            stage: "rate_limit",
            retry_after_seconds: 120,
          }),
          {
            status: 429,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
              "Retry-After": "120",
            },
          },
        );
      }
    }

    const { data: qqRows, error: qqErr } = await supabase
      .from("quiz_questions")
      .select("id, position, question_id, question_snapshot")
      .eq("quiz_id", quizRow.id)
      .order("position", { ascending: true });

    if (qqErr) throw qqErr;

    const { data: respRows, error: rErr } = await supabase
      .from("quiz_responses")
      .select(
        "quiz_question_id, question_id, user_answer, correct_answer, is_correct, time_spent_seconds",
      )
      .eq("quiz_id", quizRow.id);

    if (rErr) throw rErr;

    const respByQqId = new Map<string, Record<string, unknown>>();
    const respByQid = new Map<string, Record<string, unknown>>();
    for (const r of respRows ?? []) {
      const row = r as Record<string, unknown>;
      if (row.quiz_question_id) {
        respByQqId.set(String(row.quiz_question_id), row);
      }
      if (row.question_id) respByQid.set(String(row.question_id), row);
    }

    const meta =
      quizRow.metadata && typeof quizRow.metadata === "object"
        ? (quizRow.metadata as Record<string, unknown>)
        : {};
    const flagged = Array.isArray(meta.flaggedQuestions)
      ? (meta.flaggedQuestions as unknown[]).map(String)
      : [];

    const questionRows: QuestionRow[] = (qqRows ?? []).map((qq) => {
      const snap =
        qq.question_snapshot && typeof qq.question_snapshot === "object"
          ? (qq.question_snapshot as Record<string, unknown>)
          : {};
      const r =
        (respByQqId.get(String(qq.id)) ?? respByQid.get(String(qq.question_id))) as
          | Record<string, unknown>
          | undefined;

      const section = snapStr(snap, "section", "Section") || null;
      const domain = snapStr(snap, "domain", "Domain") || null;
      const qType = snapStr(snap, "questionType", "questiontype", "question_type") || null;
      const difficulty = snapStr(snap, "difficulty", "Difficulty") || null;
      const explRaw = snapStr(snap, "explanation", "Explanation");
      const stemExcerpt = clip(
        stripHtmlish(String(snap.questionText ?? snap.questiontext ?? "")),
        STEM_STORE_CLIP,
      );
      const explanationExcerpt = explRaw
        ? clip(stripHtmlish(explRaw), EXPLANATION_STORE_CLIP)
        : null;

      return {
        position: (qq.position ?? 0) + 1,
        question_id: String(qq.question_id),
        section,
        domain,
        question_type: qType,
        difficulty,
        stem_excerpt: stemExcerpt,
        explanation_excerpt: explanationExcerpt,
        answer_choices: clipAnswerChoices(snap.answerChoices ?? snap.answerchoices),
        user_answer: r?.user_answer ?? snap.userAnswer ?? null,
        correct_answer: r?.correct_answer ?? snap.correctAnswer ?? null,
        is_correct: typeof r?.is_correct === "boolean" ? r.is_correct : null,
        time_spent_seconds: typeof r?.time_spent_seconds === "number"
          ? r.time_spent_seconds
          : null,
        was_flagged: flagged.includes(String(qq.question_id)),
      };
    });

    const totalQ = quizRow.total_questions ?? questionRows.length;
    if (!totalQ) {
      return new Response(
        JSON.stringify({ error: "Quiz has no questions", stage: "quiz_questions" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const precomputed = computePrecomputedStats(
      questionRows,
      totalQ,
      typeof quizRow.time_spent_seconds === "number" ? quizRow.time_spent_seconds : null,
    );

    const summary = {
      quiz_number: quizRow.quiz_number,
      score_percent: quizRow.score,
      total_questions: totalQ,
      correct_count: quizRow.correct_count,
      time_spent_seconds: quizRow.time_spent_seconds,
      completed_at: quizRow.completed_at,
      elimination_mode: Boolean(meta.eliminationMode),
      flagged_question_ids: meta.flaggedQuestions ?? [],
      categories: meta.categories ?? {},
    };

    const fallbackBase = buildFallbackAnalysis("not_attempted", summary, precomputed);

    const compactQuestions = questionRows.map((q) => ({
      n: q.position,
      section: q.section,
      domain: q.domain,
      question_type: q.question_type,
      difficulty: q.difficulty,
      correct: q.is_correct,
      time_seconds: q.time_spent_seconds,
      flagged: q.was_flagged,
      user_answer: q.user_answer,
      correct_answer: q.correct_answer,
    }));

    const needsContext = questionRows.filter((q) =>
      q.is_correct === false || q.was_flagged || isSlowQuestion(q)
    );

    const diagnosticContext = needsContext.map((q) => ({
      n: q.position,
      stem_clue: clip(String(q.stem_excerpt ?? ""), DIAGNOSTIC_CLIP),
      explanation_clue: clip(String(q.explanation_excerpt ?? ""), DIAGNOSTIC_CLIP),
    }));

    const needsAnswerChoices = questionRows.filter((q) =>
      q.is_correct === false || q.was_flagged
    );

    const answerChoiceContext = needsAnswerChoices.map((q) => ({
      n: q.position,
      choices: clip(JSON.stringify(q.answer_choices ?? ""), ANSWER_CHOICE_JSON_CLIP),
    }));

    const aiPayload = {
      summary,
      stats: precomputed,
      questions: compactQuestions,
      diagnostic_context: diagnosticContext,
      answer_choice_context: answerChoiceContext,
    };

    const userContent = `Analyze this completed quiz. Input JSON:\n${JSON.stringify(aiPayload)}`;

    // Groq only: Bearer must be GROQ_API_KEY — never the end-user Supabase JWT.
    const groqRes = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: THINKLYTICS_AI_ANALYSIS_V2_SYSTEM },
          { role: "user", content: userContent },
        ],
        temperature: 0.2,
        max_tokens: 3500,
        response_format: { type: "json_object" },
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      console.error("Groq error", groqRes.status, errText);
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
    const rawContent = String(groqJson?.choices?.[0]?.message?.content ?? "").trim();

    let finalObj: Record<string, unknown>;
    let structuredOk = false;

    if (!rawContent) {
      finalObj = buildFallbackAnalysis("empty_model_response", summary, precomputed);
    } else {
      const repaired = repairJsonString(rawContent);
      let parsed = tryParseJson(repaired);
      if (!parsed.ok) {
        parsed = tryParseJson(rawContent);
      }
      if (!parsed.ok || !isPlainObject(parsed.value)) {
        let reason = "not_object";
        if (!parsed.ok) reason = (parsed as { ok: false; error: string }).error;
        finalObj = buildFallbackAnalysis(`json_parse: ${reason}`, summary, precomputed);
      } else {
        const candidate = parsed.value as Record<string, unknown>;
        if (hasRequiredAnalysisShape(candidate)) {
          finalObj = candidate;
          structuredOk = true;
        } else {
          const filled = fillAnalysisShape(candidate, fallbackBase);
          if (hasRequiredAnalysisShape(filled)) {
            finalObj = filled;
            structuredOk = true;
          } else {
            finalObj = buildFallbackAnalysis("missing_required_fields_after_merge", summary, precomputed);
          }
        }
      }
    }

    finalObj.precomputed_snapshot = precomputed;

    const { error: upErr } = await supabase
      .from("quizzes")
      .update({
        ai_analysis_json: finalObj,
      })
      .eq("id", quizRow.id)
      .eq("user_id", user.id);

    if (upErr) {
      console.error("quiz DB update error", upErr);
      return new Response(
        JSON.stringify({
          error: upErr.message ?? "Database update failed",
          stage: "database_update",
          code: (upErr as { code?: string }).code ?? null,
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({
        ai_analysis_json: finalObj,
        structured: structuredOk && !Boolean(finalObj.parse_failed),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("quiz-ai-analysis unexpected", e);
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

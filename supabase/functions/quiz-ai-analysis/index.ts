/**
 * Builds structured quiz AI analysis (v2 JSON) for a completed quiz.
 * Loads quiz + responses from Supabase, precomputes stats, then calls Groq.
 * Caches result on the quiz row; rate-limited to 8 generations per hour.
 */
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

type ClientResolvedQuestion = {
  question_id: string;
  position: number;
  section?: string;
  domain?: string;
  skill?: string;
  difficulty?: string;
  type?: string;
  stimulus?: string | null;
  stem?: string;
  answerOptions?: Array<{ id: string; label?: string; content: string }>;
  correctAnswer?: string[];
  rationale?: string;
};

function snapshotHasStem(snap: Record<string, unknown>): boolean {
  const qt = snapStr(snap, "questionText", "questiontext", "stem");
  const pt = snapStr(snap, "passageText", "passagetext", "stimulus");
  return Boolean(qt || pt);
}

function clientChoicesToRecord(
  opts: ClientResolvedQuestion["answerOptions"],
): Record<string, string> | null {
  if (!Array.isArray(opts) || opts.length === 0) return null;
  const out: Record<string, string> = {};
  for (const o of opts) {
    if (!o?.id) continue;
    const content = String(o.content ?? "").trim();
    if (content) out[String(o.id)] = content;
  }
  return Object.keys(out).length ? out : null;
}

function mergeClientResolvedIntoSnap(
  snap: Record<string, unknown>,
  client: ClientResolvedQuestion,
): Record<string, unknown> {
  const choices = clientChoicesToRecord(client.answerOptions);
  const correct = Array.isArray(client.correctAnswer) && client.correctAnswer.length
    ? client.correctAnswer[0]
    : null;
  return {
    ...snap,
    section: snap.section ?? client.section ?? null,
    domain: snap.domain ?? client.domain ?? null,
    questionType: snap.questionType ?? snap.questiontype ?? client.skill ?? null,
    difficulty: snap.difficulty ?? client.difficulty ?? null,
    passageText: snap.passageText ?? snap.passagetext ?? snap.stimulus ?? client.stimulus ?? null,
    questionText: snap.questionText ?? snap.questiontext ?? client.stem ?? null,
    answerChoices: snap.answerChoices ?? snap.answerchoices ?? choices,
    explanation: snap.explanation ?? client.rationale ?? null,
    correctAnswer: snap.correctAnswer ?? snap.correctanswer ?? correct,
  };
}

function parseClientResolvedQuestions(raw: unknown): ClientResolvedQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: ClientResolvedQuestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const questionId = row.question_id != null ? String(row.question_id) : "";
    const position = Number(row.position);
    const stem = row.stem != null ? String(row.stem).trim() : "";
    if (!questionId || !Number.isFinite(position) || position < 1 || !stem) continue;
    out.push({
      question_id: questionId,
      position: Math.round(position),
      section: row.section != null ? String(row.section) : undefined,
      domain: row.domain != null ? String(row.domain) : undefined,
      skill: row.skill != null ? String(row.skill) : undefined,
      difficulty: row.difficulty != null ? String(row.difficulty) : undefined,
      type: row.type != null ? String(row.type) : undefined,
      stimulus: row.stimulus != null ? String(row.stimulus) : null,
      stem,
      answerOptions: Array.isArray(row.answerOptions)
        ? (row.answerOptions as ClientResolvedQuestion["answerOptions"])
        : undefined,
      correctAnswer: Array.isArray(row.correctAnswer)
        ? (row.correctAnswer as string[]).map(String)
        : undefined,
      rationale: row.rationale != null ? String(row.rationale) : undefined,
    });
  }
  return out;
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

  console.log("quiz-ai-analysis deployed version", "v2-client-resolved-2026-06-20");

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

    // Body may include compact client-resolved catalog excerpts for slim snapshot rows.
    const rawBody = await req.text().catch(() => "");
    if (rawBody.length > 512_000) {
      return new Response(
        JSON.stringify({ error: "Request too large", stage: "request_body" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const body = rawBody ? JSON.parse(rawBody) : {};
    const legacyQuizId = body?.legacy_quiz_id != null ? String(body.legacy_quiz_id) : "";
    const forceRegenerate = Boolean(body?.force);
    const clientResolved = parseClientResolvedQuestions(body?.resolved_questions);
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

    const existingAnalysis = quizRow.ai_analysis_json;
    const hasExistingAnalysis =
      existingAnalysis != null &&
      (typeof existingAnalysis !== "string" || existingAnalysis.trim().length > 0) &&
      (typeof existingAnalysis !== "object" ||
        Object.keys(existingAnalysis as Record<string, unknown>).length > 0);

    // Return cached analysis unless the client passes force=true.
    if (!forceRegenerate && hasExistingAnalysis) {
      return new Response(
        JSON.stringify({
          ai_analysis_json: existingAnalysis,
          cached: true,
          structured: true,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Per-user hourly limit — only when generating new analysis.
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

    const { data: qqRows, error: qqErr } = await supabase
      .from("quiz_questions")
      .select("id, position, question_id, question_source, question_snapshot")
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

    // Slim catalog snapshots may lack stem text — client sends resolved_questions to fill gaps.
    const clientByQuestionId = new Map<string, ClientResolvedQuestion>();
    const clientByPosition = new Map<number, ClientResolvedQuestion>();
    for (const row of clientResolved) {
      clientByQuestionId.set(row.question_id, row);
      clientByPosition.set(row.position, row);
    }

    const missingResolvedIds: string[] = [];

    const questionRows: QuestionRow[] = (qqRows ?? []).map((qq) => {
      const snap =
        qq.question_snapshot && typeof qq.question_snapshot === "object"
          ? (qq.question_snapshot as Record<string, unknown>)
          : {};
      const dbQuestionId = String(qq.question_id);
      const dbPosition = (qq.position ?? 0) + 1;

      let mergedSnap = snap;
      if (!snapshotHasStem(snap)) {
        const client =
          clientByQuestionId.get(dbQuestionId) ??
          (clientByPosition.get(dbPosition)?.question_id === dbQuestionId
            ? clientByPosition.get(dbPosition)
            : undefined);
        if (client) {
          mergedSnap = mergeClientResolvedIntoSnap(snap, client);
        }
      }

      const src = String(qq.question_source ?? snap.origin ?? "").toLowerCase();
      if (!snapshotHasStem(mergedSnap) && src === "catalog") {
        missingResolvedIds.push(dbQuestionId);
      }

      const r =
        (respByQqId.get(String(qq.id)) ?? respByQid.get(dbQuestionId)) as
          | Record<string, unknown>
          | undefined;

      const section = snapStr(mergedSnap, "section", "Section") || null;
      const domain = snapStr(mergedSnap, "domain", "Domain") || null;
      const qType = snapStr(mergedSnap, "questionType", "questiontype", "question_type", "skill") ||
        null;
      const difficulty = snapStr(mergedSnap, "difficulty", "Difficulty") || null;
      const explRaw = snapStr(mergedSnap, "explanation", "Explanation", "rationale");
      const stemExcerpt = clip(
        stripHtmlish(String(
          mergedSnap.questionText ?? mergedSnap.questiontext ?? mergedSnap.stem ?? "",
        )),
        STEM_STORE_CLIP,
      );
      const explanationExcerpt = explRaw
        ? clip(stripHtmlish(explRaw), EXPLANATION_STORE_CLIP)
        : null;

      return {
        position: dbPosition,
        question_id: dbQuestionId,
        section,
        domain,
        question_type: qType,
        difficulty,
        stem_excerpt: stemExcerpt,
        explanation_excerpt: explanationExcerpt,
        answer_choices: clipAnswerChoices(mergedSnap.answerChoices ?? mergedSnap.answerchoices),
        user_answer: r?.user_answer ?? null,
        correct_answer: r?.correct_answer ?? mergedSnap.correctAnswer ?? mergedSnap.correctanswer ??
          null,
        is_correct: typeof r?.is_correct === "boolean" ? r.is_correct : null,
        time_spent_seconds: typeof r?.time_spent_seconds === "number"
          ? r.time_spent_seconds
          : null,
        was_flagged: flagged.includes(dbQuestionId),
      };
    });

    if (missingResolvedIds.length > 0) {
      return new Response(
        JSON.stringify({
          error: "Missing resolved question content for slim catalog rows",
          stage: "question_resolution",
          missing_question_ids: [...new Set(missingResolvedIds)],
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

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

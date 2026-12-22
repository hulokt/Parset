import { getGroqModel, groqFailureStage, requestGroqCompletion } from "../_shared/groq.ts";
import { webOrigin } from "../_shared/webOrigin.js";
/**
 * Builds the coaching report for a completed quiz.
 * Loads the quiz and the student's earlier results, precomputes the figures, then calls Groq.
 * Caches result on the quiz row; rate-limited to 8 generations per hour.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { COACHING_SYSTEM_PROMPT } from "./prompt_v5.ts";
import { coachingReportSchema, parseCoachingReport } from "./reportSchema.ts";
import { cachedReportFor, PROMPT_REVISION, reportVersionFor } from "./reportVersion.ts";
import { buildStudentHistory, compareSkills, explanationFor, type HistoryRow } from "./studentHistory.ts";

const CORS_ALLOWLIST = new Set<string>([
  webOrigin,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5178",
  "http://127.0.0.1:5178",
]);

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowOrigin = CORS_ALLOWLIST.has(origin) ? origin : webOrigin;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Vary": "Origin",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-my-custom-header, prefer",
  };
}


const PASSAGE_CLIP = 800;
const STEM_CLIP = 420;
const EXPLANATION_CLIP = 2000;
const CHOICE_CLIP = 240;
// Keeps one long quiz from crowding out the instructions.
const EVIDENCE_QUESTIONS = 12;
const HISTORY_PAGE = 1000;
const HISTORY_PAGES = 5;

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
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const piece = clip(stripHtmlish(String(v ?? "")), CHOICE_CLIP);
    out[k] = piece;
  }
  return Object.keys(out).length ? out : null;
}

type QuestionRow = {
  position: number;
  question_id: string;
  section: string | null;
  domain: string | null;
  question_type: string | null;
  difficulty: string | null;
  passage_excerpt: string;
  stem_excerpt: string;
  explanation_excerpt: string | null;
  answer_choices: Record<string, string> | null;
  user_answer: unknown;
  correct_answer: unknown;
  is_correct: boolean | null;
  time_spent_seconds: number | null;
  was_flagged: boolean;
};

Deno.serve(async (req: Request) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let releaseLease: (() => Promise<unknown>) | undefined;
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const groqKey = Deno.env.get("GROQ_API_KEY");
    const model = getGroqModel();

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
    let body;
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid request", stage: "request_body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const relationalQuizId = typeof body?.quiz_id === "string" ? body.quiz_id : "";
    const legacyQuizId = body?.legacy_quiz_id != null ? String(body.legacy_quiz_id) : "";
    const forceRegenerate = Boolean(body?.force);
    const clientResolved = parseClientResolvedQuestions(body?.resolved_questions);
    if (!relationalQuizId && !legacyQuizId) {
      return new Response(
        JSON.stringify({ error: "A quiz ID is required", stage: "request_body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (legacyQuizId.length > 64 || (relationalQuizId && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(relationalQuizId))) {
      return new Response(
        JSON.stringify({ error: "Invalid quiz ID", stage: "request_body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: quizRow, error: qErr } = await supabase
      .from("quizzes")
      .select(
        "id, status, score, total_questions, correct_count, time_spent_seconds, metadata, ai_analysis_json, completed_at, updated_at",
      )
      .eq("user_id", user.id)
      .eq(relationalQuizId ? "id" : "legacy_quiz_id", relationalQuizId || legacyQuizId)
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

    // A saved report is always reused. Only an explicit request replaces it.
    if (!forceRegenerate && hasExistingAnalysis && existingAnalysis?.parse_failed !== true) {
      return new Response(
        JSON.stringify({
          ai_analysis_json: cachedReportFor(existingAnalysis, body?.report_version),
          cached: true,
          structured: true,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!groqKey?.trim()) {
      return new Response(
        JSON.stringify({ error: "Coaching is unavailable", stage: "provider_credentials" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceKey) throw new Error("Coaching coordination is unavailable");
    const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: lease, error: leaseError } = await service.rpc("begin_quiz_coaching", { owner_id: user.id, session_id: quizRow.id });
    if (leaseError) throw leaseError;
    if (lease?.status !== 200) {
      const status = [409, 429].includes(lease?.status) ? lease.status : 503;
      return Response.json({ error: status === 409 ? "Coaching is already being prepared" : "Coaching is temporarily unavailable",
        stage: status === 409 ? "generation_in_progress" : "rate_limit" },
        { status, headers: { ...corsHeaders, ...(status === 429 ? { "Retry-After": "3600" } : {}) } });
    }
    releaseLease = async () => await service.rpc("release_quiz_coaching", { lease: lease.token });

    const { data: qqRows, error: qqErr } = await supabase
      .from("quiz_questions")
      .select("id, position, question_id, question_source, question_snapshot")
      .eq("quiz_id", quizRow.id).eq("user_id", user.id)
      .order("position", { ascending: true });

    if (qqErr) throw qqErr;

    const { data: respRows, error: rErr } = await supabase
      .from("quiz_responses")
      .select(
        "quiz_question_id, question_id, user_answer, correct_answer, is_correct, time_spent_seconds, metadata",
      )
      .eq("quiz_id", quizRow.id).eq("user_id", user.id).order("answered_at", { ascending: true });

    if (rErr) throw rErr;

    const { data: telemetry } = await supabase.rpc("load_quiz_question_telemetry", { session_key: quizRow.id });
    const activeByPosition = new Map<number, number>((telemetry ?? []).map(row => [Number(row.position), Number(row.active_ms) / 1000]));
    const duplicates = new Set<string>();
    const snapshotIds = new Set<string>();
    for (const question of qqRows ?? []) {
      const key = String(question.question_id);
      if (snapshotIds.has(key)) duplicates.add(key);
      snapshotIds.add(key);
    }
    const respByQqId = new Map<string, Record<string, unknown>>();
    const respByQid = new Map<string, Record<string, unknown>>();
    for (const r of respRows ?? []) {
      if (r.metadata?.draft === true || r.metadata?.draft === "true") continue;
      const row = r as Record<string, unknown>;
      if (row.quiz_question_id) {
        respByQqId.set(String(row.quiz_question_id), row);
      }
      if (!row.quiz_question_id && row.question_id && !duplicates.has(String(row.question_id))) respByQid.set(String(row.question_id), row);
    }

    const meta =
      quizRow.metadata && typeof quizRow.metadata === "object"
        ? (quizRow.metadata as Record<string, unknown>)
        : {};
    const flagged = Array.isArray(meta.flaggedQuestions)
      ? (meta.flaggedQuestions as unknown[]).map(String)
      : [];
    const storedAnswers = meta.userAnswers && typeof meta.userAnswers === "object" && !Array.isArray(meta.userAnswers)
      ? meta.userAnswers as Record<string, unknown>
      : {};

    // Slim catalog snapshots may lack stem text — client sends resolved_questions to fill gaps.
    const clientByQuestionId = new Map<string, ClientResolvedQuestion>();
    const clientByPosition = new Map<number, ClientResolvedQuestion>();
    for (const row of clientResolved) {
      clientByQuestionId.set(row.question_id, row);
      clientByPosition.set(row.position, row);
    }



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

      const r =
        (respByQqId.get(String(qq.id)) ?? respByQid.get(dbQuestionId)) as
          | Record<string, unknown>
          | undefined;
      const untrimmedAnswer = r?.user_answer ?? storedAnswers[dbQuestionId] ?? snap.userAnswer;
      const answer = untrimmedAnswer == null ? null : String(untrimmedAnswer).trim() || null;
      const responseCorrectness = answer != null && answer === String(r?.user_answer ?? "").trim() && typeof r?.is_correct === "boolean"
        ? r.is_correct
        : null;
      const snapshotCorrectness = answer != null && answer === String(snap.userAnswer ?? "").trim() && typeof snap.isCorrect === "boolean"
        ? snap.isCorrect
        : null;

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
        STEM_CLIP,
      );
      const explanationExcerpt = explRaw
        ? clip(stripHtmlish(explRaw), EXPLANATION_CLIP)
        : null;

      return {
        position: dbPosition,
        question_id: dbQuestionId,
        section,
        domain,
        question_type: qType,
        difficulty,
        passage_excerpt: clip(stripHtmlish(snapStr(mergedSnap, "passageText", "passagetext", "stimulus")), PASSAGE_CLIP),
        stem_excerpt: stemExcerpt,
        explanation_excerpt: explanationExcerpt,
        answer_choices: clipAnswerChoices(mergedSnap.answerChoices ?? mergedSnap.answerchoices),
        user_answer: answer,
        correct_answer: r?.correct_answer ?? mergedSnap.correctAnswer ?? mergedSnap.correctanswer ??
          null,
        is_correct: responseCorrectness ?? snapshotCorrectness,
        time_spent_seconds: activeByPosition.get(dbPosition - 1) ?? (typeof r?.time_spent_seconds === "number" ? r.time_spent_seconds : null),
        was_flagged: flagged.includes(dbQuestionId),
      };
    });

    const totalQ = quizRow.total_questions ?? questionRows.length;
    if (!totalQ) {
      return new Response(
        JSON.stringify({ error: "Quiz has no questions", stage: "quiz_questions" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const outcome = (question: QuestionRow) => question.user_answer == null || !String(question.user_answer).trim() ? "unanswered" :
      question.is_correct === true ? "correct" : question.is_correct === false ? "incorrect" : "ungraded";
    const totals = { correct: 0, incorrect: 0, unanswered: Math.max(0, totalQ - questionRows.length), ungraded: 0 };
    for (const question of questionRows) totals[outcome(question)]++;
    const assignedGradeable = totalQ - totals.ungraded;
    const graded = totals.correct + totals.incorrect;
    const ratio = (numerator: number, denominator: number) => denominator ? Math.round(numerator / denominator * 100) : null;
    const summary = {
      ...totals, assigned: totalQ, session_score_percent: ratio(totals.correct, assignedGradeable),
      answer_accuracy_percent: ratio(totals.correct, graded),
      completion_percent: ratio(totalQ - totals.unanswered, totalQ),
      time_spent_seconds: quizRow.time_spent_seconds,
      recorded_question_count: questionRows.filter(question => question.time_spent_seconds != null).length,
      mode: meta.quiz_mode === "testing" ? "testing" : "practice",
      type: meta.quiz_type === "drill" ? "drill" : "quiz",
    };
    const compactQuestions = questionRows.map(q => ({
      n: q.position, section: q.section, domain: q.domain, skill: q.question_type, difficulty: q.difficulty,
      outcome: outcome(q), time_seconds: q.time_spent_seconds, flagged: q.was_flagged,
      user_answer: q.user_answer == null ? null : clip(String(q.user_answer), 100),
      correct_answer: q.correct_answer == null ? null : clip(String(q.correct_answer), 100),
    }));

    // Missed questions first: they carry the points a report can win back.
    const priority = (q: QuestionRow) => q.is_correct === false ? 0 : outcome(q) === "unanswered" ? 1 : q.was_flagged ? 2 : 3;
    const evidence = questionRows.filter(q => priority(q) < 3).sort((a, b) => priority(a) - priority(b) || a.position - b.position)
      .slice(0, EVIDENCE_QUESTIONS).map(q => ({
        n: q.position, passage: q.passage_excerpt || null, question: q.stem_excerpt || null, choices: q.answer_choices,
        explanation: q.explanation_excerpt ? explanationFor(q.explanation_excerpt, q.user_answer) : null,
      }));

    // Earlier results make the report personal, but it can still be written without them.
    let history: ReturnType<typeof buildStudentHistory> = null;
    if (quizRow.completed_at) {
      const earlierRows: HistoryRow[] = [];
      let complete = true;
      for (let page = 0; page < HISTORY_PAGES; page++) {
        const { data, error } = await supabase.rpc("study_performance_rows")
          .select("quiz_id, completed_at, skill, difficulty, outcome, active_seconds")
          .neq("quiz_id", quizRow.id).lt("completed_at", quizRow.completed_at)
          .order("completed_at", { ascending: false }).order("quiz_id").order("position")
          .range(page * HISTORY_PAGE, (page + 1) * HISTORY_PAGE - 1);
        if (error) { console.error("Coaching history unavailable", error.code); complete = false; break; }
        earlierRows.push(...(data as HistoryRow[] ?? []));
        if ((data?.length ?? 0) < HISTORY_PAGE) break;
      }
      const { data: earlierQuiz } = await supabase.from("quizzes").select("completed_at, ai_analysis_json")
        .eq("user_id", user.id).eq("status", "completed").neq("id", quizRow.id).lt("completed_at", quizRow.completed_at)
        .not("ai_analysis_json", "is", null).order("completed_at", { ascending: false }).limit(1).maybeSingle();
      if (complete) {
        history = buildStudentHistory(earlierRows, questionRows.flatMap(q => q.question_type ? [q.question_type] : []),
          earlierQuiz ? { completed_at: earlierQuiz.completed_at, report: earlierQuiz.ai_analysis_json } : null);
      }
    }

    const aiPayload = {
      quiz: summary,
      first_name: [user.user_metadata?.full_name, user.user_metadata?.name, user.user_metadata?.display_name].find(name => typeof name === "string" && /^[\p{L} \p{M}'’.-]{1,70}$/u.test(name.trim()))?.trim().split(/\s+/)[0] ?? null,
      questions: compactQuestions,
      evidence,
      student_history: history,
    };

    const userContent = `Analyze this completed quiz. Input JSON:\n${JSON.stringify(aiPayload)}`;

    // Groq only: Bearer must be GROQ_API_KEY — never the end-user Supabase JWT.
    const groqRes = await requestGroqCompletion(groqKey, {
        model,
        messages: [
          { role: "system", content: COACHING_SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        temperature: 0.2,
        max_completion_tokens: 10000,
        reasoning_effort: "low",
        response_format: {
          type: "json_schema",
          json_schema: { name: "quiz_coaching_report", strict: true, schema: coachingReportSchema },
        },
    });

    if (!groqRes.ok) {
      console.error("Coaching provider status", groqRes.status);
      return new Response(
        JSON.stringify({
          error: "AI analysis failed",
          stage: groqFailureStage(groqRes.status),
        }),
        { status: groqRes.status === 429 ? 429 : 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const groqJson = await groqRes.json().catch(() => null);
    const completion = groqJson?.choices?.[0];
    const report = completion?.finish_reason === "stop" ? parseCoachingReport(completion.message?.content, new Set(questionRows.map(row => row.position)), new Set(questionRows.flatMap(row => row.question_type ? [row.question_type] : []))) : null;
    if (!report) {
      return new Response(JSON.stringify({ error: "The coaching response was incomplete", stage: "provider_output" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const finalObj = { ...report, version: reportVersionFor(body?.report_version), prompt_revision: PROMPT_REVISION, precomputed_snapshot: summary,
      skill_comparison: compareSkills(history, questionRows.map(q => ({ skill: q.question_type, outcome: outcome(q) }))) };

    // Other saves touch the quiz row while the report is written, so a changed timestamp alone is not a
    // reason to discard it. It is discarded only when the answers or the score are no longer the same.
    const answersOf = (row: { score?: unknown; total_questions?: unknown; correct_count?: unknown; metadata?: unknown } | null) => {
      const answers = (row?.metadata as Record<string, unknown> | null)?.userAnswers;
      return JSON.stringify([row?.score, row?.total_questions, row?.correct_count,
        answers && typeof answers === "object" ? Object.entries(answers).sort(([x], [y]) => x < y ? -1 : x > y ? 1 : 0) : null]);
    };
    const written = answersOf(quizRow);
    let saved = false, expected = quizRow.updated_at;
    for (let attempt = 0; attempt < 3 && !saved; attempt++) {
      const { data: savedQuiz, error: upErr } = await supabase.from("quizzes").update({ ai_analysis_json: finalObj })
        .eq("id", quizRow.id).eq("user_id", user.id).eq("status", "completed").eq("updated_at", expected).select("id").maybeSingle();
      if (savedQuiz) { saved = true; break; }
      if (upErr) console.error("Coaching report persistence failed", upErr.code);
      const { data: latest } = await supabase.from("quizzes").select("score, total_questions, correct_count, metadata, updated_at")
        .eq("id", quizRow.id).eq("user_id", user.id).maybeSingle();
      if (!latest) continue;
      if (answersOf(latest) !== written) {
        return new Response(JSON.stringify({ error: "The quiz changed while its report was written", stage: "database_update" }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      expected = latest.updated_at;
    }
    if (!saved) console.error("Coaching report returned without being saved");

    return new Response(
      JSON.stringify({
        ai_analysis_json: finalObj,
        structured: true,
        saved,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("quiz-ai-analysis request failed", e instanceof Error ? e.name : "database_error");
    const corsHeaders = corsHeadersFor(req);
    return new Response(
      JSON.stringify({
        error: e instanceof Error && e.name === "TimeoutError" ? "Coaching request timed out" : "Server error",
        stage: e instanceof Error && e.name === "TimeoutError" ? "provider_timeout" : "unexpected",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } finally {
    if (releaseLease) { try { await releaseLease(); } catch { /* The lease expires automatically. */ } }
  }
});

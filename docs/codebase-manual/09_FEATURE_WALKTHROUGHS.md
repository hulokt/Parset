# Chapter 9 — Feature Walkthroughs

Each walkthrough traces a realistic action from UI to persistence (and back). Symbols and paths are from the current codebase.

---

## Walkthrough A — Email/password sign-in

1. **Begin:** User opens `/login` → `LoginPage.jsx`.
2. **UI:** Submits email/password form.
3. **Handler:** Calls `signIn` from `useAuth()` → `AuthProvider.signIn` in `AuthContext.tsx`.
4. **Modules:** `supabase.auth.signInWithPassword`.
5. **State:** `onAuthStateChange` sets `session`/`user`; `loading` false.
6. **Validation:** Supabase Auth validates credentials server-side.
7. **Network:** Auth API on Supabase project.
8. **Profile:** `loadCurrentProfile` reads `profiles`; `syncProviderProfile` may upsert.
9. **Authorization:** JWT stored under local storage key `satlog-auth`.
10. **Response:** `{ user, error }` to page.
11. **Caches:** Profile cache populated; prior user caches cleared on user switch.
12. **UI result:** Navigate toward app (selector) when successful.
13. **Failure:** Invalid credentials → error message on login form; no session.

**Google OAuth variant:** `signInWithGoogle` → `signInWithOAuth` → redirect → `/auth/callback` → `exchangeCodeForSession` / `getSession` → `syncProviderProfile` → `/questionBank`.

---

## Walkthrough B — Log a mistake question

1. **Begin:** `/mistakeLog` inside `ProtectedRoute`.
2. **UI:** `QuestionLogger.jsx` editor (lazy-loaded).
3. **Handler:** Save invokes `addQuestion` / `updateQuestion` from `useUserQuestions`.
4. **Modules:** Hook builds row; optional `uploadQuestionImage` → Storage `question-images`.
5. **State:** Local list state updates; `bumpUserQuestionsRevision`.
6. **Validation:** Client field checks; DB constraints on insert.
7. **Network:** `supabase.from('user_questions').insert/update`; storage upload if images.
8. **API:** PostgREST + Storage.
9. **DB:** New/updated `user_questions` row with `user_id = auth.uid()`.
10. **Authz:** RLS `user_q_insert` / `user_q_update`.
11. **Response:** Row data or error to hook.
12. **Caches:** Question detail/search caches invalidated/updated; review mistake caches cleared via revision bump.
13. **UI:** Question appears in logger list.
14. **Failure:** RLS/network → error UI; orphaned uploads possible if insert fails after upload (developer must be careful — see risk map).
15. **Side effect:** Callers may `awardPoints(userId, ...)` for questions added.

---

## Walkthrough C — Browse question bank and start a quiz

1. **Begin:** `/questionBank` → `QuestionSelector.jsx`.
2. **UI:** Filters/search over catalog previews.
3. **Data load:** `localCatalog` / `catalogPreviewIndex` (bundled); deep search hook may use Fuse/local search; user wrong-log search can hit RPC `search_question_previews`.
4. **Answer summary:** `questionBankSummaryCache` / relational answer helpers read `quiz_responses` for attempt status.
5. **User selects questions → create quiz:** Flows into quiz creation via `QuizManager` / drills / selector actions.
6. **Numbering:** `fetchNextQuizNumber` → RPC `get_next_quiz_number`.
7. **Persist planned/in-progress quiz:** `useRelationalAllQuizzes` save path inserts `quizzes`, replaces `quiz_questions`, writes responses as answered.
8. **Canonical IDs:** `canonicalCatalogIdForWrite` / `idAliases` map legacy IDs to catalog v1 IDs.
9. **Authz:** Own-row RLS on quiz tables.
10. **Navigate:** `/quiz/:quizId`.
11. **Failure:** Missing env → client throw; RPC failure → cannot allocate number; RLS → empty save.

---

## Walkthrough D — Answer and complete a quiz

1. **Begin:** `/quiz/:quizId` → `QuizPage.jsx` → `QuizManager.jsx`.
2. **UI:** MCQ choices or SPR (MathLive) input; optional Desmos.
3. **Grading:** `sprAnswerGrading.ts` / MCQ mapping in `src/lib/quiz/mcqAnswerMapping.ts`.
4. **Autosave:** Manager persists runtime state through relational save helpers (`useAllQuizzes` from `useUserData` wrapping relational hooks).
5. **Sanitize:** `sanitizeQuestionForStorage` strips base64/signed URLs; keeps storage paths.
6. **DB writes:** Update `quizzes` status/scores; upsert child `quiz_questions` / `quiz_responses`.
7. **Caches:** `quizListCache`, `quizDetailCache`, `quizCacheSync.upsertQuizSummaryIntoCaches`; bump quiz response revision → clears dependent summary/review caches.
8. **Points:** On completion, `awardPoints` may increment `user_stats`.
9. **UI:** Completed state; link to history.
10. **Failure:** Mid-save network error → stale UI vs DB; delete may hit rate-limit trigger.

---

## Walkthrough E — Request quiz AI analysis

1. **Begin:** `/history/:quizId` → `QuizHistory.jsx`.
2. **UI:** User requests AI analysis.
3. **Payload:** `buildAiAnalysisRequestPayload` in `quizAiAnalysisClient.ts` resolves question text via local catalog / snapshots.
4. **Network:** `fetch` to `/functions/v1/quiz-ai-analysis` with user JWT.
5. **Edge:** Function verifies JWT, loads quiz rows, calls Groq using `GROQ_API_KEY`, uses `prompt_v2.ts`.
6. **DB write:** Updates `quizzes.ai_analysis_json` (service/user client inside function).
7. **Response:** Analysis JSON to client; UI renders sections.
8. **Failure:** Missing Groq key → 500; timeout; quiz not owned → authz failure; client shows error.

---

## Walkthrough F — Review mistakes

1. **Begin:** `/review-mistakes` → `ReviewMistakesPage.jsx`.
2. **Hook:** `useReviewMistakes` combines wrong `quiz_responses` with catalog/user question details.
3. **Caches:** `reviewMistakesCache.ts` holds lists/maps until revision bumps.
4. **User action:** Launch drill/quiz from missed set → rejoins Walkthrough C/D.
5. **Failure:** Stale cache if revision not bumped after writes — look for bump call sites.

---

## Walkthrough G — Analytics report with AI

1. **Begin:** `/analytics` → `AnalyticsPage.jsx`.
2. **Compute:** `useAnalyticsDashboard.js` / `analyticsSnapshot.js` aggregates client-side from quiz/question data already loaded or fetched.
3. **Charts:** Chart.js optional chunk.
4. **Export:** `analyticsPdfExport.js` + report components under `features/analytics/report/`.
5. **AI narrative:** `fetchAnalyticsReportAnalysis` → edge `analytics-report-analysis` → Groq (`prompt.ts`).
6. **DB:** Edge is payload-driven (no required table read); underlying stats still come from user quiz data.
7. **Failure:** Optional chart libs missing → charts degrade; AI edge down → report without narrative.

---

## Walkthrough H — Calendar event CRUD

1. **Begin:** `/calendar` → `CalendarPage.jsx`.
2. **Hook:** `useRelationalCalendarEvents` loads `calendar_events` for user.
3. **Create/update/delete:** Insert/update/delete with RLS own-row policies.
4. **Optional link:** `linked_quiz_id` FK to `quizzes`.
5. **UI:** `react-calendar` rendering.
6. **Failure:** FK violation if linked quiz deleted improperly; RLS blocks cross-user.

---

## Walkthrough I — Rank page

1. **Begin:** `/myRank` → `Profile.jsx`.
2. **Load:** `loadUserStatsForRank` → `user_stats`.
3. **Display:** Points, streak, counters from row (and any derived UI).
4. **Updates:** Indirect via `awardPoints` elsewhere — page is mostly read.
5. **Failure:** Missing row → loader should handle empty/defaults (verify in `userStatsLoader.ts` when extending).

---

## Walkthrough J — Update account avatar and chat settings

1. **Begin:** `/account/preferences` or `/account/messages` / `security`.
2. **Profile save:** `AccountPage.jsx` upserts `profiles`.
3. **Avatar:** `uploadProfileAvatar` → `profile-avatars` bucket; store path in `avatar_url`.
4. **Chat settings:** `chatUpdateSettings` → edge `updateSettings` → `chat_user_settings`.
5. **Password:** `supabase.auth.updateUser` on security section.
6. **Failure:** MIME/size limits (32KB webp avatars); RLS on profiles.

---

## Walkthrough K — Send a chat message

1. **Begin:** Protected app → `ChatProvider` mounts → bootstrap via `chatFetchBootstrap`.
2. **Realtime auth:** `chatAbly.js` calls `fetchAblyToken` → edge `ably-token` → Ably connection.
3. **UI:** `ChatConversation.jsx` send box.
4. **API:** `chatSendMessage` → `chatApi('sendMessage')` → edge `actionSendMessage`.
5. **Edge auth:** `authenticateRequest` validates JWT.
6. **DB:** Insert `chat_messages`; update conversation timestamps; membership checks.
7. **Attachments (optional):** `createAttachmentUpload` → upload to `chat-attachments` → include paths in message.
8. **Realtime:** Ably publishes; peers update UI; receipts via `markMessageDelivered` / `markRead`.
9. **Failure:** Forbidden if not member; Ably token failure → live updates stop but REST may still work; attachment size/MIME rejection.

---

## Walkthrough L — Admin catalog edit

1. **Begin:** `/adminQuestionLog` → `ProtectedAdminRoute` → `useIsAdmin` must be true.
2. **Load:** `useGlobalCatalogQuestions` reads `catalog_questions` (+ realtime channel).
3. **Write:** upsert/update/delete — RLS requires `satlog_is_catalog_admin()`.
4. **Side effect:** Trigger bumps `catalog_meta.version`.
5. **Client preview cache:** May refresh IndexedDB via `catalogPreviewPersistentCache`.
6. **Note:** End-user question bank still primarily uses **local** catalog until `catalog:build` regenerates bundle.
7. **Failure:** Non-admin passes UI only if somehow routed — RLS still blocks writes.

---

## Walkthrough M — Newsletter subscribe

1. **Begin:** Footer email form on public page.
2. **Write:** `supabase.from('newsletter_subscribers').insert({ email })`.
3. **Authz:** Policy allows anon/authenticated INSERT.
4. **Failure:** Duplicate email unique constraint → error toast.

---

## Walkthrough N — System Test Lab run

1. **Begin:** Admin opens `/system-test-lab`.
2. **Runner:** `testRunner.js` executes registered tests from `testRegistry.js` / `featureTests/*`.
3. **Actions:** Live Supabase calls; `cleanupHelpers.js` deletes test artifacts.
4. **Output:** In-UI report; optional `reportExport.js`.
5. **Failure:** Partial cleanup leaves test rows — inspect helpers before re-running.

---

## Cross-cutting failure modes

| Symptom | Likely walkthrough | First files |
|---------|--------------------|-------------|
| Redirect loop to login | A | AuthContext, supabase env |
| Question bank empty | C | `localCatalog`, catalog build |
| Quiz save no-op | D | RLS, `useRelationalData` |
| AI button errors | E/G | Edge logs, Groq secret |
| Chat sends but no live update | K | `ably-token`, `chatAbly.js` |
| Admin cannot save catalog | L | `admins` row, RLS admin fn |

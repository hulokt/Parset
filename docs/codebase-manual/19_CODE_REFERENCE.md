# Chapter 19 — Code Reference

Organized by responsibility. Paths are relative to the repo root.

## Entry points

| Path | Symbol | Purpose | Consumers |
|------|--------|---------|-----------|
| `index.html` | — | HTML shell + SPA decode | Browser |
| `src/app/main.jsx` | mount | React root | Vite |
| `src/app/App.jsx` | `App`, `AppContent`, guards | Router + providers | `main.jsx` |
| `src/app/routes.js` | `routes` | Path constants | App, pages, links |
| `supabase/functions/*/index.ts` | `Deno.serve` | Edge HTTP | Supabase gateway |

## Routes / pages (selected)

| Path | Page module | Purpose |
|------|-------------|---------|
| `/home` | `src/pages/Homepage.jsx` | Landing |
| `/login` | `LoginPage.jsx` | Sign-in |
| `/signup` | `SignupPage.jsx` | Sign-up |
| `/mistakeLog` | `QuestionLogger.jsx` | Mistake editor |
| `/questionBank` | `QuestionSelector.jsx` | Catalog browser |
| `/quiz/:quizId?` | `QuizPage.jsx` | Take quiz |
| `/history/:quizId?` | `QuizHistory.jsx` | History + AI |
| `/analytics` | `AnalyticsPage.jsx` | Analytics |
| `/calendar` | `CalendarPage.jsx` | Calendar |
| `/myRank` | `Profile.jsx` | Rank |
| `/account/:section` | `AccountPage.jsx` | Account |
| `/adminQuestionLog` | `AdminPage.jsx` | Admin catalog |
| `/system-test-lab` | `SystemTestLab.jsx` | Live tests |

## Feature modules

| Path | Symbol | Purpose | Callers |
|------|--------|---------|---------|
| `src/features/quiz/QuizManager.jsx` | `QuizManager`, `QUIZ_STATUS` | Quiz lifecycle | QuizPage |
| `src/features/analytics/useAnalyticsDashboard.js` | hook | Dashboard data | AnalyticsPage |
| `src/features/chat/ChatProvider.jsx` | `ChatProvider` | Chat state | ProtectedRoute |
| `src/features/system-test-lab/testRunner.js` | runner | Execute lab tests | SystemTestLab |

## Contexts / hooks

| Path | Symbol | Purpose |
|------|--------|---------|
| `src/contexts/AuthContext.tsx` | `AuthProvider`, `useAuth` | Session/profile |
| `src/contexts/UndoContext.jsx` | `useUndo` | Undo toasts |
| `src/contexts/SoundSettingsContext.jsx` | `useSoundSettings` | Sound pref |
| `src/contexts/DarkModeContext.jsx` | `useDarkMode` | Disabled dark mode API |
| `src/hooks/useUserQuestions.ts` | `useUserQuestions` | Mistake CRUD |
| `src/hooks/useRelationalData.ts` | `useRelationalAllQuizzes`, calendar, answers | Core relational data |
| `src/hooks/useUserData.ts` | wrappers | Facade over relational hooks |
| `src/hooks/useCatalogGlobal.ts` | `useGlobalCatalogQuestions`, `useIsAdmin` | Admin catalog + admin flag |
| `src/hooks/useReviewMistakes.ts` | hook | Review mistakes |
| `src/hooks/useQuestionBankDeepSearch.ts` | hook | Deep search |

## Lib services / utilities

| Path | Symbol | Purpose |
|------|--------|---------|
| `src/lib/supabaseClient.ts` | `supabase` | Shared client |
| `src/lib/localCatalog.ts` | `getCatalogQuestion`, … | Local bank access |
| `src/lib/userPoints.js` | `awardPoints` | Points upsert |
| `src/lib/quizNumbering.js` | `fetchNextQuizNumber` | RPC wrapper |
| `src/lib/questionSearchRpc.ts` | `searchQuestionPreviews` | Search RPC |
| `src/lib/chat/chatApi.js` | `chatApi`, wrappers | Edge chat client |
| `src/lib/chat/chatAbly.js` | Ably client helpers | Realtime |
| `src/lib/quizAiAnalysisClient.ts` | payload builders | AI request |
| `src/lib/analyticsReportAnalysisApi.js` | `fetchAnalyticsReportAnalysis` | Report AI |
| `src/lib/questionImageStorage.ts` | upload/sign | Question images |
| `src/lib/profileAvatarStorage.js` | avatar upload | Profile/group avatars |
| `src/lib/sprAnswerGrading.ts` | grading | SPR answers |
| `src/lib/sanitizeQuestionHtml.ts` | sanitize | Safe HTML |

## Caches

See chapter 11 for the full list (`*Cache.ts`, revision helpers).

## Database objects

See chapter 7 for tables, RPCs, triggers, buckets.

## Edge integrations

| Slug | Shared modules |
|------|----------------|
| `chat-api` | `_shared/chat.ts`, `chatApiActions.ts` |
| `ably-token` | chat auth helpers |
| `quiz-ai-analysis` | `prompt_v2.ts` |
| `analytics-report-analysis` | `prompt.ts` |

## Configuration / build

| Path | Purpose |
|------|---------|
| `package.json` | Scripts/deps |
| `vite.config.js` | Bundling |
| `vitest.config.js` | Tests |
| `tailwind.config.js` | Tailwind |
| `components.json` | shadcn registry |
| `public/CNAME` | Domain |
| `public/404.html` | SPA fallback |
| `infra/docker-compose.yml` | Local Supabase |

## Scripts

| Path | Purpose |
|------|---------|
| `scripts/catalog/build-local-catalog.mjs` | Generate local catalog |
| `scripts/catalog/fetch-supabase-id-map.mjs` | ID map |
| `scripts/catalog/fill-settele-video-links.mjs` | Video enrichment |
| `scripts/migrate-catalog-to-v1.sql` | Catalog ID migration SQL |

## Test helpers

| Path | Purpose |
|------|---------|
| `src/features/system-test-lab/featureTests/*` | Live tests |
| `src/features/system-test-lab/cleanupHelpers.js` | Cleanup |
| `src/test/setup.js` | **Referenced but missing** |

## Generated

| Path | Purpose |
|------|---------|
| `dist/**` | Vite output |
| `src/data/catalog/questions/*.ts` | Catalog bodies from build script |
| `node_modules/**` | Dependencies |

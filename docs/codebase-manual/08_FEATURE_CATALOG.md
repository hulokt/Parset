# Chapter 8 — Feature Catalog

Features were discovered from routes, pages, hooks, edge functions, and database usage — not from a marketing checklist. Status labels:

- **Active** — wired in router and used against real backend/local catalog
- **Marketing** — public content page; may not drive product data
- **Admin** — requires `admins` row
- **Experimental / lab** — System Test Lab
- **Uncertain / placeholder** — route exists but value is limited or fictional
- **Legacy hooks** — symbols kept for compatibility

---

## 1. Authentication and session

| Field | Detail |
|-------|--------|
| Purpose | Sign up, sign in, Google OAuth, password reset, session restore |
| Entry | `/login`, `/signup`, `/auth/callback`, `/reset-password` |
| Main files | `AuthContext.tsx`, `LoginPage.jsx`, `SignupPage.jsx`, `ResetPasswordPage.jsx`, `AuthCallback` in `App.jsx`, `supabaseClient.ts` |
| Data | `auth.users` (hosted), `profiles` |
| APIs | `supabase.auth.*` |
| Auth req | Public entry; creates session |
| Status | **Active** |

## 2. Homepage and marketing site

| Field | Detail |
|-------|--------|
| Purpose | Public landing and footer legal/marketing pages |
| Entry | `/home` and marketing routes in chapter 6 |
| Main files | `Homepage.jsx`, various `*Page.jsx`, `Footer.jsx` |
| Data | Newsletter insert only from footer |
| Status | **Active** marketing; product depth varies by page |

## 3. Mistake / question logger

| Field | Detail |
|-------|--------|
| Purpose | Create/edit/delete personal SAT questions (mistakes log) |
| Entry | `/mistakeLog` |
| Main files | `QuestionLogger.jsx`, `useUserQuestions.ts`, `questionImageStorage.ts` |
| Data | `user_questions`, `question-images` |
| Auth | Protected |
| Status | **Active** |

## 4. Question bank (local catalog)

| Field | Detail |
|-------|--------|
| Purpose | Browse/filter/search bundled SAT catalog; start practice |
| Entry | `/questionBank` |
| Main files | `QuestionSelector.jsx`, `localCatalog.ts`, `src/data/catalog/*`, `questionBankSummaryCache.ts`, `useQuestionBankDeepSearch.ts` |
| Data | Local TS modules; answer stats from `quiz_responses`; remote `catalog_questions` secondary |
| Auth | Protected |
| Status | **Active** |

## 5. Quizzes and drills

| Field | Detail |
|-------|--------|
| Purpose | Create/take/save quizzes; drill modes |
| Entry | `/quiz`, `/quiz/:quizId`, `/drills` |
| Main files | `QuizPage.jsx`, `QuizManager.jsx`, `DrillsPage.jsx`, `useRelationalData.ts`, `useUserData.ts`, `quizNumbering.js`, `sprAnswerGrading.ts` |
| Data | `quizzes`, `quiz_questions`, `quiz_responses`, `user_quiz_counters` |
| Externals | Desmos optional for graphing |
| Auth | Protected |
| Status | **Active** |

## 6. Quiz history and AI analysis

| Field | Detail |
|-------|--------|
| Purpose | Review past quizzes; request Groq AI analysis |
| Entry | `/history`, `/history/:quizId` |
| Main files | `QuizHistory.jsx`, `quizAiAnalysisClient.ts`, edge `quiz-ai-analysis` |
| Data | Quiz tables + `ai_analysis_json` |
| Externals | Groq via edge |
| Status | **Active** |

## 7. Review mistakes

| Field | Detail |
|-------|--------|
| Purpose | Focus practice on missed catalog/user questions |
| Entry | `/review-mistakes` |
| Main files | `ReviewMistakesPage.jsx`, `useReviewMistakes.ts`, `reviewMistakesCache.ts` |
| Data | `quiz_responses`, `user_questions`, local catalog |
| Status | **Active** |

## 8. Analytics dashboard and PDF report

| Field | Detail |
|-------|--------|
| Purpose | Charts + exportable report with optional AI narrative |
| Entry | `/analytics` |
| Main files | `AnalyticsPage.jsx`, `src/features/analytics/**`, `analyticsReportAnalysisApi.js`, edge `analytics-report-analysis` |
| Data | Derived from quizzes/responses/user questions |
| Externals | Chart.js, pdf libs, Groq |
| Status | **Active** |

## 9. Calendar

| Field | Detail |
|-------|--------|
| Purpose | Schedule study/quiz/reminder events |
| Entry | `/calendar` |
| Main files | `CalendarPage.jsx`, `useRelationalCalendarEvents` |
| Data | `calendar_events` |
| Status | **Active** |

## 10. Rank / profile points

| Field | Detail |
|-------|--------|
| Purpose | Show points, streak, activity rank stats |
| Entry | `/myRank` |
| Main files | `Profile.jsx`, `userPoints.js`, `userStatsLoader.ts` |
| Data | `user_stats` |
| Status | **Active** (backlog in `Notes.txt` mentions fixes — treat UI completeness as possibly evolving) |

## 11. Account settings

| Field | Detail |
|-------|--------|
| Purpose | Preferences, chat privacy settings, security (password), avatar |
| Entry | `/account/:section` (`preferences`, `messages`, `security`) |
| Main files | `AccountPage.jsx`, `profileAvatarStorage.js`, chat settings via `chatApi` |
| Data | `profiles`, `chat_user_settings`, auth user |
| Status | **Active** |

## 12. Realtime chat

| Field | Detail |
|-------|--------|
| Purpose | DMs, groups, requests, attachments, presence-ish UX |
| Entry | Floating chat inside protected routes (`ChatProvider`) |
| Main files | `src/features/chat/**`, `src/lib/chat/**`, edge `chat-api`, `ably-token` |
| Data | All `chat_*` tables; storage `chat-attachments`, `group-avatars` |
| Externals | Ably |
| Status | **Active** |

## 13. Admin catalog tools

| Field | Detail |
|-------|--------|
| Purpose | Admin manage remote `catalog_questions` |
| Entry | `/adminQuestionLog` |
| Main files | `AdminPage.jsx`, `useCatalogGlobal.ts` |
| Data | `catalog_questions`, `catalog_meta`, images |
| Auth | Admin |
| Status | **Admin / Active** |

## 14. System Test Lab

| Field | Detail |
|-------|--------|
| Purpose | Run live feature/security tests as admin |
| Entry | `/system-test-lab` |
| Main files | `SystemTestLab.jsx`, `src/features/system-test-lab/**` |
| Data | Creates/cleans test rows via helpers |
| Status | **Admin / Experimental lab** |

## 15. Newsletter subscribe

| Field | Detail |
|-------|--------|
| Purpose | Capture email from footer |
| Entry | Footer on public pages |
| Main files | `Footer.jsx` |
| Data | `newsletter_subscribers` |
| Auth | Anon insert allowed |
| Status | **Active** (minimal) |

## 16. Points awarding subsystem

| Field | Detail |
|-------|--------|
| Purpose | Award points for actions (add question, complete quiz, etc.) |
| Entry | Called from feature flows via `awardPoints` |
| Main files | `userPoints.js` (`POINTS_CONFIG`) |
| Data | `user_stats` |
| Status | **Active**; `handleQuizEdit` / `handleHighScore` marked legacy no-ops |

## 17. Local catalog build pipeline

| Field | Detail |
|-------|--------|
| Purpose | Regenerate bundled catalog from JSON banks / maps |
| Entry | `npm run catalog:build` etc. |
| Main files | `scripts/catalog/*`, `src/data/catalog/*` |
| Status | **Active tooling** (developer, not end-user) |

## 18. Undo toast system

| Field | Detail |
|-------|--------|
| Purpose | Short-lived undo confirmations for destructive UI actions |
| Entry | Any feature using `useUndo` |
| Main files | `UndoContext.jsx` |
| Status | **Active** utility |

## 19. Sound settings

| Field | Detail |
|-------|--------|
| Purpose | Enable/disable UI sounds |
| Main files | `SoundSettingsContext.jsx`, assets under `src/assets` |
| Status | **Active** utility |

## 20. Dark mode context

| Field | Detail |
|-------|--------|
| Purpose | Historical dark mode API |
| Main files | `DarkModeContext.jsx` — currently forced off / no-op toggle |
| Status | **Legacy / disabled behavior** |

## 21. Fictional public API docs

| Field | Detail |
|-------|--------|
| Purpose | Marketing page describing `/api/...` |
| Entry | `/api-docs` |
| Main files | `APIDocsPage.jsx` |
| Status | **Placeholder / not real backend** |

## Feature count summary

| Category | Count |
|----------|-------|
| Core product features (1–12, 15–16) | 14 |
| Admin / lab | 2 |
| Tooling | 1 |
| Utilities | 2 |
| Disabled/legacy/placeholder | 2+ marketing pages |

Exact marketing page count: 20 public marketing/legal routes listed in chapter 6.

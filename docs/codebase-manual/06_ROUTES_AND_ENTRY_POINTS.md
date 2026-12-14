# Chapter 6 — Routes and Entry Points

This chapter lists every meaningful way to enter the system: browser routes, edge functions, npm scripts, and admin lab runners.

## A. Browser routes

Defined in `src/app/routes.js`, rendered in `src/app/App.jsx`.

### Auth and shell

| Path | Auth | Handler / page | Notes |
|------|------|----------------|-------|
| `/` | Public | `<Navigate to=/home>` | |
| `/home` | Public | `Homepage.jsx` | Marketing landing |
| `/login` | Public; redirect if authed | `LoginPage.jsx` via `RedirectIfAuthed` | |
| `/signup` | Public; redirect if authed | `SignupPage.jsx` | |
| `/auth/callback` | Public | `AuthCallback` in `App.jsx` | PKCE/OAuth exchange |
| `/reset-password` | Public | `ResetPasswordPage.jsx` | Email recovery |
| `/404` | Public | Inline `NotFoundPage` in `App.jsx` | |

### Core product (protected)

All use `ProtectedRoute` → requires `user`; wraps `ChatProvider`.

| Path | Page | Main dependencies |
|------|------|-------------------|
| `/mistakeLog` | `QuestionLogger.jsx` (lazy) | `useUserQuestions`, images storage |
| `/questionBank` | `QuestionSelector.jsx` | local catalog, answer summary caches |
| `/review-mistakes` | `ReviewMistakesPage.jsx` | `useReviewMistakes` |
| `/drills` | `DrillsPage.jsx` | drill utils + quiz creation |
| `/quiz`, `/quiz/:quizId` | `QuizPage.jsx` (lazy) → `QuizManager` | relational quiz hooks |
| `/history/:quizId?` | `QuizHistory.jsx` | quiz list/detail, AI analysis fetch |
| `/analytics` | `AnalyticsPage.jsx` (lazy) | analytics feature + edge AI |
| `/calendar` | `CalendarPage.jsx` (lazy) | `useRelationalCalendarEvents` |
| `/myRank` | `Profile.jsx` | `userStatsLoader`, points |
| `/account` | redirect → `/account/preferences` | |
| `/account/:section` | `AccountPage.jsx` | preferences / messages / security |

**Input/output pattern:** React props + hooks; persistence via Supabase under RLS. Errors typically toast/inline UI; auth failure redirects to `/login`.

### Admin (protected admin)

| Path | Guard | Page |
|------|-------|------|
| `/adminQuestionLog` | `ProtectedAdminRoute` | `AdminPage.jsx` |
| `/system-test-lab` | `ProtectedAdminRoute` | `SystemTestLab.jsx` |

Admin check: `useIsAdmin()` reads `admins` for `user_id`.

### Marketing / legal (public)

| Path | Page file | Status note |
|------|-----------|-------------|
| `/about` | `AboutPage.jsx` | Active marketing |
| `/careers` | `CareersPage.jsx` | Marketing |
| `/contact` | `ContactPage.jsx` | Marketing |
| `/privacy-policy` | `PrivacyPolicyPage.jsx` | Legal |
| `/terms` | `TermsPage.jsx` | Legal |
| `/help` | `HelpCenterPage.jsx` | Marketing/help |
| `/blog` | `BlogPage.jsx` | Marketing |
| `/cookies` | `CookiePolicyPage.jsx` | Legal |
| `/press` | `PressPage.jsx` | Marketing |
| `/dashboard` | `DashboardPage.jsx` | Marketing shell (not app dashboard) |
| `/study-plans` | `StudyPlansPage.jsx` | Marketing |
| `/practice-tests` | `PracticeTestsPage.jsx` | Marketing |
| `/mobile` | `MobileAppPage.jsx` | Marketing |
| `/gdpr` | `GDPRPage.jsx` | Legal |
| `/community` | `CommunityPage.jsx` | Marketing |
| `/tutorials` | `TutorialsPage.jsx` | Marketing |
| `/api-docs` | `APIDocsPage.jsx` | **Documents fictional `/api` paths** — not real backend |
| `/status` | `StatusPage.jsx` | Marketing |
| `/features` | `FeaturesPage.jsx` | Marketing |
| `/pricing` | `PricingPage.jsx` | Marketing |
| `/coming-soon/:slug` | Inline `ComingSoonPage` | Placeholder |
| `*` | Navigate home or selector | Catch-all |

## B. Edge function HTTP entry points

Base URL pattern: `{SUPABASE_URL}/functions/v1/{slug}`  
All listed functions have `verify_jwt: true` in the remote project.

### `chat-api` — `supabase/functions/chat-api/index.ts`

| Item | Detail |
|------|--------|
| Method | POST |
| Auth | `authenticateRequest` (Bearer user JWT) |
| Body | `{ action: string, payload: object }` |
| Dispatcher | `dispatchChatAction` in `_shared/chatApiActions.ts` |
| Client | `src/lib/chat/chatApi.js` → `chatApi(action, payload)` |

Actions (client wrappers):

`fetchBootstrap`, `fetchInbox`, `fetchRequests`, `fetchConversation`, `fetchMessagesDelta`, `markMessageDelivered`, `createAttachmentUpload`, `getAttachmentSignedUrl`, `searchUsers`, `fetchContactsForGroupInvite`, `sendDirectRequest`, `respondDirectRequest`, `createGroup`, `inviteToGroup`, `respondGroupInvite`, `sendMessage`, `editMessage`, `deleteMessage`, `markRead`, `deleteDirectChat`, `leaveGroup`, `blockUser`, `updateGroup`, `removeMember`, `promoteMember`, `demoteMember`, `archiveGroup`, `fetchSettings`, `updateSettings`, `unblockUser`, plus group avatar upload action on edge.

Errors: 400/403/404/500 JSON `{ error }` — mapped in `chat-api/index.ts`.

### `ably-token` — `supabase/functions/ably-token/index.ts`

| Item | Detail |
|------|--------|
| Purpose | Issue Ably token request for authenticated user |
| Client | `fetchAblyToken` in `chatApi.js` → `chatAbly.js` |
| Secret | `ABLY_API_KEY` on server |

### `quiz-ai-analysis` — `supabase/functions/quiz-ai-analysis/index.ts`

| Item | Detail |
|------|--------|
| Purpose | Analyze a completed quiz via Groq; store JSON on quiz |
| Client | `QuizHistory.jsx` raw `fetch` + `quizAiAnalysisClient.ts` payload builder |
| Prompt | `prompt_v2.ts` |
| DB | Reads quiz/questions/responses; writes `quizzes.ai_analysis_json` |

### `analytics-report-analysis` — `supabase/functions/analytics-report-analysis/index.ts`

| Item | Detail |
|------|--------|
| Purpose | Narrative for analytics PDF/report |
| Client | `analyticsReportAnalysisApi.js` ← `AnalyticsPage.jsx` |
| Prompt | `prompt.ts` |
| DB tables | None required on function (payload-driven) |

## C. Supabase client data entry (not custom HTTP routes)

These are PostgREST operations, not Express routes:

- `supabase.from('<table>')...`
- `supabase.rpc('search_question_previews' | 'get_next_quiz_number')`
- `supabase.storage.from('<bucket>')...`
- `supabase.auth.*`

## D. npm script entry points

| Script | Entry file / command | Auth / secrets |
|--------|----------------------|----------------|
| `dev` | Vite | Client env |
| `build` | Vite | — |
| `preview` | Vite preview | — |
| `catalog:build` | `scripts/catalog/build-local-catalog.mjs` | Local JSON banks |
| `catalog:fetch-id-map` | `fetch-supabase-id-map.mjs` | Service/anon via `.env.local` |
| `settele:fill-videos` | `fill-settele-video-links.mjs` | Env + Playwright |
| `predeploy` / `deploy` | build + gh-pages | GitHub credentials |
| `test` / `test:watch` | Vitest | — |

Additional scripts not wired in package.json: `catalog-recovery.mjs`, `import-supabase-videos.mjs`.

## E. System Test Lab entry

| Trigger | File | Auth |
|---------|------|------|
| Navigate `/system-test-lab` | `SystemTestLab.jsx` | Admin |
| Run tests | `src/features/system-test-lab/testRunner.js` + `featureTests/*` | Live user JWT against Supabase |

Categories include auth, catalog, admin, newsletter, security tests.

## F. Static HTML helpers

| Path | Role |
|------|------|
| `public/404.html` | GH Pages SPA fallback |
| `public/auth-callback-redirect.html` | OAuth redirect helper page |

## Error handling patterns by entry type

| Entry | Typical error UX |
|-------|------------------|
| Protected route | Redirect `/login` or cradle spinner |
| Admin route | “Not authorized” panel |
| Auth callback | Inline error + link home |
| Edge chat | Thrown messages → HTTP status → client toast/state |
| RLS denial | Empty data or Postgrest error in hooks |
| Vitest | Setup failure if `src/test/setup.js` missing |

# About This Website

> **Document generated:** March 2026  
> **Based on:** Full codebase scan of `src/`, `supabase/`, `package.json`, all hooks, components, pages, contexts, and utilities.  
> **Docs folder status:** Empty before this file was created — no prior documentation to align with.

---

## 1. Website Overview

**Thinklytics** (deployed at `thinklytics.org`) is a digital SAT preparation platform. Its core purpose is to help students improve their SAT scores by giving them a structured way to log the questions they got wrong, review those questions through timed quizzes, and track their performance over time.

The product is built as a React single-page application backed by Supabase (PostgreSQL, Auth, Realtime, Edge Functions). It is deployed to GitHub Pages via the `gh-pages` branch.

**The main workflow is:**
1. A student takes a real SAT practice test offline.
2. They log the questions they got wrong into the app (with full content: passage, question, answer choices, correct answer, explanation).
3. The app builds a personal "wrong question bank."
4. The student then takes quizzes from that bank (or from an admin-curated global catalog) to reinforce weak areas.
5. The student reviews quiz results, tracks progress over time in an analytics dashboard, and schedules future study sessions on a calendar.

**Audience:** SAT test-takers, primarily self-studying students. There is no teacher/student relationship model or multi-seat classroom feature in the current code.

---

## 2. Core User Roles

### 2.1 Regular User (Standard)

Every account created via signup defaults to a standard user. The `account_type: 'Standard'` field is set in `user_metadata` at signup in `App.jsx`.

**Access:**
- Can use all core study features: question logging, quiz taking, quiz history, analytics, calendar, profile, account settings.
- Can read from the global `catalog_questions` table (Supabase RLS: SELECT is public to authenticated users).
- Cannot write to `catalog_questions` (RLS blocks inserts, updates, and deletes).
- Cannot see the Admin, Backup System, or System Test Lab sidebar items.
- Can create and restore their own per-user JSON backups from Account > Backups.

**How permissions are enforced:**
- **Client side:** `SidebarLayout.jsx` reads `user?.user_metadata?.role === 'admin' || user?.user_metadata?.isAdmin === true`. If this is falsy, admin sidebar links are not rendered.
- **Server side:** `catalog_questions` table has Row Level Security (RLS) that enforces admin-only writes. The RLS references either the `admins` table or a role claim. The exact migration is referenced as `20260307_security_refactor.sql` in code comments.

### 2.2 Admin User

Admin status is determined in two ways (which creates a dual-check inconsistency — see Section 8):

1. **SidebarLayout check:** `user_metadata.role === 'admin'` or `user_metadata.isAdmin === true`. This is client-visible metadata stored in Supabase Auth.
2. **`useIsAdmin()` hook (`useCatalogGlobal.ts`):** Queries the `admins` table (`SELECT user_id FROM admins WHERE user_id = $me`). This is the more trustworthy server-side check. Used in `AccountPage.jsx` and `SystemTestLab.jsx`.

**Additional access:**
- Sees "Admin" section in sidebar: Admin Logger, Backup System, System Test Lab.
- Can write to `catalog_questions` table (server-side RLS allows inserts/updates/deletes for admins).
- Account > Backups tab shows an extra `catalog_questions_table` backup entry.
- Can restore the entire `catalog_questions` table from a backup (via `syncFromBackup` in `AccountPage.jsx`).
- Can access the full Backup System page (`/backups`) for system-wide snapshot management.
- Can run the automated System Test Lab (`/system-test-lab`).

---

## 3. User-Facing Features

### 3.1 Log Mistakes (Question Logger)

| Field | Value |
|---|---|
| Route | `/questions` |
| Component | `src/components/QuestionLogger.jsx` |
| DB Table | `user_questions` |
| Hook | `src/hooks/useUserQuestions.ts` |
| Status | **Complete** |

**What it does:** The primary feature of the app. Users manually enter SAT questions they got wrong. Each question record stores:

- `section`: "Reading & Writing" or "Math"
- `domain`: One of 4 R&W domains or 4 Math domains (defined in `src/data.js`)
- `questionType`: Specific sub-type within the domain (e.g., "Words in Context", "Linear equations in one variable")
- `passageText`: Optional reading passage
- `passageImage`: Optional image for the passage (base64 or URL)
- `questionText`: The question stem
- `answerChoices`: Object `{A, B, C, D}`
- `correctAnswer`: "A", "B", "C", or "D"
- `explanation`: Explanation text
- `explanationImage`: Optional explanation image
- `difficulty`: User-assigned difficulty
- `hidden`: Auto-flag for questions that are structurally complete (section/domain/type set) but have no actual content

**Operations:** Add single, bulk add, edit, delete single, bulk delete, delete all, undo (via `UndoContext`).

**Persistence:** Writes directly to `user_questions` table (one row per question, scoped to `user_id`). Optimistic updates — UI updates immediately, DB syncs in background.

**Sound effects:** Plays audio cues on add/edit/delete if sound is enabled.

**"Hidden" questions:** Questions that have section/domain/type set but no actual text or choices are auto-flagged `hidden: true`. These are excluded from search and analytics by convention but are not deleted.

---

### 3.2 Question Bank / Quiz Builder (Question Selector)

| Field | Value |
|---|---|
| Route | `/selector` |
| Component | `src/components/QuestionSelector.jsx` |
| Data source | `user_questions` table + `catalog_questions` table (combined) |
| Status | **Complete** |

**What it does:** Lets users browse their personal question log plus the admin-curated global catalog. Questions from both sources are combined into one list. Users select questions to build a custom quiz, or resume a previously started quiz.

**Fuzzy search:** Uses `Fuse.js` across `section`, `domain`, `questionType`, `questionText`, `passageText`, `explanation`, and all answer choices. Includes synonym mapping (e.g., "english" → "Reading and Writing", "maths" → "Math") and special syntax (e.g., `con:A` to find questions with that pattern).

**In-progress quizzes:** Shown at the top of the selector as resumable.

---

### 3.3 Quiz Mode

| Field | Value |
|---|---|
| Route | `/quiz` |
| Component | `src/components/QuizPage.jsx` (lazy loaded) |
| DB Table | `user_data` → `sat_master_log_all_quizzes` |
| Manager | `src/components/QuizManager.jsx` |
| Status | **Complete** |

**What it does:** The active quiz-taking experience. Questions are shown one at a time.

**Features within quiz:**
- Multiple choice (A–D)
- Answer choice elimination mode (cross out wrong choices)
- Question flagging for later review
- Auto-save progress to database (via `QuizManager.saveQuiz`)
- Resume support: when returning to `/quiz`, the last active quiz is restored from `localStorage` key `satlog:resumeQuizId`, which maps to the saved quiz in `user_data`
- Timer tracking (`timeSpent` accumulated in seconds)
- Score calculated on finish: `(correctAnswers / totalQuestions) * 100`

**Quiz lifecycle:**
- `planned` → `in_progress` → `completed` (tracked via `QUIZ_STATUS` enum in `QuizManager.jsx`)
- A quiz can be started from the selector, from the calendar, or resumed from the history

**Storage strategy:** All quizzes (planned, in-progress, completed) are stored as one JSON array in `user_data` with `data_type = 'sat_master_log_all_quizzes'`. Base64 images are stripped from question records before saving to quiz history to reduce storage.

---

### 3.4 Quiz History

| Field | Value |
|---|---|
| Route | `/history` |
| Component | `src/components/QuizHistory.jsx` |
| DB Table | `user_data` → `sat_master_log_all_quizzes` |
| Status | **Complete** |

**What it does:** Lists all completed and in-progress quizzes. Users can:

- Review each quiz: see every question, what they answered, whether it was correct, whether it was flagged
- Edit question answers directly in the review view (adjustable correctness marking)
- Filter quizzes by status (correct/incorrect/flagged), domain, question type, score range, date range
- Resume in-progress quizzes
- Delete individual quizzes or all quizzes
- Reset quiz numbering (renumbers remaining quizzes from 1)
- Undo quiz deletions (via `UndoContext`)

**Sound effects:** Plays sound on quiz deletion and on edit save.

**Points:** Calls `awardPoints('COMPLETE_QUIZ')` and `handleQuizEdit()` from `userPoints.js`.

---

### 3.5 Analytics

| Field | Value |
|---|---|
| Route | `/analytics` |
| Component | `src/components/AnalyticsPage.jsx` (lazy loaded) |
| Data source | User questions + attempted catalog questions + quiz data + question answers |
| Libraries | `chart.js`, `react-chartjs-2` |
| Status | **Complete** |

**What it does:** Displays a comprehensive performance dashboard. Key metrics:

- Total quizzes taken, completed, in-progress
- Total questions in bank, total answered
- Average score, total study time
- **Section breakdown:** Reading & Writing vs. Math performance charts (bar)
- **Domain breakdown:** Performance by domain (bar)
- **Question type breakdown:** Performance by type within each domain
- **Score over time:** Line chart of quiz scores over time
- **Wrong-only stats:** Separate domain/type breakdown for questions answered incorrectly
- Score goal tracker (user sets a target score, app shows progress)

**Filters:** Can filter by section, domain, question type, and date range.

**Data:** Combines the user's personal questions + catalog questions that have been attempted (tracked via `question_answers` JSONB in `user_data`). The `questionAnswers` object is keyed by question ID and stores an array of `{isCorrect, timestamp}` per question.

---

### 3.6 Calendar / Study Planner

| Field | Value |
|---|---|
| Route | `/calendar` |
| Component | `src/components/CalendarPage.jsx` (lazy loaded) |
| DB Table | `user_data` → `sat_master_log_calendar_events` |
| Library | `react-calendar` |
| Status | **Complete** |

**What it does:** A calendar view for scheduling future study sessions. Users can plan quizzes for specific dates. Planned quizzes appear on the calendar and can be started only on their scheduled date.

**Features:**
- Schedule a quiz for a future date (creates a `planned` quiz in `QuizManager` and a calendar event in `user_data`)
- Start a planned quiz directly from the calendar on the scheduled day
- In-progress quizzes appear on the calendar and can be resumed
- Date enforcement: starting a planned quiz on a different date shows an alert

**Linking:** Calendar events store `quizId` and `quizNumber` to link back to the quiz record. The `handleStartQuizFromCalendar` function in `App.jsx` handles the transition from calendar → quiz.

---

### 3.7 Profile / My Rank

| Field | Value |
|---|---|
| Route | `/profile` |
| Component | `src/components/Profile.jsx` |
| Data source | `user_data` (all types), `user_metadata`, localStorage |
| Status | **Partially complete — see notes** |

**What it does:** Shows the user's gamification stats.

**Stats displayed:**
- Total points (calculated from activities)
- Level / rank position (every 100 points = 1 level)
- Rank title: Rookie (1–4), Beginner (5–9), Intermediate (10–19), Advanced (20–29), Expert (30–39), Master (40–49), Legend (50+)
- Questions logged, quizzes completed, high scores, edits made
- Daily activity (total unique active days), current streak

**Points system (`src/lib/userPoints.js`):**

| Action | Points |
|---|---|
| Add question | +10 |
| Edit question | +5 |
| Delete question | −2 |
| Complete quiz | +25 |
| High score (≥90%) bonus | +15 |
| Daily login | +2 |
| Streak bonus (per 3 days) | +5 |

**Known issue — localStorage-only counters:** Edit counts (`satlog_edit_counter`) and high score counts (`satlog_high_score_counter`) are stored in **localStorage only**, not in the database. They are not persistent across devices or if localStorage is cleared.

**Known issue — questions count is wrong:** `getUserStats()` calculates `questions_added` by reading from `sat_master_log_questions` in the `user_data` JSONB table. But questions are now stored in the `user_questions` table (a separate relational table). Users migrated to the new table will always show 0 questions on the Profile page. This is a bug. The function does not query `user_questions`.

**Sound:** Plays `rankingLoadedPage.wav` when the page loads (if sound enabled).

---

### 3.8 Account Settings

| Field | Value |
|---|---|
| Route | `/account` |
| Component | `src/components/AccountPage.jsx` |
| Status | **Partially complete — several tabs are UI-only** |

**Tabs:**

**Overview** — Real stats derived from completed quizzes and `question_answers`. Shows: total questions answered, quizzes done, average score, total study time, accuracy rate, improvement rate, current streak, best streak. Also shows up to 3 earned achievements (derived in real-time from quiz data — perfect score, streak milestones, question volume, accuracy milestones).

**Settings** — Display name (editable via `handleSave`, updates local state only — not persisted to Supabase). Email (read-only). Timezone and language selectors (local state only, not persisted). Sound effects toggle (persisted via `SoundSettingsContext`). Password change form is rendered but **the "Update Password" button has no click handler wired to Supabase** — this is not implemented.

**Backups** — Shows per-user JSON snapshots from the `backups` table. Auto-refreshes from localStorage cache. Manual "Refresh" button reads from DB. "Force Refresh" (`force=true`) re-snapshots from source tables. Per-data-type entries: quiz history, user questions, calendar events, question answers, per-user catalog cache, and (admin only) global catalog table. Each entry: copy JSON, download JSON, restore from backup. Backups refresh every hour (countdown shown).

**Data & Privacy** — Export All Data (JSON), Export Questions (CSV), Export Analytics (PDF) buttons are rendered but **have no click handlers implemented** — these are UI stubs. Import buttons are also stubs. Delete quiz history button and Delete Account button are rendered but **not implemented**. Privacy toggles (Data Analytics, Public Profile) are rendered but not persisted.

**Notifications** — Four notification toggles (email, weekly reports, achievements, reminders) are rendered and toggle local state, but **are not connected to any backend notification system**.

---

### 3.9 Homepage

| Field | Value |
|---|---|
| Route | `/home` |
| Component | `src/components/Homepage.jsx` |
| Status | **Complete (marketing page)** |

Marketing landing page. Accessible without authentication. Features animated sections, a call-to-action, testimonials area (via `InfiniteMovingCards`), and footer navigation. All links to product features redirect to signup if not logged in.

---

## 4. Admin-Only Features

### 4.1 Admin Logger

| Field | Value |
|---|---|
| Route | `/admin` |
| Component | `src/components/AdminPage.jsx` |
| DB Table | `catalog_questions` |
| Hook | `src/hooks/useCatalogGlobal.ts` |
| Access guard | `user_metadata.role === 'admin'` (client) + RLS (server) |
| Status | **Complete** |

**What it does:** The admin version of the Question Logger, but for the global catalog. Any question added here becomes visible to all users in the Question Selector. Admins can:

- Create catalog questions (same fields as user questions)
- Edit catalog questions
- Delete individual or bulk catalog questions
- Import multiple questions at once (deduplication prevents double-inserts within a 30-second window)
- Search the global catalog with the same Fuse.js fuzzy search

**Realtime:** The `catalog_questions` table has a Supabase Realtime subscription (`useCatalogGlobal.ts`). Catalog changes made by the admin propagate to all connected users in real time.

**Content deduplication:** On import, the admin page compares incoming questions against existing catalog by content signature (all fields hashed together). Duplicates are silently skipped.

---

### 4.2 Backup System

| Field | Value |
|---|---|
| Route | `/backups` |
| Component | `src/components/BackupPage.jsx` |
| DB Tables | `backup_history`, `backups` |
| Access guard | `user_metadata.role === 'admin'` (client) — no server RLS guard on the backup RPC functions themselves visible in this code |
| Status | **Complete** |

**What it does:** A system-wide backup management console for admins. Features:

- **View backup history:** Lists up to 500 entries from `backup_history` table, ordered by time. Shows source table, user ID, row count, checksum, backup age.
- **Create snapshot:** Calls `snapshot_entire_backups_table_simple` RPC to snapshot all current backup data.
- **Download 24h snapshots:** Downloads all `backup_history` entries from the last 24 hours. Supports File System Access API (folder picker) or fallback to individual file downloads.
- **Upload & restore:** Accepts `.json` backup file(s), parses them, and restores via `restore_from_backup_history` RPC or direct table insert. Supports multi-file selection with numbered selection prompt.
- **Prune old backups:** Calls `prune_backup_history` RPC.
- **Rebuild:** Calls `rebuild_backups_simple` RPC to rebuild the entire backups table for admin users.

**Hourly background job:** A Supabase Edge Function at `supabase/functions/hourly-backup/index.ts` runs on schedule and:
1. Calls `snapshot_entire_backups_table_simple` RPC
2. Calls `bump_backups_timestamp` RPC
3. Calls `prune_backup_history` with 168 hourly entries (7 days) retention

The schedule trigger is configured in the Supabase dashboard (not visible in this repo).

---

### 4.3 System Test Lab

| Field | Value |
|---|---|
| Route | `/system-test-lab` |
| Component | `src/components/SystemTestLab.jsx` |
| Test files | `src/systemTestLab/featureTests/*.tests.js` |
| Access guard | `useIsAdmin()` (queries `admins` table) |
| Status | **Complete** |

**What it does:** An internal automated testing page. Runs a comprehensive test suite against the live Supabase database to verify that all product features and schema are functioning correctly.

**Test categories (14 total):**

| Category | File |
|---|---|
| Authentication | `auth.tests.js` |
| Quiz flows | `quizFlows.tests.js` |
| Account flows | `accountFlows.tests.js` |
| Admin features | `adminFeatures.tests.js` |
| Analytics | `analytics.tests.js` |
| Calendar flows | `calendarFlows.tests.js` |
| Backup system | `backupSystem.tests.js` |
| Catalog questions | `catalogQuestions.tests.js` |
| Log mistakes & rank | `logMistakesAndRank.tests.js` |
| Newsletter | `newsletter.tests.js` |
| Schema integrity | `schemaIntegrity.tests.js` |
| Security | `security.tests.js` |
| User data paths | `userDataPaths.tests.js` |
| User questions | `userQuestions.tests.js` |
| Cross-feature | `crossFeature.tests.js` |

**Controls:** Filter tests by category or level (strict mode). Stop mid-run. Export results as JSON or Markdown. Coverage manifest (`coverageManifest.js`) tracks which product features have test coverage. Cleanup helper (`cleanupHelpers.js`) removes orphan test records created during runs.

**Note:** A `newsletter.tests.js` file exists but there is no newsletter feature visible anywhere else in the codebase. This is likely a placeholder or remnant of a planned feature.

---

## 5. System Capabilities

### Authentication

- **Provider:** Supabase Auth
- **Methods:** Email/password signup + login, Google OAuth (`signInWithGoogle`)
- **Email confirmation:** Required on signup. An email confirmation link redirects to `/auth/callback`. The `AuthCallback` component handles PKCE code exchange.
- **Password reset:** `resetPassword` function exists in `AuthContext.tsx` (sends email with redirect to `/reset-password`), but there is no `/reset-password` route defined in the router. The password reset flow is incomplete.
- **Session storage:** Persisted in `localStorage` under key `satlog-auth`. Auto-refreshes tokens.
- **PKCE flow:** Enabled via `flowType: 'pkce'` in Supabase client config.
- **Post-confirmation name sync:** After email confirmation, if the user has no display name set, the app reads `satlog:pendingDisplayName` from localStorage and patches `user_metadata` via `supabase.auth.updateUser`.

### User Accounts

- `user_metadata` stores: `name`, `display_name`, `full_name`, `first_name`, `last_name`, `account_type`.
- `user_metadata.role` or `isAdmin` is how the sidebar detects admin status.
- No account deletion is implemented (button exists in UI but has no handler).

### Database Tables

| Table | Purpose | Access |
|---|---|---|
| `user_questions` | User's personal question log | Per-user RLS (user can only see/write their own rows) |
| `catalog_questions` | Global admin-curated question bank | All authenticated users can SELECT; admin-only INSERT/UPDATE/DELETE |
| `user_data` | JSONB blobs for quizzes, calendar, answers | Per-user RLS |
| `admins` | Admin user list | Authenticated users can query (SELECT only to check own row) |
| `backups` | Per-user data snapshots | Per-user RLS |
| `backup_history` | Historical backup records | Admin-accessible via RPC |

**`user_data` data types used:**

| `data_type` key | Content |
|---|---|
| `sat_master_log_all_quizzes` | Array of all quizzes (planned/in-progress/completed) |
| `sat_master_log_calendar_events` | Array of calendar event objects |
| `sat_master_log_question_answers` | Object keyed by question ID → array of `{isCorrect, ...}` |
| `sat_master_log_questions` | **Legacy** — old JSONB question storage; superseded by `user_questions` table but may still have data for older users |
| `sat_master_log_quiz_history` | **Legacy** — old separate quiz history; superseded by `sat_master_log_all_quizzes` |
| `sat_master_log_in_progress_quizzes` | **Legacy** — old in-progress quiz storage; superseded |
| `sat_master_log_catalog_questions` | **Legacy** — old per-user catalog JSONB blob; superseded by `catalog_questions` table |

### Permissions Model

- Row Level Security is active on Supabase.
- `useUserData` and `useUserQuestions` always filter by `user_id = $authenticated_user`.
- `useGlobalCatalogQuestions` reads the full `catalog_questions` table (no user filter needed) and writes only if the request passes RLS (admin check server-side).
- `useIsAdmin()` is the authoritative admin check: queries the `admins` table. Used in `AccountPage` and `SystemTestLab`.
- **Inconsistency:** `SidebarLayout` uses `user_metadata.role === 'admin'` for showing admin sidebar links. This is not synced with the `admins` table. If a user is in the `admins` table but their metadata does not have `role: 'admin'`, they will not see admin links in the sidebar.

### Saving Progress / Data Syncing

- **Questions:** Saved immediately on add/edit/delete via `user_questions` table (optimistic updates).
- **Quizzes:** Auto-saved during quiz via `QuizManager.saveQuiz`. Called periodically or on every answer change.
- **Calendar:** Saved via `upsertCalendarEvents` which calls `user_data` upsert.
- **Question answers:** Saved via `useQuestionAnswers` hook into `user_data`.
- **Circuit breaker:** `useUserData` has a circuit breaker that disables writes after 5 consecutive failures for 30 seconds.
- **No offline mode:** All data operations require an active database connection.

### Analytics / Tracking

See Section 6 for detailed breakdown.

### Notifications

- UI toggles exist in Account > Notifications for: Email Notifications, Weekly Progress Reports, Achievement Notifications, Study Reminders.
- **None of these are connected to any backend.** Toggle state is local component state only, not persisted anywhere.
- No email sending, push notifications, or webhook infrastructure exists in this codebase.

### Search

- **User-side:** Fuse.js fuzzy search in `QuestionSelector.jsx` and `AdminPage.jsx`. Searches across all major question fields. Synonym mapping. Special filter syntax (`con:A`, single letter for correct answer, `no type` for missing type).
- **Dedicated search utility:** `src/lib/questionBankSearch.js` exists (not closely read — may be an older utility).

### Uploads / Images

- Question images (passage, explanation) are supported as base64 data URIs or external URLs.
- Images are stored directly in the database (no separate Supabase Storage bucket observed in the code).
- Large base64 images are stripped from quiz history records on quiz completion to reduce storage duplication.

### Scheduling / Background Jobs

- One Supabase Edge Function: `supabase/functions/hourly-backup/index.ts`. Runs hourly (schedule set in Supabase dashboard). Creates backup snapshots, bumps timestamps, prunes old entries.
- No other background jobs or scheduled tasks visible in this repo.

### Reports / Exports

- PDF export utility: `src/utils/pdfExport.js` exists and `jspdf` is listed as an optional dependency. However, the export buttons in `AccountPage > Data & Privacy` have no click handlers implemented.
- No functional export system exists for users at this time.

### API Integrations

- **Supabase:** All database, auth, realtime, and Edge Functions.
- **Google OAuth:** Via Supabase Auth provider.
- No third-party analytics (no Mixpanel, Amplitude, PostHog, Segment, etc.).
- No payment/billing integration (Stripe or otherwise).

### AI Features

None. No AI/LLM integrations exist in the codebase. The file `src/assets/DSAT_Performance_Tips.txt` is a static text file — not AI-generated content at runtime.

### Payment / Billing

None. A `PricingPage` (`/pricing`) exists as a static marketing page but has no payment flow, billing logic, or Stripe integration.

### Dark Mode

Fully implemented via `DarkModeContext.jsx`. Persisted in `localStorage`. Toggle in the sidebar.

### Sound Effects

Fully implemented via `SoundSettingsContext.jsx`. Persisted in `localStorage`. Toggle in Account > Settings. Multiple sound files in `src/assets/` (correct answer, wrong answer, achievement, quiz finish, etc.).

### Undo

Implemented via `UndoContext.jsx`. A floating `UndoToast` allows undoing question deletions and quiz deletions. The undo stack is in-memory only (resets on page refresh).

### Animations

- `framer-motion` and GSAP are listed as dependencies and used throughout (entrance animations, progress bars, count-up numbers).
- Many custom UI components in `src/components/ui/` (aurora background, infinite moving cards, tracing beam, particle upflow, gradient blinds, etc.) — these are visual effects for the landing page and sidebar.

---

## 6. Data Being Tracked Right Now

The following data is currently collected or derived from user activity:

### Per Question (in `user_questions`)
- Section, domain, question type, difficulty
- All text content (passage, question, answer choices, explanation)
- Images (passage image, explanation image) — stored as base64 or URL
- `createdAt`, `lastUpdated` timestamps
- `hidden` flag (auto-derived)
- `origin` field ("user" for personal, "catalog" for catalog-sourced)

### Per Quiz (in `user_data → sat_master_log_all_quizzes`)
- Quiz number (sequential)
- Questions array with per-question: `userAnswer`, `isCorrect`, `flagged` flag
- `userAnswers` object (questionId → answer)
- `flaggedQuestions` array
- Quiz status: `planned`, `in_progress`, `completed`
- `startTime`, `endTime`, `lastUpdated`, `date`
- `timeSpent` in seconds
- Score (percentage), total questions, correct answer count
- `plannedDate` (for calendar-scheduled quizzes)
- Categories snapshot (section/domain/type of the first question)

### Per Question Answer (in `user_data → sat_master_log_question_answers`)
- Keyed by question ID
- Array of answer attempts, each with `isCorrect` (true/false)
- This is what drives question-level accuracy in analytics

### Per User Stats (derived, not stored)
- Points total (re-computed from raw data on each Profile page load)
- Login activity derived from `user_data.updated_at` timestamps — **not actual login events**
- Streak computed from quiz completion dates
- Edit counter: **localStorage only** (`satlog_edit_counter`)
- High score counter: **localStorage only** (`satlog_high_score_counter`)

### Calendar Data (in `user_data → sat_master_log_calendar_events`)
- Event status (planned, in-progress, completed)
- Link to quiz ID and quiz number
- Planned date

### What Is NOT Tracked
- Actual login events (no login log table)
- Time spent on individual questions within a quiz (only total quiz time)
- Device or browser info
- Page views or navigation events
- Feature usage (which features are used how often)
- Error rates or crash reporting
- User session metadata

---

## 7. Current Admin Visibility and Control

### Content Management
- **Global catalog:** Full CRUD over `catalog_questions` via `/admin` (Admin Logger page).
- **User questions:** No direct admin visibility into individual users' personal question banks.
- **No content moderation tools** for user-generated questions.

### User Management
- **None.** There is no admin page for managing users, viewing user lists, changing user roles, disabling accounts, or resetting user data.
- Admin status is granted by manually inserting a row into the `admins` table (no UI for this).
- No way to see how many users are registered or what they are doing.

### Analytics Visibility
- **DashboardPage (`/dashboard`):** Exists as a static page with **hardcoded fake data** (e.g., "1,247 Total Students", "3,891 Active Sessions"). This is a UI mockup, not connected to any real data. It is accessible without authentication.
- **No real admin analytics exist.** There is no page where an admin can see platform-wide usage, question attempt rates, or user engagement metrics.

### Backup System
- Full control over backup history: create, download, restore, prune, rebuild.
- Per-user backups visible when restoring the `catalog_questions_table` entry.

### System Test Lab
- Admin can run automated tests against the live database to verify feature health.
- Can export test reports as JSON or Markdown.
- Can filter and re-run specific test categories.

### Manual Overrides
- Admin can restore any data type from a backup snapshot (including per-user data).
- Admin can replace the entire `catalog_questions` table from a backup via Account > Backups.

### Scheduling Control
- No scheduling UI. The hourly backup Edge Function schedule is managed in the Supabase dashboard.

### Debugging Tools
- System Test Lab serves as the debugging/health check tool.
- `dbLogger.ts` (`src/lib/dbLogger.ts`) provides structured logging for all DB operations. Logs appear in the browser console (tagged with `[DB]`). No persistent log storage or log viewer UI.
- Several `console.error('[AUTH_DEBUG]...')` and `console.error('[PROTECTED_DEBUG]...')` calls remain in production code (`AuthContext.tsx`, `App.jsx`). These appear to be leftover debug statements.

### Feature Toggles
- None. No feature flag system exists.

---

## 8. Gaps and Weak Spots

### Critical Bugs

1. **Profile "Questions Logged" count is always 0** for current users. `getUserStats()` in `userPoints.js` reads questions from `user_data.sat_master_log_questions` (the old JSONB blob), but questions have been migrated to the `user_questions` table. The function never queries `user_questions`. This makes the Profile stats incorrect.

2. **Edit and high score counters are localStorage-only.** `satlog_edit_counter` and `satlog_high_score_counter` are not persisted in the database. Clearing localStorage or using a different device resets these values, corrupting the points calculation.

3. **Password reset flow is broken.** `resetPassword()` in `AuthContext` sends a magic link to `/reset-password`, but no `/reset-password` route exists in the React Router config. Users who click "Forgot Password" cannot complete the reset.

4. **Admin detection inconsistency.** `SidebarLayout` checks `user_metadata.role === 'admin'`, while `AccountPage` and `SystemTestLab` use `useIsAdmin()` (which queries the `admins` table). If these two sources are out of sync, an admin may not see sidebar links but still pass the AccountPage admin check (or vice versa).

### Missing Features (Users Likely Need)

5. **No functional data export.** The export buttons in Account > Data & Privacy (Export All Data, Export Questions CSV, Export Analytics PDF) have no click handlers. `pdfExport.js` exists and `jspdf` is installed but unused in the UI.

6. **No account deletion.** The "Delete Account" button in the Danger Zone is rendered but does nothing.

7. **No password change UI that works.** The form is rendered but the "Update Password" button has no implementation.

8. **No real notifications.** All notification toggles are UI-only and not persisted or acted upon.

9. **No leaderboard.** `getLeaderboard()` in `userPoints.js` returns an empty array with a warning comment explaining that this requires a server-side Edge Function. No such function exists.

10. **No mobile app.** The `/mobile` route leads to a static `MobileAppPage` marketing stub. There is no actual React Native or PWA.

### Admin Tools Missing

11. **No user management UI.** Admin cannot view registered users, change their roles, or manage their data through the app.

12. **DashboardPage is a fake.** `/dashboard` shows hardcoded numbers ("1,247 Total Students"). It is not connected to any real data. An admin viewing this page would see meaningless information.

13. **No platform-wide analytics.** Admin has no way to see how many users are active, what questions are most attempted, what domains users struggle with globally, or what the completion rate is.

14. **No content review workflow.** Admin adds questions to the catalog but there is no review/approval stage, no versioning, no changelog for catalog edits.

### Tracking / Analytics Gaps

15. **Login events are not tracked.** Daily login count is derived from `user_data.updated_at` timestamps, not actual login events. This is imprecise.

16. **No per-question time tracking.** The app knows total quiz time but not how long a user spent on each question.

17. **No funnel tracking.** There is no visibility into user conversion (signup → first quiz → repeat usage).

18. **No error tracking.** No Sentry, Bugsnag, or similar integration. Errors are logged to the browser console only.

### Code Debt / Dead Code

19. **Legacy `user_data` data types still exist.** The keys `sat_master_log_questions`, `sat_master_log_quiz_history`, `sat_master_log_in_progress_quizzes`, and `sat_master_log_catalog_questions` are defined in `DATA_TYPES` constants and appear in backup/restore logic, but are superseded by `user_questions` and `catalog_questions` tables. Old users may still have data in these JSONB blobs.

20. **Debug `console.error` calls in production.** `[AUTH_DEBUG]` and `[PROTECTED_DEBUG]` console lines in `AuthContext.tsx` and `App.jsx` are active in production code.

21. **`questionBankSearch.js` utility** (`src/lib/questionBankSearch.js`) — exists but it is unclear if it is actively used (the primary search is inline in `QuestionSelector` and `AdminPage`).

22. **Many static footer pages are empty stubs.** `/dashboard`, `/study-plans`, `/practice-tests`, `/mobile`, `/community`, `/tutorials`, `/api-docs`, `/status`, `/blog`, `/press`, `/careers` are all static placeholder pages with either fake data or no content. These exist as marketing framework but are not real product features.

23. **Newsletter tests exist with no newsletter feature.** `src/systemTestLab/featureTests/newsletter.tests.js` exists but there is no newsletter signup, subscriber management, or email delivery code anywhere in the product.

---

## 9. Recommended Next Features

### High Priority (Fix First)

**1. Fix Profile "Questions Logged" count**  
Update `getActualQuestionsCount()` in `userPoints.js` to query the `user_questions` table via a `COUNT` query (`supabase.from('user_questions').select('id', {count: 'exact'}).eq('user_id', userId)`). This is a one-function fix that makes the entire points/rank system accurate.

**2. Migrate edit/high-score counters to the database**  
Store `edit_counter` and `high_score_counter` in a `user_stats` table (or as a row in `user_data`). This makes points consistent across devices and sessions.

**3. Fix the password reset route**  
Add a `/reset-password` route and the corresponding `ResetPasswordPage` component that handles the Supabase token exchange and allows the user to set a new password.

**4. Unify admin detection**  
Either: (a) set `user_metadata.role = 'admin'` whenever a user is added to the `admins` table, or (b) replace the `SidebarLayout` metadata check with the same `useIsAdmin()` database query. Option (b) is more secure.

---

### Medium Priority (User Experience)

**5. Real platform analytics dashboard for admin**  
Replace `/dashboard` with a real admin analytics page. Connect to actual DB queries:
- Total registered users (via Edge Function using service role)
- Active users (last 7/30 days — based on `user_data.updated_at`)
- Questions in catalog vs. user questions
- Quiz completion rate
- Most attempted domains/types globally

**6. Functional data export**  
Wire up the export buttons in Account > Data & Privacy:
- JSON export: aggregate user's `user_questions`, `user_data` entries and download as file
- CSV export for questions: already have `pdfExport.js` and `jspdf` installed

**7. Real leaderboard**  
Implement as a Supabase Edge Function using the service role key. Compute per-user point totals from `user_questions` count + `user_data` quiz count. Return top N users with anonymized or permissioned names.

**8. Better login tracking**  
Create a `login_events` table with a trigger or Edge Function on `SIGNED_IN` auth event. This would give accurate daily login counts and streak data without relying on `updated_at` hacks.

**9. Per-question time tracking**  
Store a `time_spent` value per question within a quiz's questions array. Already tracked at the quiz level; adding per-question time would improve analytics depth.

---

### Lower Priority (Product Growth)

**10. Streak notifications / study reminders**  
The notification preference UI already exists. Wire it to a scheduled Edge Function that sends emails via Resend or Supabase's email system to users who have enabled reminders and haven't studied in X days.

**11. Real user management for admin**  
An admin page showing:
- User list (via Edge Function with service role)
- User stats (questions logged, quizzes done)
- Ability to grant/revoke admin status (insert/delete from `admins` table)

**12. Question difficulty analytics**  
Track how often each catalog question is answered correctly vs. incorrectly across all users. This data would tell the admin which catalog questions are most difficult and which might have wrong answer keys.

**13. Catalog versioning / changelogs**  
Add `version` or `edited_by` and `edited_at` fields to `catalog_questions`. Give admin visibility into what changed and when.

**14. Account deletion**  
Implement the "Delete Account" button: call Supabase `admin.deleteUser` via an Edge Function (service role required), delete all user rows from `user_questions`, `user_data`, `backups`.

---

## 10. Feature Inventory Summary

| Feature | Audience | Status | Area of Code | Notes |
|---|---|---|---|---|
| Question Logger (Log Mistakes) | User | Complete | `QuestionLogger.jsx`, `useUserQuestions.ts`, `user_questions` table | Core feature, full CRUD + undo |
| Question Bank / Quiz Builder | User | Complete | `QuestionSelector.jsx`, `useCatalogGlobal.ts` | Combines personal + catalog questions |
| Quiz Mode | User | Complete | `QuizPage.jsx`, `QuizManager.jsx`, `user_data` | Auto-save, resume, elimination mode, flagging |
| Quiz History | User | Complete | `QuizHistory.jsx` | Review, re-answer, filter, delete, undo |
| Analytics Dashboard | User | Complete | `AnalyticsPage.jsx`, `chart.js` | Comprehensive charts; lazy loaded |
| Calendar / Study Planner | User | Complete | `CalendarPage.jsx`, `react-calendar` | Schedule + start quizzes from calendar |
| Profile / My Rank | User | Partial | `Profile.jsx`, `userPoints.js` | Questions count bug; localStorage counters |
| Account Settings - Overview | User | Complete | `AccountPage.jsx` | Real stats from DB |
| Account Settings - Settings | User | Partial | `AccountPage.jsx` | Name edit not persisted to DB; password change not implemented |
| Account Settings - Backups | User | Complete | `AccountPage.jsx`, `backups` table | Per-user JSON snapshots, restore |
| Account Settings - Data & Privacy | User | Stub | `AccountPage.jsx` | Export/import/delete buttons rendered but not implemented |
| Account Settings - Notifications | User | Stub | `AccountPage.jsx` | Toggles rendered but not connected to any backend |
| Dark Mode | User | Complete | `DarkModeContext.jsx` | Persisted in localStorage |
| Sound Effects | User | Complete | `SoundSettingsContext.jsx` | Persisted in localStorage |
| Undo (question/quiz delete) | User | Complete | `UndoContext.jsx`, `UndoToast.jsx` | In-memory only, resets on refresh |
| Google OAuth | User | Complete | `AuthContext.tsx` | Supabase OAuth via `/auth/callback` |
| Email/Password Auth | User | Complete | `AuthContext.tsx` | With email confirmation |
| Password Reset | User | Broken | `AuthContext.tsx` | Function exists; `/reset-password` route missing |
| Homepage (Marketing) | Public | Complete | `Homepage.jsx`, `CallToAction.jsx`, UI components | Static marketing page |
| Footer pages (About, Privacy, Terms, etc.) | Public | Stub | `src/pages/` | Static content, no interactivity |
| Dashboard page | Public/Admin | Fake | `DashboardPage.jsx` | Hardcoded fake data; accessible without auth |
| Admin Logger | Admin | Complete | `AdminPage.jsx`, `catalog_questions` table | Full catalog CRUD + fuzzy search |
| Backup System | Admin | Complete | `BackupPage.jsx`, `backup_history` table, Edge Function | Snapshot, download, upload, restore, prune |
| System Test Lab | Admin | Complete | `SystemTestLab.jsx`, `systemTestLab/` directory | 14 test categories, live DB tests, reports |
| Hourly backup Edge Function | System | Complete | `supabase/functions/hourly-backup/` | Runs on schedule via Supabase |
| Leaderboard | — | Dead code | `userPoints.js` `getLeaderboard()` | Returns empty array; requires Edge Function to implement |
| Newsletter | — | Tests only | `systemTestLab/featureTests/newsletter.tests.js` | Feature file exists but no newsletter code in product |
| Mobile App | — | Marketing stub | `MobileAppPage.jsx` | Not a real app |
| Pricing / Billing | — | Marketing stub | `PricingPage.jsx` | No payment integration |
| Data Export (user) | User | Not implemented | `AccountPage.jsx`, `pdfExport.js` | Buttons exist, `jspdf` installed, no click handlers |
| User management (admin) | Admin | Missing | — | Not built |
| Platform analytics (admin) | Admin | Missing | — | Not built |
| Login event tracking | System | Weak | `userPoints.js` | Derived from `updated_at`, not actual login events |
| Per-question time tracking | System | Missing | — | Only total quiz time is tracked |
| Error tracking / monitoring | System | Missing | — | No Sentry or equivalent |
| Feature flags | System | Missing | — | Not implemented |

---

*This document was generated by scanning the full source tree in March 2026. All findings are grounded in the actual code. Any feature not listed here was not found in the codebase at the time of this scan.*

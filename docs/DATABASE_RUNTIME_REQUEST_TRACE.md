# Database Runtime Request Trace

**Part 2 of system understanding: what actually happens at runtime when the app talks to Supabase.**

**Purpose:** Explain feature-by-feature how database requests are triggered, which Supabase methods are used, what tables/RPCs are touched, what is read/written, and where duplicated or heavy paths exist.

**Sources:** Full codebase, SQL_FUNCTION_BODIES_AND_RLS_FULL_CONTEXT.md, Full context of database and code interaction.md, SYSTEM_TEST_LAB_FULL_DOCUMENTATION.md, coverageManifest.js, latest system test run log (2026-03-08).

**No fixes. No refactors. Understanding only.**

---

## Section 1 — Runtime Feature Inventory

Every app feature that performs or depends on database requests.

| Feature | Screen/UI | User Action | Entry File | Main Hooks/Functions | Tables/RPCs | Auth | Operations |
|---------|-----------|-------------|------------|------------------------|--------------|------|------------|
| Auth session restore | App bootstrap | Page load | AuthContext.tsx | initializeAuth | auth | Yes | getSession |
| Sign up | SignupPage | Submit email/password | AuthContext.tsx | signUp | auth | No | signUp |
| Sign in | LoginPage | Submit credentials | AuthContext.tsx | signIn | auth | No | signInWithPassword |
| Sign in with Google | LoginPage | Click Google | AuthContext.tsx | signInWithGoogle | auth | No | signInWithOAuth |
| OAuth/PKCE callback | /auth/callback | Click email link | App.jsx | AuthCallback | auth | No | getSession, exchangeCodeForSession |
| Display name patch | App bootstrap | After email confirm | AuthContext.tsx | updateUser | auth | Yes | updateUser |
| Current user fetch | All protected | Mount | AuthContext.tsx | onAuthStateChange | auth | Yes | getUser (via session) |
| Admin check | /admin, /backups, AccountPage | Mount | useCatalogGlobal.ts | useIsAdmin | admins | Yes | select |
| User questions load | QuestionSelector, AdminPage | Mount | useUserQuestions.ts | loadData | user_questions | Yes | select |
| User question create | QuestionSelector | Add question | useUserQuestions.ts | addQuestion | user_questions | Yes | insert |
| User question update | QuestionSelector | Edit question | useUserQuestions.ts | updateQuestion | user_questions | Yes | update |
| User question delete | QuestionSelector | Delete | useUserQuestions.ts | deleteQuestion, bulkDeleteQuestions | user_questions | Yes | delete |
| Catalog load | AdminPage, QuestionSelector | Mount | useCatalogGlobal.ts | load | catalog_questions | Yes | select |
| Catalog realtime | AdminPage | Mount | useCatalogGlobal.ts | useEffect channel | catalog_questions | Yes | realtime |
| Catalog create/update/delete | AdminPage | Admin actions | useCatalogGlobal.ts | addQuestions, updateQuestion, deleteQuestion | catalog_questions | Yes + admin | upsert, update, delete |
| Quiz create | QuestionSelector, QuizPage | Start quiz | QuizManager.jsx | addQuiz → upsertAllQuizzes | user_data (sat_master_log_all_quizzes) | Yes | upsert |
| Quiz save (auto-save) | QuizPage | Progress | QuizManager.jsx | saveQuiz → upsertAllQuizzes | user_data | Yes | upsert |
| Quiz complete | QuizPage | Finish quiz | QuizManager.jsx | finishQuiz → upsertAllQuizzes, refreshAllQuizzes | user_data | Yes | upsert + load |
| Quiz history load | QuizHistory | Mount | useQuizManager → useAllQuizzes | useUserData(ALL_QUIZZES) | user_data | Yes | select |
| Question answers persist | QuizPage, AnalyticsPage | Answer / save | useQuestionAnswers | upsertData | user_data (question_answers) | Yes | upsert |
| Question answers load | QuizPage, AnalyticsPage | Mount | useQuestionAnswers | useUserData(QUESTION_ANSWERS) | user_data | Yes | select |
| Calendar events load | CalendarPage, QuestionSelector | Mount | useCalendarEvents | useUserData(CALENDAR_EVENTS) | user_data | Yes | select |
| Calendar create/update/delete | CalendarPage | CRUD events | useCalendarEvents | upsertData | user_data | Yes | upsert |
| Analytics source data | AnalyticsPage | Mount | useQuizManager, useQuestionAnswers | useAllQuizzes, useQuestionAnswers | user_data | Yes | select |
| Profile/stats load | Profile | Mount | Profile.jsx | getUserStats | user_data, auth | Yes | select, getUser |
| Account backups load | AccountPage (backups tab) | Open tab / refresh | AccountPage.jsx | loadBackups | backups, user_questions, user_data, catalog_questions | Yes | select, upsert (force) |
| Backup restore (from Account) | AccountPage | Sync from backup | AccountPage.jsx | syncFromBackup | user_questions, catalog_questions, user_data | Yes | delete, insert, upsert |
| Backup history load | BackupPage | Mount | BackupPage.jsx | load | backup_history | Yes + admin | select |
| Backup snapshot | BackupPage | Create backup | BackupPage.jsx | runBackupNow, createRestorableBackup | backup_history | Yes + admin | rpc snapshot_entire_backups_table_simple |
| Backup prune | BackupPage | Prune | BackupPage.jsx | pruneBackups | backup_history | Yes + admin | rpc prune_backup_history |
| Backup rebuild | BackupPage | Rebuild | BackupPage.jsx | rebuildBackupsAllUsers | backups, user_data, user_questions, catalog | Yes + admin | rpc rebuild_backups_simple |
| Backup restore (from history) | BackupPage | Restore single | BackupPage.jsx | restoreFromBackup | backup_history | Yes + admin | rpc restore_from_backup_history |
| Newsletter subscribe | Footer (homepage) | Submit email | Footer.jsx | FooterCTA handleSubmit | newsletter_subscribers | No | insert |
| Settings/account data | AccountPage | Display | AccountPage.jsx | user from AuthContext | - | Yes | None (auth metadata) |

---

## Section 2 — Feature-by-Feature Runtime Traces

### 2.1 Auth Session Restore

**Feature:** auth.session  
**Trigger:** App load, any page under AuthProvider  
**Code entry:** `AuthContext.tsx` — `useEffect` runs `initializeAuth`  
**Supabase methods used:** `getSession`  
**Tables/RPCs touched:** auth (no table; Auth API)  
**Write path:** None  
**Read path:** `supabase.auth.getSession()`  
**Source of truth:** Supabase session storage (`satlog-auth` key)  
**Legacy path present:** No  
**Runtime weight:** Light  
**Known risk:** None for session restore. `updateUser` display-name patch runs only when `satlog:pendingDisplayName` exists in localStorage.

#### Step-by-step trace

1. **Trigger:** User navigates to any protected route; AuthProvider mounts.
2. **Code entry:** `AuthContext.tsx` `useEffect` → `initializeAuth()`.
3. **Request chain:** `supabase.auth.getSession()` → returns `{ session, user }` from storage.
4. **Database target:** Auth API (PostgREST auth endpoints).
5. **Returned data:** `session` (access_token, refresh_token, expires_at), `user` (id, email, user_metadata).
6. **State usage:** `setSession(initialSession)`, `setUser(initialSession?.user)`.
7. **UI effect:** `loading` → false; protected routes render or redirect.
8. **Follow-up:** If `satlog:pendingDisplayName` exists and user has no display name, `updateUser` patches metadata then `getSession` refreshes. No further DB read.

**Test log evidence:** `auth_session_exists` — getSession 9 ms; `auth_session_has_access_token` — 3 ms.

---

### 2.2 Sign Up

**Feature:** auth.signup  
**Trigger:** User submits email/password on SignupPage  
**Code entry:** `AuthContext.tsx` — `signUp`  
**Supabase methods used:** `signUp`  
**Tables/RPCs touched:** auth  
**Write path:** Auth API creates user, sends confirmation email  
**Read path:** None (async flow)  
**Source of truth:** auth.users  
**Legacy path present:** No  
**Runtime weight:** Light  
**Known risk:** None. `emailRedirectTo` points to `/auth/callback` for PKCE.

---

### 2.3 Sign In

**Feature:** auth.signin  
**Trigger:** User submits credentials on LoginPage  
**Code entry:** `AuthContext.tsx` — `signIn`  
**Supabase methods used:** `signInWithPassword`  
**Tables/RPCs touched:** auth  
**Write path:** Session created server-side  
**Read path:** Session returned in response  
**Source of truth:** auth.sessions  
**Legacy path present:** No  
**Runtime weight:** Light  
**Known risk:** None.

---

### 2.4 OAuth / PKCE Callback

**Feature:** auth.callback  
**Trigger:** User clicks confirmation link or OAuth redirect → `/auth/callback?code=...`  
**Code entry:** `App.jsx` — `AuthCallback`  
**Supabase methods used:** `getSession`, `exchangeCodeForSession`  
**Tables/RPCs touched:** auth  
**Write path:** Session stored after exchange  
**Read path:** getSession (check), exchangeCodeForSession  
**Source of truth:** auth.sessions  
**Legacy path present:** Fallback: if exchange errors but session exists, use getSession.  
**Runtime weight:** Light  
**Known risk:** Some email confirmations return "invalid request" even when session is created; code retries getSession.

---

### 2.5 Admin Check

**Feature:** auth.admin_check  
**Trigger:** Mount of AdminPage, BackupPage, AccountPage (for backup types)  
**Code entry:** `useCatalogGlobal.ts` — `useIsAdmin`  
**Supabase methods used:** `getUser`, `select`  
**Tables/RPCs touched:** `admins`  
**Write path:** None  
**Read path:** `supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle()`  
**Source of truth:** `public.admins`  
**Legacy path present:** No (previously user_metadata.role; now table-based).  
**Runtime weight:** Light  
**Known risk:** RLS limits to self; no cross-user visibility.

#### Step-by-step trace

1. **Trigger:** Component using `useIsAdmin()` mounts.
2. **Code entry:** `useIsAdmin` → `useEffect` fetches `getUser` then `admins` select.
3. **Request chain:** `getUser()` (for userId) → `from('admins').select('user_id').eq('user_id', userId).maybeSingle()`.
4. **Database target:** `admins` table.
5. **Returned data:** Row or null.
6. **State usage:** `setIsAdmin(Boolean(data))`.
7. **UI effect:** Admin UI shown/hidden; BackupPage, catalog write enabled/disabled.
8. **Follow-up:** No automatic refresh. Reload page to re-check.

**Test log evidence:** `auth_admin_check` — admins select 577 ms (includes prior getUser 415 ms).

---

### 2.6 User Question Bank Load

**Feature:** questions.table_read  
**Trigger:** QuestionSelector or AdminPage (user questions) mounts  
**Code entry:** `useUserQuestions.ts` — `loadData` (called from useEffect)  
**Supabase methods used:** `select`  
**Tables/RPCs touched:** `user_questions`  
**Write path:** None (load only)  
**Read path:** `from('user_questions').select(SELECTED_COLUMNS).eq('user_id', userId).order('createdat', { ascending: false })`  
**Source of truth:** `user_questions` (table-only; JSONB fallback removed 2026-03)  
**Legacy path present:** No. Test `uq_rpc_fallback_select` still calls `get_user_data` for QUESTIONS as legacy schema check; app does not use it.  
**Runtime weight:** Moderate (full table for user, no limit)  
**Known risk:** No pagination; fetches all user questions.

#### Step-by-step trace

1. **Trigger:** Component using `useUserQuestions()` mounts.
2. **Code entry:** `useUserQuestions` → `useEffect` → `loadData()`.
3. **Request chain:** `supabase.from('user_questions').select(...).eq('user_id', userId).order('createdat', { ascending: false })`.
4. **Database target:** `user_questions`.
5. **Returned data:** Array of question rows.
6. **State usage:** `setData(questions)` (with `fromDb` mapping).
7. **UI effect:** Question list rendered; QuestionSelector filters in memory (Fuse.js).
8. **Follow-up:** `refreshData` re-calls `loadData` after mutations.

**Test log evidence:** `uq_table_select` — 1125 ms; `uq_rpc_fallback_select` (RPC, not app path) — 2739 ms.

---

### 2.7 User Question Create / Update / Delete

**Feature:** questions.insert, questions.update, questions.delete  
**Trigger:** Add, edit, delete in QuestionSelector  
**Code entry:** `useUserQuestions.ts` — `addQuestion`, `updateQuestion`, `deleteQuestion`, `bulkDeleteQuestions`  
**Supabase methods used:** `insert`, `update`, `delete`  
**Tables/RPCs touched:** `user_questions`  
**Write path:** Direct table operations  
**Read path:** None for write; `loadData` after failure for revert  
**Source of truth:** `user_questions`  
**Legacy path present:** No  
**Runtime weight:** Light to moderate  
**Known risk:** Optimistic updates; rapid actions could cause double-save if network slow.

---

### 2.8 Catalog Load and Realtime

**Feature:** catalog.read, catalog.realtime  
**Trigger:** AdminPage or QuestionSelector (catalog source) mounts  
**Code entry:** `useCatalogGlobal.ts` — `load`, `useEffect` (realtime channel)  
**Supabase methods used:** `select`, `channel().on('postgres_changes', ...)`  
**Tables/RPCs touched:** `catalog_questions`  
**Write path:** None (load only)  
**Read path:** `from('catalog_questions').select('*').order('createdat', { ascending: false })`; realtime receives INSERT/UPDATE/DELETE.  
**Source of truth:** `catalog_questions`  
**Legacy path present:** No  
**Runtime weight:** Heavy (full table, no limit)  
**Known risk:** Full-table fetch; client filters and sorts. Realtime is unbounded (all changes).

#### Step-by-step trace

1. **Trigger:** Component using `useGlobalCatalogQuestions()` mounts.
2. **Code entry:** `load()` + realtime `useEffect`.
3. **Request chain:** `from('catalog_questions').select('*').order(...)` then `supabase.channel(...).on('postgres_changes', { event: '*', schema: 'public', table: 'catalog_questions' }, ...)`.
4. **Database target:** `catalog_questions`.
5. **Returned data:** Full table; realtime delivers `payload.new`, `payload.old`.
6. **State usage:** `setData(rows.map(fromDb))`; realtime handler merges into state.
7. **UI effect:** Catalog list; AdminPage/search filters in memory.
8. **Follow-up:** Realtime keeps subscription open; no periodic re-fetch.

---

### 2.9 Catalog Create / Update / Delete (Admin)

**Feature:** catalog.write  
**Trigger:** Admin adds/edits/deletes catalog questions  
**Code entry:** `useCatalogGlobal.ts` — `addQuestions`, `updateQuestion`, `deleteQuestion`  
**Supabase methods used:** `upsert`, `update`, `delete`  
**Tables/RPCs touched:** `catalog_questions`  
**Write path:** Direct table; RLS enforces admin-only (migration 20260307)  
**Read path:** Optimistic local update; realtime may also deliver change  
**Source of truth:** `catalog_questions`  
**Legacy path present:** No  
**Runtime weight:** Light  
**Known risk:** Non-admin gets RLS error; UI hides admin controls via useIsAdmin.

---

### 2.10 Quiz Create and Save

**Feature:** quiz.create, quiz.save  
**Trigger:** User starts quiz from QuestionSelector; progress during quiz  
**Code entry:** `QuizManager.jsx` — `addQuiz`, `saveQuiz`  
**Supabase methods used:** None directly; delegates to `useAllQuizzes` → `useUserData`  
**Tables/RPCs touched:** `user_data` (data_type: `sat_master_log_all_quizzes`)  
**Write path:** `supabase.from('user_data').upsert([{ user_id, data_type, data }], { onConflict: 'user_id,data_type' })`  
**Read path:** `useUserData` loads via direct `select` (not RPC)  
**Source of truth:** `user_data`  
**Legacy path present:** No (useUserData uses direct select/upsert since refactor)  
**Runtime weight:** Heavy (full array upsert; 5000-item limit)  
**Known risk:** Large payload on quiz completion; sanitization strips base64 images before save.

#### Step-by-step trace

1. **Trigger:** User selects questions, clicks Start Quiz; QuizManager creates quiz object.
2. **Code entry:** `QuizManager.addQuiz(newQuiz)` → `upsertAllQuizzes(updatedQuizzes)` from `useAllQuizzes`.
3. **Request chain:** `useUserData.upsertData(newData)` → `supabase.from('user_data').upsert([{ user_id, data_type, data }], { onConflict: 'user_id,data_type' })`.
4. **Database target:** `user_data` row for `sat_master_log_all_quizzes`.
5. **Returned data:** None (upsert).
6. **State usage:** Optimistic `setData(newData)`; `useUserData` state.
7. **UI effect:** Quiz UI shows; auto-save calls `saveQuiz` → same upsert.
8. **Follow-up:** `addQuiz` calls `refreshAllQuizzes()` after upsert (extra read).

---

### 2.11 Quiz Complete

**Feature:** quiz.complete  
**Trigger:** User finishes quiz on QuizPage  
**Code entry:** `QuizManager.jsx` — `finishQuiz`  
**Supabase methods used:** via `useUserData` — `upsert`  
**Tables/RPCs touched:** `user_data`  
**Write path:** Same as quiz save; `finishQuiz` sanitizes questions (strip base64 >50KB) then upserts  
**Read path:** `refreshAllQuizzes` after upsert  
**Source of truth:** `user_data`  
**Legacy path present:** No  
**Runtime weight:** Very heavy (full array with sanitized questions)  
**Known risk:** Payload size; 25s upsert timeout.

**Test log evidence:** Quiz-related flows; `quiz_create_persist` 5438 ms, 5413 ms for upsert+read.

---

### 2.12 Quiz History Load

**Feature:** quiz.history  
**Trigger:** QuizHistory component mounts  
**Code entry:** `useQuizManager` → `useAllQuizzes` → `useUserData(DATA_TYPES.ALL_QUIZZES)`  
**Supabase methods used:** `select`  
**Tables/RPCs touched:** `user_data`  
**Read path:** `from('user_data').select('data').eq('user_id', userId).eq('data_type', 'sat_master_log_all_quizzes').maybeSingle()`  
**Source of truth:** `user_data`  
**Legacy path present:** No  
**Runtime weight:** Heavy (full JSONB blob)  
**Known risk:** Filters to completed in JS; no server-side filter.

---

### 2.13 Question Answers Load and Persist

**Feature:** quiz.answers  
**Trigger:** QuizPage (during quiz), AnalyticsPage (stats)  
**Code entry:** `useQuestionAnswers` → `useUserData(DATA_TYPES.QUESTION_ANSWERS)`  
**Supabase methods used:** `select`, `upsert`  
**Tables/RPCs touched:** `user_data`  
**Write path:** `upsertData` → direct upsert  
**Read path:** Direct select  
**Source of truth:** `user_data`  
**Legacy path present:** No  
**Runtime weight:** Moderate (object, not array)  
**Known risk:** Shared across components; separate useUserData instances = separate loads.

---

### 2.14 Calendar Events Load and CRUD

**Feature:** calendar.load, calendar.crud  
**Trigger:** CalendarPage or QuestionSelector calendar modal mounts; create/update/delete event  
**Code entry:** `useCalendarEvents` → `useUserData(DATA_TYPES.CALENDAR_EVENTS)`  
**Supabase methods used:** `select`, `upsert`  
**Tables/RPCs touched:** `user_data`  
**Write path:** `upsertData`  
**Read path:** Direct select  
**Source of truth:** `user_data`  
**Legacy path present:** No  
**Runtime weight:** Moderate  
**Known risk:** None significant.

**Test log evidence:** `cal_events_load` 172 ms; `cal_create_event_persist` etc. 130–472 ms.

---

### 2.15 Analytics Source Data

**Feature:** analytics.source_data  
**Trigger:** AnalyticsPage mounts  
**Code entry:** `useQuizManager`, `useQuestionAnswers` (same hooks as quiz/answers)  
**Supabase methods used:** `select` (via useUserData for ALL_QUIZZES, QUESTION_ANSWERS)  
**Tables/RPCs touched:** `user_data`  
**Read path:** Two separate useUserData instances = two selects  
**Source of truth:** `user_data`  
**Legacy path present:** No  
**Runtime weight:** Heavy (full blobs)  
**Known risk:** No dedicated analytics table; all derived client-side. Multiple components may each load.

---

### 2.16 Profile / Stats Load

**Feature:** rank.user_data  
**Trigger:** Profile page mounts  
**Code entry:** `Profile.jsx` — `getUserStats(user.id)` from `userPoints.js`  
**Supabase methods used:** `select`, `getUser`  
**Tables/RPCs touched:** `user_data`, auth  
**Read path:** `from('user_data').select('data_type, data, created_at, updated_at').eq('user_id', userId)` then `getUser()` for name  
**Source of truth:** `user_data` (stats computed in JS; `user_stats` table exists but is not used)  
**Legacy path present:** No  
**Runtime weight:** Heavy (all user_data rows for user)  
**Known risk:** Full user_data read; stats derived in JS. `getLeaderboard` stub returns [] (admin.listUsers removed; would need edge function).

---

### 2.17 Account Backups Load

**Feature:** account.backups_load  
**Trigger:** User opens Account page backups tab; manual refresh; auto-refresh after 1h  
**Code entry:** `AccountPage.jsx` — `loadBackups(force, background)`  
**Supabase methods used:** `select`, `upsert`  
**Tables/RPCs touched:** `backups`, `user_questions`, `user_data`, `catalog_questions`  
**Write path:** On force refresh: read from source tables, upsert to `backups`  
**Read path:** For each backup type: `from('backups').select('id, snapshot, updated_at').eq('user_id', userId).eq('data_type', type).maybeSingle()`  
**Source of truth:** `backups` (display); on force, source tables  
**Legacy path present:** localStorage cache `backups_${userId}`; stale possible  
**Runtime weight:** Heavy (N+1: one query per type; force adds reads from user_questions, user_data, catalog)  
**Known risk:** Sequential loop; 6–7 types = 6–7+ queries. Cached in localStorage; 1h staleness.

#### Step-by-step trace

1. **Trigger:** Tab "backups" opened; first time no cache, or manual "Refresh" (force=true).
2. **Code entry:** `loadBackups(force, background)`.
3. **Request chain:**
   - For each type: `from('backups').select(...).eq('user_id', userId).eq('data_type', type).maybeSingle()`
   - If force: for `user_questions` → select all; for `user_data` → select; for `catalog_questions` → select all; then `upsert` to backups
4. **Database target:** `backups`, optionally `user_questions`, `user_data`, `catalog_questions`.
5. **Returned data:** Snapshot JSON per type.
6. **State usage:** `setBackups(updated)`; `localStorage.setItem(backups_${userId}, ...)`.
7. **UI effect:** JSON display per type; copy/download.
8. **Follow-up:** Timer for next refresh (1h). Tab reopen shows cache first, no DB until refresh.

---

### 2.18 Account Backup Restore (syncFromBackup)

**Feature:** account.restore  
**Trigger:** User clicks "Sync from backup" for a type  
**Code entry:** `AccountPage.jsx` — `syncFromBackup(type)`  
**Supabase methods used:** `delete`, `insert`, `upsert`  
**Tables/RPCs touched:** `user_questions`, `catalog_questions`, `user_data`  
**Write path:** Direct table operations (not RPC)  
**Read path:** Snapshot from local `backups` state (from loadBackups)  
**Source of truth:** Restored tables  
**Legacy path present:** No  
**Runtime weight:** Heavy (delete all + insert many for user_questions/catalog)  
**Known risk:** Large restore can time out; no batching.

---

### 2.19 Backup History Load (Admin)

**Feature:** backup.history_load  
**Trigger:** BackupPage mounts  
**Code entry:** `BackupPage.jsx` — `useEffect` → `load`  
**Supabase methods used:** `select`  
**Tables/RPCs touched:** `backup_history`  
**Read path:** `from('backup_history').select(...).order('backup_time', { ascending: false }).limit(500)`  
**Source of truth:** `backup_history`  
**Legacy path present:** No  
**Runtime weight:** Moderate to heavy (500 rows, can include large JSONB)  
**Known risk:** Admin-only RLS; non-admin gets no rows.

---

### 2.20 Backup Snapshot RPC

**Feature:** backup.snapshot_rpc  
**Trigger:** User clicks "Create Backup" or "Run Backup Now"  
**Code entry:** `BackupPage.jsx` — `runBackupNow`, `createRestorableBackup`  
**Supabase methods used:** `rpc`, `select`  
**Tables/RPCs touched:** RPC `snapshot_entire_backups_table_simple`; tables `backups`, `backup_history`  
**Write path:** RPC snapshots entire `backups` table to `backup_history`  
**Read path:** Count backups, then refresh backup_history select  
**Source of truth:** `backup_history`  
**Legacy path present:** No (`snapshot_entire_backups_table` without _simple referenced in Full context doc but BackupPage uses _simple)  
**Runtime weight:** Very heavy  
**Known risk:** **Test log: statement timeout (57014).** Snapshot RPC and Prune RPC both timed out in latest run.

#### Test log evidence

- `bak_snapshot_rpc`: "Snapshot RPC failed: canceling statement due to statement timeout"
- `bak_prune_rpc`: "Prune RPC failed: canceling statement due to statement timeout"
- Durations: 8761 ms, 9118 ms before timeout

---

### 2.21 Backup Prune RPC

**Feature:** backup.prune_rpc  
**Trigger:** User clicks "Prune" on BackupPage  
**Code entry:** `BackupPage.jsx` — `pruneBackups`  
**Supabase methods used:** `rpc`, `select`  
**Tables/RPCs touched:** `backup_history` via `prune_backup_history` RPC  
**Write path:** RPC deletes old rows  
**Read path:** Refresh backup_history after prune  
**Source of truth:** `backup_history`  
**Legacy path present:** No  
**Runtime weight:** Very heavy  
**Known risk:** Statement timeout in test run.

---

### 2.22 Backup Rebuild RPC

**Feature:** backup.rebuild_rpc  
**Trigger:** User clicks "Rebuild"  
**Code entry:** `BackupPage.jsx` — `rebuildBackupsAllUsers`  
**Supabase methods used:** `rpc`  
**Tables/RPCs touched:** `rebuild_backups_simple` RPC (reads user_data, user_questions, catalog; writes backups)  
**Write path:** RPC  
**Read path:** None from client  
**Source of truth:** `backups`  
**Legacy path present:** No  
**Runtime weight:** Very heavy  
**Known risk:** Rebuilds for all admin users; long-running.

---

### 2.23 Backup Restore from History RPC

**Feature:** backup.restore_from_history  
**Trigger:** User selects backup row, clicks Restore; or uploads JSON file and restores  
**Code entry:** `BackupPage.jsx` — `restoreFromBackup`, `restoreSingleBackup` (for upload flow)  
**Supabase methods used:** `rpc`, `insert` (upload flow)  
**Tables/RPCs touched:** `restore_from_backup_history` RPC, `restore_entire_backups_table` RPC (system snapshot), `backup_history` (insert for upload)  
**Write path:** RPC restores to target table; upload flow: insert backup row first, then RPC  
**Read path:** None  
**Source of truth:** Restored table  
**Legacy path present:** No  
**Runtime weight:** Heavy to very heavy  
**Known risk:** Full restore can timeout. Two RPCs: `restore_from_backup_history` (per-user/type); `restore_entire_backups_table` (system snapshot). Upload-and-restore: client reads JSON file → insert to backup_history → RPC.

---

### 2.24 Newsletter Subscribe

**Feature:** newsletter.subscribe  
**Trigger:** User submits email in Footer CTA  
**Code entry:** `Footer.jsx` — `FooterCTA` → `handleSubmit`  
**Supabase methods used:** `insert`  
**Tables/RPCs touched:** `newsletter_subscribers`  
**Write path:** `from('newsletter_subscribers').insert({ email })`  
**Read path:** None (no read-back)  
**Source of truth:** `newsletter_subscribers`  
**Legacy path present:** No  
**Runtime weight:** Light  
**Known risk:** 23505 (duplicate) treated as success (already subscribed).

---

## Section 3 — Multi-Path and Duplicate Runtime Behavior

### 3.1 User questions: table-only (JSONB path removed)

| Feature | Old path | New path | Authoritative | Still exists | Inconsistency risk |
|---------|----------|----------|---------------|--------------|--------------------|
| User question bank | user_questions table OR get_user_data(QUESTIONS) fallback | user_questions table only | Table | RPC path removed from app; test `uq_rpc_fallback_select` still calls RPC as schema check | Low; tests may show different counts (table vs RPC) if data drifted historically |

### 3.2 user_data: direct select/upsert (RPC removed for read)

| Feature | Old path | New path | Authoritative | Still exists | Inconsistency risk |
|---------|----------|----------|---------------|--------------|--------------------|
| user_data load | get_user_data RPC | Direct `from('user_data').select('data').eq(...).maybeSingle()` | Direct select | RPC still exists in DB; tests and some cross-feature checks use it | Low; app does not use RPC |
| user_data upsert | upsert_user_data RPC or direct upsert | Direct `from('user_data').upsert(...)` | Direct upsert | RPC exists; app uses direct | Low |
| user_data delete | delete_user_data RPC | Direct `from('user_data').delete().eq(...)` | Direct delete | RPC exists; app uses direct | Low |

### 3.3 Account backups: localStorage vs DB

| Feature | Old path | New path | Authoritative | Still exists | Inconsistency risk |
|---------|----------|----------|---------------|--------------|--------------------|
| Backups display | Read from DB | Read from DB; cache in localStorage; tab reopen shows cache first | DB (on load/refresh); cache for instant display | Both | Yes: cache can be stale up to 1h; force refresh overwrites |

### 3.4 Catalog: full load + realtime

| Feature | Old path | New path | Authoritative | Still exists | Inconsistency risk |
|---------|----------|----------|---------------|--------------|--------------------|
| Catalog state | Initial load only | Initial load + realtime subscription | Both | Both | Low; realtime merges; optimistic update on write can duplicate with realtime event |

### 3.5 Quiz: upsert then refresh

| Feature | Old path | New path | Authoritative | Still exists | Inconsistency risk |
|---------|----------|----------|---------------|--------------|--------------------|
| Quiz add/save | Upsert only | Upsert + refreshAllQuizzes | Upsert | Both | Extra read after every write; slight redundancy |

### 3.6 Multiple useUserData instances for same data

| Feature | Old path | New path | Authoritative | Still exists | Inconsistency risk |
|---------|----------|----------|---------------|--------------|--------------------|
| QUESTION_ANSWERS, ALL_QUIZZES | Single load | useQuestionAnswers + useAllQuizzes = separate loads | Same table | Both | Yes: QuizPage, AnalyticsPage, QuestionSelector may each mount → separate fetches for same data |

---

## Section 4 — Runtime Heaviness Estimates

| Feature | Weight | Basis |
|---------|--------|-------|
| Auth session, sign in, sign up, callback | Light | Single auth call, &lt;500 ms |
| Admin check | Light | 1 select, ~577 ms |
| User questions load | Moderate | Full table, 1125 ms |
| User question CRUD | Light | Single row ops |
| Catalog load | Heavy | Full table, no limit |
| Catalog realtime | Moderate | Persistent subscription |
| Quiz create/save | Heavy | Full array upsert |
| Quiz complete | Very heavy | Large sanitized array + refresh |
| Quiz history, question answers, calendar | Moderate to heavy | Full JSONB per type |
| Analytics | Heavy | Two full user_data blobs |
| Profile/stats | Heavy | All user_data rows + getUser |
| Account backups load | Heavy | N+1 (6–7 queries) |
| Account sync from backup | Heavy | Delete all + bulk insert |
| Backup history load | Moderate | 500 limit |
| Backup snapshot RPC | Very heavy | Statement timeout observed |
| Backup prune RPC | Very heavy | Statement timeout observed |
| Backup rebuild RPC | Very heavy | Rebuilds all |
| Newsletter | Light | Single insert |

---

## Section 5 — Test Log Evidence Summary

From latest system test run (2026-03-08, 208.30s total, 12 failed):

| Evidence | Value |
|----------|-------|
| getSession | 9 ms |
| getUser | 108–415 ms |
| admins select | 577 ms |
| user_data select (RLS) | 273 ms, 5 rows |
| user_questions select | 1125 ms |
| get_user_data RPC (legacy test) | 2739 ms |
| catalog select | 786–1854 ms |
| ALL_QUIZZES / quiz flows | 1503–5438 ms |
| CALENDAR_EVENTS | 130–472 ms |
| QUESTION_ANSWERS | 79–101 ms |
| snapshot_entire_backups_table_simple | **Timeout (57014)** ~8–9 s |
| prune_backup_history | **Timeout (57014)** ~9 s |

---

## Section 6 — Request Map Summary (Compact)

### Auth

- **Feature:** Session restore  
- **Trigger:** App load  
- **Code entry:** AuthContext  
- **Supabase methods used:** getSession  
- **Tables/RPCs touched:** auth  
- **Write path:** None  
- **Read path:** getSession  
- **Source of truth:** Session storage  
- **Legacy path present:** No  
- **Runtime weight:** Light  
- **Known risk:** None  

### User Questions

- **Feature:** Question bank  
- **Trigger:** Mount  
- **Code entry:** useUserQuestions  
- **Supabase methods used:** select, insert, update, delete  
- **Tables/RPCs touched:** user_questions  
- **Write path:** insert, update, delete  
- **Read path:** select  
- **Source of truth:** user_questions  
- **Legacy path present:** No (RPC removed from app)  
- **Runtime weight:** Moderate  
- **Known risk:** No pagination  

### Catalog

- **Feature:** Catalog questions  
- **Trigger:** Mount, realtime  
- **Code entry:** useCatalogGlobal  
- **Supabase methods used:** select, upsert, update, delete, channel  
- **Tables/RPCs touched:** catalog_questions  
- **Write path:** upsert, update, delete  
- **Read path:** select + realtime  
- **Source of truth:** catalog_questions  
- **Legacy path present:** No  
- **Runtime weight:** Heavy  
- **Known risk:** Full table, unbounded realtime  

### Quiz

- **Feature:** Quiz lifecycle  
- **Trigger:** Start, save, finish  
- **Code entry:** QuizManager, useAllQuizzes  
- **Supabase methods used:** upsert (via useUserData)  
- **Tables/RPCs touched:** user_data  
- **Write path:** upsert  
- **Read path:** select  
- **Source of truth:** user_data  
- **Legacy path present:** No  
- **Runtime weight:** Very heavy  
- **Known risk:** Large payload, refresh after write  

### Backups

- **Feature:** Admin backup operations  
- **Trigger:** BackupPage actions  
- **Code entry:** BackupPage  
- **Supabase methods used:** select, rpc  
- **Tables/RPCs touched:** backup_history, backups, RPCs  
- **Write path:** RPCs  
- **Read path:** select  
- **Source of truth:** backup_history, backups  
- **Legacy path present:** No  
- **Runtime weight:** Very heavy  
- **Known risk:** Timeout on snapshot, prune  

---

## Section 7 — Cross-Feature Summary

### A. Features that still use user_data heavily

- Quiz (ALL_QUIZZES, IN_PROGRESS implicitly in ALL_QUIZZES)
- Question answers (QUESTION_ANSWERS)
- Calendar (CALENDAR_EVENTS)
- Analytics (derived from ALL_QUIZZES, QUESTION_ANSWERS)
- Profile/stats (getUserStats reads all user_data)
- Account backups (force refresh reads user_data; sync restores to user_data)

### B. Features that appear relational and clean

- User questions: table-only, CRUD direct
- Catalog: table + realtime, admin-only write
- Newsletter: insert-only
- Admin check: single admins select

### C. Features with dual or stale paths

- Account backups: localStorage cache vs DB; possible 1h staleness
- Multiple useUserData instances: same data loaded separately by different components
- Quiz: upsert + refresh (redundant read)

### D. Features with likely heavy payloads

- Catalog: full table
- Quiz complete: full array with questions (sanitized)
- Account backups force refresh: reads from user_questions, user_data, catalog
- Profile getUserStats: all user_data rows

### E. Features with RPC dependency

- Backup snapshot: snapshot_entire_backups_table_simple
- Backup prune: prune_backup_history
- Backup rebuild: rebuild_backups_simple
- Backup restore: restore_from_backup_history

### F. Features with backup-related risk

- Snapshot RPC: statement timeout in test
- Prune RPC: statement timeout in test
- Restore: large restores can timeout
- Account loadBackups: N+1, localStorage staleness

### G. Features with auth or admin-sensitive request paths

- Admin check: admins table
- Catalog write: admin-only RLS
- Backup history, snapshot, prune, rebuild: admin-only
- All user-scoped: user_id = auth.uid()

### H. Features with likely repeated or inefficient reads

- Account loadBackups: sequential per-type
- Multiple components using useQuestionAnswers, useAllQuizzes: duplicate loads
- Quiz: refresh after every add/save
- Catalog: full table, no pagination

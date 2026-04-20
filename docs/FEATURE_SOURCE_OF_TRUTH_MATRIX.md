# Feature Source-of-Truth Matrix

**Part 4 of system understanding: feature-by-feature map of authoritative vs duplicate storage paths.**

**Purpose:** Determine, for every database-related feature, what the real source of truth is today, what legacy or duplicate paths still exist, and what should be considered authoritative versus stale.

**Sources:** Full codebase, SQL_FUNCTION_BODIES_AND_RLS_FULL_CONTEXT.md, Full context of database and code interaction.md, SYSTEM_TEST_LAB_FULL_DOCUMENTATION.md, DATABASE_RUNTIME_REQUEST_TRACE.md, DATABASE_STORAGE_PROFILE.md, coverageManifest.js, latest system test run log (2026-03-08).

**No fixes. No refactors. Understanding only.**

---

## 1. Executive Overview

### What This Document Contains

This matrix documents the **current real state** of source-of-truth for every database-backed feature in the SatLog app. For each feature it answers:

- **Authoritative read source** — What the app actually reads from in practice
- **Authoritative write source** — What the app actually writes to
- **Legacy or duplicate paths** — Old paths that still exist in code, tests, or storage
- **Status** — clean relational, clean blob-based, mixed, duplicated, transitional, stale, or unclear
- **Evidence** — Code files, runtime trace, storage profile, test log

### Storage Cost Types Relevant to Source of Truth

| Type | Relevance |
|------|-----------|
| **Table** | Relational rows (user_questions, catalog_questions, admins, newsletter_subscribers) |
| **Blob** | JSONB in user_data.data, backups.snapshot, backup_history.data |
| **Auth** | Supabase auth (sessions, users) |
| **Derived** | backups from source tables; backup_history from backups |
| **Cache** | localStorage (backups_${userId}) |

### Why This Matters

- **Duplication** — Same logical data in multiple places (user_questions vs user_data blobs; backups vs source tables)
- **Stale paths** — Code still reading from old storage (e.g. getUserStats questions count from user_data)
- **Test vs app divergence** — Some tests call RPC paths the app no longer uses
- **Migration readiness** — Knowing what is clean vs what needs future cleanup

---

## 2. Compact Source-of-Truth Matrix

| Feature | Primary screen/flow | Authoritative read source | Authoritative write source | Legacy read path | Legacy write path | Current storage model | Current source-of-truth status | Confidence | Main risk |
|---------|---------------------|---------------------------|----------------------------|-----------------|------------------|------------------------|--------------------------------|------------|-----------|
| Auth session | App bootstrap | supabase.auth.getSession | — | None | None | Auth API | clean relational | High | None |
| Current user | All protected | AuthContext (getUser via session) | — | None | None | Auth API | clean relational | High | None |
| Admin check | /admin, /backups, Account | admins table select | — | None | None | admins | clean relational | High | None |
| User questions | QuestionSelector, Admin | user_questions table select | user_questions insert/update/delete | user_data.sat_master_log_questions (stale in storage; not read by app) | None | user_questions | clean relational | High | Stale user_data blobs remain |
| Catalog load | AdminPage, QuestionSelector | catalog_questions select + realtime | — | None | None | catalog_questions | clean relational | High | None |
| Catalog write | AdminPage | — | catalog_questions upsert/update/delete | None | None | catalog_questions | clean relational | High | None |
| Wrong log | QuestionSelector, Analytics | user_questions (same as user questions) | user_questions | Tests call get_user_data(QUESTIONS); app does not | None | user_questions | clean relational | High | Test path differs |
| Quiz create/save | QuizPage, QuestionSelector | user_data direct select | user_data direct upsert | get_user_data RPC (tests only) | None | user_data | clean blob-based | High | Heavy payloads |
| Quiz history | QuizHistory | user_data ALL_QUIZZES select | user_data upsert (via quiz save) | None | None | user_data | clean blob-based | High | Heavy payloads |
| Question answers | QuizPage, Analytics | user_data QUESTION_ANSWERS select | user_data upsert | None | None | user_data | clean blob-based | High | None |
| Calendar events | CalendarPage | user_data CALENDAR_EVENTS select | user_data upsert | None | None | user_data | clean blob-based | High | None |
| Analytics source | AnalyticsPage | user_data (ALL_QUIZZES, QUESTION_ANSWERS) | — | None | None | user_data | clean blob-based | High | Derived client-side |
| Rank/stats | Profile | user_data full select (getUserStats) | None | user_stats table (exists, unused) | None | user_data | mixed but blob-authoritative | Medium | **getUserStats questions count from user_data (sat_master_log_questions) — stale for table users** |
| Account backups load | AccountPage backups tab | backups table select; localStorage cache | backups upsert (on force refresh) | None | None | backups | mixed | Medium | localStorage staleness; N+1 |
| Account restore | AccountPage | backups state (from load) | user_questions, catalog_questions, user_data direct | None | None | Direct tables | clean | High | None |
| Backup history load | BackupPage | backup_history select | — | None | None | backup_history | clean blob-based | High | Heavy rows |
| Backup snapshot | BackupPage | — | RPC snapshot_entire_backups_table_simple | None | None | backup_history | clean blob-based | High | Timeout observed |
| Backup prune | BackupPage | — | RPC prune_backup_history | None | None | backup_history | clean blob-based | High | Timeout observed |
| Backup rebuild | BackupPage | — | RPC rebuild_backups_simple | None | None | backups | clean | High | None |
| Backup restore (history) | BackupPage | backup_history | RPC restore_from_backup_history | None | None | Target tables | clean | High | None |
| Newsletter | Footer | — | newsletter_subscribers insert | None | None | newsletter_subscribers | clean relational | High | RLS may block (test failed) |
| Settings/account | AccountPage | AuthContext user | — | None | None | Auth metadata | clean | High | None |

---

## 3. Detailed Feature-by-Feature Analysis

### 3.1 Auth Session

**Read path:** `AuthContext.tsx` → `initializeAuth()` → `supabase.auth.getSession()`  
**Write path:** None (session created by sign-in/sign-up)  
**Code evidence:** AuthContext.tsx lines 40–80  
**Runtime trace:** DATABASE_RUNTIME_REQUEST_TRACE §2.1 — getSession 9 ms  
**Test evidence:** auth_session_exists passed  
**Legacy path:** None  
**Status:** Clean. Session from Supabase storage (`satlog-auth` key).

---

### 3.2 Current User

**Read path:** AuthContext holds user from `onAuthStateChange` / `getSession`  
**Write path:** `updateUser` patches display name when `satlog:pendingDisplayName` in localStorage  
**Code evidence:** AuthContext.tsx  
**Test evidence:** auth_user_retrieval, auth_user_matches_userId passed  
**Legacy path:** None  
**Status:** Clean.

---

### 3.3 Admin Check

**Read path:** `useCatalogGlobal.ts` → `useIsAdmin` → `supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle()`  
**Write path:** None from app (add_admin_by_email RPC exists, not called from UI)  
**Code evidence:** useCatalogGlobal.ts  
**Runtime trace:** admins select 577 ms  
**Test evidence:** auth_admin_check, adm_admin_check passed  
**Legacy path:** Previously user_metadata.role; now table-based.  
**Status:** Clean relational.

---

### 3.4 User Questions

**Read path:** `useUserQuestions.ts` → `loadData` → `supabase.from('user_questions').select(...).eq('user_id', userId).order('createdat', { ascending: false })`  
**Write path:** `addQuestion`, `updateQuestion`, `deleteQuestion`, `bulkDeleteQuestions`, `deleteAllQuestions` → direct table insert/update/delete  
**Code evidence:** useUserQuestions.ts — no JSONB fallback; table-only since refactor  
**Runtime trace:** DATABASE_RUNTIME_REQUEST_TRACE §2.6, §2.7 — table-only; RPC path removed from app  
**Test evidence:** uq_table_select 1125 ms; uq_rpc_fallback_select calls get_user_data (legacy schema check); app does not use RPC  
**Legacy path:** user_data.sat_master_log_questions, user_data.user_questions blobs still exist in storage (14.1 MB + 7.4 MB per DATABASE_STORAGE_PROFILE); app does not read or write them. Tests `uq_rpc_fallback_select`, `uq_table_vs_rpc_consistency` call get_user_data for consistency check.  
**Status:** Clean relational. Authoritative source is user_questions table. Stale user_data blobs are storage waste.

---

### 3.5 Catalog Load and Write

**Read path:** `useCatalogGlobal.ts` → `load` → `supabase.from('catalog_questions').select('*').order(...)` + realtime channel  
**Write path:** `addQuestions`, `updateQuestion`, `deleteQuestion` → upsert, update, delete  
**Code evidence:** useCatalogGlobal.ts  
**Runtime trace:** catalog select 786–1854 ms; realtime subscribed  
**Test evidence:** cat_select, cat_upsert_verify passed; sec_catalog_write_rls_enforced passed (admin-only write)  
**Legacy path:** None  
**Status:** Clean relational.

---

### 3.6 Wrong Log

**Read path:** Same as user questions — `useUserQuestions` → user_questions table. In App.jsx, `wrongLog = questionsArray` (from useUserQuestions).  
**Write path:** Same as user questions  
**Code evidence:** App.jsx lines 916–919, 990–991; useUserQuestions  
**Test evidence:** `lm_questions_load` loads via get_user_data(QUESTIONS) — tests the legacy JSONB path, not the app path. Test name says "wrong log" but tests RPC, not table.  
**Legacy path:** Tests assume wrong log = user_data.QUESTIONS; app uses user_questions table.  
**Status:** Clean in app. Test path is legacy.

---

### 3.7 Quiz Create, Save, Complete

**Read path:** `useAllQuizzes` → `useUserData(DATA_TYPES.ALL_QUIZZES)` → `supabase.from('user_data').select('data').eq(...).maybeSingle()` (direct, not RPC)  
**Write path:** `QuizManager` → `upsertAllQuizzes` → `useUserData.upsertData` → `supabase.from('user_data').upsert(...)`  
**Code evidence:** QuizManager.jsx, useUserData.ts (direct select/upsert)  
**Runtime trace:** quiz_create_persist 5438 ms; upsert then refresh  
**Test evidence:** quiz_create_persist, quiz_roundtrip_full; xf_quiz_create_appears_in_history uses get_user_data RPC for read-back — test verifies both paths see same data  
**Legacy path:** get_user_data RPC still exists; app uses direct select/upsert. Tests use RPC for cross-path verification.  
**Status:** Clean blob-based. Direct table operations; no RPC in app.

---

### 3.8 Quiz History Load

**Read path:** Same as quiz — useAllQuizzes → useUserData(ALL_QUIZZES)  
**Write path:** Same as quiz save (finishQuiz upserts full array)  
**Code evidence:** QuizManager, useAllQuizzes  
**Storage profile:** sat_master_log_all_quizzes 6.7 MB total; max 4.7 MB per row  
**Status:** Clean blob-based. Heavy payloads.

---

### 3.9 Question Answers

**Read path:** `useQuestionAnswers` → `useUserData(DATA_TYPES.QUESTION_ANSWERS)` → direct select  
**Write path:** `upsertData` → direct upsert  
**Code evidence:** useUserData.ts  
**Runtime trace:** QUESTION_ANSWERS 79–101 ms  
**Test evidence:** quiz_question_answers_load, quiz_answer_persist passed  
**Status:** Clean blob-based.

---

### 3.10 Calendar Events

**Read path:** `useCalendarEvents` → `useUserData(DATA_TYPES.CALENDAR_EVENTS)` → direct select  
**Write path:** `upsertData` → direct upsert  
**Code evidence:** useUserData.ts  
**Runtime trace:** cal_events_load 172 ms; cal_create_event_persist 130–472 ms  
**Test evidence:** cal_events_load, cal_full_roundtrip passed  
**Storage profile:** sat_master_log_calendar_events 492 bytes total; tiny  
**Status:** Clean blob-based. Light payload.

---

### 3.11 Analytics Source Data

**Read path:** `useQuizManager` (useAllQuizzes) + `useQuestionAnswers` — same hooks as quiz/answers. Both read from user_data.  
**Write path:** None (derived)  
**Code evidence:** AnalyticsPage.jsx, App.jsx  
**Runtime trace:** Two separate useUserData instances = two selects  
**Status:** Clean blob-based. No dedicated analytics table; all derived client-side.

---

### 3.12 Profile / Rank / Stats

**Read path:** `Profile.jsx` → `getUserStats(user.id)` → `userPoints.js` → `supabase.from('user_data').select('data_type, data, created_at, updated_at').eq('user_id', userId)`  
**Write path:** None  
**Code evidence:** userPoints.js  
**Critical mismatch:** `getActualQuestionsCount` in userPoints.js looks for `data_type === 'sat_master_log_questions' || item.data_type === 'questions'` in user_data. The app now stores questions in user_questions table. For users who only use the table, user_data has no sat_master_log_questions row — questions count will be 0 or stale.  
**user_stats table:** Exists in schema with 0 rows; app does not read or write it. Stats computed on the fly from user_data.  
**Status:** **Mixed but blob-authoritative with stale source for questions count.** getUserStats should count from user_questions table for accurate question count, or user_data and user_questions should be reconciled.

---

### 3.13 Account Backups Load

**Read path:** `AccountPage.loadBackups` → for each type: `supabase.from('backups').select(...).eq('user_id').eq('data_type', type).maybeSingle()`  
**Write path:** On force refresh only: read from user_questions, user_data, or catalog_questions; upsert to backups  
**Cache:** localStorage `backups_${userId}`; tab open shows cache first; no DB call until manual refresh or 1h timer  
**Code evidence:** AccountPage.jsx loadBackups  
**Runtime trace:** N+1 (one query per backup type); force adds reads from source tables  
**Test evidence:** acc_backups_load passed  
**Legacy path:** localStorage can be stale up to 1h  
**Status:** Mixed. DB is authoritative on refresh; cache for instant display.

---

### 3.14 Account Restore (syncFromBackup)

**Read path:** Snapshot from local `backups` state (from loadBackups)  
**Write path:** Direct table operations: user_questions delete+insert; catalog_questions delete+insert; user_data upsert  
**Code evidence:** AccountPage.jsx syncFromBackup  
**Status:** Clean. Writes to authoritative tables.

---

### 3.15 Backup History, Snapshot, Prune, Rebuild, Restore

**Read path:** BackupPage → `from('backup_history').select(...).order('backup_time').limit(500)`  
**Write path:** RPCs: snapshot_entire_backups_table_simple, prune_backup_history, rebuild_backups_simple; restore_from_backup_history, restore_entire_backups_table  
**Code evidence:** BackupPage.jsx  
**Runtime trace:** bak_snapshot_rpc, bak_prune_rpc — **statement timeout (57014)** in latest test run  
**Storage profile:** backup_history 709 MB; each row ~19–20 MB  
**Status:** Clean blob-based. RPCs are authoritative. Timeout risk.

---

### 3.16 Newsletter

**Read path:** None from app  
**Write path:** Footer.jsx → `supabase.from('newsletter_subscribers').insert({ email })`  
**Code evidence:** Footer.jsx  
**Test evidence:** nl_insert_verify **failed** — RLS blocks insert; nl_duplicate_email_returns_23505 passed  
**Status:** Clean relational. RLS may need adjustment for unauthenticated insert.

---

### 3.17 Settings / Account Data

**Read path:** user from AuthContext (user_metadata, email, created_at)  
**Write path:** None (display-only)  
**Status:** Clean. Auth metadata.

---

## 4. Duplicated Source-of-Truth Problems

### 4.1 User Questions: Table vs user_data Blobs

| Aspect | Path A (Authoritative) | Path B (Stale/Legacy) |
|--------|-------------------------|------------------------|
| **Storage** | user_questions table (309 rows, 15 MB) | user_data.sat_master_log_questions (2 rows, 14.1 MB), user_data.user_questions (1 row, 7.4 MB) |
| **App read** | useUserQuestions → table select | None |
| **App write** | useUserQuestions → table CRUD | None |
| **Tests** | uq_table_select | uq_rpc_fallback_select, lm_questions_load, xf_question_upsert_then_rpc call get_user_data |
| **Backup/restore** | loadBackups force reads user_questions; syncFromBackup writes user_questions | rebuild_backups_simple reads user_questions; backup_history stores full backups |

**Which authoritative:** user_questions table  
**Which stale:** user_data blobs; no app writes; storage profile shows they exist from pre-migration  
**Risk:** Storage waste (21 MB+ in user_data for questions); getUserStats still reads user_data for questions count → wrong count for table-only users.

---

### 4.2 Profile Stats: user_data Questions Count vs user_questions Table

| Aspect | Path A | Path B |
|--------|--------|--------|
| **What** | getUserStats questions count from user_data (sat_master_log_questions) | user_questions table row count |
| **Code** | userPoints.js getActualQuestionsCount | useUserQuestions loadData |
| **Authoritative for questions** | Table | Table |
| **What getUserStats uses** | user_data | — |

**Which authoritative:** user_questions table for question count  
**Which stale:** getUserStats reads user_data; for table-only users, sat_master_log_questions may be null or empty → count = 0  
**Risk:** Incorrect "questions added" and points on Profile for migrated users.

---

### 4.3 Account Backups: localStorage Cache vs DB

| Aspect | Path A | Path B |
|--------|--------|--------|
| **Read** | backups table select | localStorage backups_${userId} |
| **When** | On refresh (manual or 1h timer) | On tab open (instant) |
| **Authoritative** | DB | Cache |

**Which authoritative:** DB on load/refresh  
**Which stale:** localStorage can be up to 1h old  
**Risk:** User sees stale backup JSON until refresh.

---

### 4.4 backups Table vs Source Tables

| Aspect | Path A | Path B |
|--------|--------|--------|
| **Source tables** | user_questions, user_data, catalog_questions | — |
| **backups** | Snapshot per (user_id, data_type) | Full copy of source |
| **backup_history** | Full snapshot of backups table | — |

**Which authoritative:** Source tables (user_questions, user_data, catalog_questions)  
**Which derived:** backups (on force refresh); backup_history (RPC snapshot)  
**Risk:** Triple storage: source → backups → backup_history. Same logical data stored 3×.

---

### 4.5 user_data: Direct Select vs get_user_data RPC

| Aspect | Path A (App) | Path B (Tests/Legacy) |
|--------|--------------|------------------------|
| **Read** | supabase.from('user_data').select('data').eq(...).maybeSingle() | supabase.rpc('get_user_data', { p_user_id, p_data_type }) |
| **Write** | supabase.from('user_data').upsert(...) | — (RPC exists but app uses direct) |
| **Used by** | useUserData, AccountPage, userPoints | Tests: analytics, logMistakes, crossFeature, schemaIntegrity |

**Which authoritative:** Direct select/upsert (app path)  
**Which legacy:** RPC still exists in DB; tests call it for consistency and schema checks  
**Risk:** Low. Both paths hit same table; RPC is effectively equivalent. Tests ensure no divergence.

---

### 4.6 Multiple useUserData Instances (Same Data, Separate Loads)

| Aspect | Path A | Path B |
|--------|--------|--------|
| **QUESTION_ANSWERS** | useQuestionAnswers in QuizPage | useQuestionAnswers in AnalyticsPage, QuestionSelector |
| **ALL_QUIZZES** | useAllQuizzes in QuizManager | useAllQuizzes in QuestionSelector, QuizHistory |

**Which authoritative:** Same table; no semantic duplication  
**Risk:** Redundant network requests; each component mount triggers separate load. Not a source-of-truth split but an efficiency concern.

---

## 5. Clean Features

### 5.1 Auth Session, Current User, Admin Check

- **Evidence:** AuthContext, useIsAdmin; no fallbacks; single path  
- **Why clean:** Auth API and admins table are sole sources; no duplication  

### 5.2 User Questions (Table Path)

- **Evidence:** useUserQuestions.ts — table-only; JSONB fallback removed (see file header)  
- **Why clean:** All CRUD goes to user_questions; no dual-write  
- **Caveat:** Stale user_data blobs remain in storage; app does not touch them  

### 5.3 Catalog Load and Write

- **Evidence:** useCatalogGlobal — select, upsert, update, delete, realtime  
- **Why clean:** catalog_questions is single source; RLS enforces admin write  

### 5.4 Quiz, Question Answers, Calendar (user_data Blob Path)

- **Evidence:** useUserData — direct select/upsert; no RPC in app  
- **Why clean:** Single path per data_type; consistent read/write  

### 5.5 Account Restore (syncFromBackup)

- **Evidence:** Direct writes to user_questions, catalog_questions, user_data  
- **Why clean:** Restores to authoritative tables; no intermediate storage  

### 5.6 Newsletter

- **Evidence:** Footer insert to newsletter_subscribers  
- **Why clean:** Insert-only; single table  

### 5.7 Backup System (Admin)

- **Evidence:** BackupPage RPCs; backup_history, backups  
- **Why clean:** Clear flow: source → backups (force) → backup_history (RPC)  

---

## 6. Blob-Heavy Features

### 6.1 Quiz (sat_master_log_all_quizzes)

| data_type | Row count | Total bytes | Avg/row | Max/row |
|-----------|-----------|-------------|---------|---------|
| sat_master_log_all_quizzes | 7 | 6,873,480 | 981,926 | 4,770,630 |

**Assessment:** Heavy. Full quiz objects with embedded questions. Acceptable for blob form; long-term consider relational quiz + quiz_questions if query needs grow.

---

### 6.2 Question Arrays in user_data (sat_master_log_questions, user_questions)

| data_type | Row count | Total bytes |
|-----------|-----------|-------------|
| sat_master_log_questions | 2 | 14,130,542 |
| user_questions | 1 | 7,590,784 |

**Assessment:** These are **stale** — app no longer writes. user_questions table is authoritative. Blobs are legacy storage waste. **Poor long-term fit** — should be retired; table is correct model.

---

### 6.3 Question Answers (sat_master_log_question_answers)

| data_type | Row count | Total bytes |
|-----------|-----------|-------------|
| sat_master_log_question_answers | 6 | 3,786 |

**Assessment:** Light. Object keyed by question id. Acceptable in blob form.

---

### 6.4 Calendar (sat_master_log_calendar_events)

| data_type | Row count | Total bytes |
|-----------|-----------|-------------|
| sat_master_log_calendar_events | 4 | 492 |

**Assessment:** Tiny. Acceptable.

---

### 6.5 Catalog Log (sat_master_log_catalog_questions)

| data_type | Row count | Total bytes |
|-----------|-----------|-------------|
| sat_master_log_catalog_questions | 1 | 937 |

**Assessment:** Tiny. Acceptable.

---

### 6.6 backups and backup_history

| Table | Total | Avg row |
|-------|-------|---------|
| backups | 17 MB | ~2.5 MB snapshot |
| backup_history | 709 MB | ~20 MB per row |

**Assessment:** backup_history is the main storage cost. Full snapshots stored repeatedly. Blob-heavy by design; consider pruning policy and snapshot cadence.

---

## 7. Migration-Readiness Summary

### A. Clearly Clean and Should Remain As-Is

- Auth session, current user, admin check
- User questions (table path)
- Catalog load/write
- Quiz, question answers, calendar (user_data — app path is consistent)
- Account restore (syncFromBackup)
- Newsletter
- Backup admin flows (conceptually clean; timeout issues to fix separately)

### B. Probably Okay for Now but Monitor

- Account backups: localStorage cache; 1h staleness
- Multiple useUserData instances: redundant loads
- backup_history size: 709 MB; prune RPC timeout

### C. Mixed Path and Needs Future Cleanup

- **getUserStats questions count:** Reads user_data (sat_master_log_questions); should read user_questions table for accurate count when table is authoritative
- **user_stats table:** Exists, unused; stats computed from user_data. Either use it or remove.

### D. Duplicated and Should Be Fixed Later

- **user_data question blobs:** sat_master_log_questions, user_questions data_types are stale; no app writes. Migration complete for app; storage cleanup would reclaim ~21 MB.
- **backups/backup_history vs source:** Triple storage. Consider whether full snapshots are necessary or if incremental/delta would suffice.

### E. Unclear and Needs Manual Verification

- **Wrong log test path:** Tests use get_user_data(QUESTIONS); app uses user_questions. Confirm test intent: legacy schema check vs wrong-log behavior.
- **rebuild_backups_simple:** Does it write to user_data.user_questions for users who have it? Or only to backups? Need to verify backup type mapping.

### F. High-Risk Source-of-Truth Conflict

- **Profile stats questions count:** getUserStats reads user_data; table-only users get 0. This is a functional bug, not just storage.

---

## 8. Raw Appendix

### All Features Listed

- auth.session, auth.user, auth.admin_check  
- user_questions (read, create, update, delete)  
- catalog (read, write, realtime)  
- wrong_log (uses user_questions)  
- quiz (create, save, complete, history)  
- question_answers  
- calendar_events  
- analytics_source  
- rank/stats  
- account_backups_load, account_restore  
- backup_history_load, backup_snapshot, backup_prune, backup_rebuild, backup_restore  
- newsletter  
- settings/account  

### All Authoritative Tables

- user_questions — question bank CRUD  
- catalog_questions — catalog CRUD  
- admins — admin check  
- user_data — quiz, answers, calendar, analytics source, stats  
- backups — per-user snapshots  
- backup_history — system snapshots  
- newsletter_subscribers — signups  
- auth (Supabase) — session, user  

### All Authoritative RPCs

- snapshot_entire_backups_table_simple  
- prune_backup_history  
- rebuild_backups_simple  
- restore_from_backup_history  
- restore_entire_backups_table  

RPCs present but not used by app for primary path: get_user_data, upsert_user_data, delete_user_data (app uses direct table ops).

### All Features Still Touching user_data

- Quiz (ALL_QUIZZES)  
- Question answers (QUESTION_ANSWERS)  
- Calendar (CALENDAR_EVENTS)  
- Analytics (derived from ALL_QUIZZES, QUESTION_ANSWERS)  
- Profile/stats (getUserStats — full user_data select)  
- Account backups (force refresh reads user_data; sync restores to user_data for blob types)  

### All Features Still Touching backups or backup_history

- Account backups load (backups select; force upsert to backups)  
- Account restore (reads from backups state; does not read backup_history)  
- BackupPage (backup_history select; snapshot, prune, rebuild, restore RPCs)  
- Edge function hourly-backup (snapshot, prune)  

### All Features with Mixed Paths

- Rank/stats: getUserStats reads user_data; questions count should come from user_questions  
- Account backups: DB + localStorage cache  
- user_data: Direct (app) vs RPC (tests) — same underlying table  

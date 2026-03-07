# Full Context of Database and Code Interaction

**Document purpose:** Merged technical audit combining Supabase schema/objects with actual codebase interaction patterns. Use for performance, storage, security, efficiency, and bug audits.

**Generated:** 2026-03-07

---

## SECTION 1: Executive System Overview

### Supabase services used

- **Auth:** Sign up, sign in, sign out, OAuth (Google), password reset, session persistence, PKCE flow
- **Database (PostgREST):** Tables `user_data`, `user_questions`, `catalog_questions`, `backups`, `backup_history`, `newsletter_subscribers`, `admins`
- **Realtime:** Postgres changes subscription on `catalog_questions` only
- **Storage:** None—no storage buckets, uploads, or file references in the app
- **Edge Functions:** `hourly-backup` (service-role, runs snapshot/prune/bump)

### Major data domains

1. **User data (JSONB blobs):** Questions, quiz history, in-progress quizzes, question answers, calendar events, catalog logs—all in `user_data` table via `data_type`
2. **User questions (relational):** Per-user question bank in `user_questions` table
3. **Catalog questions (shared):** Global question bank in `catalog_questions` table
4. **Backups:** Per-user snapshots in `backups`, full-system history in `backup_history`
5. **Newsletter:** Email signups in `newsletter_subscribers`
6. **Admins:** Admin users in `admins` table

### Architecture around Supabase

- **Frontend-only Supabase access:** All Supabase calls originate from the React app; no dedicated backend API.
- **Single client:** One `createClient(url, anonKey)` in `src/lib/supabaseClient.ts` used everywhere.
- **No service role in frontend:** The anon key is used for all requests. `userPoints.js` calls `supabase.auth.admin.listUsers()`—this requires the service role and will fail with the anon key.
- **Server-side Supabase:** Only the edge function `hourly-backup` uses a service-role client.

### Where the frontend talks to Supabase

- **Direct client usage:** Hooks, components, and libs import `supabase` from `supabaseClient.ts` and call `.from()`, `.rpc()`, `.auth.*`, and `supabase.channel()`.
- **No server-side code:** No API routes, server actions, or backend handlers in the app that proxy Supabase.

### Main storage and data flow

- **Source of truth:** PostgreSQL tables in `public` schema.
- **Per-user data:** `user_data` (one row per user per `data_type`) and `user_questions` (many rows per user).
- **Catalog:** Single shared `catalog_questions` table; all authenticated users can read/write (RLS allows it).
- **Backups:** `backups` holds latest snapshot per user per data type; `backup_history` holds historical snapshots (admin-only access).
- **Data duplication:** Same logical data exists in multiple places: `user_questions` vs `user_data.sat_master_log_questions`, `backups` vs source tables, `backup_history` as full copies.

---

## SECTION 2: Supabase Architecture Inventory

### Tables

| Schema   | Table                 | Purpose                                                  | App usage |
|----------|------------------------|----------------------------------------------------------|-----------|
| public   | user_data              | Per-user JSONB blobs by data_type                        | Heavy (RPC + direct upsert) |
| public   | user_questions         | Per-user question bank rows                              | Heavy (select/insert/update/delete) |
| public   | catalog_questions      | Shared question catalog                                  | Heavy (select/upsert/update/delete + realtime) |
| public   | backups                | Latest backup snapshot per user per data_type            | Read/write from AccountPage, BackupPage |
| public   | backup_history         | Historical full snapshots for restore                    | Admin backup/restore UI, edge function |
| public   | newsletter_subscribers | Newsletter email signups                                 | Insert from Footer |
| public   | admins                 | Admin user IDs                                           | Admin check (select) |
| public   | user_stats             | User stats (points, rank, etc.)                          | Schema exists; code uses `userPoints.js` to compute from `user_data`, not this table |
| auth.*   | users, sessions, etc.  | Supabase Auth                                           | Via Auth API only |

**Note:** `table_backups` is in `infra/volumes/db/init` but not in the Supabase cloud snapshot. Functions `run_table_backup` and `sync_current_backup_from_history` reference it.

### Views

- `extensions.pg_stat_statements`, `extensions.pg_stat_statements_info`, `vault.decrypted_secrets`—not used by app.

### Functions (public schema, used by code)

| Function                             | Used by                                  | Purpose |
|--------------------------------------|------------------------------------------|---------|
| get_user_data                        | useUserData, useUserQuestions            | Fetch JSONB by user_id + data_type |
| upsert_user_data                     | useUserData, useUserQuestions            | Upsert user_data row |
| delete_user_data                     | useUserData, useUserQuestions            | Delete user_data row |
| rotate_backups_batch                 | BackupPage                               | Not in cloud schema; may fail |
| restore_from_backup_history          | BackupPage, AccountPage (sync)           | Restore from backup_history |
| prune_backup_history                 | BackupPage, edge function                | Prune old backup_history rows |
| rebuild_backups_simple               | BackupPage                               | Rebuild backups from sources |
| snapshot_entire_backups_table_simple | BackupPage, edge function                | Snapshot backups → backup_history |
| snapshot_entire_backups_table        | BackupPage ("Create First Backup")       | In infra init; may differ from _simple |
| restore_entire_backups_table         | BackupPage                               | Restore backups from backup_history |
| delete_backup_from_history           | BackupPage                               | Delete one backup_history row |
| bump_backups_timestamp               | Edge function only                       | Update backups.updated_at (may not exist in cloud) |

### Triggers

| Table             | Trigger                     | Effect                                |
|-------------------|-----------------------------|----------------------------------------|
| backups           | set_backups_updated_at      | Sets updated_at on update              |
| catalog_questions | trg_update_catalog_lastupdated | Sets lastupdated on update          |

### Indexes (relevant)

- `user_data`: PK on id, unique (user_id, data_type), idx on user_id, data_type
- `user_questions`: PK on id, idx on user_id, (user_id, createdat DESC)
- `catalog_questions`: PK on id
- `backup_history`: source_table, backup_time, checksum
- `backups`: (user_id, data_type) unique

### Policies (RLS)

- **user_data, user_questions, user_stats:** Own data only (user_id = auth.uid())
- **catalog_questions:** All authenticated can SELECT/INSERT/UPDATE/DELETE
- **backups:** Own rows for select/insert/update; admins for all
- **backup_history:** Admin-only
- **newsletter_subscribers:** Anyone can INSERT
- **admins:** Self-select only

### Storage buckets

- None used by the application. No storage API calls.

### Auth dependencies

- All user-scoped tables rely on `auth.uid()` in RLS.
- Admin operations check `admins` table.

---

## SECTION 3: Code-to-Database Interaction Map

### File: `src/lib/supabaseClient.ts`
- **Role:** Supabase client setup
- **Operations:** Exports `supabase` (createClient with anon key), `DATA_TYPES`, `BackupRow` type
- **Supabase usage:** Client creation only
- **Client:** Anon
- **Trigger:** App bootstrap

### File: `src/contexts/AuthContext.tsx`
- **Functions:** signUp, signIn, signInWithGoogle, signOut, resetPassword; onAuthStateChange listener; initializeAuth
- **Operations:** supabase.auth.getSession, exchangeCodeForSession, signUp, signInWithPassword, signInWithOAuth, signOut, resetPasswordForEmail, updateUser
- **Tables/APIs:** Auth API only
- **Read/Write:** Auth
- **Trigger:** Login, signup, OAuth callback, session restore, display name patch

### File: `src/App.jsx`
- **Component:** AuthCallback
- **Operations:** supabase.auth.getSession, exchangeCodeForSession
- **Tables/APIs:** Auth
- **Read/Write:** Auth
- **Trigger:** OAuth/email confirmation callback

### File: `src/hooks/useUserData.ts`
- **Functions:** useUserData, loadData, upsertData, appendQuestions, deleteData, refreshData
- **Operations:** supabase.rpc('get_user_data'), supabase.from('user_data').upsert(...)
- **Tables:** user_data
- **RPCs:** get_user_data, upsert_user_data (via appendQuestions)
- **Read/Write:** Read via RPC, write via direct upsert and RPC
- **Trigger:** useQuestions, useQuizHistory, useInProgressQuizzes, useQuestionAnswers, useAllQuizzes, useCalendarEvents, useCatalogQuestions

### File: `src/hooks/useUserQuestions.ts`
- **Functions:** loadData, addQuestion, updateQuestion, deleteQuestion, bulkDeleteQuestions, bulkAddQuestions, deleteAllQuestions
- **Operations:** supabase.from('user_questions').select/insert/update/delete; supabase.from('user_data').upsert; supabase.rpc('get_user_data','upsert_user_data'); supabase.from('user_data').delete
- **Tables:** user_questions, user_data
- **RPCs:** get_user_data, upsert_user_data
- **Read/Write:** Table path preferred; JSONB fallback for legacy
- **Trigger:** Question bank CRUD, migration fallback

### File: `src/hooks/useCatalogGlobal.ts`
- **Functions:** load, addQuestions, updateQuestion, deleteQuestion, bulkDeleteQuestions; useIsAdmin
- **Operations:** supabase.from('catalog_questions').select/upsert/update/delete; supabase.channel().on('postgres_changes', ...); supabase.from('admins').select
- **Tables:** catalog_questions, admins
- **Realtime:** postgres_changes on catalog_questions
- **Read/Write:** CRUD + realtime subscribe
- **Trigger:** Catalog management, admin check

### File: `src/components/AccountPage.jsx`
- **Functions:** loadBackups, syncFromBackup
- **Operations:** supabase.from('backups').select/upsert; supabase.from('user_questions').select/delete/insert; supabase.from('catalog_questions').select/delete/insert; supabase.from('user_data').select/upsert
- **Tables:** backups, user_questions, catalog_questions, user_data
- **Read/Write:** Read backups, upsert backups on force refresh; sync restores by delete+insert or upsert
- **Trigger:** Account backups tab, manual refresh, restore from backup

### File: `src/components/BackupPage.jsx`
- **Functions:** load, runBackupNow, restoreFromBackup, pruneBackups, rebuildBackupsAllUsers, createRestorableBackup, downloadLast24HoursBackups, uploadAndRestoreBackup, restoreSingleBackup
- **Operations:** supabase.from('backup_history').select/insert; supabase.from('backups').select/count/delete/insert; supabase.rpc('rotate_backups_batch','restore_from_backup_history','prune_backup_history','rebuild_backups_simple','snapshot_entire_backups_table_simple','snapshot_entire_backups_table','restore_entire_backups_table','delete_backup_from_history')
- **Tables:** backup_history, backups
- **RPCs:** rotate_backups_batch, restore_from_backup_history, prune_backup_history, rebuild_backups_simple, snapshot_entire_backups_table_simple, snapshot_entire_backups_table, restore_entire_backups_table, delete_backup_from_history
- **Read/Write:** Heavy admin backup/restore
- **Trigger:** Admin backup UI

### File: `src/components/Footer.jsx`
- **Component:** FooterCTA
- **Operations:** supabase.from('newsletter_subscribers').insert
- **Tables:** newsletter_subscribers
- **Read/Write:** Insert
- **Trigger:** Newsletter signup form

### File: `src/components/AdminPage.jsx`
- **Role:** Uses useGlobalCatalogQuestions; no direct Supabase calls beyond that hook
- **Tables:** catalog_questions (via hook), admins (via useIsAdmin)
- **Trigger:** Admin question management

### File: `src/components/QuestionSelector.jsx`
- **Role:** Uses useQuestionAnswers, useQuizManager, useCalendarEvents; no direct Supabase
- **Tables:** user_data (via hooks)
- **Trigger:** Question selection, calendar, quiz start/resume

### File: `src/components/QuizManager.jsx`
- **Role:** Uses useAllQuizzes, useQuestionAnswers; calls upsertAllQuizzes/refreshAllQuizzes from useAllQuizzes
- **Tables:** user_data (sat_master_log_all_quizzes)
- **Read/Write:** Via useUserData
- **Trigger:** Quiz create, update, save, finish, complete, delete

### File: `src/lib/userPoints.js`
- **Functions:** getUserStats, getLeaderboard, getUserRank
- **Operations:** supabase.from('user_data').select; supabase.auth.getUser; supabase.auth.admin.listUsers
- **Tables:** user_data
- **Auth:** getUser (anon OK), admin.listUsers (requires service role—will fail)
- **Read/Write:** Read only
- **Trigger:** Profile stats, leaderboard (leaderboard will fail with anon key)

### File: `supabase/functions/hourly-backup/index.ts`
- **Operations:** supabase.rpc('snapshot_entire_backups_table_simple','bump_backups_timestamp','prune_backup_history')
- **Client:** Service role
- **Tables:** backups, backup_history (indirectly via RPC)
- **RPCs:** snapshot_entire_backups_table_simple, bump_backups_timestamp, prune_backup_history
- **Trigger:** Scheduled (e.g., cron) edge invocation

---

## SECTION 4: Request Flow Tracing

### Sign up
1. User submits email/password in SignupPage
2. AuthContext.signUp calls supabase.auth.signUp with emailRedirectTo
3. Supabase sends confirmation email
4. User clicks link → /auth/callback
5. App.jsx AuthCallback reads `code`, calls getSession then exchangeCodeForSession
6. Session stored; AuthContext receives SIGNED_IN; redirect to /questions

### Sign in
1. User submits credentials in LoginPage
2. AuthContext.signIn calls supabase.auth.signInWithPassword
3. Session returned; onAuthStateChange fires; user/session set
4. Redirect to dashboard/questions

### Sign out
1. User clicks sign out
2. AuthContext.signOut calls supabase.auth.signOut
3. Session cleared; state reset

### Session restore
1. App loads; AuthProvider useEffect runs
2. supabase.auth.onAuthStateChange subscribed
3. initializeAuth calls supabase.auth.getSession
4. Session from storage applied to state
5. If pending display name in localStorage, updateUser then getSession

### Profile load
1. Profile/AccountPage renders with user from AuthContext
2. User metadata (name, email, joinDate) from user object
3. getUserStats (userPoints.js) fetches user_data for points/rank—full select of all user_data rows for user

### Question bank load
1. QuestionSelector/AdminPage/QuestionLogger use useUserQuestions or useGlobalCatalogQuestions
2. useUserQuestions: tries user_questions select * by user_id, order by createdat desc; fallback get_user_data('sat_master_log_questions')
3. useCatalogGlobal: catalog_questions select *, order by createdat desc; realtime subscription for changes

### Question insert
1. useUserQuestions.addQuestion or useCatalogGlobal.addQuestions
2. Table path: user_questions insert or catalog_questions upsert
3. Fallback: user_data upsert with merged array

### Question update
1. useUserQuestions.updateQuestion or useCatalogGlobal.updateQuestion
2. user_questions update by id+user_id, or catalog_questions update by id
3. Fallback: user_data upsert with modified array

### Question delete
1. useUserQuestions.deleteQuestion or bulkDeleteQuestions or useCatalogGlobal.deleteQuestion
2. user_questions delete by id or in(id); fallback user_data upsert with filtered array

### Quiz creation
1. QuizManager.createNewQuiz builds quiz object
2. QuizManager.addQuiz calls upsertAllQuizzes (from useAllQuizzes)
3. useUserData upserts sat_master_log_all_quizzes to user_data

### Quiz completion
1. QuizManager.finishQuiz sanitizes questions (drops large blobs), builds completedQuiz
2. upsertAllQuizzes(updatedQuizzes) with full array including completed quiz
3. useUserData upserts to user_data
4. refreshAllQuizzes refetches

### Quiz history load
1. useQuizManager uses useAllQuizzes
2. useUserData loads sat_master_log_all_quizzes via get_user_data RPC
3. Filters to completed quizzes for display

### Calendar load/save
1. useCalendarEvents loads sat_master_log_calendar_events via get_user_data
2. saveCalendarEvents upserts to user_data

### Analytics
1. AnalyticsPage uses completedQuizzes from useQuizManager (useAllQuizzes) and questionAnswers from useQuestionAnswers
2. All derived client-side; no dedicated analytics table

### Backup load (AccountPage)
1. loadBackups: for each type, select from backups by user_id, data_type
2. If force: pull from user_questions, user_data, or catalog_questions; upsert to backups
3. Cache result in localStorage

### Backup create (BackupPage admin)
1. createRestorableBackup: count backups, rpc snapshot_entire_backups_table_simple
2. Refresh backup_history select

### Restore from backup
1. AccountPage syncFromBackup or BackupPage restoreFromBackup
2. user_questions: delete all for user, insert snapshot
3. catalog_questions (admin): delete all, insert snapshot
4. user_data: upsert snapshot
5. System snapshot: restore_entire_backups_table RPC or direct backups delete+insert

### Newsletter signup
1. Footer form submit
2. supabase.from('newsletter_subscribers').insert({ email })
3. Unique constraint handles duplicates

### File export
1. PDF/CSV export uses in-memory data (questions, quiz history)
2. No Supabase storage; export is client-side only

---

## SECTION 5: Table-by-Table Usage Map

### user_data
- **Stores:** JSONB blobs per (user_id, data_type): questions, quiz history, in-progress quizzes, question answers, all quizzes, calendar events, catalog logs
- **Read:** useUserData (get_user_data RPC), useUserQuestions (fallback), AccountPage loadBackups, userPoints.getUserStats
- **Write:** useUserData upsert, useUserQuestions fallback upsert
- **Update:** Same as write (upsert overwrites)
- **Delete:** useUserData deleteData RPC, useUserQuestions deleteAllQuestions
- **Filters:** By user_id, data_type (in RPC and .eq)
- **Pagination:** None; full row per type
- **Order:** N/A (JSONB)
- **Overfetch:** Yes; full data blob each time
- **Client filter:** Yes; stats and UI filter in JS
- **Duplicate writes:** Possible from rapid upserts (debounced in useUserData)
- **Duplication:** sat_master_log_questions overlaps with user_questions

### user_questions
- **Stores:** Per-user question rows (id, section, domain, questiontype, passagetext, passageimage, questiontext, answerchoices, correctanswer, explanation, etc.)
- **Read:** useUserQuestions loadData (select * by user_id), AccountPage loadBackups
- **Write:** useUserQuestions addQuestion, bulkAddQuestions; AccountPage syncFromBackup insert
- **Update:** useUserQuestions updateQuestion
- **Delete:** useUserQuestions deleteQuestion, bulkDeleteQuestions, deleteAllQuestions; AccountPage syncFromBackup delete
- **Filters:** user_id, id, in(id)
- **Order:** createdat desc
- **Pagination:** None
- **Client filter:** QuestionSelector filters in memory
- **Duplicate writes:** Optimistic updates; possible double-save on fast actions

### catalog_questions
- **Stores:** Global question catalog (same shape as user_questions)
- **Read:** useCatalogGlobal load (select *), realtime subscription
- **Write:** useCatalogGlobal addQuestions (upsert)
- **Update:** useCatalogGlobal updateQuestion; AccountPage syncFromBackup
- **Delete:** useCatalogGlobal deleteQuestion, bulkDeleteQuestions; AccountPage syncFromBackup
- **Filters:** id for update/delete; AdminPage/search filter in memory
- **Order:** createdat desc
- **Pagination:** None; full table
- **Client filter:** Heavy (Fuse.js, filters)
- **Overfetch:** Full table each load

### backups
- **Stores:** Latest snapshot per (user_id, data_type); snapshot is JSONB
- **Read:** AccountPage loadBackups, BackupPage count/display
- **Write:** AccountPage loadBackups (force) upsert; BackupPage restoreSingleBackup insert
- **Update:** Via upsert on conflict
- **Delete:** BackupPage restoreSingleBackup (delete all for system restore)
- **Filters:** user_id, data_type
- **Pagination:** None
- **Duplication:** Full copies of user_data, user_questions, catalog

### backup_history
- **Stores:** Full snapshots with source_table, backup_time, row_count, checksum, data (JSONB)
- **Read:** BackupPage list, download; edge function (indirect)
- **Write:** RPC snapshot_entire_backups_table_simple; BackupPage insert (upload/restore flow)
- **Delete:** RPC delete_backup_from_history, prune_backup_history
- **Filters:** source_table, backup_time, id
- **Order:** backup_time desc
- **Limit:** 500 in UI
- **Storage:** Large; full backups stored repeatedly

### newsletter_subscribers
- **Stores:** id, email, created_at
- **Read:** None from app (admin via service_role)
- **Write:** Footer insert
- **Update/Delete:** None from app

### admins
- **Stores:** user_id
- **Read:** useIsAdmin (select by user_id)
- **Write:** Via add_admin_by_email RPC (not called from mapped UI)
- **Filters:** user_id = auth.uid()

### user_stats
- **Schema:** Exists in DB (points, rank, questions_added, etc.)
- **App:** userPoints.js computes stats from user_data; does not read or write user_stats

---

## SECTION 6: Function and RPC Usage Map

| RPC                           | Definition                      | Caller                | Args                                                | Returns    | Frequency |
|-------------------------------|----------------------------------|------------------------|-----------------------------------------------------|------------|-----------|
| get_user_data                 | public                           | useUserData, useUserQuestions | p_user_id, p_data_type                            | jsonb      | Per data type load |
| upsert_user_data              | public                           | useUserData, useUserQuestions | p_user_id, p_data_type, p_data                    | row        | On every save |
| delete_user_data              | public                           | useUserData, useUserQuestions | p_user_id, p_data_type                            | boolean    | On delete |
| rotate_backups_batch          | Not in cloud snapshot            | BackupPage            | p_batch_size, p_offset                             | ?          | Manual |
| restore_from_backup_history   | public                           | BackupPage, AccountPage | p_backup_id, p_user_id, p_data_type, p_target_table, p_truncate | boolean | Restore action |
| prune_backup_history          | public                           | BackupPage, edge fn   | p_keep_hourly, p_keep_daily_days                   | integer    | Manual + cron |
| rebuild_backups_simple        | public                           | BackupPage            | none                                               | text       | Manual |
| snapshot_entire_backups_table_simple | public                    | BackupPage, edge fn   | none                                               | uuid       | Manual + cron |
| snapshot_entire_backups_table | infra init (may differ)          | BackupPage            | none                                               | ?          | "Create First Backup" |
| restore_entire_backups_table  | public                           | BackupPage            | p_history_id, p_truncate                           | boolean    | Restore system |
| delete_backup_from_history    | public                           | BackupPage            | p_backup_id                                        | boolean    | Delete backup |
| bump_backups_timestamp        | May not exist in cloud           | Edge function         | none                                               | ?          | Hourly |

---

## SECTION 7: Auth and Security Interaction Map

### Sign up
- supabase.auth.signUp with emailRedirectTo
- No profile table; display name in user_metadata
- Pending name stored in localStorage, patched after confirmation

### Sessions
- PKCE flow; detectSessionInUrl
- persistSession true; storageKey 'satlog-auth'
- getSession on init and after OAuth callback
- exchangeCodeForSession for OAuth/code flow

### Current user
- AuthContext holds user/session from onAuthStateChange
- useAuth() provides user to all consumers
- userId from user?.id for all user-scoped queries

### Auth state listener
- supabase.auth.onAuthStateChange in AuthContext
- Handles SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, USER_UPDATED, INITIAL_SESSION

### User ID attachment
- All inserts/upserts pass user_id from auth
- RLS enforces user_id = auth.uid()

### Permission assumptions
- Catalog: any authenticated user can full CRUD
- Backups: user sees own; admin sees backup_history
- userPoints.getLeaderboard uses auth.admin.listUsers—requires service role; will fail with anon

### Row-level security
- user_data, user_questions, user_stats: own rows only
- catalog_questions: all authenticated
- backup_history: admin only
- backups: own rows + admin all

### Risky patterns
- catalog_questions: broad RLS allows any user to modify shared catalog
- user_questions: no FK to auth.users; relies on RLS
- Admin check via admins table; no server-side role validation beyond RLS

### Client type
- All frontend uses anon client
- Edge function uses service role

### Secrets
- VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY in env; no service role in frontend

---

## SECTION 8: Storage and Bucket Usage

### Storage buckets
- **None.** No Supabase Storage usage in the app.

### Upload flows
- None.

### Download flows
- None.

### Signed URLs / public URLs
- None.

### Base64 usage
- passageimage, explanationimage in questions can be base64 data URIs
- Stored in JSONB in user_questions, catalog_questions, user_data
- QuizManager strips large base64 blobs (>200KB) before saving; keeps URLs and small SVGs

### Blobs in tables
- passageimage, explanationimage as text in question rows
- Full question objects with images in user_data, backups, backup_history

### Repeated uploads
- N/A (no uploads)

### Duplicate file storage
- Same image can exist in user_questions, catalog_questions, user_data, backups, backup_history
- No deduplication

### Large JSON storage
- user_data.data: can be very large (questions, quiz history)
- backups.snapshot: full copy per type
- backup_history.data: full snapshots; accumulates
- Quiz objects embed full question payloads

### Exports
- PDF/CSV built client-side; no storage

### Images in content
- passageText, questionText, explanation can contain HTML with embedded images
- Rich text and passage images stored as text in columns

### Cleanup
- backup_history pruned by prune_backup_history (hourly in edge fn)
- No cleanup of orphaned images or old backups beyond that

---

## SECTION 9: Query Behavior and Efficiency Map

### useUserData loadData
- **Query:** rpc get_user_data(p_user_id, p_data_type)
- **Table:** user_data
- **Columns:** data (full JSONB)
- **Filter:** In RPC (user_id, data_type)
- **Sort:** N/A
- **Pagination:** None
- **Repeated:** Per data type, per mount; MIN_REQUEST_INTERVAL 1s throttle
- **Overfetch:** Entire blob
- **Scale:** Grows with blob size; 5K item limit in upsertData

### useUserQuestions loadData
- **Query:** from('user_questions').select('*').eq('user_id', userId).order('createdat', { ascending: false })
- **Table:** user_questions
- **Columns:** All
- **Filter:** SQL (user_id)
- **Sort:** SQL (createdat desc)
- **Pagination:** None
- **Repeated:** On mount, after mutations
- **Overfetch:** All columns including passageimage, explanationimage
- **Scale:** Linear with question count

### useCatalogGlobal load
- **Query:** from('catalog_questions').select('*').order('createdat', { ascending: false })
- **Table:** catalog_questions
- **Columns:** All
- **Filter:** None
- **Sort:** SQL
- **Pagination:** None
- **Repeated:** On mount; then realtime
- **Overfetch:** Full table
- **Scale:** Full table scan; problematic as catalog grows

### AccountPage loadBackups
- **Query:** from('backups').select(...).eq('user_id').eq('data_type') per type
- **Table:** backups
- **Filter:** SQL
- **Repeated:** On tab open (from cache) or force refresh
- **N+1:** Loops over backup types; one query per type
- **On force:** Also fetches user_questions, user_data, catalog_questions to build backups

### BackupPage load
- **Query:** from('backup_history').select(...).order('backup_time', { ascending: false }).limit(500)
- **Filter:** None
- **Pagination:** Limit 500
- **Repeated:** After operations

### userPoints.getUserStats
- **Query:** from('user_data').select('data_type, data, created_at, updated_at').eq('user_id', userId)
- **Table:** user_data
- **Columns:** data_type, data, created_at, updated_at
- **Filter:** SQL
- **Client:** Filters and aggregates in JS for questions, quizzes, logins, streak

### userPoints.getLeaderboard
- **Query:** supabase.auth.admin.listUsers() then getUserStats per user (up to 50)
- **Issue:** admin.listUsers requires service role; anon will fail
- **N+1:** 50+ getUserStats calls (each fetches all user_data for that user)

### Realtime
- **Channel:** postgres_changes on catalog_questions
- **Filter:** event '*'
- **Unbounded:** Receives all changes; no filter by user or subset

---

## SECTION 10: State and Caching Behavior

### React state
- useUserData, useUserQuestions, useCatalogGlobal hold data in useState
- AccountPage backups in useState; BackupPage list in useState

### Context
- AuthContext: user, session, loading
- DarkModeContext, SoundSettingsContext, UndoContext: no Supabase

### Stores
- None (no Redux/Zustand for DB data)

### Hooks
- useUserData, useUserQuestions, useCatalogGlobal, useQuizManager (uses useAllQuizzes)
- Each manages its own loading/error state

### Duplicate fetches
- useQuestionAnswers, useAllQuizzes, useCalendarEvents, useCatalogQuestions: separate useUserData instances
- Multiple components using same data type cause separate loads
- QuizManager and QuestionSelector both use question/quiz data

### Caching
- No explicit cache layer
- AccountPage backups cached in localStorage (key: backups_${userId})
- useUserData/useUserQuestions: no cross-tab or cross-component cache

### Invalidation
- refreshData/loadData after mutations
- useCatalogGlobal: realtime updates local state
- No shared invalidation strategy

### Stale data
- localStorage backups can be stale vs DB
- Multiple tabs can have different state until refresh

### Client-side derived work
- QuestionSelector: filters, sorts, search (Fuse.js) on full question list
- AnalyticsPage: aggregates from completedQuizzes, questionAnswers
- userPoints: calculates stats from full user_data in JS

---

## SECTION 11: Data Duplication and Storage Bloat Risks

### Duplicate tables
- user_questions vs user_data.sat_master_log_questions: same logical data; useUserQuestions writes to both paths on fallback

### Duplicate writes
- Optimistic updates then server write; rapid actions can cause multiple upserts
- useUserData: isSavingRef allows queued updates; only one in-flight
- useUserQuestions: table + JSONB fallback can write to both

### Same data in multiple places
- Questions: user_questions, user_data, backups (user_questions backup), backup_history
- Quizzes: user_data (sat_master_log_all_quizzes), backups, backup_history
- Catalog: catalog_questions, backups (catalog_questions_table), backup_history

### Raw HTML + plain text
- passageText, questionText, explanation can be HTML
- Some fields may have both formatted and plain copies

### Large arrays/JSON
- user_data.data: arrays of questions, quizzes (each with full question payload)
- backups.snapshot: full copies
- backup_history.data: full snapshots; keeps hourly + daily
- Quiz history embeds full questions with images

### Redundant history
- backup_history stores full snapshots
- No incremental backup; each is full copy

### Redundant exports
- BackupPage download writes full backup to file
- AccountPage backup JSON is full snapshot
- No deduplication of content across exports

### Images
- passageimage, explanationimage in questions
- Same image can appear in catalog, user_questions, user_data, backups, backup_history
- base64 in rows multiplies storage

### localStorage
- backups_${userId} caches full backup JSON
- satlog:pendingDisplayName
- Duplicates DB for backup display

### Derived data stored
- backups is derived from user_data, user_questions, catalog
- backup_history is derived from backups
- Could be computed on demand in some cases

### Old records
- backup_history pruned by prune_backup_history (keep hourly 168, daily 7)
- user_data, user_questions: no automatic pruning

### Soft deletes
- catalog_questions.hidden; no soft delete elsewhere
- No cleanup of hidden rows

### Test data
- No separation; all in same tables

### Unused columns
- user_stats exists but is not written by app (stats computed on the fly)

---

## SECTION 12: Potential Bug and Architecture Risk Inventory

### Inefficient selects
- catalog_questions: select * with no limit; full table
- user_questions: select * with no limit
- user_data: full JSONB per type
- AccountPage: N queries (one per backup type)

### Missing indexes
- user_questions: createdat, section, domain used for filtering; idx on (user_id, createdat) exists
- catalog_questions: only PK; search/filter in memory

### Client-side filtering
- QuestionSelector: filters and search in JS on full list
- Analytics: aggregated in JS
- userPoints: stats from full user_data in JS

### Auth assumptions
- getLeaderboard uses admin.listUsers with anon key—will fail
- Admin check via admins table; no server-side enforcement

### Race conditions
- Optimistic updates; possible overwrite if two tabs save
- useUserData isSavingRef reduces but does not eliminate races

### Double writes
- useUserQuestions: table + JSONB fallback can write to both
- Backup force refresh: reads then upserts; another tab could overwrite

### Missing cleanup
- backup_history pruned; backups table not pruned
- user_data blobs never trimmed
- No cleanup of orphaned or outdated backups

### Large payloads
- Quiz completion sends full array with all questions (sanitized but still large)
- Backup restore inserts one row at a time for system snapshot (timeout mitigation)
- user_data upserts can hit 5K item limit

### Storage leaks
- backup_history can grow before pruning
- backups holds full snapshots per user per type
- Images in JSONB multiply with each copy

### No pagination
- catalog_questions, user_questions, user_data: all fetched at once
- backup_history: limit 500 only

### Full-table fetches
- catalog_questions: entire table
- user_questions: all for user

### Realtime
- Unbounded subscription on catalog_questions; no filter

### Error handling
- Some RPCs (rotate_backups_batch, bump_backups_timestamp) may not exist in cloud
- Fallbacks in useUserData, useUserQuestions; errors can leave UI inconsistent

### Retry loops
- useUserData: exponential backoff (3 retries); circuit breaker after 5 failures

### Bad sorting
- Client-side sort in useCatalogGlobal after realtime (by lastUpdated)
- Most sorts done in SQL where applicable

### Wasteful transforms
- toDb/fromDb in useCatalogGlobal on every row
- Question mapping in useUserQuestions

### Query order
- loadBackups loops types; sequential; could be parallelized

### Data integrity
- user_questions has no FK to auth.users
- backup_history.user_id nullable
- Duplicate policies on user_data

### Naming/schema drift
- data_type strings (sat_master_log_*) vs DATA_TYPES constants
- Column naming: camelCase in app vs snake_case in DB

### Dead code/tables
- user_stats: present but not used
- rotate_backups_batch, snapshot_entire_backups_table, bump_backups_timestamp: may not exist in cloud
- table_backups: referenced by functions but missing from cloud snapshot

### Messy patterns
- useUserQuestions: complex table vs JSONB fallback
- useUserData: tries direct upsert then RPC fallback
- AccountPage loadBackups: mixed cache, DB, force logic

---

## SECTION 13: Raw Technical Inventory

### A. Files that touch Supabase
- src/lib/supabaseClient.ts
- src/contexts/AuthContext.tsx
- src/App.jsx
- src/hooks/useUserData.ts
- src/hooks/useUserQuestions.ts
- src/hooks/useCatalogGlobal.ts
- src/components/AccountPage.jsx
- src/components/BackupPage.jsx
- src/components/Footer.jsx
- src/components/AdminPage.jsx (via hooks)
- src/components/QuestionSelector.jsx (via hooks)
- src/components/QuizManager.jsx (via hooks)
- src/lib/userPoints.js
- supabase/functions/hourly-backup/index.ts

### B. Tables and who uses them
- user_data: useUserData, useUserQuestions, AccountPage, userPoints
- user_questions: useUserQuestions, AccountPage
- catalog_questions: useCatalogGlobal, AccountPage
- backups: AccountPage, BackupPage
- backup_history: BackupPage, edge function
- newsletter_subscribers: Footer
- admins: useCatalogGlobal (useIsAdmin)

### C. Storage buckets
- None

### D. Auth-related functions and listeners
- signUp, signIn, signInWithGoogle, signOut, resetPassword (AuthContext)
- onAuthStateChange (AuthContext)
- getSession, exchangeCodeForSession (App.jsx AuthCallback)
- updateUser (AuthContext, display name patch)
- getUser (AuthContext, userPoints)
- admin.listUsers (userPoints—fails with anon)

### E. RPCs used by code
- get_user_data
- upsert_user_data
- delete_user_data
- rotate_backups_batch (may not exist)
- restore_from_backup_history
- prune_backup_history
- rebuild_backups_simple
- snapshot_entire_backups_table_simple
- snapshot_entire_backups_table (may differ from _simple)
- restore_entire_backups_table
- delete_backup_from_history
- bump_backups_timestamp (edge only; may not exist)

### F. Major request flows
- Sign up → email confirm → callback → session
- Sign in → session
- Load questions (table or JSONB)
- Load catalog (full + realtime)
- Save quiz → upsert all quizzes
- Load backups → read backups or build from sources
- Create backup → snapshot RPC
- Restore → delete + insert or RPC
- Newsletter signup → insert

### G. Suspected high-cost / high-storage operations
- Full catalog_questions select (no limit)
- Full user_questions select per user
- user_data JSONB blobs (questions, all quizzes)
- backups upsert with full snapshot
- backup_history inserts (full snapshots)
- Quiz finish with full question payload
- getUserStats fetches all user_data
- getLeaderboard: N × getUserStats (and broken)

### H. Client-side filter/sort of large Supabase datasets
- QuestionSelector: filters, Fuse.js search on questions
- useCatalogGlobal: sort by lastUpdated after realtime
- userPoints: aggregate stats from user_data
- AnalyticsPage: aggregate from quiz/answer data

---

## Most Likely Root Causes of Inefficiency and Storage Waste

1. **Full-table catalog_questions fetch** — No limit; full select; heavy client filtering. High cost as catalog grows.

2. **Duplicate storage of questions** — user_questions and user_data.sat_master_log_questions; backups and backup_history hold full copies. Same data stored many times.

3. **Large JSONB in user_data** — Quiz history and question arrays with full question objects (including images) in single rows. No pagination or chunking.

4. **Backup system bloat** — backups + backup_history both store full snapshots; backup_history accumulates until prune; backups updated frequently.

5. **Images in JSONB** — passageimage, explanationimage as base64 or long URLs in rows; repeated across user_questions, user_data, backups, backup_history.

6. **No pagination anywhere** — user_questions, catalog_questions, user_data, backups all fetched fully.

7. **getLeaderboard broken and expensive** — Uses admin API (fails with anon); if fixed, would do 50+ full user_data fetches.

8. **AccountPage loadBackups N+1** — One query per backup type; sequential loop.

9. **user_stats table unused** — Stats computed on the fly from user_data; extra read load and no persistence.

10. **Multiple sources of truth** — Table vs JSONB for questions; backups vs source tables; localStorage cache. Increases sync bugs and redundant writes.

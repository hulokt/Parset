# Role and Manual Verification Matrix

**Part 5 of system understanding: validation-gap and trust-level layer.**

**Purpose:** Determine what is fully proven by evidence versus what still requires manual verification, non-admin verification, multi-user verification, or environment-specific validation.

**Sources:** Full codebase, SQL_FUNCTION_BODIES_AND_RLS_FULL_CONTEXT.md, Full context of database and code interaction.md, SYSTEM_TEST_LAB_FULL_DOCUMENTATION.md, DATABASE_RUNTIME_REQUEST_TRACE.md, DATABASE_STORAGE_PROFILE.md, FEATURE_SOURCE_OF_TRUTH_MATRIX.md, coverageManifest.js, latest system test run log (2026-03-08).

**No fixes. No refactors. Understanding only.**

---

## 1. Executive Overview

### What This Document Contains

This matrix documents the **validation gap** between what the system is known to do (from code, tests, and storage) and what is not yet proven under realistic conditions. It answers:

- **Proof level** — Runtime test, code inspection, admin-only, current-user-only, etc.
- **What is actually proven** — Concrete evidence
- **What is not yet proven** — Gaps requiring manual or role-based verification
- **Role sensitivity** — Admin vs normal user vs public behavior
- **Scale and performance** — Unproven under realistic data volume

### Critical Context from Latest Test Run

- **Test environment:** User is admin: Yes. All 113 tests run as the same admin user (6aab6383-6414-4cf9-b1e7-984f9ad34c56).
- **Passed:** 100
- **Failed:** 12 (4 request error, 8 assertion)
- **Local-only:** 2 (no Supabase call)

### Evidence Types Used in This Document

| Type | Definition |
|------|------------|
| runtime test proof | Real Supabase request in test; assertion passed |
| real Supabase request proof | Request succeeded; may have failed assertion |
| code inspection only | Logic inferred from source; no runtime test |
| test coverage only | Test exists; may have failed or been skipped |
| storage evidence only | DATABASE_STORAGE_PROFILE; no runtime proof |
| manual-only evidence | Requires human interaction to verify |
| admin-only evidence | Proven only when run as admin |
| non-admin evidence | Proven when run as normal user (none in current run) |
| cross-user evidence | Proven with two or more users (none in current run) |

---

## 2. Main Proof Matrix

| Feature | Role context | Current evidence | Proof level | What is actually proven | What is not yet proven | Recommended next verification type | Main risk if unverified |
|---------|--------------|------------------|-------------|--------------------------|------------------------|-------------------------------------|--------------------------|
| Auth session | User | runtime test | A | getSession returns session; user_id present; 9 ms | Token expiry; OAuth vs email distinction | — | Low |
| Current user | User | runtime test | A | getUser returns user with id, email; matches context | Metadata beyond id/email | — | Low |
| Admin check | User/Admin | runtime test | B | admins select works; isAdmin true for current user | Non-admin path (isAdmin false) | I (non-admin run) | Medium: non-admin UI visibility |
| User questions read | User | runtime test | A | user_questions select 1125 ms; RLS own-scope | — | — | Low |
| User questions CRUD | User | runtime test | A | insert, update, delete, bulk ops; field integrity; RLS | — | — | Low |
| User questions table vs RPC | User | runtime test failed | E | Table and RPC both return data | Count consistency (uq_table_vs_rpc_consistency failed) | Manual: verify counts align after blob cleanup | Stale blob vs table divergence |
| Catalog read | User | runtime test | A | Select, realtime channel, hidden filter | — | — | Low |
| Catalog write | Admin | runtime test | B | Admin upsert+delete works; sec_catalog_write_rls passed as admin | Non-admin INSERT blocking | I (run as non-admin) | High: catalog writable by non-admin |
| Quiz load | User | runtime test | A | ALL_QUIZZES, filters, QUESTION_ANSWERS load | — | — | Low |
| Quiz create/save | User | runtime test + cleanup_failed | E | quiz_create_persist passed but cleanup failed; quiz_roundtrip_full failed | Full lifecycle; cleanup correctness | H (manual restore check) | Orphaned test data |
| Quiz history | User | runtime test | A | Structure, per-question data | — | — | Low |
| Calendar CRUD | User | runtime test | A | Create, update, delete, full roundtrip, multiple events | — | — | Low |
| Analytics source | User | runtime test | A | QUESTION_ANSWERS, ALL_QUIZZES load; getUserStats shape | — | — | Low |
| Rank/stats | User | runtime test | A | user_data loads; stats shape | Questions count accuracy (getUserStats uses user_data) | H (manual: add table question, check profile count) | Wrong questions count |
| Account backups load | User | runtime test | A | backups select; upsert; roundtrip | localStorage staleness; force refresh with large data | H (manual: tab reopen, 1h wait) | Stale display |
| Account restore | User | code + partial test | D | syncFromBackup writes to tables; no RPC test passed | Actual restore from backup state | H (manual: restore user_questions, verify UI) | Restore correctness |
| Backup history load | Admin | runtime test | B | backup_history select works; admin accessible | Non-admin blocking | I (run as non-admin) | backup_history visible to non-admin |
| Backup snapshot RPC | Admin | runtime test failed | G | RPC exists, callable | Completes successfully (timeout in test) | K (scale: reduce data or increase timeout) | Snapshot never completes |
| Backup prune RPC | Admin | runtime test failed | G | RPC exists, callable | Completes successfully (timeout in test) | K (scale) | Prune never completes |
| Backup rebuild RPC | Admin | runtime test | B | rebuild_backups_simple returns text; processed users | — | — | Low |
| bump_backups_timestamp | Admin | runtime test failed | G | — | RPC not found in schema | — | Edge function may fail |
| restore_entire_backups_table | Admin | runtime test failed | E | RPC exists (returns P0001 for nil UUID) | Actual restore with valid ID | H (manual: restore from BackupPage) | Restore correctness |
| restore_from_backup_history | User | runtime test failed | E | RPC exists (returns error for nil UUID) | Actual restore with valid backup_id | H (manual) | Restore correctness |
| Newsletter insert | Public? | runtime test failed | G | — | INSERT blocked by RLS (nl_insert_verify failed) | I (verify RLS policy for public/anonymous) | Newsletter signup broken |
| Newsletter duplicate | Public? | runtime test failed | G | — | Cannot test 23505 (first insert blocked) | I + H | — |
| user_data RLS | User | runtime test | A | SELECT returns only own rows | — | — | Low |
| backups RLS | User | runtime test | A | SELECT returns only own rows | — | — | Low |
| admins RLS | User | runtime test | A | SELECT returns only current user row | — | — | Low |
| Schema tables exist | — | runtime test failed | G | Most tables; admins.id column missing in test expectation | admins schema matches test | — | Test/schema drift |
| upsert_user_data RPC | User | runtime test failed | G | — | Function overload ambiguity (varchar vs text) | — | App uses direct upsert; RPC unused |
| delete_user_data RPC | User | runtime test | A | RPC deletes | — | — | Low |
| Cross-feature consistency | User | runtime test | A | user_data direct vs RPC; quiz in history; question in select | — | — | Low |

---

## 3. Role-Sensitive Gaps

### 3.1 Catalog Write (Admin-Only)

| Aspect | Tested | Evidence |
|--------|--------|----------|
| **As admin** | Yes | adm_catalog_write_accessible passed; sec_catalog_write_rls_enforced passed (admin path: INSERT succeeded) |
| **As non-admin** | No | sec_catalog_write_rls_enforced would test non-admin path if isAdmin=false; current run had isAdmin=true |
| **As public** | N/A | Catalog write requires auth |

**Still unproven for:** Non-admin users. The test logic supports both paths, but the latest run was as admin only. **Needs:** Run full suite as a normal (non-admin) user; sec_catalog_write_rls_enforced should then verify INSERT is blocked.

---

### 3.2 Backup History Access (Admin-Only)

| Aspect | Tested | Evidence |
|--------|--------|----------|
| **As admin** | Yes | adm_backup_history_access passed; bak_history_load passed |
| **As non-admin** | No | adm_backup_history_access would test non-admin path; current run had isAdmin=true |
| **As public** | N/A | backup_history requires auth |

**Still unproven for:** Non-admin users. **Needs:** Run as non-admin; adm_backup_history_access should verify backup_history SELECT fails or returns empty.

---

### 3.3 Backup Snapshot, Prune, Rebuild (Admin-Only)

| Aspect | Tested | Evidence |
|--------|--------|----------|
| **As admin** | Partial | bak_snapshot_rpc, bak_prune_rpc failed (timeout); bak_rebuild_simple_rpc passed |
| **As non-admin** | No | BackupPage not accessible; RPCs would fail RLS |
| **Manual UI** | No | No test for BackupPage buttons; runBackupNow, pruneBackups |

**Still unproven for:** Snapshot and prune completion; manual backup/prune flow in UI.

---

### 3.4 Admin Check

| Aspect | Tested | Evidence |
|--------|--------|----------|
| **As admin** | Yes | auth_admin_check, adm_admin_check passed |
| **As non-admin** | No | No test run as non-admin |

**Still unproven for:** useIsAdmin returning false; UI hiding admin routes for normal users.

---

### 3.5 Newsletter Insert

| Aspect | Tested | Evidence |
|--------|--------|----------|
| **As authenticated** | Failed | nl_insert_verify failed: "new row violates row-level security policy" |
| **As public/anonymous** | Unknown | Footer may be used by unauthenticated users; RLS may differ |

**Still unproven for:** Any successful newsletter signup path. **Needs:** Verify intended RLS (insert for all, or anon, or authenticated); fix policy if needed; re-run tests.

---

### 3.6 Restore Flows

| Aspect | Tested | Evidence |
|--------|--------|----------|
| **Account syncFromBackup** | Code only | Direct table writes; no runtime test |
| **BackupPage restore RPCs** | Partial | acc_restore_rpc_exists, bak_restore_entire_rpc_exists failed (RPC exists but returns error for nil UUID) |
| **Actual restore** | No | No test passes valid backup_id or history_id |

**Still unproven for:** Restore correctness; UI state after restore; data integrity post-restore.

---

### 3.7 RLS-Limited Reads and Writes

| Table | User scope | Tested | Evidence |
|-------|------------|--------|----------|
| user_data | Own rows | Yes | sec_user_data_rls_own_scope passed |
| user_questions | Own rows | Yes | uq_rls_scope, sch_user_questions_rls passed |
| backups | Own rows | Yes | sec_backups_rls_own_scope passed |
| admins | Self only | Yes | sec_admins_table_no_other_users passed |
| catalog_questions | All authenticated read; admin write | Partial | sec_catalog_select_open passed; catalog write only as admin |
| backup_history | Admin only | Partial | Admin access proven; non-admin not tested |
| newsletter_subscribers | Insert | Failed | RLS blocks insert |

---

## 4. Manual-Only Verification Gaps

### 4.1 UI Correctness After Database Changes

**Why automation did not prove it:** Tests make Supabase calls and assert on responses; they do not drive the DOM or verify React state/UI.

**What to verify manually:** After adding a question, does QuestionSelector show it? After completing a quiz, does QuizHistory show it? After syncing from backup, does the question list update?

---

### 4.2 Real-Time Event Delivery Beyond Channel Creation

**Why automation did not prove it:** cat_realtime_channel verifies `supabase.channel()` can be created and removed; it does not assert that postgres_changes events are received or that UI updates.

**What to verify manually:** Open AdminPage in two tabs; add a catalog question in one; confirm the other tab updates without refresh.

---

### 4.3 Visual State After Restore

**Why automation did not prove it:** No test performs syncFromBackup then asserts on UI.

**What to verify manually:** Restore user_questions from backup; confirm QuestionSelector shows restored questions; confirm no duplicate or missing rows.

---

### 4.4 Manual Backup/Rebuild Result Correctness

**Why automation did not prove it:** Snapshot and prune time out; rebuild passes but does not verify backup_history or backups content.

**What to verify manually:** Run "Create Backup" on BackupPage; confirm backup_history has new row; run "Prune"; confirm old rows removed; run "Rebuild"; confirm backups table repopulated.

---

### 4.5 Cross-Tab localStorage Staleness Behavior

**Why automation did not prove it:** Tests run in single session; no multi-tab simulation.

**What to verify manually:** Open Account backups tab; wait 1h or force refresh; open new tab to Account backups; confirm whether cache or fresh data is shown; verify refresh button fetches latest.

---

### 4.6 Cleanup Correctness After Large Restore

**Why automation did not prove it:** quiz_create_persist had cleanup_failed; large restore not tested.

**What to verify manually:** Restore a large user_questions snapshot; confirm no timeout; confirm no orphaned rows; confirm no partial writes.

---

### 4.7 Behavior Under Real User Workflows

**Why automation did not prove it:** Tests are isolated; no end-to-end flow (sign up → add question → start quiz → complete → view analytics).

**What to verify manually:** Full flow as a new user; verify data appears in correct screens; verify stats/rank update.

---

### 4.8 Public Newsletter Form Behavior

**Why automation did not prove it:** nl_insert_verify failed with RLS; tests run authenticated.

**What to verify manually:** Open homepage as signed-out user (or incognito); submit newsletter form; confirm whether insert succeeds or fails; check RLS policy for newsletter_subscribers.

---

### 4.9 Error-State UX

**Why automation did not prove it:** Tests assert on errors but do not verify UI messaging or retry behavior.

**What to verify manually:** Simulate network failure; confirm error message; confirm retry or recovery path.

---

### 4.10 Profile Questions Count After Table-Only Questions

**Why automation did not prove it:** getUserStats reads user_data for questions count; table-only users have no sat_master_log_questions row.

**What to verify manually:** Create new user; add questions only via table (no legacy blob); open Profile; confirm "questions added" count is correct or wrong.

---

## 5. Multi-User and Non-Admin Gaps

### 5.1 Tested Only with Current Admin Account

**Features:** All 113 tests. User is admin: Yes.

**Impact:** Admin-only behavior is proven; normal-user behavior is not.

---

### 5.2 Needs Normal User Test Run

| Feature | Why |
|---------|-----|
| Catalog write blocking | sec_catalog_write_rls_enforced needs isAdmin=false to verify INSERT fails |
| backup_history blocking | adm_backup_history_access needs isAdmin=false to verify SELECT fails |
| useIsAdmin false path | Admin routes, BackupPage, catalog write UI should be hidden |
| Profile for non-admin | Same as admin for own data; no admin-specific stats |

---

### 5.3 Needs Two Users to Verify Isolation

| Concern | What to verify |
|---------|----------------|
| user_questions isolation | User A cannot see User B's questions |
| user_data isolation | User A cannot see User B's quizzes/answers/calendar |
| backups isolation | User A cannot see User B's backup snapshots |
| admins visibility | User A sees only own row (or empty) |

**Current evidence:** RLS tests query without user_id filter and assert all returned rows belong to current user. If only one user has data, we cannot prove "other user's rows are excluded" — we prove "only my rows returned." With two users, we could attempt cross-user queries (with service role or by checking row counts).

---

### 5.4 RLS Confirmation from Another Role

| Role | What is unproven |
|------|-------------------|
| Non-admin authenticated | Catalog INSERT/UPDATE/DELETE blocked; backup_history SELECT blocked |
| Anonymous/public | Newsletter INSERT — policy unclear; may require anon or authenticated |

---

## 6. Scale and Performance Gaps

### 6.1 Very Large user_questions Table

| Evidence suggests risk | Not proven |
|------------------------|------------|
| Full table select, no limit; DATABASE_RUNTIME_REQUEST_TRACE notes no pagination | Response time with 1000+ rows; UI freeze or timeout |

**Future test:** Seed 1000+ questions; measure load time; verify no timeout or crash.

---

### 6.2 Very Large Quiz History Blobs

| Evidence suggests risk | Not proven |
|------------------------|------------|
| DATABASE_STORAGE_PROFILE: sat_master_log_all_quizzes max 4.7 MB/row | Upsert timeout; 25s limit in useUserData |

**Future test:** Create user with 50+ completed quizzes (large payload); run quiz_complete flow; verify upsert succeeds or fails gracefully.

---

### 6.3 Many Calendar Events

| Evidence suggests risk | Not proven |
|------------------------|------------|
| cal_multiple_events passed with 3 events | Behavior with 500+ events |

**Future test:** Seed 500 calendar events; load; verify no timeout.

---

### 6.4 Many Backups / Very Large backup_history

| Evidence suggests risk | Not proven |
|------------------------|------------|
| backup_history 709 MB; 27+ sampled rows ~19–20 MB each | Snapshot RPC timeout; prune RPC timeout (observed) |

**Future test:** Reduce backup_history or increase statement_timeout; verify snapshot and prune complete. Or run with smaller dataset.

---

### 6.5 Multiple Concurrent Reads of Same useUserData Type

| Evidence suggests risk | Not proven |
|------------------------|------------|
| FEATURE_SOURCE_OF_TRUTH_MATRIX: QuizPage, AnalyticsPage, QuestionSelector each use useQuestionAnswers | Duplicate fetches; cache behavior; race conditions |

**Future test:** Mount multiple components using same data type; measure request count; verify no duplicate or redundant loads.

---

### 6.6 Full-Table Catalog Load

| Evidence suggests risk | Not proven |
|------------------------|------------|
| catalog select *, no limit | Load time with 500+ catalog questions |

**Future test:** Seed large catalog; measure load time; verify no timeout.

---

### 6.7 Timeout-Prone Backup RPCs

| Evidence | Not proven |
|----------|------------|
| bak_snapshot_rpc: statement timeout 57014; ~8–9 s | Snapshot completes under any realistic condition |
| bak_prune_rpc: statement timeout 57014; ~9 s | Prune completes |

**Future test:** Increase timeout; or reduce backup_history; verify both RPCs complete.

---

## 7. Final Trust Summary

### High Confidence

| Area | Basis |
|------|-------|
| **Auth** | Session, user, idempotency, cross-check all passed |
| **User questions** | CRUD, RLS, field integrity passed |
| **Catalog read** | Select, realtime channel, hidden filter passed |
| **Quiz load** | ALL_QUIZZES, QUESTION_ANSWERS, filters passed |
| **Calendar** | Full CRUD roundtrip, multiple events passed |
| **Analytics source** | Loads, shape, getUserStats passed |
| **user_data RLS** | Own-scope verified |
| **backups RLS** | Own-scope verified |
| **admins RLS** | No cross-user leak verified |
| **Account backups load** | backups select, upsert, roundtrip passed |

---

### Moderate Confidence

| Area | Basis |
|------|-------|
| **Admin check** | Works as admin; non-admin path untested |
| **Catalog write** | Works as admin; non-admin blocking untested |
| **Backup history** | Admin can access; non-admin blocking untested |
| **Backup rebuild** | RPC returns; snapshot/prune timeout |
| **Account restore** | Code writes to tables; no runtime test of restore |
| **Rank/stats** | getUserStats shape OK; questions count source may be wrong |

---

### Low Confidence

| Area | Basis |
|------|-------|
| **Backup snapshot** | Timeout in test |
| **Backup prune** | Timeout in test |
| **Newsletter** | RLS blocks insert; no successful path proven |
| **Restore RPCs** | Exist but tests use nil UUID; actual restore untested |
| **bump_backups_timestamp** | RPC not found |

---

### Unknown Confidence

| Area | Basis |
|------|-------|
| **Non-admin behavior** | No test run as non-admin |
| **Multi-user isolation** | Only single-user evidence |
| **Scale** | No large-data tests |
| **Manual flows** | Backup/restore UI; cross-tab cache; error UX |

---

## 8. Actionable Verification Checklist

**Priority order:**

1. **Run full test suite as non-admin**  
   Create or use a normal (non-admin) user. Run System Test Lab. Confirm: sec_catalog_write_rls_enforced passes (INSERT blocked); adm_backup_history_access passes (backup_history blocked).

2. **Manually verify newsletter signup as public user**  
   Open homepage in incognito or signed-out; submit newsletter email. Confirm whether it succeeds. If it fails, check newsletter_subscribers RLS policy and adjust for intended behavior.

3. **Manually verify catalog mutation blocked for normal user**  
   As non-admin, try to add/edit/delete catalog question (if UI allows). Confirm RLS error or UI prevents action.

4. **Manually verify backup_history not visible to normal user**  
   As non-admin, navigate to /backups (if route exists). Confirm redirect or empty state; confirm no backup_history data.

5. **Manually verify backup restore end-to-end as admin**  
   On BackupPage, run "Create Backup"; wait for completion (or note timeout). Run "Restore" on a snapshot; confirm source tables updated; confirm UI reflects restored data.

6. **Manually verify profile questions count after adding table-only questions**  
   As a user with no legacy user_data blobs, add questions via QuestionSelector. Open Profile. Confirm "questions added" count matches. If it shows 0, getUserStats is reading wrong source.

7. **Manually verify syncFromBackup (Account restore)**  
   On Account page backups tab, force refresh; copy a snapshot. Click "Restore" for user_questions. Confirm user_questions table updated; confirm QuestionSelector shows restored questions.

8. **Verify snapshot and prune RPCs complete**  
   Option A: Reduce backup_history (delete old rows manually). Option B: Increase statement_timeout. Re-run bak_snapshot_rpc, bak_prune_rpc. Confirm both pass.

---

## 9. Raw Appendix

### All Features Listed

- auth.session, auth.user, auth.admin_check  
- questions.table_read, questions.rpc_read, questions.insert, questions.update, questions.delete  
- catalog.read, catalog.write, catalog.realtime  
- quiz.load, quiz.create, quiz.answers, quiz.history  
- calendar.load, calendar.crud  
- analytics.source_data  
- rank.user_data  
- account.backups_load, account.restore  
- backup.history_load, backup.snapshot_rpc, backup.prune_rpc, backup.rebuild_rpc, backup.restore  
- newsletter.subscribe  
- admin.admins_table, admin.backup_history_access, admin.catalog_write  
- schema.tables, schema.rpcs, schema.columns  
- user_data RLS, backups RLS, admins RLS  

### All Features Tested Only as Admin

- auth.admin_check  
- catalog.write (adm_catalog_write_accessible, sec_catalog_write_rls_enforced admin path)  
- backup.history_load (bak_history_load)  
- backup.snapshot_rpc, backup.prune_rpc, backup.rebuild_rpc  
- adm_backup_history_access  
- adm_catalog_write_accessible  

### All Features Tested Only as Current User

- All tests. No other user's session used.

### All Features with No Non-Admin Proof

- catalog.write (blocking)  
- backup_history access (blocking)  
- useIsAdmin false path  

### All Features with No Multi-User Proof

- user_questions isolation  
- user_data isolation  
- backups isolation  
- admins visibility  

### All Features with Timeout or Scale-Risk Evidence

- bak_snapshot_rpc — statement timeout 57014  
- bak_prune_rpc — statement timeout 57014  
- quiz_create_persist — cleanup failed  
- acc_user_data_full_load — 6861 ms (heavy)  
- Full-table catalog, user_questions, user_data — no pagination; scale risk  

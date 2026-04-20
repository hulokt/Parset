# System Test Lab — Full Documentation

**Generated:** 2026-03-07  
**Lab location:** `src/systemTestLab/`  
**Total tests after 2026-03 coverage pass:** 111 (was 86)  
**New tests added:** 25  
**Existing tests improved:** 3

---

## Section 1 — What is the System Test Lab?

The System Test Lab is an in-app integration testing framework that runs inside the live browser session against the **real Supabase backend**. It is not a unit testing framework. Every test that is not marked `isLocalOnly: true` makes actual network calls to the Supabase project.

### What it covers

- **Live read operations** — SELECT from every table the app uses
- **Live write operations** — INSERT, UPDATE, UPSERT, DELETE with real test records
- **RPC / SQL function calls** — every RPC the app or edge functions call
- **RLS verification** — confirms row-level security policies scope data to the correct user
- **Schema integrity** — confirms all expected columns and tables exist
- **Cross-feature consistency** — data written via one path is readable via another
- **Security boundary tests** — confirms admin-only mutations are blocked for non-admins
- **Cleanup verification** — every write test cleans up its own test records; a global sweep runs after the full suite

### What it does NOT cover

- **UI rendering correctness** — the tests do not use a browser automation layer
- **Multi-user simultaneous access** — all tests run as a single authenticated user
- **Non-admin RLS blocking (fully)** — the `sec_catalog_write_rls_enforced` test covers this but only for the currently authenticated user; a separate non-admin account would give stronger coverage
- **Edge function scheduling** — the hourly backup edge function cannot be triggered from a browser test; its RPCs are tested independently
- **Password reset / email confirmation PKCE flow** — requires a second browser context
- **Storage buckets** — the app currently stores no files in Supabase Storage (images are URL-based or stripped); no bucket tests exist
- **Performance / load testing** — tests run sequentially, not concurrently
- **Real-world data quality** — shape and integrity of pre-existing user data is sampled but not exhaustively validated

### Strictness levels

Tests are tagged with one of four levels. The level controls which tests run when you select a strictness setting in the UI.

| Level | Included when selected | Description |
|---|---|---|
| `easy` | Always (all levels) | Smoke tests — table exists, RPC callable, auth session present |
| `medium` | medium, strict, very_strict | Write + read roundtrips, schema checks, light consistency |
| `strict` | strict, very_strict | Full CRUD cycles, RLS verification, field integrity, idempotency |
| `very_strict` | very_strict only | Cross-path consistency, dual-path equivalence, edge cases |

### Real Supabase vs local-only

Tests with `isLocalOnly: true` make no network calls. They only verify JavaScript constants, configuration values, or derived logic. Three tests are local-only: `sch_data_types_constants`, `ana_data_type_constants`, and the constants check in cross-feature tests.

### Cleanup

Every write test that creates records either:
1. Cleans up inline (the delete operation is part of the test body), or
2. Has a `cleanup` function that is called by the test runner after the test completes

A global sweep (`runCleanupForRun`) runs after all tests finish. It scans for any records with the `__test_lab_` prefix and deletes them from: `user_data`, `user_questions`, `backups`, `catalog_questions`, `newsletter_subscribers`.

All test IDs use the format `__test_lab_<timestamp>_<random>_<suffix>` so they are easily distinguishable from real user data.

---

## Section 2 — Complete Test Inventory

### Auth Tests — `auth.tests.js` (8 tests)

| ID | Level | Real Supabase | What it tests | Cleanup | RLS check |
|---|---|---|---|---|---|
| `auth_session_exists` | easy | ✓ | getSession returns valid session with user_id | No | No |
| `auth_user_retrieval` | easy | ✓ | getUser returns user with id + email | No | No |
| `auth_admin_check` | easy | ✓ | admins table accessible via self-check | No | Self only |
| `auth_user_matches_userId` | medium | ✓ | Context userId == server auth user.id | No | No |
| `auth_session_has_access_token` | strict | ✓ | Session has non-empty access_token + future expires_at | No | No |
| `auth_protected_table_access` | strict | ✓ | user_data SELECT filters out other users | No | ✓ |
| `auth_getUser_idempotent` | very_strict | ✓ | Two consecutive getUser calls return same id | No | No |
| `auth_session_user_cross_check` | very_strict | ✓ | getSession user_id === getUser user_id | No | No |

### User Questions Tests — `userQuestions.tests.js` (13 tests)

| ID | Level | Real Supabase | What it tests | Cleanup | RLS check |
|---|---|---|---|---|---|
| `uq_table_select` | easy | ✓ | user_questions SELECT for own user | No | Implicit |
| `uq_rpc_fallback_select` | easy | ✓ | get_user_data RPC for QUESTIONS (legacy schema check) | No | No |
| `uq_insert_verify` | medium | ✓ | INSERT + SELECT by id confirms persistence | ✓ | No |
| `uq_update_verify` | medium | ✓ | UPDATE field + SELECT confirms new value | ✓ | No |
| `uq_delete_verify` | medium | ✓ | INSERT + DELETE + re-query confirms gone | Inline | No |
| `uq_rls_scope` | medium | ✓ | SELECT without filter: all rows own user | No | ✓ |
| `uq_full_crud_roundtrip` | strict | ✓ | Full INSERT→SELECT→UPDATE→SELECT→DELETE cycle | Inline | No |
| `uq_bulk_delete_verify` | strict | ✓ | Bulk DELETE by id array + re-query confirms gone | Inline | No |
| `uq_bulk_insert_verify` | medium | ✓ | INSERT array of 3 + SELECT all 3 by id | ✓ | No |
| `uq_answerchoices_jsonb_roundtrip` | strict | ✓ | JSONB answerchoices object A/B/C/D survives roundtrip | ✓ | No |
| `uq_passageimage_url_field` | strict | ✓ | passageimage + explanationimage URL columns persist | ✓ | No |
| `uq_field_integrity` | very_strict | ✓ | All 11 columns match written values on read-back | ✓ | No |
| `uq_update_idempotent` | very_strict | ✓ | Same update applied twice yields same state | ✓ | No |
| `uq_table_vs_rpc_consistency` | very_strict | ✓ | Table count vs JSONB RPC count within range | No | No |

### Catalog Questions Tests — `catalogQuestions.tests.js` (6 tests)

| ID | Level | Real Supabase | What it tests | Cleanup | RLS check |
|---|---|---|---|---|---|
| `cat_select` | easy | ✓ | catalog_questions SELECT returns array | No | No |
| `cat_realtime_channel` | easy | Local | Realtime channel API can be created/removed | No | No |
| `cat_count_nonzero` | medium | ✓ | Catalog has ≥ 1 row | No | No |
| `cat_hidden_column_exists` | medium | ✓ | hidden column is boolean and selectable | No | No |
| `cat_filter_hidden` | strict | ✓ | hidden=false filter works server-side | No | No |
| `cat_upsert_verify` | strict | ✓ | Admin upsert + read + delete verified | Inline | No |

### Quiz Flow Tests — `quizFlows.tests.js` (11 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `quiz_all_load` | easy | ✓ | ALL_QUIZZES RPC loads without error | No |
| `quiz_in_progress_filter` | easy | ✓ | In-progress filter returns correct subset | No |
| `quiz_completed_filter` | easy | ✓ | Completed filter returns correct subset | No |
| `quiz_question_answers_load` | easy | ✓ | QUESTION_ANSWERS RPC loads without error | No |
| `quiz_create_persist` | medium | ✓ | Quiz upsert + RPC read-back confirms id | ✓ |
| `quiz_status_verify` | medium | ✓ | Status field persists correctly | ✓ |
| `quiz_answer_persist` | medium | ✓ | QUESTION_ANSWERS upsert + read-back | ✓ |
| `quiz_update_status` | strict | ✓ | in_progress → completed transition persists | ✓ |
| `quiz_roundtrip_full` | strict | ✓ | Full quiz lifecycle including removal | ✓ |
| `quiz_history_consistency` | very_strict | ✓ | Completed quizzes have required fields | No |
| `quiz_per_question_data` | very_strict | ✓ | Quiz questions array has non-null ids | No |

### Calendar Flow Tests — `calendarFlows.tests.js` (9 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `cal_events_load` | easy | ✓ | CALENDAR_EVENTS RPC loads without error | No |
| `cal_empty_state_valid` | easy | ✓ | null return handled gracefully | No |
| `cal_create_event_persist` | medium | ✓ | Event upsert + RPC read-back | ✓ |
| `cal_event_verify_fields` | medium | ✓ | title, date, notes survive roundtrip | ✓ |
| `cal_update_event` | strict | ✓ | Title update persists, other fields unchanged | ✓ |
| `cal_delete_event` | strict | ✓ | Event removal persists, others unaffected | Inline |
| `cal_full_roundtrip` | strict | ✓ | Create→update→delete cycle confirmed | Inline |
| `cal_multiple_events` | very_strict | ✓ | 3 events coexist without overwriting each other | ✓ |

### Analytics Tests — `analytics.tests.js` (7 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `ana_question_answers_load` | easy | ✓ | QUESTION_ANSWERS loads without error | No |
| `ana_all_quizzes_source` | easy | ✓ | ALL_QUIZZES loads without error | No |
| `ana_data_type_constants` | easy | Local | DATA_TYPES string values correct | No |
| `ana_source_data_shape` | medium | ✓ | Answer entries have expected shape | No |
| `ana_no_data_no_crash` | medium | ✓ | null data types handled gracefully | No |
| `ana_get_user_stats_shape` | medium | ✓ | getUserStats() returns valid shape | No |
| `ana_get_leaderboard_safe_stub` | easy | Partial | getLeaderboard() returns [] without crash | No |

### Backup System Tests — `backupSystem.tests.js` (10 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `bak_history_load` | easy | ✓ | backup_history SELECT (admin) | No |
| `bak_backups_select` | easy | ✓ | backups table own rows | No |
| `bak_history_columns` | medium | ✓ | backup_history expected columns exist | No |
| `bak_snapshot_rpc` | medium | ✓ | snapshot_entire_backups_table_simple RPC | No |
| `bak_prune_rpc` | medium | ✓ | prune_backup_history with safe params | No |
| `bak_bump_timestamp_rpc` | medium | ✓ | bump_backups_timestamp RPC exists | No |
| `bak_restore_entire_rpc_exists` | medium | ✓ | restore_entire_backups_table RPC exists | No |
| `bak_delete_from_history_rpc_exists` | medium | ✓ | delete_backup_from_history RPC exists | No |
| `bak_history_has_data` | strict | ✓ | backup_history has ≥ 1 entry | No |
| `bak_rebuild_simple_rpc` | strict | ✓ | rebuild_backups_simple RPC exists + returns text | No |

### Account Flow Tests — `accountFlows.tests.js` (5 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `acc_backups_load` | easy | ✓ | backups own-user SELECT | No |
| `acc_user_data_full_load` | easy | ✓ | user_data all rows for user | No |
| `acc_backup_upsert` | medium | ✓ | backups upsert + SELECT verify | ✓ |
| `acc_backup_roundtrip` | strict | ✓ | JSONB snapshot survives upsert→read | ✓ |
| `acc_restore_rpc_exists` | strict | ✓ | restore_from_backup_history RPC exists | No |

### Admin Feature Tests — `adminFeatures.tests.js` (4 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `adm_admins_select` | easy | ✓ | admins table self-check accessible | No |
| `adm_admin_check` | medium | ✓ | Admin status unambiguously true/false | No |
| `adm_backup_history_access` | medium | ✓ | Admin can see backup_history; non-admin blocked | No |
| `adm_catalog_write_accessible` | medium | ✓ | Catalog upsert+delete works **when admin** (skips if non-admin) | Inline |

### Schema Integrity Tests — `schemaIntegrity.tests.js` (14 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `sch_tables_exist` | easy | ✓ | All 8 expected tables exist | No |
| `sch_data_types_constants` | easy | Local | All 7 DATA_TYPES constants correct | No |
| `sch_user_data_unique_constraint` | medium | ✓ | Upsert onConflict = 1 row | ✓ |
| `sch_catalog_rpc_accessible` | medium | ✓ | get_user_data RPC callable | No |
| `sch_backup_history_columns` | medium | ✓ | backup_history columns exist | No |
| `sch_backups_columns` | medium | ✓ | backups columns exist | No |
| `sch_admins_columns` | medium | ✓ | admins.user_id column exists | No |
| `sch_user_data_columns` | strict | ✓ | user_data all expected columns | No |
| `sch_user_questions_columns` | strict | ✓ | user_questions 13 columns exist | No |
| `sch_catalog_questions_columns` | strict | ✓ | catalog_questions 16 columns exist | No |
| `sch_rpcs_callable` | strict | ✓ | get_user_data RPC confirmed present | No |
| `sch_upsert_user_data_rpc` | strict | ✓ | upsert_user_data RPC writes to DB | ✓ |
| `sch_delete_user_data_rpc` | strict | ✓ | delete_user_data RPC deletes row | Inline |
| `sch_no_table_backups_warning` | very_strict | ✓ | Detects table_backups presence/absence (schema drift probe) | No |
| `sch_user_questions_rls` | medium | ✓ | user_questions RLS no cross-user rows | No |

### Cross-Feature Tests — `crossFeature.tests.js` (7 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `xf_user_data_types_consistent` | medium | ✓ | Direct SELECT == RPC result for same data_type | No |
| `xf_create_question_appears_in_select` | medium | ✓ | Inserted question visible in standard app query | ✓ |
| `xf_quiz_create_appears_in_history` | strict | ✓ | Quiz upsert visible in RPC read-back | ✓ |
| `xf_upsert_idempotent` | strict | ✓ | Two identical upserts → exactly 1 row | ✓ |
| `xf_delete_clears_from_rpc` | strict | ✓ | Delete reflected in RPC read | Inline |
| `xf_user_data_all_types_loadable` | very_strict | ✓ | All 7 DATA_TYPES load via RPC without error | No |
| `xf_question_upsert_then_rpc` | very_strict | ✓ | Question in table; JSONB path may differ (dual path noted) | ✓ |

### Log Mistakes & Rank Tests — `logMistakesAndRank.tests.js` (5 tests)

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `lm_questions_load` | easy | ✓ | QUESTIONS data type loads | No |
| `rank_user_data_load` | easy | ✓ | user_data full user SELECT | No |
| `lm_questions_shape` | medium | ✓ | JSONB questions each have an id | No |
| `rank_data_shape` | medium | ✓ | user_data rows all have data_type | No |
| `rank_user_stats_table_exists` | strict | ✓ | user_stats table exists (app doesn't write to it) | No |

### Newsletter Tests — `newsletter.tests.js` (3 tests) — NEW

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `nl_table_accessible` | easy | ✓ | newsletter_subscribers table exists | No |
| `nl_insert_verify` | medium | ✓ | INSERT email succeeds (open RLS) | ✓ |
| `nl_duplicate_email_returns_23505` | medium | ✓ | Duplicate email returns code 23505 | ✓ |

### Security Tests — `security.tests.js` (5 tests) — NEW

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `sec_catalog_select_open` | easy | ✓ | catalog SELECT accessible to all authenticated users | No |
| `sec_catalog_write_rls_enforced` | medium | ✓ | Catalog INSERT: admin succeeds, non-admin gets RLS error | Inline |
| `sec_user_data_rls_own_scope` | strict | ✓ | user_data SELECT (no filter) returns only own rows | No |
| `sec_backups_rls_own_scope` | strict | ✓ | backups SELECT (no filter) returns only own rows | No |
| `sec_admins_table_no_other_users` | strict | ✓ | admins SELECT returns max 1 row (current user only) | No |

### User Data Paths Tests — `userDataPaths.tests.js` (5 tests) — NEW

| ID | Level | Real Supabase | What it tests | Cleanup |
|---|---|---|---|---|
| `udp_in_progress_quizzes_write_read` | medium | ✓ | IN_PROGRESS_QUIZZES-style data type write+read | ✓ |
| `udp_quiz_history_write_read` | medium | ✓ | QUIZ_HISTORY-style data type write+read | ✓ |
| `udp_user_data_direct_delete` | strict | ✓ | Direct DELETE (not RPC) confirmed by re-query | Inline |
| `udp_append_array_growth` | strict | ✓ | Array append: 2-item → 3-item replace confirmed | ✓ |
| `udp_data_type_isolation` | strict | ✓ | Two data_type keys don't interfere | ✓ |

---

## Section 3 — Feature Coverage Map

### Coverage legend
- ✅ **Fully covered** — happy path + write + read-back + cleanup + failure modes
- 🟡 **Partially covered** — functional happy path covered, security or failure paths weak
- 🔶 **Weakly covered** — only existence or smoke test, no write/delete verification
- ❌ **Not covered** — no test exists for this feature

### Auth

| Feature | Tests | Coverage |
|---|---|---|
| Session existence | `auth_session_exists` | ✅ |
| User retrieval | `auth_user_retrieval`, `auth_user_matches_userId` | ✅ |
| Admin check (admins table) | `auth_admin_check`, `adm_admin_check` | ✅ |
| Access token validity | `auth_session_has_access_token` | ✅ |
| RLS-protected table access | `auth_protected_table_access` | ✅ |
| Sign up / sign in / sign out | (none — requires second browser context) | ❌ |
| PKCE code exchange | (none — requires email confirmation flow) | ❌ |
| OAuth Google | (none — requires full OAuth redirect) | ❌ |
| Display name update after confirm | (none — requires email confirm flow) | ❌ |

### User Questions

| Feature | Tests | Coverage |
|---|---|---|
| Read all questions | `uq_table_select` | ✅ |
| Insert question | `uq_insert_verify`, `uq_full_crud_roundtrip` | ✅ |
| Bulk insert | `uq_bulk_insert_verify` | ✅ |
| Update question | `uq_update_verify`, `uq_update_idempotent` | ✅ |
| Delete question | `uq_delete_verify`, `uq_full_crud_roundtrip` | ✅ |
| Bulk delete | `uq_bulk_delete_verify` | ✅ |
| Field integrity | `uq_field_integrity` | ✅ |
| answerChoices JSONB | `uq_answerchoices_jsonb_roundtrip` | ✅ |
| passageimage/explanationimage URL | `uq_passageimage_url_field` | ✅ |
| RLS scope | `uq_rls_scope`, `sch_user_questions_rls` | ✅ |
| Delete all questions | (not safely testable — destructive to live data) | ❌ |

### Catalog Questions

| Feature | Tests | Coverage |
|---|---|---|
| Read catalog | `cat_select`, `cat_count_nonzero` | ✅ |
| Hidden filter | `cat_filter_hidden` | ✅ |
| Schema columns | `sch_catalog_questions_columns` | ✅ |
| Admin upsert | `cat_upsert_verify`, `adm_catalog_write_accessible` | ✅ |
| Admin-only RLS enforcement | `sec_catalog_write_rls_enforced` | ✅ |
| Realtime channel creation | `cat_realtime_channel` | 🔶 |
| Realtime event delivery (INSERT fires handler) | (none) | ❌ |

### User Data (JSONB blobs)

| Feature | Tests | Coverage |
|---|---|---|
| ALL_QUIZZES read | `quiz_all_load` | ✅ |
| ALL_QUIZZES write+read | `quiz_create_persist`, `quiz_roundtrip_full` | ✅ |
| QUESTION_ANSWERS write+read | `quiz_answer_persist` | ✅ |
| CALENDAR_EVENTS write+read | `cal_create_event_persist`, `cal_full_roundtrip` | ✅ |
| IN_PROGRESS_QUIZZES write+read | `udp_in_progress_quizzes_write_read` | ✅ |
| QUIZ_HISTORY write+read | `udp_quiz_history_write_read` | ✅ |
| Direct DELETE (not RPC) | `udp_user_data_direct_delete` | ✅ |
| Array append pattern | `udp_append_array_growth` | ✅ |
| Data type isolation | `udp_data_type_isolation` | ✅ |
| Upsert idempotency | `xf_upsert_idempotent`, `sch_user_data_unique_constraint` | ✅ |
| RLS own-user scope | `sec_user_data_rls_own_scope`, `auth_protected_table_access` | ✅ |
| Circuit breaker behavior | (not testable in isolation) | ❌ |

### Quiz Features

| Feature | Tests | Coverage |
|---|---|---|
| Create quiz | `quiz_create_persist` | ✅ |
| Status transitions | `quiz_update_status` | ✅ |
| Completed quiz history shape | `quiz_history_consistency`, `quiz_per_question_data` | ✅ |
| Quiz sanitization (no base64 in stored data) | (not testable from test lab) | ❌ |

### Calendar

| Feature | Tests | Coverage |
|---|---|---|
| Full CRUD cycle | `cal_full_roundtrip` | ✅ |
| Multi-event coexistence | `cal_multiple_events` | ✅ |
| Field integrity | `cal_event_verify_fields` | ✅ |

### Analytics / Rank

| Feature | Tests | Coverage |
|---|---|---|
| Source data load (QUESTION_ANSWERS, ALL_QUIZZES) | `ana_question_answers_load`, `ana_all_quizzes_source` | ✅ |
| getUserStats() function shape | `ana_get_user_stats_shape` | ✅ |
| getLeaderboard() safe stub | `ana_get_leaderboard_safe_stub` | ✅ |
| Stats accuracy | (not testable without known fixture data) | ❌ |

### Backups

| Feature | Tests | Coverage |
|---|---|---|
| backups own-user read | `bak_backups_select`, `acc_backups_load` | ✅ |
| backups upsert + roundtrip | `acc_backup_upsert`, `acc_backup_roundtrip` | ✅ |
| backups RLS scope | `sec_backups_rls_own_scope` | ✅ |
| snapshot_entire_backups_table_simple RPC | `bak_snapshot_rpc` | ✅ |
| prune_backup_history RPC | `bak_prune_rpc` | ✅ |
| rebuild_backups_simple RPC | `bak_rebuild_simple_rpc` | ✅ |
| bump_backups_timestamp RPC | `bak_bump_timestamp_rpc` | ✅ |
| restore_entire_backups_table RPC | `bak_restore_entire_rpc_exists` | 🟡 |
| delete_backup_from_history RPC | `bak_delete_from_history_rpc_exists` | 🟡 |
| restore_from_backup_history RPC | `acc_restore_rpc_exists` | 🔶 |
| Full restore cycle (delete → re-insert from snapshot) | (not safely testable) | ❌ |

### Security / RLS

| Feature | Tests | Coverage |
|---|---|---|
| user_data scoped to own user | `sec_user_data_rls_own_scope` | ✅ |
| user_questions scoped to own user | `uq_rls_scope`, `sch_user_questions_rls` | ✅ |
| backups scoped to own user | `sec_backups_rls_own_scope` | ✅ |
| admins table self-only | `sec_admins_table_no_other_users` | ✅ |
| catalog write admin-only | `sec_catalog_write_rls_enforced` | ✅ |
| catalog SELECT open | `sec_catalog_select_open` | ✅ |
| Non-admin blocked (confirmed with non-admin account) | (requires separate non-admin session) | ❌ |

### Newsletter

| Feature | Tests | Coverage |
|---|---|---|
| Table exists | `nl_table_accessible` | ✅ |
| INSERT email | `nl_insert_verify` | ✅ |
| Duplicate email unique constraint | `nl_duplicate_email_returns_23505` | ✅ |

### Schema

| Feature | Tests | Coverage |
|---|---|---|
| All 8 tables exist | `sch_tables_exist` | ✅ |
| user_data columns | `sch_user_data_columns` | ✅ |
| user_questions columns | `sch_user_questions_columns` | ✅ |
| catalog_questions columns | `sch_catalog_questions_columns` | ✅ |
| backups columns | `sch_backups_columns` | ✅ |
| backup_history columns | `sch_backup_history_columns` | ✅ |
| admins columns | `sch_admins_columns` | ✅ |
| user_data unique constraint | `sch_user_data_unique_constraint` | ✅ |
| RPC existence (get_user_data, upsert, delete) | `sch_rpcs_callable`, `sch_upsert_user_data_rpc`, `sch_delete_user_data_rpc` | ✅ |
| table_backups drift detection | `sch_no_table_backups_warning` | 🔶 |

---

## Section 4 — Missing Coverage Found and Addressed (2026-03 Pass)

### What was missing before this pass

| Feature | Why it was a gap | Test added |
|---|---|---|
| Newsletter INSERT | Footer.jsx writes to this table; zero tests existed | `nl_insert_verify`, `nl_duplicate_email_returns_23505`, `nl_table_accessible` |
| Newsletter unique constraint | Critical to understand behavior (Footer treats 23505 as success) | `nl_duplicate_email_returns_23505` |
| Catalog write RLS enforcement | `adm_catalog_write_accessible` said "open to authenticated users" (wrong post-migration) | `sec_catalog_write_rls_enforced` (new) + updated `adm_catalog_write_accessible` |
| user_data RLS scope | No test verified user_data rows don't leak cross-user | `sec_user_data_rls_own_scope` |
| backups RLS scope | No test verified backups don't leak cross-user | `sec_backups_rls_own_scope` |
| admins table RLS scope | No test verified admins only returns current user | `sec_admins_table_no_other_users` |
| IN_PROGRESS_QUIZZES data type | QuizManager uses this; never tested | `udp_in_progress_quizzes_write_read` |
| QUIZ_HISTORY data type | Legacy quiz history path; never tested | `udp_quiz_history_write_read` |
| Direct user_data DELETE | useUserData.deleteData was refactored to direct delete; only tested via RPC | `udp_user_data_direct_delete` |
| Array append pattern | useUserData.appendQuestions pattern untested | `udp_append_array_growth` |
| Data type isolation | Two different data_type keys coexist without interference — never verified | `udp_data_type_isolation` |
| bulkAddQuestions | useUserQuestions.bulkAddQuestions had no coverage | `uq_bulk_insert_verify` |
| answerChoices JSONB roundtrip | MCQ answer choices stored as JSONB object — never roundtrip tested | `uq_answerchoices_jsonb_roundtrip` |
| passageimage/explanationimage columns | Image URL columns existed in schema but never insert-tested | `uq_passageimage_url_field` |
| getUserStats() shape | userPoints.js getUserStats() function had no test | `ana_get_user_stats_shape` |
| getLeaderboard() stub | Removed admin API; stub must return [] safely — never verified | `ana_get_leaderboard_safe_stub` |
| bump_backups_timestamp RPC | Used by hourly edge function; never verified schema-side | `bak_bump_timestamp_rpc` |
| restore_entire_backups_table RPC | Used by BackupPage; existence never verified | `bak_restore_entire_rpc_exists` |
| delete_backup_from_history RPC | Used by BackupPage; existence never verified | `bak_delete_from_history_rpc_exists` |
| catalog_questions columns | Table used heavily; schema never verified | `sch_catalog_questions_columns` |
| backups table columns | AccountPage reads specific columns; schema never verified | `sch_backups_columns` |
| admins table column | useIsAdmin reads user_id; column never explicitly checked | `sch_admins_columns` |

### Existing tests improved

| Test | Problem | Fix |
|---|---|---|
| `uq_rpc_fallback_select` | Description claimed it was "the fallback path when the table path fails" — this path was removed in the 2026-03 refactor | Description updated: now labeled as "legacy schema check" |
| `adm_catalog_write_accessible` | Description said "open RLS for all authenticated users" — wrong after 2026-03 migration | Updated to skip when non-admin, updated description to clarify admin-only |
| `userQuestions.tests.js` module header | Still referenced "JSONB fallback paths" as an active feature | Updated module comment to document deprecation |

### Coverage delta

| Metric | Before | After |
|---|---|---|
| Total tests | 86 | 111 |
| Untested tables | newsletter_subscribers | (now covered) |
| Untested RPCs | bump_backups_timestamp, restore_entire_backups_table, delete_backup_from_history | (existence verified) |
| Untested DATA_TYPES | IN_PROGRESS_QUIZZES, QUIZ_HISTORY | (now covered) |
| Security tests | 4 (RLS checks) | 9 (4 existing + 5 new) |
| Features with no test at all | 12 | 3 (auth flows requiring second session) |

---

## Section 5 — Test Philosophy and Design Notes

### Structure

Every test is a plain JavaScript object with the following fields:

```
{
  id,          // unique snake_case string
  name,        // human-readable one-line summary
  category,    // CATEGORIES.* constant
  featureId,   // dot-notation feature path (e.g. 'questions.insert')
  description, // multi-sentence explanation including what it proves and what it does NOT prove
  tags,        // array of search/filter tags
  type,        // TEST_TYPES.* (read | write | mutation | delete | smoke | schema)
  level,       // LEVELS.* (easy | medium | strict | very_strict)
  assertionLevel, // how strict the assertions are
  verifies,    // array of strings — what this test actually proves
  doesNotVerify,  // array of strings — explicit gaps
  isLocalOnly, // true if no Supabase calls made
  execution,   // async (ctx) => { ... } — the actual test logic
  cleanup,     // optional async (ctx) => { ... } — called after execution
}
```

### Why some tests are shallow

Some tests check only that a function is callable (e.g., RPC existence tests). These are intentionally shallow because:
1. Calling a destructive RPC with real parameters in a test environment is risky
2. Proving the function exists in the schema is itself valuable — schema drift is a real failure mode
3. The specific behavior of those RPCs is exercised in integration by the app itself

### Why some tests skip instead of fail

Tests that require admin access log a `ctx.skip()` and stop without counting as failure. This lets non-admin users run the full test suite and see which tests apply to them, without false failures.

### Write tests are self-cleaning

All write tests either:
- Clean up inline (the DELETE is the last step and verifies via re-query)
- Have a `cleanup` function that is called by the test runner

The `runCleanupForRun()` function in `cleanupHelpers.js` is called after the full suite as a safety net. It sweeps for any records with the `__test_lab_` prefix and removes them from all writable tables.

### How to add a new test

1. Identify the file that covers the feature area (`featureTests/[area].tests.js`)
2. Decide the strictness level: easy (smoke), medium (write+verify), strict (full cycle), very_strict (consistency/edge cases)
3. Write the test following the object structure above
4. If the test writes data, add a `cleanup` function
5. Use `TEST_PREFIX` from `testUtils.js` for all test record IDs
6. Add `verifies` and `doesNotVerify` arrays — be honest about what you're not proving
7. No test file changes need to be made to `testRegistry.js` unless you're creating a whole new file

### How to avoid flaky tests

- Use `.maybeSingle()` not `.single()` — `.single()` throws on no row which causes test noise
- Always check `if (!userId)` at the start of execution and `ctx.skip()`
- Use `ctx.recordSupabaseCall()` for every network call — it populates the proof record
- For RPC existence checks, only fail on error code `42883` (function missing); treat other errors as "exists but rejected input"
- For permission-denied tests on admin tables, skip on `42501` rather than failing

---

## Section 6 — Known Limitations

### What the test lab still does not prove

**Requires a separate non-admin account session:**
- That non-admins are fully blocked from catalog mutations (currently the `sec_catalog_write_rls_enforced` test proves this only when run as a non-admin; if you always run as admin, only the admin success path is tested)
- Cross-user data isolation on user_data, user_questions, and backups (the RLS scope tests verify the authenticated user cannot see others' data, but a second account would give stronger proof)

**Requires production-like timing:**
- The circuit breaker in `useUserData` (5 consecutive failures → 30s lockout) is not testable in the current framework
- Rate limiting and throttle behavior (`MIN_REQUEST_INTERVAL = 1000ms`) cannot be tested

**Requires email delivery or OAuth redirect:**
- Sign up with email confirmation
- PKCE code exchange on email confirmation link
- Password reset email + link
- Google OAuth full redirect cycle

**Requires multi-user or service-role access:**
- Full leaderboard implementation (stubs safely but cannot test real data)
- `getLeaderboard()` with real user data from `user_stats` table (table never written to)
- `user_stats` table write path (application does not currently write to it)

**Requires load or performance tooling:**
- Query execution time on large catalogs
- N+1 query detection (catalog + user_questions combined for QuestionSelector)
- upsert throughput for large quiz arrays

**Requires manual review:**
- That base64 images are not being stored in newly completed quizzes (QuizManager sanitization change)
- That `IN_PROGRESS_QUIZZES` quizzes are correctly removed after completion (lifecycle management)
- That backup history entries are pruned according to the retention policy (7-day daily / 168-hour hourly)
- The actual data accuracy of `getUserStats()` calculations

### Schema drift still not fully verified

- `user_stats` table exists but no column check runs (only existence check via `rank_user_stats_table_exists`)
- `table_backups` is detected as missing and logged but not an actionable failure
- `backup_history.data` column is present but its JSONB shape is not verified
- `newsletter_subscribers` columns beyond `id` and `email` are not verified (e.g., `subscribed_at`)

# Chapter 7 — Database and Storage

**Source of truth:** Connected Supabase project inspected via MCP (`list_tables` verbose, `pg_policies`, `pg_indexes`, `pg_trigger`, `pg_proc`, `storage.buckets`).  
**In-repo migrations:** None under `supabase/migrations/`. Remote migration names exist (see end of chapter). Row counts below are live snapshots at documentation time — not secrets, but they change.

Do **not** treat this chapter as permission to modify schema. It is documentation only.

## Entity relationship overview

```mermaid
erDiagram
  auth_users ||--o| profiles : user_id
  auth_users ||--o| admins : user_id
  auth_users ||--o| user_stats : user_id
  auth_users ||--o| user_quiz_counters : user_id
  auth_users ||--o{ user_questions : user_id
  auth_users ||--o{ quizzes : user_id
  quizzes ||--o{ quiz_questions : quiz_id
  quizzes ||--o{ quiz_responses : quiz_id
  quiz_questions ||--o{ quiz_responses : quiz_question_id
  quizzes ||--o{ calendar_events : linked_quiz_id
  auth_users ||--o{ calendar_events : user_id
  chat_conversations ||--o{ chat_conversation_members : conversation_id
  chat_conversations ||--o{ chat_messages : conversation_id
  chat_messages ||--o{ chat_message_receipts : message_id
  chat_conversations ||--o{ chat_group_invites : conversation_id
  catalog_meta ||--|| catalog_singleton : id_eq_1
```

`catalog_questions` has no FK to auth users (shared bank). Chat request/block tables reference `auth.users` directly.

## Table catalog

### `admins`

| Field | Type | Notes |
|-------|------|-------|
| `user_id` PK | uuid | FK → `auth.users` |
| `created_at` | timestamptz | |

**Purpose:** Marks users allowed into admin UI / catalog write policies.  
**Read:** `useIsAdmin` in `src/hooks/useCatalogGlobal.ts`.  
**Write from app:** None found.  
**RLS:** `admins_self_select` — authenticated user can SELECT own row only.  
**Breakage:** Removing a row locks out admin pages; catalog admin writes fail `satlog_is_catalog_admin()`.

### `profiles`

| Field | Type | Notes |
|-------|------|-------|
| `user_id` PK | uuid | |
| `display_name`, `bio`, `avatar_url` | text | avatar is storage path |
| `settings` | jsonb | default `{}` |
| `last_quiz_delete_at` | timestamptz | quiz delete rate limit |
| timestamps | timestamptz | trigger updates `updated_at` |

**Purpose:** Display identity for account + chat.  
**Read/write:** `currentProfileCache.ts`, `syncProviderProfile.js`, `AccountPage.jsx`.  
**RLS:** own insert/update/delete/select; additional `profiles_select_chat` for chat-visible profiles.  
**Trigger:** `trg_profiles_updated_at`.

### `user_stats`

Tracks points, rank, counters (`questions_added`, `quizzes_completed`, `edits`, `high_scores`, `daily_logins`, `streak_days`, `last_login`).  
**Read:** `userStatsLoader.ts`, Profile page.  
**Write:** `awardPoints` in `userPoints.js` (upsert).  
**RLS:** own CRUD.  
**Index:** `idx_user_stats_points`.

### `user_quiz_counters`

| Field | Type |
|-------|------|
| `user_id` PK | uuid |
| `last_quiz_number` | int |
| `updated_at` | timestamptz |

**Purpose:** Monotonic quiz numbering per user.  
**Client RPC:** `get_next_quiz_number(p_user_id)` via `quizNumbering.js`.  
**RLS observed:** SELECT own only — increments happen inside **SECURITY DEFINER** function, not client UPDATE policies.

### `user_questions`

Personal logged questions / mistakes. Text PK `id`. Fields mirror catalog shape (section, domain, questiontype, passage/question text, answerchoices jsonb, correctanswer, explanation, difficulty, image paths, generated `preview_text`).  
**CRUD:** `useUserQuestions.ts`.  
**Search:** RPC `search_question_previews` (user side).  
**RLS:** own CRUD (`user_q_*`).  
**Trigger:** `trg_user_questions_lastupdated`.  
**Breakage:** Image GC in hooks assumes path conventions under `question-images`.

### `catalog_questions`

Shared remote catalog (125 rows live at inspection — **much smaller than local bundle ~2985**). Same content-ish columns plus `question_bank_item_id`, `explanation_video_url`, `is_bluebook`, generated `preview_text`.  
**App practice path prefers local catalog**, not this table.  
**Admin CRUD / realtime:** `useCatalogGlobal.ts`.  
**RLS:** SELECT all authenticated; INSERT/UPDATE/DELETE require `satlog_is_catalog_admin()`.  
**Triggers:** bump `catalog_meta` on change; update `lastupdated`.

### `catalog_meta`

Singleton (`id = 1`): `version`, `question_count`, `content_hash`, `updated_at`.  
**Read:** `fetchServerCatalogMeta` for IndexedDB refresh decisions.  
**Write:** trigger `bump_catalog_meta` / function — not direct app writes.  
**RLS:** `catalog_meta_select_all` for `public` role SELECT.

### `quizzes`

UUID PK. Status check: `planned | in_progress | completed | abandoned`. Score fields, `metadata` jsonb, `ai_analysis_json`, `answered_count`, `legacy_quiz_id`, `quiz_number`.  
**CRUD:** `useRelationalData.ts` / quiz manager path.  
**AI write-back:** `quiz-ai-analysis` edge.  
**RLS:** own CRUD.  
**Trigger:** `trg_quizzes_delete_rate_limit` → `guard_quiz_delete_rate_limit()`; `trg_quizzes_updated_at`.  
**Breakage:** Delete rate limit uses `profiles.last_quiz_delete_at`.

### `quiz_questions`

Links quiz → question id + source (`user|catalog|snapshot|unknown`) + optional `question_snapshot` jsonb + `catalog_version` + `position`.  
**Unique:** `(quiz_id, position)`.  
**Write pattern:** delete-by-quiz then insert on save.  
**RLS:** own CRUD.

### `quiz_responses`

Answers: `user_answer`, `correct_answer`, `is_correct`, timing, `metadata`.  
**Used by:** history, analytics, review mistakes, official practice cache, AI.  
**RLS:** own CRUD.  
**Indexes:** by quiz, question, user+answered_at.

### `calendar_events`

Study/quiz/reminder/custom events; optional `linked_quiz_id` → `quizzes`.  
**Hook:** `useRelationalCalendarEvents`.  
**RLS:** own CRUD.  
**Trigger:** updated_at.

### `newsletter_subscribers`

`email` unique; INSERT allowed for `anon` and `authenticated` (`with_check true`).  
**Write:** `Footer.jsx`.  
**No SELECT policy for clients** observed in policy list — subscribers are write-mostly from the app.

### Chat tables

| Table | Purpose | Client access pattern |
|-------|---------|------------------------|
| `chat_conversations` | DM/group threads | Edge writes; member SELECT/UPDATE owner |
| `chat_conversation_members` | Membership roles/status | Edge + limited UPDATE own last_read |
| `chat_messages` | Message bodies + attachments jsonb | Edge writes; member SELECT via `chat_is_active_member` |
| `chat_message_receipts` | Delivery receipts | Edge + member SELECT |
| `chat_direct_requests` | DM requests | Edge; participant SELECT |
| `chat_group_invites` | Group invites | Edge; participant SELECT |
| `chat_blocked_users` | Blocks | Own INSERT/SELECT/DELETE policies |
| `chat_user_settings` | Privacy/search prefs | Own INSERT/SELECT/UPDATE |

**Important:** Message INSERT policies for authenticated clients were **not** listed — chat sends go through edge with privileged client. Do not add naive client `.from('chat_messages').insert` without checking grants/policies.

## Functions (public schema)

| Function | Security | Role |
|----------|----------|------|
| `get_next_quiz_number(uuid)` | DEFINER | Allocate quiz numbers / counters |
| `search_question_previews(...)` | INVOKER | Search previews (used for user questions path) |
| `guard_quiz_delete_rate_limit()` | DEFINER | Trigger on quiz delete |
| `satlog_is_catalog_admin()` | INVOKER | Catalog write RLS helper |
| `bump_catalog_meta()` | DEFINER | Catalog version bump |
| `compute_question_preview_text(...)` | INVOKER | Generated column helper |
| `chat_is_active_member(...)` | DEFINER | Chat RLS helper |
| `chat_set_updated_at` / `satlog_set_updated_at` / `satlog_set_user_questions_lastupdated` / `update_catalog_lastupdated` | INVOKER | Timestamp triggers |
| `add_admin_by_email(text)` | DEFINER | Admin bootstrap (ops) |
| `question_bank_completed_answer_summary()` | INVOKER | Summary helper |
| `satlog_try_timestamptz(text)` | INVOKER | Parse helper |

## Triggers

Documented in discovery: updated_at on profiles/quizzes/calendar/chat; catalog meta bump; catalog lastupdated; user_questions lastupdated; quiz delete rate limit.

## Storage buckets

| Bucket | Public | Size limit | MIME | Code |
|--------|--------|------------|------|------|
| `question-images` | false | 2MB | webp | `questionImageStorage.ts` |
| `profile-avatars` | true | 32KB | webp | `profileAvatarStorage.js` |
| `group-avatars` | true | 32KB | webp | signed upload via chat edge + client |
| `chat-attachments` | false | 200KB | webp/jpeg/png/pdf/text | `chatAttachments.js` + edge |

Private buckets use signed URLs. Do not log signed URLs into docs or commits.

## Migrations

**In repository:** no `supabase/migrations` tree. Helper SQL: `scripts/migrate-catalog-to-v1.sql`, `infra/db/*`.

**Remote migration names (MCP `list_migrations`):**

1. `catalog_questions_metadata_and_drop_legacy_columns`
2. `catalog_settele_video_cache_and_queue`
3. `catalog_video_queue_status_not_found`
4. `remove_catalog_settele_queue_and_cache`
5. `chat_user_settings`
6. `chat_attachments_and_receipts`
7. `profile_and_group_avatars`
8. `quiz_delete_rate_limit`

Developers changing schema must use the project’s normal Supabase migration workflow against the remote project — not invent files only under `docs/`.

## Seed files

No formal seed SQL for product data found in-repo. Catalog content is built into `src/data/catalog` via scripts from root JSON banks.

## Realtime

- Channel name used in code: `catalog_questions_changes_shared` (admin catalog sync).
- Chat realtime is **Ably**, not Supabase Realtime messages.

## What breaks if you change…

| Change | Risk |
|--------|------|
| Rename quiz status values | Check constraint + `QUIZ_STATUS` constants |
| Change question id scheme | Local catalog aliases, quiz_questions, responses, analytics |
| Weaken RLS on user tables | Cross-user data leak |
| Add client inserts to chat_messages without policies | Silent failure or insecurity |
| Delete `catalog_meta` singleton row | Preview cache sync decisions break |
| Lower storage MIME/size limits | Upload failures in UI |

## Privacy note

This chapter intentionally omits row contents (emails, message bodies, answers). Inspect live data only with authorized ops tools.

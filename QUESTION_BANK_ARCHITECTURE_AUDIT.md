# Question Bank Architecture Audit

**Date:** 2026-06-20  
**Scope:** Audit only — no implementation, migrations, or refactors performed.  
**Data sources:** Live Supabase schema via MCP (`list_tables`, `execute_sql`), repo codebase search, and file reads.

---

## 1. Executive summary

SatLog stores **official SAT catalog questions** in Supabase (`catalog_questions`, 125 rows in production) and loads **preview metadata** into the browser on several routes. **Full question bodies** are fetched from Supabase when starting quizzes/drills, editing admin questions, or hydrating individual items. Separately, every saved quiz **duplicates full question content** into `quiz_questions.question_snapshot` (~1.7 KB average per row; ~843 KB total across 517 rows today).

The app already has meaningful optimizations (route-gated loading, preview-only catalog SELECT, IndexedDB catalog cache, in-memory quiz detail cache, slim quiz list queries). The **largest remaining inefficiency is not repeated catalog SELECT on every page** — it is **per-quiz snapshot duplication** plus **catalog preview still hitting Supabase** on cold load / version bump / account switch.

### Main question: stay in Supabase or move to codebase?

| Option | Verdict |
|--------|---------|
| Keep catalog in Supabase, optimize caching only | Viable short-term; does not fix snapshot bloat |
| Move full catalog into codebase | Strong fit for static SAT bank; requires admin/search/image migration |
| **Hybrid (recommended)** | **Local versioned catalog + Supabase user-activity only + slim `quiz_questions` for new quizzes** |

**Recommendation:** **Hybrid — local static catalog (metadata + lazy full content) as build artifacts, Supabase stores only user-specific quiz/response data.** Keep optional thin `catalog_meta` in Supabase during transition for version checks, then remove. Retain `user_questions` in Supabase for user-logged mistakes. Do **not** delete historical `question_snapshot` rows without a resolver fallback.

---

## 2. Current architecture

### 2.1 High-level diagram

```mermaid
flowchart TB
  subgraph Browser
    App[App.jsx route gating]
    UGC[useGlobalCatalogQuestions]
    URD[useRelationalAllQuizzes]
    QDF[questionDetailFetch.ts]
    IDB[(IndexedDB satlog-catalog)]
    MemCat[In-memory catalogSharedCache]
    MemQuiz[quizDetailCache in-memory]
    MemDetail[questionDataCache in-memory]
  end

  subgraph Supabase
    CQ[catalog_questions]
    CM[catalog_meta]
    UQ[user_questions]
    QZ[quizzes]
    QQ[quiz_questions]
    QR[quiz_responses]
    RPC[search_question_previews RPC]
    EF[quiz-ai-analysis Edge Function]
    ST[Storage question-images]
  end

  App --> UGC
  App --> URD
  UGC --> CM
  UGC --> CQ
  UGC --> IDB
  UGC --> MemCat
  QDF --> CQ
  QDF --> UQ
  URD --> QZ
  URD --> QQ
  URD --> QR
  URD --> MemQuiz
  QQ -->|question_snapshot JSON| MemQuiz
  RPC --> CQ
  RPC --> UQ
  EF --> QQ
  EF --> QR
  CQ --> ST
  UQ --> ST
```

### 2.2 Question source model (today)

| Source | Storage | `origin` / `question_source` | Notes |
|--------|---------|------------------------------|-------|
| Official SAT catalog | `catalog_questions` | `catalog` | Shared; SELECT open to all authenticated users |
| User-logged mistakes | `user_questions` | `user` | Per-user RLS |
| Quiz-embedded copy | `quiz_questions.question_snapshot` | `catalog`, `user`, `snapshot`, `unknown` | Full JSON copy at save time |
| User answers | `quiz_responses` | mirrors question | Includes `correct_answer`, `is_correct` |

There is **no** `source_question_id` column anywhere in the codebase or schema (confirmed grep + MCP). Question identity is `question_id` (text) on `quiz_questions` / `quiz_responses`.

### 2.3 Live production counts (Supabase MCP, 2026-06-20)

| Entity | Count |
|--------|------:|
| `catalog_questions` | 125 |
| `catalog_meta.version` | 9 |
| `catalog_meta.question_count` | 125 |
| `catalog_meta.content_hash` | `null` |
| `user_questions` | 368 |
| `quizzes` | 113 |
| `quiz_questions` | 517 (100% have `question_snapshot`) |
| `quiz_responses` | 773 |
| `quiz_questions` by source: catalog / user / unknown | 419 / 96 / 2 |
| Storage `question-images` catalog paths | 33 |
| Storage `question-images` user paths | 1 (sample query; user images exist) |

Catalog full text columns total ~**203 KB**; generated `preview_text` total ~**14 KB**.  
`question_snapshot` total ~**843 KB** (avg ~1,669 bytes/row; catalog snapshots avg ~3,223 chars JSON).

---

## 3. Current Supabase schema

### 3.1 `catalog_questions`

**Purpose:** Shared official SAT question bank.

| Column | Role |
|--------|------|
| `id` (text PK) | Stable question id, e.g. `catalog-1778444850846-141799-0` |
| `section`, `domain`, `questiontype`, `difficulty` | Static taxonomy |
| `passagetext`, `questiontext`, `answerchoices`, `correctanswer`, `explanation` | **Static content** |
| `passage_image_path`, `explanation_image_path` | **Static media refs** → `question-images` bucket |
| `question_bank_item_id`, `explanation_video_url`, `is_bluebook` | Static metadata |
| `createdat`, `lastupdated` | Catalog housekeeping |
| `preview_text` | **Generated** column (`compute_question_preview_text`) |

**RLS (MCP `pg_policies`):**
- SELECT: all authenticated (`catalog_select_authenticated_all`)
- INSERT/UPDATE/DELETE: admin only via `satlog_is_catalog_admin()`

**Triggers:** `catalog_questions_bump_meta` → updates `catalog_meta` (migration `supabase/migrations/20250612120000_catalog_meta.sql`).

**If catalog moves local:** entire table becomes optional/read-only legacy; static fields removable from hot path.

---

### 3.2 `catalog_meta`

**Purpose:** Client cache invalidation for catalog previews.

| Column | Role |
|--------|------|
| `id` | Always `1` (singleton) |
| `version` | Monotonic bump on catalog mutations |
| `question_count` | Count of catalog rows |
| `content_hash` | Optional; currently **null** in production |
| `updated_at` | Last bump time |

**RLS:** SELECT for all (`catalog_meta_select_all`).

**If catalog moves local:** replace with **app bundle version** (`CATALOG_VERSION` in code) or keep temporarily for dual-read migration.

---

### 3.3 `quizzes`

**Purpose:** One row per user quiz session (planned / in_progress / completed / abandoned).

| Column | Static vs user |
|--------|----------------|
| `id` (uuid) | User quiz instance |
| `user_id` | User |
| `legacy_quiz_id` (text) | Client-facing numeric/string id used in routes & Edge Functions |
| `quiz_number`, `status`, timestamps | User session |
| `score`, `total_questions`, `correct_count`, `time_spent_seconds`, `answered_count` | User results |
| `metadata` (jsonb) | User session UI state: `userAnswers`, `flaggedQuestions`, `currentQuestionIndex`, `question_ids`, `quiz_type`, etc. |
| `ai_analysis_json` | User-specific AI coaching output |

**Must stay in Supabase** regardless of catalog location.

---

### 3.4 `quiz_questions`

**Purpose:** Ordered membership of questions in a quiz.

| Column | Role |
|--------|------|
| `id` (uuid) | Row id; referenced by `quiz_responses.quiz_question_id` |
| `quiz_id`, `user_id` | Ownership |
| `question_id` (text) | Reference to catalog or user question id |
| `question_source` | `catalog` \| `user` \| `snapshot` \| `unknown` |
| `position` | Order |
| `question_snapshot` (jsonb) | **Duplicated full question payload** at save time |

**Snapshot contents** (from `compactQuestionSnapshot` in `src/hooks/useRelationalData.ts` lines 299–331):  
`id`, `origin`, `section`, `domain`, `questionType`, `passageText`, `questionText`, `answerChoices`, `correctAnswer`, `explanation`, image paths, `questionBankItemId`, `explanationVideoUrl`, `difficulty`, plus per-attempt UI fields (`userAnswer`, `isCorrect`, `hasCheckedAnswer`, etc.).

**Duplication:** For catalog-sourced quizzes, snapshot repeats data already in `catalog_questions`. **This is the primary storage/network inefficiency today** — not the catalog table itself.

**If catalog moves local:** new rows should store **`question_id` + `question_source` + `position` + optional slim metadata**; snapshot only for user questions or historical compatibility.

---

### 3.5 `quiz_responses`

**Purpose:** Graded/draft answers per quiz question.

| Column | Role |
|--------|------|
| `question_id`, `question_source` | Identity |
| `quiz_id`, `quiz_question_id` | Link to quiz |
| `user_answer`, `correct_answer`, `is_correct` | Attempt data |
| `answered_at`, `time_spent_seconds` | Timing |
| `metadata` | e.g. `{ app_source: 'relational', draft: true }` |

**Must stay in Supabase.** Could store `correct_answer` as optional denormalization (today it is stored at write time in `useRelationalData.ts` upsert).

---

### 3.6 User mistake / analytics tables

| Table | Role |
|-------|------|
| `user_questions` | User-logged mistakes (full content, user RLS) — **not** a separate mistakes table |
| `user_stats` | Gamification counters |
| `calendar_events` | Planned quizzes; may embed question refs in `metadata` |

**Mistake review (catalog misses):** derived client-side from `quiz_responses` (catalog) + catalog preview metadata — see `src/hooks/useReviewMistakes.ts`.

**Analytics RPC:** `question_bank_completed_answer_summary()` exists but client primarily uses direct `quiz_responses` SELECT (`src/lib/officialPracticeLatestCache.ts`).

---

### 3.7 Storage buckets

| Bucket | Usage |
|--------|--------|
| `question-images` | Paths `catalog/{questionId}/{kind}/{uuid}.webp` and `users/{userId}/{questionId}/{kind}/{uuid}.webp` (`src/lib/questionImageStorage.ts`) |

Images are **not** inlined in catalog rows; loaded via signed URLs on demand (`hydrateQuestionImagesForQuestion`).

---

### 3.8 RPCs, functions, edge functions touching catalog

| Name | Touches catalog? |
|------|------------------|
| `search_question_previews` | Yes — UNION `user_questions` + `catalog_questions` |
| `question_bank_completed_answer_summary` | Indirect — `quiz_responses` only |
| `bump_catalog_meta` | Trigger on `catalog_questions` |
| `satlog_is_catalog_admin` | Admin gate for catalog mutations |
| `get_next_quiz_number` | Quizzes only |
| Edge `quiz-ai-analysis` | Reads `quiz_questions.question_snapshot` + `quiz_responses` — **does not read `catalog_questions`** |
| Edge `analytics-report-analysis` | Analytics AI — uses client-built input, not catalog table directly |

---

## 4. Current frontend data flow

### 4.1 Central hooks and libraries

| File | Responsibility |
|------|----------------|
| `src/hooks/useCatalogGlobal.ts` | Catalog preview load, IndexedDB persist, shared in-memory cache, realtime, admin CRUD |
| `src/lib/catalogPreviewPersistentCache.ts` | IndexedDB `satlog-catalog` store |
| `src/lib/questionDetailFetch.ts` | Full row fetch: `fetchCatalogQuestionDetail(s)`, `fetchUserQuestionDetails`, `hydrateFullQuestionsInOrderForQuiz` |
| `src/lib/questionDataCache.ts` | In-memory detail + search preview cache |
| `src/hooks/useRelationalData.ts` | Quizzes list/detail, upsert, `ensureDetail`, analytics responses |
| `src/lib/dataAccess/relationalMappers.ts` | DB row → legacy quiz shape |
| `src/lib/quizDetailCache.ts` | In-memory hydrated quiz detail per tab |
| `src/lib/quizListCache.ts` | Session quiz list dedupe |
| `src/lib/officialPracticeLatestCache.ts` | Catalog attempt summary from `quiz_responses` |
| `src/lib/questionSourceUtils.js` | `question_source` / analytics source rules |
| `src/lib/questionSearchRpc.ts` | `search_question_previews` RPC wrapper |
| `src/app/App.jsx` | **Route-gated** data loading (lines 608–754) |

### 4.2 Route gating (`src/app/App.jsx`)

| Route(s) | Catalog preview | User questions | Quiz list scope | Quiz responses (analytics) |
|----------|-----------------|----------------|-----------------|----------------------------|
| `/selector`, `/drills`, `/review-mistakes`, `/analytics` | Yes | No | active or all | Analytics only on `/analytics` |
| `/history`, `/history/:id`, `/calendar` | No | No | `all` | No |
| `/questions` | No | Yes | active | No |
| `/quiz`, `/quiz/:id` | No | No | active | No |

Catalog hook: `useGlobalCatalogQuestions({ enabled: needsCatalogPreviewCaches, catalogMode: 'preview' })`.

---

## 5. Feature-by-feature audit

### 5.1 Starting a quiz (Question Bank / Selector)

**Files:** `src/pages/QuestionSelector.jsx`, `src/lib/questionDetailFetch.ts`, `src/features/quiz/QuizManager.jsx`, `src/app/App.jsx`

**Flow:**
1. Page loads catalog **previews** via `useGlobalCatalogQuestions` (already in memory from route mount).
2. User selects question ids from preview list.
3. `launchQuizWithSetup` calls `hydrateFullQuestionsInOrderForQuiz` → `fetchCatalogQuestionDetails` batched (chunks of 120) from `catalog_questions` with `FULL_CATALOG_COLUMNS`.
4. Images signed via `hydrateQuestionImagesForQuestions`.
5. `QuizManager.createNewQuiz` + `addQuiz` → `useRelationalData.upsertData` writes snapshots to `quiz_questions`.

**Needs full content?** Yes, at start.  
**Needs catalog table?** Yes today for hydration; previews already local in memory.  
**Over-fetching?** Full catalog SELECT only for **selected** ids (good). Preview list already loaded (~125 rows lightweight).  
**Caching:** Preview cached (memory + IndexedDB); full detail in `questionDataCache` per id.  
**Repeated requests?** Re-starting with same ids hits detail cache within session.

---

### 5.2 Starting a practice drill

**Files:** `src/pages/DrillsPage.jsx`, `src/lib/drillUtils.ts`, `src/lib/questionDetailFetch.ts`

**Flow:** Filter catalog **previews** client-side → pick random subset → `hydrateFullQuestionsInOrderForQuiz` → start quiz.

**Same Supabase pattern as selector** for full content. Metadata filtering uses preview fields only (efficient).

---

### 5.3 Quiz History summary list

**Files:** `src/pages/QuizHistory.jsx`, `src/hooks/useRelationalData.ts`, `src/lib/quizListCache.ts`

**Flow:** `useRelationalAllQuizzes({ listScope: 'all' })` → SELECT `quizzes` with `QUIZ_HISTORY_LIST_SELECT_COLUMNS` (includes `metadata` for answered counts, **excludes** `ai_analysis_json`).

**Catalog queries:** **None** for list view.

**Over-fetching?** List is slim by design. `metadata` on every row can be heavy for users with many quizzes — acceptable for 113 rows today.

---

### 5.4 Viewing one completed quiz

**Files:** `src/pages/QuizHistory.jsx` (`handleEditQuiz`, route `useLayoutEffect`), `ensureDetail` in `useRelationalData.ts`

**Flow:**
1. Navigate to `/history/:legacy_quiz_id`.
2. List row matched from in-memory quiz list (no questions array).
3. `handleEditQuiz` → `quizManager.ensureQuizDetail(quiz.id)`.
4. `ensureDetail` parallel fetch: `quiz_questions`, `quiz_responses`, full `quizzes` row (incl. `ai_analysis_json`).
5. `buildQuizWithDetail` hydrates from **`question_snapshot`**, not `catalog_questions`.
6. Signed URLs for images in snapshot paths.

**Catalog queries:** **None** when snapshots complete.  
**Caching:** `quizDetailCache` keyed by relational uuid — revisiting same quiz in session = **zero Supabase reads** unless force refresh.

---

### 5.5 Reviewing mistakes

**Files:** `src/hooks/useReviewMistakes.ts`, `src/pages/ReviewMistakesPage.jsx`, `src/lib/officialPracticeLatestCache.ts`

**Catalog misses flow:**
1. `loadOfficialPracticeData` → `quiz_responses` WHERE `question_source = 'catalog'`.
2. Build unresolved miss list from summary + latest attempt maps.
3. Join previews from `getCatalogSharedPreviews()` (memory).
4. Fallback: batched `catalog_questions` SELECT preview columns for missing ids.

**Logged mistakes:** from `user_questions` previews (shared cache or DB).

**Full question fetch:** When launching review quiz, uses same hydration path as selector (needs confirmation in `ReviewMistakesPage` — pattern matches `QuestionSelector` via `onStartQuiz` in App).

---

### 5.6 Analytics page

**Files:** `src/pages/AnalyticsPage.jsx`, `src/features/analytics/analyticsSnapshot.js`, `src/features/analytics/useAnalyticsDashboard.js`, `src/app/App.jsx`

**Data loaded on `/analytics`:**
- Catalog preview (all 125 rows) via `useGlobalCatalogQuestions`
- Filtered to `catalogQuestionsAttempted` (preview rows with graded `questionAnswers`)
- `useQuestionAnswers` → all catalog `quiz_responses` with quiz linkage
- `completedQuizzes` / `allQuizzes` (list rows; may lack question bodies until aggregated from snapshots in analytics code)

**Needs full questions?** **No** for charts — uses section/domain/difficulty from preview + graded outcomes from responses/completed quiz questions.  
**Over-fetching?** Loads **entire** catalog preview though only **attempted** subset needed (~125 rows today — small but scales poorly).  
**Caching:** Same catalog cache as other routes.

---

### 5.7 Question bank browsing

**Files:** `src/components/QuestionBank.jsx`, `src/hooks/useQuestionBankDeepSearch.ts`, `src/lib/questionSearchRpc.ts`

- Local filter on cached previews.
- Deep search (≥3 chars): RPC `search_question_previews` hits **Postgres full-text scan** on catalog + user tables.

---

### 5.8 User logged mistakes

**Files:** `src/pages/QuestionLogger.jsx`, `src/hooks/useUserQuestions.ts`

- Full user content in `user_questions` (Supabase).
- Preview-first load; `fetchUserQuestionDetail` on edit.
- **Must remain in Supabase** if catalog goes local.

---

### 5.9 Saved quiz state / Resume / Save and Exit

**Files:** `src/lib/quizLifecycle.js`, `src/pages/QuizPage.jsx`, `useRelationalData.ts` upsert

- Autosave writes `quizzes.metadata` + replaces `quiz_questions` + `quiz_responses`.
- Resume: `loadQuizDetailForStart` → `ensureQuizDetail` → snapshots.
- Session flag: `sessionStorage` `satlog:quiz:{id}:resumeRoute` in App.jsx.

**Catalog on resume:** Not required if snapshots intact.

---

### 5.10 AI quiz analysis

**Files:** `supabase/functions/quiz-ai-analysis/index.ts`, `src/pages/QuizHistory.jsx`

- Edge function loads quiz row + `quiz_questions` (snapshots) + `quiz_responses`.
- Builds excerpts from snapshot text; **never queries `catalog_questions`**.

**Local catalog impact:** Must keep snapshots **or** enrich edge function to resolve ids from bundled catalog (service role not needed for client-side generation if analysis stays client-triggered with payload — today server reads DB snapshots).

---

### 5.11 Import / export

**Files:** `src/pages/AccountPage.jsx`

- Export includes `user_questions`, `quizzes`, `quiz_questions` (with snapshots), `quiz_responses` — **not** global catalog.
- Catalog import/admin via `AdminPage` + `useGlobalCatalogQuestions` upsert.

---

### 5.12 Image / media loading

- Storage paths in DB; signed URL fetched per path when hydrating (`getQuestionImageSignedUrl`, 1h TTL, in-memory dedupe).
- `.webp` loaded **when question is hydrated/rendered**, not on catalog preview load.
- Inline SVG/HTTP URLs may be stored inside snapshots (`shouldPersistInlineSnapshotImage`).

---

### 5.13 Admin catalog editing

**Files:** `src/pages/AdminPage.jsx`, `useCatalogGlobal.ts`, `QuestionLogger.jsx`

- Admin list uses **preview columns only**; edit opens `fetchCatalogQuestionDetail` for full row.
- Mutations: upsert/update/delete `catalog_questions` + storage uploads.

**If catalog goes local:** admin workflow must move to repo PR + deploy (or a build script), unless keeping admin API.

---

## 6. Current network / request behavior

Behavior below assumes authenticated user, cold-ish session (no in-memory cache), IndexedDB catalog cache valid unless noted.

| Flow | Typical Supabase REST requests |
|------|--------------------------------|
| **Open Quiz History list** | 1× `quizzes` SELECT (history columns × N quizzes). **No** `catalog_questions`. |
| **Press View on quiz A** | 3× parallel: `quiz_questions`, `quiz_responses`, `quizzes` (full row). Optional 1× `quizzes` SELECT for `ai_analysis_json` if missing. **No** catalog. |
| **Press View on quiz B** | Same 3 requests unless A's detail evicted; each quiz cached separately in `quizDetailCache`. |
| **Reopen quiz A** | **0** requests if cache hit (in-memory). |
| **Start new quiz (10 catalog Qs)** | Preview already loaded. 1× batched `catalog_questions` IN (...) full columns (≤120 ids). 0–N signed URL requests for images. Save: 1 upsert quiz + delete/insert `quiz_questions` + `quiz_responses`. |
| **Start drill** | Same hydration pattern as quiz start. |
| **Open Analytics** | 1× `catalog_meta`; 1× catalog preview SELECT (skipped if IndexedDB version match); 1× `quiz_responses` (catalog); 1× `quizzes` list; optional legacy id map query. **No** full catalog body fetch. |
| **Open Question Selector** | Same catalog preview path as analytics + 1× `quiz_responses` for practice summary when `useQuestionBankAnswerSummary` enabled. |
| **Review mistakes** | `quiz_responses` (via practice cache) + catalog preview (shared) + possible batched catalog preview for miss ids not in memory. |
| **App first visit to gated route** | Catalog: `catalog_meta` + preview SELECT (~125 rows). Realtime: websocket subscription to `catalog_questions` changes. |

### IndexedDB usage

Only **`src/lib/catalogPreviewPersistentCache.ts`** uses IndexedDB (`satlog-catalog`). Quiz detail and question detail are **in-memory only** (lost on refresh).

### Repeated full catalog fetch?

- **Preview (125 rows):** Once per session per catalog version mismatch — not full text (~14 KB preview_text total in DB).
- **Full content:** On-demand per question id batch, not whole table — unless admin or bulk export.

---

## 7. Proposed local question bank architecture

### 7.1 Options compared

| Approach | Pros | Cons |
|----------|------|------|
| **A. Single TS module** | Type-safe, tree-shakeable exports | Large bundle if not split |
| **B. JSON imported** | Easy export from Supabase | No types unless generated |
| **C. Split by section/domain** | Code-split friendly | More loader complexity |
| **D. Static assets (CDN/public)** | Zero bundle impact | Extra HTTP; needs versioning |
| **E. Generated id map + lazy chunks** | Best scale | Requires build pipeline |

### 7.2 Recommended shape (hybrid)

```
src/data/catalog/
  catalogVersion.ts          # export const CATALOG_VERSION = 9
  catalogMetaIndex.ts        # id → { section, domain, questionType, difficulty, previewText, ... }
  questions/                 # lazy chunks, e.g. by section
    math.ts
    reading-writing.ts
  catalogLookup.ts           # getCatalogQuestion(id), getCatalogPreview(id)
scripts/catalog/
  export-from-supabase.mjs   # one-time / periodic export
  validate-ids.mjs           # CI: all quiz question_ids resolve
```

**Best file format:** Generated **TypeScript** from export script (types + JSON-like literals), with **lazy dynamic imports** per section for full bodies.

**Best folder structure:** `src/data/catalog/` (committed generated output) + `scripts/catalog/` (generators).

**Question id strategy:** **Keep existing text ids** (`catalog-{timestamp}-...`) — do not renumber. Stability is required for 419+ existing `quiz_questions` / `quiz_responses` rows.

**Historical accuracy:** Old quizzes resolve content by:  
1) `question_snapshot` if present (legacy), else  
2) local catalog by `question_id`, else  
3) show "question unavailable" UI.

**Images:** Keep in Supabase Storage **or** copy to `public/catalog-images/` with path rewrite — **needs confirmation** on licensing/size (33 catalog webp today). Signed URL flow can remain for storage-backed paths.

**Updates:** Edit JSON/TS via script → bump `CATALOG_VERSION` → deploy. Remove dependency on `catalog_meta` when fully migrated.

**Bundle size:** At 125 questions / ~203 KB text, eager bundle is acceptable; use code-splitting when bank grows (target: metadata index eager ~15–30 KB, full bodies lazy).

**IndexedDB:** Optional later for metadata; **less critical** if metadata ships with bundle (no network). Can remove `catalogPreviewPersistentCache` once local.

**`catalog_meta`:** Useful only during dual-read; eventually **remove** or repurpose as optional remote version check for emergency hotfixes.

**Supabase catalog table:** Phase out writes; keep read-only replica optional during migration; drop when resolver proven.

---

## 8. Proposed database model (user-data-first)

### 8.1 Target state

**`quizzes`** — unchanged role (session + results + `metadata` UI state + `ai_analysis_json`).

**`quiz_questions` (new writes):**

```text
id, quiz_id, user_id, question_id, question_source, position,
optional: catalog_version_at_attempt, section, domain, difficulty  -- slim analytics fallback
NO question_snapshot for catalog source when local bank active
FULL question_snapshot OR fk to user_questions for user source
```

**`quiz_responses`** — keep separate from `quiz_questions`:

- Supports analytics queries without joining snapshots.
- Stores attempt truth: `user_answer`, `is_correct`, `correct_answer` (denormalized ok), timing.

**Merge quiz_questions + quiz_responses?** **No** — current separation works; merging would complicate partial saves and analytics.

**Snapshot needed?**  
- **Catalog (new):** No, if local catalog versioned.  
- **User questions:** Yes (full content).  
- **Legacy rows:** Keep snapshots forever or backfill lazily.

**Recompute correctness?** Can recompute from local `correctAnswer` for catalog ids; **keep storing `is_correct`** for historical integrity if catalog answer key changes (rare but catastrophic if recomputed).

**Metadata snapshot at attempt time:** Store **`catalog_version`** + taxonomy fields optional for analytics if local catalog changes domains later.

### 8.2 Duplication today (confirmed)

| Data | Stored in | Also in |
|------|-----------|---------|
| Question text/choices | `catalog_questions` | Every `quiz_questions.question_snapshot` for catalog quizzes |
| Correct answer | catalog + snapshot | `quiz_responses.correct_answer` |
| Taxonomy | catalog + snapshot | derivable from local catalog |

Estimated redundant catalog content in snapshots: ~419 catalog snapshots × ~3 KB ≈ **1.2+ MB** duplicated across quiz history (grows with usage).

---

## 9. Feature impact after change

| Feature | Current Supabase | After local catalog | Request reduction |
|---------|------------------|---------------------|-------------------|
| Quiz History list | `quizzes` only | Same | None |
| View completed quiz | snapshots | snapshots OR local resolve | None (legacy); less snapshot payload over time |
| Start official quiz | preview + full SELECT ids | preview from bundle + local full | **Eliminates catalog SELECT** |
| Drills | same | same | **Eliminates catalog SELECT** |
| Review mistakes | preview + partial catalog SELECT | local preview index | **Eliminates catalog SELECT** |
| Analytics | full preview SELECT | local index + attempted ids | **Eliminates catalog SELECT** |
| Question bank browse | preview + RPC search | local index + client search / offline index | **Eliminates preview SELECT + RPC** |
| User logged mistakes | `user_questions` | unchanged | None |
| AI analysis | snapshots in DB | snapshots OR server-side local mirror | Edge function needs snapshot or bundled read |
| Resume quiz | snapshots | same / local resolve | None |
| Save and Exit | writes snapshots | slimmer writes for catalog | **Smaller writes** |
| Admin edit | Supabase CRUD | git + deploy | Admin model change |

### Risks by feature

- **AI analysis edge function:** Depends on snapshot text today — must bundle catalog in edge or pass client payload.
- **Deep search:** Must move to client index or embed search library (FlexSearch/MiniSearch).
- **Realtime catalog sync:** Becomes unnecessary; remove channel.
- **Mixed quizzes:** `question_source` per row already handles user vs catalog.

### Files likely to change

- `src/hooks/useCatalogGlobal.ts` — replace network load with local provider
- `src/lib/questionDetailFetch.ts` — catalog branch reads local map
- `src/lib/questionSearchRpc.ts` — client search or hybrid
- `src/hooks/useRelationalData.ts` — slim `compactQuestionSnapshot` for catalog
- `src/app/App.jsx` — route gating / remove catalog loading flags
- `supabase/functions/quiz-ai-analysis/index.ts` — resolver
- `src/pages/AdminPage.jsx` — workflow change
- Remove or gate `src/lib/catalogPreviewPersistentCache.ts`

---

## 10. Migration and compatibility plan

### Phase 0 — Export & verify (no prod behavior change)

1. Export `catalog_questions` via SQL or script (`scripts/catalog/export-from-supabase.mjs` — to be written).
2. Generate `src/data/catalog/*` + `CATALOG_VERSION` matching `catalog_meta.version`.
3. CI script: every distinct `quiz_questions.question_id` WHERE `question_source='catalog'` exists in local map (419 ids).
4. CI script: every `quiz_responses.question_id` catalog id resolves.

### Phase 1 — Dual read

1. Add `LocalCatalogProvider` tried first; fallback Supabase `fetchCatalogQuestionDetail`.
2. Feature flag `VITE_CATALOG_SOURCE=local|supabase|dual`.
3. Log mismatches (hash compare id + correctAnswer + questionText length).

### Phase 2 — Slim writes

1. New saves: catalog `quiz_questions` rows **without** `question_snapshot` (or minimal `{ id, origin, catalog_version }`).
2. `buildQuizWithDetail`: if snapshot null and source catalog → local resolver.
3. Keep writing snapshots for `question_source='user'`.

### Phase 3 — Stop catalog network reads

1. Disable `useGlobalCatalogQuestions` network path for students.
2. Remove realtime subscription.
3. Analytics/selector use local preview index only.

### Phase 4 — Database cleanup (optional, later)

1. Stop admin writes to `catalog_questions` (RLS deny insert for all; service role export only).
2. Drop `catalog_meta` trigger when no longer needed.
3. **Do not** mass-delete old snapshots without backup.
4. Optional: column `quiz_questions.catalog_version` backfill null.

### RLS / edge updates

- RLS: catalog SELECT can remain for transition; eventually restrict to admin/service.
- Edge `quiz-ai-analysis`: add local catalog reader **or** require snapshots for legacy + local file in function bundle.

### Rollback

- Flip `VITE_CATALOG_SOURCE=supabase`.
- Keep `catalog_questions` untouched until confidence high.

---

## 11. Performance comparison

| Dimension | Current | Local catalog + slim quiz rows |
|-----------|---------|--------------------------------|
| Initial app load (home) | No catalog | No catalog (same) |
| First `/selector` visit | 2 requests (meta + preview) + WS | 0 catalog requests; parse bundled index (~15–30 KB gzipped estimate) |
| Quiz History list | 1 quiz query | Same |
| View completed quiz | 3 queries; ~N KB snapshots | 3 queries; snapshots shrink over time for new quizzes |
| Start quiz (10 Q) | 1 batched catalog full SELECT | 0 network; local map + image sign URLs only |
| Analytics | preview SELECT + responses + quizzes | responses + quizzes only |
| Supabase read volume | Low–medium catalog reads per user session | **Near zero catalog reads** |
| Browser memory | Preview array + caches | Similar; optional smaller without duplicate preview fetch |
| Bundle size | Smaller | +~200 KB full bank today (acceptable); split when >~1 MB |
| Cache complexity | IndexedDB + meta version + memory | **Simpler** (version = app deploy) |
| Offline | Partial (IndexedDB preview) | **Strong** for catalog browse/quiz start |
| Update latency | Admin SQL instant | Deploy required |
| Write amplification | Large snapshots every save | **Much smaller** quiz_question rows |

---

## 12. Risks and tradeoffs

### Moving catalog to codebase

| Risk | Detail |
|------|--------|
| Larger frontend bundle | ~203 KB text at 125 Q; grows with bank |
| Public exposure | Full SAT content in client bundle (already SELECTable by any authenticated user today) |
| Update friction | Content fixes require deploy, not SQL |
| Version mismatch | Old attempts vs new catalog — mitigate with `catalog_version` + keep snapshots for legacy |
| Stable ids forever | ids like `catalog-1778444850846-141799-0` must never change |
| Image path drift | 33 images in storage; local paths must stay consistent |
| Search regression | RPC search is server-side today |
| Admin workflow | Loses in-app catalog editor unless rebuilt |
| Licensing | **needs confirmation** — ensure redistribution in repo complies with SAT/content rights |
| Edge AI | Function assumes DB snapshots |

### Keeping Supabase catalog

| Risk | Detail |
|------|--------|
| Repeated preview fetch | Every new device / cache invalidation |
| Realtime overhead | Unnecessary for static bank |
| Snapshot bloat | **Primary cost driver** as usage grows |
| Operational complexity | `catalog_meta`, triggers, RLS admin path |
| Scale | Full-table preview SELECT grows linearly with bank size |

---

## 13. Recommendation

**Adopt a hybrid architecture:**

1. **Move official SAT catalog content to versioned local generated modules** (metadata index eager, full questions lazy-loaded).
2. **Keep Supabase for all user-specific data:** `quizzes`, `quiz_responses`, `user_questions`, storage images (short term), AI JSON, calendar, stats.
3. **Stop writing full `question_snapshot` for new catalog-sourced `quiz_questions`**; resolve from local catalog at read time; retain snapshots for legacy rows and all user-sourced questions.
4. **Deprecate** student-facing `catalog_questions` SELECT, IndexedDB catalog cache, and realtime catalog channel after dual-read validation.
5. **Repurpose or remove** `search_question_previews` for catalog leg (client-side search).

**Why not Supabase-only optimization?** You can shrink snapshot writes and tighten caching without moving catalog — that fixes storage/write cost but **still** fetches preview from network on every fresh session. Given the bank is static and small, local bundling is simpler long-term than maintaining `catalog_meta` + IndexedDB + realtime.

**Why not full removal of Supabase quiz tables?** User history, RLS, AI persistence, and multi-device sync require Supabase (or another backend).

### Recommended final data model (steady state)

- **`catalog_questions`:** absent or admin-only archive (not in hot path).
- **`user_questions`:** full content, user RLS (unchanged).
- **`quizzes`:** session + results + metadata + AI (unchanged).
- **`quiz_questions`:** `question_id`, `question_source`, `position`, optional `catalog_version`, optional slim taxonomy; **snapshot only for `user`/`legacy`**.
- **`quiz_responses`:** unchanged (source of truth for graded attempts).
- **Local `src/data/catalog/`:** authoritative static content + `CATALOG_VERSION`.

---

## 14. Exact implementation plan (if approved later)

### Step 1 — Export pipeline

- **Create** `scripts/catalog/export-from-supabase.mjs` (read-only service key locally).
- **Create** `src/data/catalog/catalogVersion.ts`, `catalogMetaIndex.ts`, section chunks.
- **Create** `src/lib/localCatalog.ts` with `getCatalogPreview`, `getCatalogQuestion`, `resolveQuestionForQuiz`.

### Step 2 — Read path dual stack

- **Modify** `src/lib/questionDetailFetch.ts` — catalog branch calls `localCatalog`.
- **Modify** `src/hooks/useCatalogGlobal.ts` — load from local for students; Supabase for admin until cutover.
- **Modify** `src/hooks/useReviewMistakes.ts` — remove fallback `catalog_questions` SELECT when local hit rate 100%.

### Step 3 — Write path slimming

- **Modify** `compactQuestionSnapshot` in `src/hooks/useRelationalData.ts`.
- **Modify** `buildQuizWithDetail` to resolve catalog questions without snapshot.

### Step 4 — Search & analytics

- **Modify** `src/lib/questionSearchRpc.ts` / `useQuestionBankDeepSearch.ts` — client search for catalog.
- **Modify** `src/app/App.jsx` — remove catalog Supabase loading gates.

### Step 5 — Edge & admin

- **Modify** `supabase/functions/quiz-ai-analysis/index.ts` — bundle minimal catalog excerpts or read snapshots for legacy.
- **Modify** `src/pages/AdminPage.jsx` — document git-based workflow.

### Step 6 — Database (later migrations)

- Optional: `quiz_questions.catalog_version text`.
- Optional: relax NOT NULL on `question_snapshot` for catalog rows (needs confirmation of existing constraints).
- Do **not** drop `catalog_questions` until one release cycle stable.

### Rollback

- Env flag back to Supabase reads.
- Re-enable snapshot writes via flag.

### Manual Network tab verification checklist

1. Open `/selector` — **no** `catalog_questions` request.
2. Start 5-question quiz — **no** `catalog_questions` request; quiz upsert only.
3. Open `/history` — `quizzes` only.
4. View quiz — `quiz_questions` + `quiz_responses`; bodies render.
5. Open `/analytics` — no catalog requests; `quiz_responses` present.
6. Hard refresh on `/drills` — still no catalog network.
7. Complete quiz — new `quiz_questions` rows lack large snapshot payload (inspect row size in Supabase dashboard).

---

## 15. Cleanup opportunities

| Item | Location | Why |
|------|----------|-----|
| Dead audit stub | `src/lib/catalogFetchAudit.ts` | Explicit no-op; remove or wire up |
| Duplicate path entries | `src\hooks\useRelationalData.ts`, `src\pages\QuizHistory.jsx` (backslash paths in git status) | Windows duplicate tracking — normalize to single path |
| IndexedDB catalog cache | `src/lib/catalogPreviewPersistentCache.ts` | Redundant if catalog bundled |
| Realtime catalog bus | `useCatalogGlobal.ts` `catalogRealtimeBus` | Unnecessary for static bank |
| Deprecated `catalogMode: 'admin'` | `useCatalogGlobal.ts` — admin still preview-only | Confusing; admin uses detail fetch on edit |
| Deprecated `useRelationalQuestionAnswers.upsertData` | `useRelationalData.ts` | Legacy `question_answers_hook` |
| `question_bank_completed_answer_summary` RPC | Postgres | Client uses direct SELECT; RPC may be unused — **needs confirmation** |
| `getQuizSourceDisplayLabel` deprecated | `questionSourceUtils.js` | Naming cleanup |
| `catalog` vs `official` naming | Various (`officialPracticeLatestCache`, `isCatalogQuestionPreview`) | Document canonical term: **catalog** |
| Diagnostic SQL (untracked) | `scripts/sql/quiz_integrity_diagnostics.sql` | Keep as ops tool, not prod code |
| System test lab catalog tests | `src/features/system-test-lab/` | Update after migration |
| `content_hash` always null | `catalog_meta` | Populate in export script or drop column later |

**Do not delete** snapshot backfill logic until migration complete.

---

## 16. Open questions

1. **Content licensing:** Is committing the full SAT question bank to the git repo permitted for your use case?
2. **Target catalog size:** Will the bank stay ~125 questions or grow to thousands (affects bundle vs lazy chunk strategy)?
3. **Images:** Move catalog images to static `/public` assets vs keep Supabase signed URLs?
4. **Admin workflow:** Should admins retain in-app editing (requiring Supabase or a CMS) or is git-only acceptable?
5. **`content_hash`:** Should export script populate `catalog_meta.content_hash` during transition, or skip meta entirely?
6. **Edge AI hosting:** Should `quiz-ai-analysis` bundle catalog JSON, or should client send clipped question text (larger payload, no edge catalog)?
7. **Orphan `question_source=unknown` rows (2):** Manual inspection needed — do they block slim snapshot migration?
8. **Calendar planned quizzes:** `calendar_events.metadata` may embed question blobs — **needs confirmation** whether full questions are duplicated there (`QuestionSelector.jsx` lines 739–745 suggest local event metadata includes question objects).
9. **Offline-first requirement:** Is full offline quiz taking a explicit product goal (favors local catalog strongly)?
10. **Duplicate repo files** (`src\hooks\useRelationalData.ts` vs `src/hooks/useRelationalData.ts`): Are these identical copies on disk? **needs confirmation** on Windows OneDrive sync behavior.

---

## Appendix A — Key code references

| Topic | File |
|-------|------|
| Catalog preview columns | `src/hooks/useCatalogGlobal.ts` (`CATALOG_PREVIEW_COLUMNS`) |
| Full catalog fetch | `src/lib/questionDetailFetch.ts` (`FULL_CATALOG_COLUMNS`) |
| Snapshot persistence | `src/hooks/useRelationalData.ts` (`compactQuestionSnapshot`, `upsertData`) |
| Quiz detail hydration | `src/hooks/useRelationalData.ts` (`ensureDetail`, `buildQuizWithDetail`) |
| Route gating | `src/app/App.jsx` (lines 608–754) |
| Practice summary | `src/lib/officialPracticeLatestCache.ts` |
| Question source rules | `src/lib/questionSourceUtils.js` |
| AI analysis inputs | `supabase/functions/quiz-ai-analysis/index.ts` |
| Catalog meta migration | `supabase/migrations/20250612120000_catalog_meta.sql` |

## Appendix B — Glossary

| Term | Meaning in SatLog |
|------|-------------------|
| `catalog` / `official` | Shared SAT question bank (`catalog_questions`, `origin: 'catalog'`) |
| `legacy_quiz_id` | Client-facing quiz id stored on `quizzes.legacy_quiz_id` |
| `relationalId` | UUID `quizzes.id` |
| Preview | Lightweight row with `preview_text`, no passage body |
| Snapshot | JSON copy of question stored on `quiz_questions` at save time |

---

*End of audit.*

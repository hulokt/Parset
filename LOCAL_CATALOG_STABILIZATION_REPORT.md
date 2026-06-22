# Local Catalog Stabilization Report

**Date:** 2026-06-20  
**Scope:** Full repair pass after local SAT catalog migration regressions.

---

## Executive summary

The migration moved 2,985 official questions into bundled local artifacts but **did not align** with the app’s existing rendering and question-shape contracts. Symptoms (raw HTML, broken Math, empty choices, `Quiz N/A`, wrong RW prompt on Math, polluted previews, analytics gaps) came from **five root causes**:

1. **`sanitizeHtml` stripped MathML/SVG** — catalog questions use `<math>` and inline `<svg>`; the general-purpose sanitizer removed them or pages rendered choices as **plain text**.
2. **`QuizPage.normalizeQuestion` legacy heuristic** — any long `questionText` without `passageText` was treated as RW passage and replaced with *“Which choice completes the text…”* — **breaking Math** (long MathML stems).
3. **No single canonical adapter** — each path mapped local/export/snapshot shapes differently; pages assumed DB camelCase + MCQ `answerChoices` record.
4. **`handleStartQuiz` ignored `addQuiz` return value** — `quizNumber` stayed `null` → **Quiz N/A** in QuizPage heading.
5. **Analytics bank lookup keyed only by canonical hex id** — answers stored under legacy `catalog-*` ids did not join preview metadata.

Edge Function deploy was fixed separately: **`catalogLookup.json` removed**; frontend sends compact resolved excerpts per quiz.

---

## Screenshot symptoms → root causes

| Symptom | Root cause | Fix |
|--------|------------|-----|
| Raw `<p>`, `&nbsp;`, `&rsquo;` in choices | QuizPage/QuizHistory rendered choice HTML as plain text | `sanitizeQuestionHtml` + `dangerouslySetInnerHTML` on choices |
| MathML not rendering | `sanitizeHtml` stripped `<math>` | New `sanitizeQuestionHtml` allows MathML tags |
| SVG/graph broken or CSS in previews | SVG stripped; preview used naive tag strip | `sanitizeQuestionHtml` allows SVG; preview uses `alttext` + SVG strip |
| Preview shows `{stroke-linecap:…}` | SVG/CSS not removed before preview | Rebuilt `previewIndex` with improved extractor |
| Wrong RW prompt on Math | `normalizeQuestion` long-text split | `normalizeToAppQuestion` — split **only** for non-catalog RW |
| Quiz N/A | `setResumingQuizData(newQuiz)` before number assigned | Use `savedQuiz` from `addQuiz()` |
| Empty review modal choices | SPR items have no A–D; MCQ shape mismatch | Adapter sets `itemType`; modal handles SPR vs MCQ |
| Analytics domains incomplete | Legacy `catalog-*` answer ids not in bank map | `buildCatalogPreviewLookup()` indexes aliases |
| AI analysis 413 | 11MB `catalogLookup.json` in Edge bundle | Removed; frontend `resolved_questions` payload |

---

## Files changed (stabilization pass)

### New
| File | Purpose |
|------|---------|
| `src/lib/sanitizeQuestionHtml.ts` | Question renderer sanitizer (HTML + MathML + SVG) |
| `src/lib/canonicalQuestion.ts` | Single adapter: local / snapshot / user → `AppQuestion` |
| `src/lib/quizAiAnalysisPayload.ts` | Compact AI excerpts (prior pass) |
| `src/lib/quizAiAnalysisClient.ts` | Hydrate + build AI request payload (prior pass) |

### Modified — core
| File | Change |
|------|--------|
| `src/lib/previewText.ts` | Math `alttext`, entity decode, SVG/CSS strip for previews |
| `src/lib/localCatalog.ts` | Returns `normalizeToAppQuestion` output |
| `src/lib/questionDetailFetch.ts` | Catalog/user hydrate through canonical adapter |
| `src/hooks/useRelationalData.ts` | `buildQuizWithDetail` normalizes every question |
| `scripts/catalog/build-local-catalog.mjs` | Improved preview generation; no Edge JSON |
| `src/data/catalog/previewIndex.ts` | **Regenerated** (readable previews) |

### Modified — UI
| File | Change |
|------|--------|
| `src/pages/QuizPage.jsx` | Canonical normalize; MathML/SVG sanitizer; HTML choices; fix stem fallback |
| `src/pages/QuizHistory.jsx` | `sanitizeQuestionHtml` for passage/stem/choices/explanation |
| `src/components/common/QuestionReviewWorkspaceModal.jsx` | Same + SPR vs MCQ |
| `src/app/App.jsx` | `handleStartQuiz` uses `savedQuiz` with `quizNumber` |
| `src/features/analytics/analyticsSnapshot.js` | Alias-aware `buildCatalogPreviewLookup` |
| `src/index.css` | Math/SVG display rules for question HTML |

### Modified — Edge (prior pass, confirmed)
| File | Change |
|------|--------|
| `supabase/functions/quiz-ai-analysis/index.ts` | Client `resolved_questions`; no bundled catalog |
| `supabase/functions/quiz-ai-analysis/catalogLookup.json` | **Deleted** |

### Unchanged intentionally
- `catalog_questions` table (not dropped)
- Historical full `question_snapshot` rows (not deleted)
- Admin `useSupabaseCatalog: true` on AdminPage

---

## Supabase schema (live, via MCP)

| Table | Role | Notes |
|-------|------|-------|
| `catalog_questions` | Legacy admin catalog (125 rows) | **Not** used on student read paths |
| `catalog_meta` | Version bump trigger | **Not** fetched by students |
| `quizzes` | User quiz metadata | `quiz_number`, `ai_analysis_json`, etc. |
| `quiz_questions` | Per-quiz question refs | `question_snapshot` nullable; **`catalog_version` present live** |
| `quiz_responses` | Graded answers | Source of truth for correctness |
| `user_questions` | User-logged questions | Unchanged |

**Live counts (2026-06-20):**
- Catalog `quiz_questions`: 439 rows
- Slim catalog snapshots (no `questionText` in JSON): **20** (new saves working)
- Legacy full snapshots: remainder

**Migrations in repo:** `supabase/migrations/20250620120000_quiz_questions_catalog_version.sql`  
**Live status:** `catalog_version` column **already applied** on production (ahead of local CLI migration history). No destructive migration run.

**Duplicated full catalog content:** still in old `question_snapshot` rows (~419 legacy catalog rows with full text). New rows are slim by design.

---

## Canonical question adapter

**File:** `src/lib/canonicalQuestion.ts`

**Inputs supported:**
- Local official catalog (`origin: catalog`, export shape)
- Old full `question_snapshot`
- New slim snapshot + local resolver (`buildQuizWithDetail`)
- `user_questions` rows
- Legacy ids via `catalogIdAliases` + `resolveCanonicalCatalogId`

**Output (`AppQuestion`):** stable fields used everywhere:
`passageText`, `questionText`, `answerChoices` (A–D record), `options[]`, `correctAnswer`, `itemType` (`mcq`|`spr`), `explanation`, taxonomy, images.

**Wired through:**
- `questionDetailFetch` (preview modal, quiz start hydrate)
- `localCatalog.getCatalogQuestion(s)`
- `useRelationalData.buildQuizWithDetail`
- `QuizPage.normalizeQuestion`

---

## Feature behavior after fix

### Question Bank
- Loads **2,985** previews from local `previewIndex.ts`
- No student `catalog_questions` / `catalog_meta` fetch
- Previews use Math `alttext` / cleaned text (rebuilt)
- Eye/review → `fetchCatalogQuestionDetail` → canonical adapter → formatted modal

### Active quiz
- `quizNumber` assigned before navigation
- Questions normalized before display/resume
- Passage/stem/choices/explanation render HTML/MathML/SVG
- Math stems no longer replaced with RW template

### Quiz History
- Old quizzes: full snapshot → adapter → formatted HTML
- New slim quizzes: local catalog hydrate → adapter
- Orphan `catalog-*` ids: snapshot fallback unchanged
- AI analysis: idempotent; slim quizzes use frontend `resolved_questions`

### Analytics / Review Mistakes / Ranking
- Analytics joins answers to bank metadata via **alias map** (legacy ids resolve)
- Official practice filters unchanged (`question_source = catalog`)
- User stats remain in Supabase; ranking not moved local

### Edge Function
- Deploy package: `index.ts` + `prompt_v2.ts` (~41 KB)
- `npx supabase functions deploy quiz-ai-analysis` succeeds
- No full catalog bundle

---

## `catalog_questions` — safe to delete?

**No — not yet.**

| Check | Status |
|-------|--------|
| Student routes off Supabase catalog | ✅ |
| New slim saves | ✅ (20 live) |
| All historical ids resolve | ⚠️ ~92 orphan `catalog-*` ids rely on **snapshots only** |
| Admin CRUD | Still uses Supabase catalog |
| Alias coverage | 9,077 aliases; orphans without snapshot still need snapshots |

**Later cleanup:** revoke student SELECT → archive table → drop after orphan audit.

---

## Unresolved risks

1. **SPR free-response UI** — QuizPage still MCQ-oriented; SPR items show stem but may lack dedicated numeric input (pre-existing gap; review modal labels SPR).
2. **Large lazy chunks** — `math.ts` ~14MB bundled chunk; acceptable with dynamic import but first Math drill load is heavy.
3. **Official practice summary keys** — Still keyed by raw `question_id`; analytics **display** fixed via alias lookup, but summary cache may show duplicate keys until answers migrate to canonical ids on new saves.
4. **CLI migration history drift** — Production has `catalog_version`; local `supabase db push` may conflict — use MCP/dashboard for future DDL.

---

## Manual verification (Network tab)

| Action | Expected |
|--------|----------|
| Question Bank | No `catalog_questions` or `catalog_meta` |
| Preview modal | Local JS chunks only; formatted HTML/Math |
| Start quiz | No catalog Supabase; `quiz_number` in saved quiz row |
| Quiz heading | Shows `Quiz N` not `N/A` |
| Quiz History (old) | Formatted choices, not raw tags |
| Quiz History (new slim) | Local hydrate; formatted |
| Analytics | No catalog fetch; domain charts populate for legacy ids |
| Review Mistakes | No official catalog Supabase fetch |
| AI analysis | POST body includes `resolved_questions` for slim quizzes; `{ cached: true }` on reopen |
| Edge deploy | Only small TS files uploaded |

---

## Remaining Bug Fix Pass (2026-06-20)

Second stabilization pass after browser testing still showed Math preview spam, duplicated Math layout, persistent `Quiz N/A`, missing SPR input, broken status/sort UX, and no local-catalog video pipeline.

### Root causes

| Bug | Root cause |
|-----|------------|
| Math preview spam (`StartFraction…`, single letters, SVG/CSS) | `extractPlainPreviewFromHtml` preferred MathML `alttext` first; build script mirrored that |
| Math duplicated left/right | `getPassageTextRaw` used full Math `questionText` as passage when no image; right panel also rendered full stem |
| `Quiz N/A` still visible | `applyQuiz` kept stale `routeQuiz` without merging `quizNumber`; init effect could call `createNewQuiz` on routed quizzes; heading only read `quizData.quizNumber` |
| SPR broken | QuizPage only rendered MCQ `map()` — no SPR branch; grading used letter matching only |
| Status filter incomplete | UI lacked **Attempted**; filter logic only had granular Correct/Incorrect/Not Attempted |
| Static list order | Default sort was `unsolved-first`; Newest/Oldest sorts were misleading on catalog rows |
| No video links in local catalog | Settele script wrote Supabase only; build always set `explanationVideoUrl: null` |

### Files changed

| File | Change |
|------|--------|
| `src/lib/previewText.ts` | Stem-first Math preview; strip SVG/sr-only; prefer question sentences; humanized alttext fallback only |
| `src/lib/mathQuestionContent.ts` | **New** — split Math stem into stimulus (graph) vs prompt |
| `src/lib/sprAnswerGrading.ts` | **New** — SPR detect, normalize, numeric/fraction grading |
| `src/lib/quizQuestionPrep.js` | **New** — shuffle question order + MCQ choices for bank quizzes |
| `scripts/catalog/previewUtils.mjs` | **New** — shared preview logic for build |
| `scripts/catalog/build-local-catalog.mjs` | Uses previewUtils; reads `settele-video-enrichment.json` |
| `scripts/catalog/fill-settele-video-links.mjs` | Rewritten for local enrichment + dry-run report |
| `scripts/catalog/settele-video-enrichment.json` | **New** enrichment source consumed by build |
| `src/pages/QuizPage.jsx` | Math layout split; SPR input; Desmos panel; quiz number resolver; no duplicate create on route |
| `src/pages/QuizHistory.jsx` | SPR answer display + grading; Math prompt HTML |
| `src/pages/QuestionSelector.jsx` | Attempted filter; Random default sort; removed Newest/Oldest; quiz prep shuffle |
| `src/lib/questionBankUrlState.ts` | Sort/status URL enums updated |
| `src/app/App.jsx` | `applyQuiz` merges `quizNumber` + questions from fresher payload |
| `src/components/quiz/SprMathInput.jsx` | **New** — lazy MathLive for Math SPR |
| `src/components/quiz/MathCalculatorPanel.jsx` | **New** — collapsible Desmos (lazy) |
| `src/components/quiz/DesmosCalculatorInner.jsx` | **New** — loads Desmos API script on demand |
| `src/data/catalog/previewIndex.ts` | **Regenerated** with readable Math previews |
| `package.json` | Added `mathlive` dependency |

### Math preview extraction (now)

1. For Math, run `extractMathPromptHtml` — remove `<svg>`, `<figure>`, `sr-only`, inline CSS.
2. Convert remaining HTML to plain text (not alttext-first).
3. Pick best sentence: prefer `?` endings, then question-like starters (`What`, `Which`, …).
4. Only if text is still empty/too short, humanize MathML `alttext` (`StartFraction` → readable tokens).
5. Build script uses the same rules via `previewUtils.mjs`.

Example: `3f5a3602` preview is now *“What system of linear equations is represented by the lines shown”*.

### Active quiz Math layout (now)

- **Left panel:** `passageText` or extracted graph/stimulus HTML (`extractMathStimulusHtml`) + passage image.
- **Right panel:** `extractMathPromptHtml(stem)` — question prompt only.
- Math stems are **never** copied wholesale into the passage panel.

### Quiz N/A fix (now)

- `handleStartQuiz` still uses `savedQuiz` from `addQuiz()` (prior pass).
- **`applyQuiz`** merges `quizNumber` from newer payloads instead of keeping stale list rows.
- **QuizPage** `resolveQuizDisplayNumber()` checks `quizData`, `initialQuizData`, and metadata fallbacks.
- Init effect **skips `createNewQuiz`** when `quizId` matches `initialQuizData.id`.
- Effect syncs `quizNumber` when route payload arrives after first paint.

Live DB check (Supabase MCP): 111 in-progress/completed quizzes, **0** missing `quiz_number`.

### SPR answers (now)

- `SprMathInput` on QuizPage for `itemType === 'spr'` / no choices.
- Values stored in existing `userAnswers` / `question.userAnswer` map (same as MCQ).
- `evaluateSprCorrect()` compares normalized numeric/fraction/string forms.
- QuizHistory shows typed SPR value + correct answer; uses same grader for Correct/Missed badge.

### Math input component

- **MathLive** (`mathlive`, MIT) lazy-loaded when Math SPR input mounts.
- Plain `<input>` fallback for non-Math SPR or if MathLive fails to load.
- Saved value normalized via `normalizeSprAnswer()` (LaTeX fractions → `a/b`, etc.).

### Calculator / Desmos

- Collapsible **Graphing calculator** on Math quiz questions only.
- Lazy-loads Desmos API v1.9 script + `DesmosCalculatorInner` chunk (~1.2KB loader; Desmos fetched from CDN when opened).
- Optional `VITE_DESMOS_API_KEY`; defaults to Desmos public demo key.

### Attempted / Not Attempted status

- Computed from **`quiz_responses`** joined to **`quiz_questions`** (234 distinct catalog questions attempted in live DB).
- Question Bank uses existing `getQuestionStatus()` / official practice summary caches — no new table.
- Added **Attempted** filter (`status !== 'not-attempted'`).

### Default randomization

- URL default sort: **`random`** (Fisher–Yates shuffle of filtered list).
- Starting a quiz from Question Bank shuffles question order when sort is `random`; shuffles MCQ choice letters via `prepareQuestionsForQuiz()`.
- Explicit sorts (`unsolved-first`, `answered-at-latest`) preserve order.

### Settele video links (local pipeline)

1. `DRY_RUN=1 npm run settele:fill-videos` — reports candidates without writing.
2. `npm run settele:fill-videos` — Playwright lookups by SAT item id → writes `scripts/catalog/settele-video-enrichment.json`.
3. Optional `IMPORT_SUPABASE=1` seeds from existing `catalog_questions.explanation_video_url`.
4. `npm run catalog:build` merges enrichment into `explanationVideoUrl` on preview + full question rows.
5. Report written to `scripts/catalog/settele-video-report.json`.

No videos attached yet until enrichment is populated (run Settele script with credentials).

### Supabase schema changes

**None required** for this pass. Existing tables suffice:

- `quizzes.quiz_number` — numbering
- `quiz_questions` + `catalog_version` — slim catalog rows (33 with version in live DB)
- `quiz_responses` — attempt status for Question Bank filters

`catalog_questions` not dropped; student routes still avoid hot-path catalog reads.

### Manual verification checklist

**Question Bank**

- [ ] Math previews readable (no `StartFraction` / SVG spam)
- [ ] Status: All / **Attempted** / Not Attempted / Correct / Incorrect / Mixed / Flagged
- [ ] Sort: Random (default), Unsolved First, Answered at — **no Newest/Oldest**
- [ ] Eye modal: formatted question + video link when enrichment exists

**Active Quiz**

- [ ] Heading shows **Quiz #N** (not N/A) for new + resumed
- [ ] Math: graph left, prompt right — **no duplicate stem**
- [ ] MCQ choices formatted; SPR shows math/numeric input
- [ ] Graphing calculator toggles open (Math only)
- [ ] Save/resume/check/explanation/video still work

**Quiz History**

- [ ] SPR shows typed answer + correct value
- [ ] Old full-snapshot + new slim catalog quizzes both render

**Pipeline**

- [ ] `DRY_RUN=1 npm run settele:fill-videos` produces report
- [ ] After enrichment + `npm run catalog:build`, video URLs appear in modal/explanation

---

## Commands

```powershell
npm run catalog:build   # Regenerate previews + chunks after JSON/enrichment update
DRY_RUN=1 npm run settele:fill-videos   # Preview Settele lookup report
IMPORT_SUPABASE=1 npm run settele:fill-videos   # Seed enrichment from Supabase then lookup gaps
npm run build           # Verify compile
npx supabase functions deploy quiz-ai-analysis
```

---

## Remaining cleanup plan

1. Confirm all student flows in browser (checklist above)
2. Run Settele enrichment (batch with `BATCH=50`) and rebuild catalog
3. Optional: merge official practice summary under canonical ids
4. Revoke student SELECT on `catalog_questions`
5. Archive `catalog_questions` after admin workflow moves to repo-only rebuilds

---

## Math Tools, SPR, Video Link, and Console Cleanup Pass

**Date:** 2026-06-20

Focused repair for Math quiz tools, layout, quiz title, MathLive deprecation, Settele enrichment, and console hygiene.

### Calculator placement (why it was wrong)

The Desmos iframe was rendered **inside the question body** via `MathCalculatorPanel`, which permanently consumed vertical space in the prompt/choices column and was not closable. Desmos also logged an iframe security warning in the console.

**Fix:** Calculator and Reference are now **header tools** (desktop labels + mobile icons) beside Annotate / More. They open **floating, draggable, resizable modals** (`MathQuizTools.jsx` + `BasicCalculator.jsx`) that do not occupy question layout space. Open/closed state persists per quiz session in `sessionStorage` (`satlog:calc-open:*`, `satlog:ref-open:*`). Modals only appear when the current quiz/question is Math.

**Desmos:** The iframe embed was **removed**. Graphing calculator is disabled until an approved Desmos partnership/API exists. The internal basic calculator has no third-party embeds and produces **no Desmos console warnings**.

### Math layout (right-only working area)

Previously `extractMathStimulusHtml` split stem figures to the left panel while the full stem also rendered on the right, duplicating equations.

**Fix:** `mathQuestionContent.ts` now keeps the **full Math stem on the right** (prompt, choices, SPR, explanations). The left panel shows only explicit `passageText` / `passageImage` — not stem figures. Desktop split layout conditionally hides the left column when `shouldShowPassagePanel()` is false (Math default).

### Quiz title (`Quiz #N`)

Heading showed plain `Quiz` or `Quiz N/A` when `quizNumber` was missing from route/resume payloads before `quizManager.allQuizzes` loaded.

**Fix:** `resolveQuizDisplayNumber()` checks `quizNumber`, `quiz_number`, metadata, and **`quizManager.allQuizzes` by id**. Heading format is **`Quiz #66`**. While the quiz id is known but the number is still loading, shows **`Quiz …`** — never `N/A`. `App.jsx` `applyQuiz` merge preserves `quiz_number` from snake_case payloads.

### MathLive SPR warnings

`SprMathInput.jsx` used deprecated `mf.setOptions()`. Replaced with direct properties (`mf.smartMode = true`, `mf.ignoreSpacebarInMathMode = true`, `mf.readOnly = …`). `onChange` is stored in a ref to avoid remount loops.

### Browser extension console noise

Errors from extensions (e.g. Grammarly `chrome-extension://…/Grammarly.js`) are **not app bugs**. Debug app console issues in **Incognito with extensions disabled** so extension mutation loops do not mask real warnings.

### Settele script (why lookups timed out)

The script searched Settele using **`satItemId = questionId`** (8-char hex) only, with fragile selectors (`input.last()`, fixed button text). Settele's question bank often keys on **College Board UUIDs** (`uId`, `external_id`) rather than hex `questionId`. Timeouts were incorrectly written as `null`, marking "no video" when the UI never loaded.

**Fix:** `fill-settele-video-links.mjs` v2 tries lookup keys in order **`questionId` (Settele “Educator ID”) → `external_id` → `uId` → legacy `catalog-*` ids**, expands result rows, scrapes/clicks YouTube links, records enrichment metadata, saves debug artifacts on failure, and supports `HEADFUL=1`, `SLOWMO=250`, `DEBUG_SETTELE=1`, `DRY_RUN=1`, `FORCE=1`, `SETTELE_STORAGE_STATE=auth.json`.

**Root cause:** The old script searched only 8-char hex ids with fragile selectors and treated timeouts as “no video”. Settele’s UI labels hex `questionId` as **Educator ID** (Student ID is a different value). Search results appear after opening **Search the Question Bank**, but the YouTube explanation link may require a **logged-in member session** — use `IMPORT_SUPABASE=1` to seed known URLs, or save Playwright auth state while logged in and pass `SETTELE_STORAGE_STATE`.

### Video links in local catalog

Enrichment file (v2 `entries`) → `npm run catalog:build` → `explanationVideoUrl` on preview + full chunks → `canonicalQuestion.ts` → quiz explanation, history, review modals via `VideoExplanationControl`.

### Files changed (this pass)

| File | Change |
|------|--------|
| `src/pages/QuizPage.jsx` | Header calculator/reference; floating modals; desktop Math layout; `Quiz #N` heading |
| `src/components/quiz/MathQuizTools.jsx` | Floating tool modals + header buttons |
| `src/components/quiz/BasicCalculator.jsx` | Internal calculator (no Desmos) |
| `src/lib/mathQuestionContent.ts` | Math content right-only; no stem split |
| `src/components/quiz/SprMathInput.jsx` | MathLive direct properties (no `setOptions`) |
| `src/app/App.jsx` | Preserve `quiz_number` in route merge |
| `scripts/catalog/fill-settele-video-links.mjs` | Multi-key lookup, debug, enrichment v2 |
| `scripts/catalog/build-local-catalog.mjs` | Read v2 enrichment `entries` |
| Removed: `MathCalculatorPanel.jsx`, `DesmosCalculatorInner.jsx` | Desmos iframe embed |

### Manual verification checklist

**Math quiz:** Calculator + Reference in header; floating modal; no Desmos warning; content right-only; `Quiz #N` or `Quiz …`.

**SPR:** Works; no MathLive `setOptions` warnings; save/resume/grade OK.

**Settele:** Script finds videos with multi-key lookup; debug on timeout; `catalog:build` includes links; videos in explanations.

**Console:** Clean in Incognito/extensions-off; ignore Grammarly extension errors.

---

## Math Layout, Bluebook Tools, SAT ID, and Settele Repair Pass

**Date:** 2026-06-20 (second UI pass)

### Stretched Math layout (root cause)

After the prior pass hid the empty left “Passage” panel, Math questions rendered in a full-width `flex-1` column with no max-width — SPR inputs and MCQ choices stretched across the entire desktop viewport.

**Fix:** Math content uses a centered container (`max-w-[720px]`, `mx-auto`). Reading/Writing split-passage layout is unchanged.

### Math layout rules (after fix)

| Type | Layout |
|------|--------|
| Math MCQ | Centered main column; prompt + choices; no left panel; no duplication |
| Math SPR | Left: SAT **Student-produced response directions**; right: centered question + SPR input |
| Math with explicit passage | Left: passage only (unchanged) |
| R&W | Unchanged split-passage behavior |

### SPR directions

`SprDirectionsPanel.jsx` shows SAT-style bullets + examples table. Shown only for Math SPR via `shouldShowSprDirectionsPanel()`.

### Calculator modal (Bluebook-style)

- Header tools: **Calculator** + **Reference** (unchanged placement)
- Floating modal: dark header, drag handle, expand, close, resizable
- Tabs: **Graphing** | **Scientific**
- **Scientific:** `ScientificCalculator.jsx` (internal, no console warnings)
- **Graphing:** official Desmos **API** embed (`calculator.js` + `Desmos.GraphingCalculator`) — **not** an iframe. Requires `VITE_DESMOS_API_KEY`; without it, Graphing tab shows a clean placeholder (no Desmos iframe warning)

### Reference modal

`SatReferenceSheet.jsx` — circle/rectangle/triangle formulas, special right triangles, volume formulas, degree/radian/triangle facts. Floating modal matches calculator chrome.

### SAT question ID visibility

`getSatQuestionId()` / `SatQuestionIdLabel` — uses `questionBankItemId` or catalog `id`.

Shown in: Question Bank rows, review modal, active quiz (near question #), Quiz History meta.

### Preview text

`computePreviewText` no longer truncates at the first period. Incomplete prompts (e.g. “Which equation defines”) append useful MathML `alttext` when available. Question Bank list shows up to 18 words.

### Settele script

**Root cause (timeouts):** Two issues compounded:
1. **False “term on page”** — `document.body.textContent` matched the search **input value** before results loaded, so the script kept polling until timeout.
2. **Misclassification** — When the Educator ID row appeared, a nav-level YouTube icon (outside the result row) sometimes made `hasYt` true while clicks never yielded a URL.

**Fix:** `searchResultVisible()` requires the term inside a result row with **Educator ID** or **Student ID**. If the row is visible but no YouTube URL can be extracted → `login_required_for_video` (not `timeout` or `no_video`). Post-deadline grace + reclassification after timeout.

**Lookup key:** `questionId` (hex Educator ID, e.g. `ac472881`) is primary; also tries `external_id`, `uId`, legacy `catalog-*` ids.

**Verified:** `node scripts/catalog/fill-settele-video-links.mjs --id ac472881` → `login_required` in ~13s (question found; video needs member session). Use `SETTELE_STORAGE_STATE=auth.json` after `HEADFUL=1` login, or `IMPORT_SUPABASE=1` to seed from Supabase.

**New:** `--id ac472881`, `HEADFUL=1`, `DEBUG_SETTELE=1`, debug PNG/HTML/URL on failure, lookup key in report.

Run: `node --env-file=.env.local scripts/catalog/fill-settele-video-links.mjs --id ac472881`

### Files changed

| File | Change |
|------|--------|
| `src/pages/QuizPage.jsx` | Centered Math layout; SPR directions split; SAT ID |
| `src/components/quiz/MathQuizTools.jsx` | Bluebook modals; calculator tabs; SAT ID label |
| `src/components/quiz/SprDirectionsPanel.jsx` | **New** — SPR directions |
| `src/components/quiz/SatReferenceSheet.jsx` | **New** — reference content |
| `src/components/quiz/ScientificCalculator.jsx` | **New** — scientific tab |
| `src/components/quiz/DesmosGraphingCalculator.jsx` | **New** — Desmos API (not iframe) |
| `src/lib/mathQuestionContent.ts` | `shouldShowSprDirectionsPanel` |
| `src/lib/satQuestionId.ts` | **New** — ID helper |
| `src/lib/previewText.ts` | Richer preview extraction |
| `scripts/catalog/previewUtils.mjs` | Aligned preview build logic |
| `src/components/common/AnimatedQuestionList.jsx` | SAT ID on rows |
| `src/components/common/QuestionReviewWorkspaceModal.jsx` | SAT ID in modal |
| `src/pages/QuizHistory.jsx` | SAT ID per question |
| `scripts/catalog/fill-settele-video-links.mjs` | `--id`, login_required, debug report |

### Manual verification checklist

**Math quiz:** Centered content; SPR directions left; Calculator/Reference floating modals with Graphing/Scientific tabs; no Desmos iframe warning; reference sheet; SAT ID visible.

**Question Bank:** Readable previews; SAT ID on rows; review modal shows SAT ID.

**Settele:** `--id ac472881` returns `login_required` when not authenticated (question row found); use `SETTELE_STORAGE_STATE=auth.json` after headful login to fetch URLs; debug files on failure; `npm run catalog:build` injects `explanationVideoUrl`.

**Console:** Clean in Incognito/extensions-off (Grammarly/extension logs are not app errors).

---

## Bluebook SPR Layout, Reference Asset, and SAT ID Placement Pass

**Date:** 2026-06-21

### SAT ID placement

**Why changed:** SAT ID beside the black question-number badge competed with primary navigation (Mark for Review, ABC eliminator) and felt like a debug label in the wrong place.

**Where it now appears:**

| Surface | Placement |
|---------|-----------|
| Active quiz | Muted monospace line **below the question prompt** (`10px`, `var(--muted)`) |
| Question Bank rows | Subtle line **under preview text**, above domain/type metadata |
| Review modal | Appended to the metadata row (`section · domain · type · SAT ID: …`) |
| Quiz History | Muted line **below question text** in the card body |

### Reference sheet

- Asset: `src/assets/sat-reference-sheet.png` (official SAT-style sheet image)
- `SatReferenceSheet.jsx` renders the image with `object-contain`, responsive scaling inside the floating Reference modal
- Modal keeps Bluebook chrome: dark title bar, drag handle, expand, close, resize (`MathReferenceModal`)

### SPR directions panel

- `SprDirectionsPanel.jsx` restyled: serif typography, full table borders, Bluebook column headers (“Acceptable ways to enter answer”, “Unacceptable: will NOT receive credit”), centered **Examples** heading
- Left panel on desktop (~44% width); stacked above question on mobile
- No generic “Directions” eyebrow on desktop — content only

### SPR split layout

- Desktop: directions left (~44%), question + input right (`max-w-[680px]`, left-aligned in right column — not centered across full viewport)
- MCQ Math (no left panel): centered `max-w-[720px]`
- Reading/Writing passage split unchanged

### SPR input validation

- Removed MathLive from SPR (letters no longer possible; no MathLive console warnings)
- `filterSprInput()` in `sprAnswerGrading.ts`: digits, one `.`, one `/`, leading `-` only; strips `%`, `$`, commas, spaces, letters
- Length: 5 chars positive, 6 negative (includes sign)
- Normalized string stored for save/resume/grade/history/analytics

### Answer overview

- `SprMathInput.jsx` shows a **Your answer** preview box below the input
- Live updates; empty state: “No answer entered”
- Subtle message when invalid characters are rejected

### Hidden for SPR

- ABC answer eliminator hidden when `isSprQuestion()` is true (mobile + desktop toolbars)

### Files changed

| File | Change |
|------|--------|
| `src/assets/sat-reference-sheet.png` | **New** — reference image asset |
| `src/components/quiz/SatReferenceSheet.jsx` | Image-based sheet |
| `src/components/quiz/SprDirectionsPanel.jsx` | Bluebook-style directions + table |
| `src/components/quiz/SprMathInput.jsx` | Plain numeric input, validation, answer overview |
| `src/lib/sprAnswerGrading.ts` | `filterSprInput`, length rules |
| `src/pages/QuizPage.jsx` | SAT ID placement, SPR split, hide ABC for SPR |
| `src/components/common/AnimatedQuestionList.jsx` | SAT ID under preview |
| `src/components/common/QuestionReviewWorkspaceModal.jsx` | SAT ID in metadata row |
| `src/pages/QuizHistory.jsx` | SAT ID below question text |
| `src/components/quiz/MathQuizTools.jsx` | Reference modal padding for image |

### Manual verification checklist

**Active Math MCQ:** Centered layout; ABC eliminator visible; SAT ID below prompt (not beside question #).

**Active Math SPR:** Directions left; question/input right; no ABC; input accepts `3.5`, `7/2`, `.666`, `-1/3`; blocks letters; answer overview updates; save/resume works.

**Reference:** Header button opens floating modal with reference sheet **image**; movable/resizable/closable.

**Calculator:** Floating modal; Graphing/Scientific tabs; no iframe warning.

**Question Bank:** SAT ID under preview; review modal metadata includes SAT ID.

**Console:** Clean in Incognito (no MathLive/Desmos app warnings).

---

## Answer Mapping and Math Catalog Count Repair Pass

### Bug 1 — Active quiz correct answer switching

**Root cause**

- Question Bank preview grades by **letter** (`A`–`D`) via `QuestionReviewWorkspaceModal`.
- Active quiz stored the **raw HTML option text** in `userAnswers`, while `correctAnswer` is a letter.
- After `shuffleMcqAnswerChoices`, remapping used loose string equality on HTML and could leave `correctAnswer` pointing at the wrong displayed letter.
- `normalizeToAppQuestion` preferred a stale `options` array over `answerChoices`, so displayed order could drift from the letter map.

**Fix**

- Added `src/lib/mcqAnswerMapping.ts` as the single MCQ grading/mapping module:
  - `resolveMcqCorrectLetter` — resolves by letter, option id, or normalized content
  - `remapMcqCorrectLetterAfterShuffle` — remaps by option id first, then normalized content
  - `evaluateMcqUserAnswer` — canonical grading
  - `verifyMcqQuestionIntegrity` — dev-only consistency checks
- Catalog build now stores `answerChoiceIds` + `correctOptionId` per MCQ.
- `canonicalQuestion.ts` always derives `options` from `answerChoices` in `A`–`D` order.
- `quizQuestionPrep.js` uses id-aware shuffle remapping.
- `QuizPage.jsx` stores/selects **letters** for MCQ answers (backward compatible with legacy text answers on resume).
- `QuestionReviewWorkspaceModal.jsx` uses the shared resolver.

**Choices are shuffled:** yes, when launching from Question Bank (`shuffleChoices: true`). Correct letter is remapped after shuffle using option ids.

**Tests:** `src/test/unit/mcqAnswerMapping.test.ts` — 20 MCQ rows, original + shuffled grading.

### Bug 2 — Missing Math domain counts

**Root cause**

- `459` Math rows in `sat_math_question_bank.json` are **broken source exports** (`NoSuchKey` AWS errors, missing `stem`/`keys`). These cannot be rebuilt locally without re-fetching those IDs.
- `Problem-Solving and Data Analysis` was stored with a hyphen in catalog data, while the app filter expects `Problem Solving and Data Analysis` → showed **0** in UI.

**Fix**

- `build-local-catalog.mjs` now:
  - Uses precise `aws_fetch_error` detection (not broad substring-only skips)
  - Keeps questions even when rationale is empty (`explanation: ''`)
  - Normalizes Math domains to app-canonical names
  - Writes `scripts/catalog/catalog-build-audit.json` with raw/kept/skipped counts and examples

**Counts (after rebuild)**

| Domain | Raw | Kept | Skipped (broken export) |
|--------|-----|------|-------------------------|
| Algebra | 582 | 450 | 132 |
| Advanced Math | 501 | 374 | 127 |
| Problem Solving and Data Analysis | 389 | 246 | 143 |
| Geometry and Trigonometry | 284 | 227 | 57 |
| **Math total** | **1756** | **1297** | **459** |

PSDA now appears in the app at **246** (not 0).

### Files changed

| File | Change |
|------|--------|
| `src/lib/mcqAnswerMapping.ts` | **New** — canonical MCQ letter/id grading |
| `src/lib/quizQuestionPrep.js` | Id-aware shuffle remap + dev integrity check |
| `src/lib/canonicalQuestion.ts` | Stable options order + shared correct-letter resolver |
| `src/pages/QuizPage.jsx` | MCQ answers stored as letters; shared grading |
| `src/components/common/QuestionReviewWorkspaceModal.jsx` | Shared correct-letter resolver |
| `src/lib/localCatalogTypes.ts` | `answerChoiceIds`, `correctOptionId` |
| `scripts/catalog/build-local-catalog.mjs` | Domain normalize, relaxed rationale, audit report |
| `scripts/catalog/catalog-build-audit.json` | **New** — build audit output |
| `src/lib/questionBankSearch.js` | Hyphenated PSDA search alias |
| `src/test/unit/mcqAnswerMapping.test.ts` | **New** — 20-question shuffle/grade test |

### Commands

```bash
npm run catalog:build
npm test -- src/test/unit/mcqAnswerMapping.test.ts
npm run build
```

### Manual verification checklist

1. **Question Bank domain counts:** PSDA is not zero; Algebra/Advanced/Geometry show kept counts above (College Board totals include 459 broken source rows not in local JSON).
2. **MCQ preview vs active quiz:** Pick a question — same letter is correct in both; explanation matches.
3. **Randomized quiz:** Launch with shuffle — selecting the correct choice grades correctly.
4. **Quiz History:** Reopen completed quiz — correct answer unchanged.

---

## Choice Order, Catalog Recovery, Filter Persistence, and PDF Export Pass

**Date:** 2026-06-21

### Issue 1 — Active quiz shuffled official answer choices

**Root cause:** `prepareQuestionsForQuiz` defaulted to shuffling choices, and Question Bank passed `shuffleChoices: true`. That remapped A–D for `origin: 'catalog'` / Bluebook questions.

**Fix:** Official catalog questions never shuffle choices. Only question order shuffles when the user picks random sort. User-created questions can opt in to choice shuffle (`shuffleChoices: true`), off by default.

**Verification target `100269ad`:** A=have been, B=is, C=were, D=are, correct=B — same in preview, active quiz, history, review mistakes, and PDF.

### Issue 2 — Skipped Math rows recovery pass

Before skipping, `scripts/catalog/catalog-recovery.mjs` tries alternate field shapes, built catalog, Supabase `catalog_questions`, and `quiz_questions.question_snapshot`.

| Metric | Count |
|--------|-------|
| Raw Math rows | 1756 |
| Kept without recovery | 1297 |
| Recovered | 0 |
| Unrecoverable | 459 |

All 459 are `aws_fetch_error_no_stem` (NoSuchKey / null.json, no stem or answer key in source JSON). Cannot fix without re-fetching from College Board/AWS.

**Output:** `scripts/catalog/catalog-recovery-audit.json`

### Issue 3 — Question Bank filter persistence

Filters persist in `localStorage` (`satlog:question-bank-filters`). On mount: URL first, then saved filters, then defaults. Clear filters wipes storage.

### Issue 4 — PDF export rendering

PDF export uses `normalizeToAppQuestion`, `sanitizeQuestionHtml`, hydrated images, and `html2canvas` + `jsPDF` instead of plain-text stripping.

### Files changed

| File | Change |
|------|--------|
| `src/lib/quizQuestionPrep.js` | Skip choice shuffle for catalog |
| `src/pages/QuestionSelector.jsx` | `shuffleChoices: false`; filter restore/persist |
| `src/lib/questionBankUrlState.ts` | localStorage persistence |
| `scripts/catalog/catalog-recovery.mjs` | Recovery pass |
| `scripts/catalog/catalog-recovery-audit.json` | Recovery audit output |
| `scripts/catalog/build-local-catalog.mjs` | Integrate recovery |
| `src/lib/export/pdfExport.js` | DOM + html2canvas export |
| `src/test/unit/mcqAnswerMapping.test.ts` | Choice-order test for `100269ad` |

### Commands

```bash
npm run catalog:build
npm test -- src/test/unit/mcqAnswerMapping.test.ts
npm run build
```

### Manual verification checklist

1. **Choice order `100269ad`:** A=have been, B=is, C=were, D=are; correct=B everywhere.
2. **Active quiz:** Official choices stay in source order.
3. **Question Bank filters:** Math selection survives navigation and reload; Clear resets intentionally.
4. **PDF export:** Math/SVG/images/tables render; no raw markup text.
5. **Catalog build:** Recovery audit lists 1297 kept, 0 recovered, 459 unrecoverable with reasons.

---

## PDF Export Performance and Question Bank Filter Persistence Repair

**Date:** 2026-06-21

### Issue 1 — PDF export froze / never finished

**Root cause:** The prior pass rasterized each export page with `html2canvas` + `jsPDF`. That path is slow and memory-heavy for MathML, inline SVG, images, and tables — even for 5 questions.

**Fix:** Removed `html2canvas` from normal question export. Replaced with a lightweight **print-only export document**:

1. `questionExportDocument.js` builds a standalone HTML document (no app shell).
2. Uses `normalizeToAppQuestion` + `sanitizeQuestionHtml` (same pipeline as the app).
3. Opens a new window, waits for images with a **45s timeout**, then triggers browser **Print / Save as PDF**.
4. Only selected/exported question IDs are hydrated by callers (`hydrateFullQuestionsInOrderForQuiz` / `hydrateQuestionImagesForQuestions`) — never the full 2,985-question catalog.
5. Dev-only timing logs: selected count, hydrate ms, render ms, export ms.
6. Clear errors on pop-up block, image load failure, or timeout — UI `isExporting` always clears in `finally`.

`html2canvas` remains only in analytics PDF export (`analyticsPdfExport.js`), not question export.

**Export includes:** passage, question, choices (source order), correct answer, explanation, MathML/SVG/images/tables, video URL as plain link, answer key.

### Issue 2 — Section filter stuck on Math

**Root cause:** `parseQuestionBankParams(searchParams, savedFilters)` merged a **frozen** `savedFilters` from mount. When the user switched to Reading & Writing, `applyQuestionBankParam` removed `section` from the URL (RW is the default). Parsing then fell back to stale `savedFilters.section === Math`, re-overwriting the dropdown.

A second bug: `saveQuestionBankFilters` ran on mount **before** restore completed, overwriting localStorage with defaults.

**Persistence rules now:**

| Phase | Behavior |
|-------|----------|
| Mount | Read URL once. If URL has filter params → use URL. Else read localStorage once → push to URL. Else defaults. |
| After mount | URL is the single source of truth (`parseQuestionBankParams(searchParams)` only — no storage fallback). |
| User change | Update URL → React state syncs from URL → save to localStorage (only after `filtersReady`). |
| Clear filters | Reset URL, remove `satlog:question-bank-filters`. |
| Reload | URL params always win. |

### Files changed

| File | Change |
|------|--------|
| `src/lib/export/questionExportDocument.js` | **New** — print HTML builder with export CSS |
| `src/lib/export/pdfExport.js` | Print window export; removed html2canvas/jsPDF |
| `src/pages/QuestionSelector.jsx` | `filtersReady` guard; export timeout + hydrate timing |
| `src/pages/QuestionLogger.jsx` | Export timeout + hydrate timing |
| `src/lib/questionBankUrlState.ts` | Removed `savedFallback` from URL parsing |

### Manual verification checklist

1. **Export 5 mixed questions:** Finishes quickly; print dialog opens; no infinite spinner.
2. **Export content:** Math/SVG/images/tables render; no raw `<svg>`/`<math>` text; choices in source order.
3. **Section Math:** Select Math → leave → return → still Math.
4. **Section RW:** Switch to Reading & Writing → changes immediately → leave → return → still RW.
5. **Reload with `?section=...` in URL:** URL wins over storage.
6. **Clear filters:** Resets section and removes saved filters.

---

## Direct SAT-Style PDF Export Repair

**Date:** 2026-06-21

### Why the same-tab print route was removed

The `/export/questions` print-page workflow was not the desired behavior. It required navigation away from Question Bank, showed Thinklytics branding, used a broken vertical answer-key layout, flattened tables into text, and still depended on browser print — not a direct PDF download matching the official SAT Question Bank export.

### Why the prior PDF looked wrong

- App branding and marketing copy in the export header
- Answer key page with vertically stacked letters
- Tables flattened into smashed text instead of real table layout
- Print/html2canvas/pop-up workflows instead of structured PDF generation

### PDF library / renderer

**pdfmake** + **html-to-pdfmake** generate a real `.pdf` Blob and trigger a direct browser download via `pdfMake.createPdf(doc).download(filename)`.

No `window.open()`, no print route, no print dialog, no html2canvas page screenshots.

### SAT-style layout implemented

Per question:

1. **Question ID:** `<sat id>` (bold, ~15px)
2. **Metadata table** — dark header row (Assessment, Test, Domain, Skill, Difficulty) + value row with SAT-style difficulty bars
3. **Question** — passage/stimulus + prompt (tables, images, SVG, math preserved)
4. **Answer** — plain `A.`–`D.` choices in source order (no shuffle, no quiz styling)

**Export type 1 — Questions only:** metadata + question + choices only.

**Export type 2 — Questions with answers and explanations:** adds `Correct Answer: <letter>`, **Rationale**, optional `Video explanation: <url>` link.

Filenames:

- `sat-question-bank-export-questions-only-YYYY-MM-DD.pdf`
- `sat-question-bank-export-with-rationale-YYYY-MM-DD.pdf`

### Hydration

Only selected question IDs are hydrated via `hydrateFullQuestionsInOrderForQuiz` before PDF generation. Never loads all 2,985 catalog questions. pdfmake is dynamically imported when export starts.

### Tables / images / SVG / math

- `sanitizeQuestionHtml` extended with `<table>` tags for PDF + app
- `htmlToPdfmakeContent.js` preprocesses HTML: MathML → alttext/annotation text, inline SVG → rasterized PNG, images → base64 embeds
- Tables pass through html-to-pdfmake as structured PDF tables
- Failures show placeholders/warnings without hanging

### User flow (Question Bank)

1. Select questions → Export modal
2. Choose **Questions only** or **Questions with answers and explanations**
3. Progress: Hydrating → Preparing PDF → Downloading
4. PDF downloads directly; user stays on Question Bank; filters/selection preserved

### Files removed

- `src/pages/QuestionExportPage.jsx`
- `src/lib/export/questionExportSession.ts`
- `src/lib/export/QuestionExportContent.jsx`
- `src/lib/export/questionExport.css`
- `src/lib/export/questionExportDocument.js`
- `src/lib/export/pdfExport.js`
- `/export/questions` route

### Files changed

| File | Change |
|------|--------|
| `src/lib/export/satQuestionBankPdfExport.js` | **New** — pdfmake SAT-style document builder + download |
| `src/lib/export/htmlToPdfmakeContent.js` | **New** — HTML → pdfmake blocks with table/SVG/image/math handling |
| `src/lib/sanitizeQuestionHtml.ts` | Allow table tags for export rendering |
| `src/pages/QuestionSelector.jsx` | Two export modes, in-page progress, direct download |
| `package.json` | Added `pdfmake`, `html-to-pdfmake` |

### Manual verification checklist

1. Select 4 RW questions → **Questions only** → PDF downloads directly (no route change, no print dialog).
2. PDF has Question ID header, dark metadata table, Question/Answer labels, plain A–D choices.
3. **Questions with answers and explanations** includes Correct Answer, Rationale, video URL.
4. Table question renders as a table, not smashed text.
5. Math/SVG question renders visually or readable fallback (no raw MathML/SVG/HTML).
6. Export 5 questions completes quickly with progress messages.

---

## Question Bank Export UX, Table Rendering, Graph Cleanup, and Section Persistence Pass

**Date:** 2026-06-21

### Why localStorage was saving too much

The prior pass persisted the entire `QuestionBankUrlState` object under `satlog:question-bank-filters`. On return visits with no URL params, domain/type/difficulty/search/sort all restored from storage — not the desired behavior.

### Section-only persistence rule

| Storage | Key | Contents |
|---------|-----|----------|
| **localStorage** | `satlog:question-bank-section` | Section only (`Reading & Writing` or `Math`) |
| **URL** | `section`, `domain`, `questionType`, `difficulty`, `status`, `source`, `sort`, `page`, `q` | All filters |

**Mount logic:**

1. Read URL params first (`parseQuestionBankParams`).
2. If URL has `section` → use it.
3. Else if localStorage has a non-default section → inject into URL once.
4. Else default to Reading & Writing.
5. Other filters come from URL or defaults only — never from localStorage.

**On change:** section updates URL + localStorage; all other filters update URL only.

**Clear filters:** clears non-section URL params; preserves current section in URL/localStorage.

Legacy `satlog:question-bank-filters` is migrated once (section only) then deleted.

### Export modal flow

**Panel 1 — Export selection**

- Selected count
- Copy as CSV
- Export as PDF → (arrow navigates to panel 2)

**Panel 2 — Export PDF**

- Questions only
- Questions with answers and explanations
- Back button returns to panel 1
- Progress while generating: `Preparing selected questions` → `Generating PDF` → `Downloading`
- Stays on Question Bank; no route change

Modal uses larger labels, higher contrast, and obvious disabled/loading state.

### Why tables were flattened

Official SAT HTML wraps tables in nested `<figure class="table">` elements. Without SAT table CSS (`border-collapse`, `display: table-cell`, etc.) and with nested figure wrappers, cells could collapse into inline text (e.g. `Teec Nos Pos94°65°Cameron99°65°…`).

### How tables now render

- `sanitizeQuestionHtml` preserves `table`/`thead`/`tbody`/`tr`/`th`/`td`/`colspan`/`rowspan` and unwraps nested `figure.table` wrappers.
- Shared SAT table CSS in `index.css` for `.qh-html-content`, `.quiz-content-text`, `.catalog-question-html`.
- Quiz inline styles duplicate table rules for the active quiz panel.
- PDF: `html-to-pdfmake` converts sanitized HTML to real pdfmake tables with bordered cells.

### Why graph/image extra bullet text appeared

Graph stimuli include `<div class="sr-only" role="region">` long-description lists (bar values, axis labels) for accessibility. The app had no `.sr-only` hide rule in question HTML contexts, so those bullets rendered visibly under the chart.

### Hidden/accessibility text handling

- `sanitizeQuestionHtml` removes `.sr-only`, long-description `role="region"` blocks, and unwraps table figures before display.
- CSS `.sr-only` fallback hides any remaining screen-reader-only nodes in question HTML containers.
- PDF preprocess uses the same sanitized HTML (hidden blocks stripped before `html-to-pdfmake`).
- MathML still renders in-browser; PDF converts math to readable text (not raw MathML).

### Difficulty bars fixed to exactly 3

`buildDifficultyBars()` in `satQuestionBankPdfExport.js` now draws **3** boxes:

- Easy: 1 filled, 2 empty
- Medium: 2 filled, 1 empty
- Hard: 3 filled, 0 empty

Previously drew 5 bars.

### PDF renderer and direct download

**pdfmake** + **html-to-pdfmake** — structured PDF, direct `.download()`. No `/export/questions` route, no print dialog, no `window.open`, no html2canvas page screenshots. Only selected IDs hydrated via `hydrateFullQuestionsInOrderForQuiz`.

### Files removed (prior passes; unchanged this pass)

- `/export/questions` route and print export page
- `QuestionExportPage.jsx`, `questionExportSession.ts`, `questionExportDocument.js`, `pdfExport.js` (html2canvas)

### Files changed

| File | Change |
|------|--------|
| `src/lib/questionBankUrlState.ts` | Section-only key `satlog:question-bank-section`; legacy migration; clear preserves section |
| `src/pages/QuestionSelector.jsx` | Section mount/save; two-panel export modal with progress |
| `src/lib/sanitizeQuestionHtml.ts` | Strip sr-only/long-description; unwrap table figures; allow `border` attr |
| `src/index.css` | SAT table CSS + sr-only hide for question HTML |
| `src/pages/QuizPage.jsx` | Inline table CSS in quiz content |
| `src/components/common/QuestionReviewWorkspaceModal.jsx` | `qh-html-content` classes on HTML blocks |
| `src/lib/export/satQuestionBankPdfExport.js` | 3 difficulty bars; progress label |
| `src/lib/export/htmlToPdfmakeContent.js` | Centered table cell defaults |

### Manual verification checklist

**Question Bank filters**

- [ ] Section persists across pages (Math ↔ Quiz History ↔ return).
- [ ] Only section in localStorage (`satlog:question-bank-section`).
- [ ] Domain/type/search reset on return unless URL has them.
- [ ] URL filters still work on refresh.

**Export modal**

- [ ] Panel 1: Copy as CSV + Export as PDF (arrow).
- [ ] Panel 2: Questions only / Questions with answers and explanations + back.
- [ ] Readable labels; loading shows progress messages.

**PDF**

- [ ] Downloads directly; no route/print/pop-up.
- [ ] SAT-style layout (Question ID, metadata table, Question/Answer labels).
- [ ] Exactly 3 difficulty bars.
- [ ] Tables render as tables.
- [ ] Graphs/images visible; no sr-only bullet spam under charts.
- [ ] Questions only: no answers/rationale.
- [ ] With explanations: Correct Answer + Rationale + video URL when present.

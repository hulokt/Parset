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


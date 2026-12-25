# Parset engineering report

**Résumé research handoff · 24 December 2026 · SatLog checkout at fe0fe24 (23 December)**

## A. Technical executive summary

Parset (previously Thinklytics and Pesco) is a Digital SAT study application at https://parset.org. The owner reports 2,200+ students and 130 monthly active users. The tracked catalog contains 2,985 distinct question IDs. The owner describes a Full-Stack Software Engineer role spanning backend logic, frontend development and UI/UX design, working with two DevOps engineers, three student contributors and a business owner.

The strongest engineering story connects three systems. A browser parser recovers performance bands drawn as PDF shapes. A deterministic planner combines that evidence with independent practice, available time and remaining question inventory. PostgreSQL protects the resulting plan against stale edits and duplicate credit. A second strong story is multiplayer consistency. SQL controls grades and room progression, Supabase Realtime carries transient interactions, and WebRTC transports media. A third is measurement design. The system distinguishes assignment scores, answer accuracy, independent evidence and recovery after mistakes.

**Evidence boundary.** Static review of tracked application, generated catalog, SQL, tests, tooling, documentation and local Git history. Paths are repository relative. Migration references below use unique filename suffixes under `supabase/migrations/`. Source behavior is evidence of implementation. Deployment state, actual traffic, service settings, reliability and educational efficacy were not checked. No production queries, credentials, student records, builds, test runs, renders or deployments were needed. The only new deliverable is this report. Treat every implementation as team work pending the attribution questions in H.

## B. Technology stack

| Layer | Actual responsibility and evidence |
|---|---|
| React 18, JavaScript/JSX, TypeScript/TSX, React Router | `src/app/main.jsx:6–30` chooses homepage, information or application entry based on navigation and resume state. `App.jsx`, `LazyPages.jsx` and `routes.js` under that directory compose providers, navigation, lazy screens and Suspense fallbacks. Typed catalog, mapping and persistence utilities sit alongside JS feature logic. |
| State and fetching | Context for authentication, chat and calls. Hooks and refs hold current interaction state. Shared stores serve multiple consumers, including `src/features/analytics/usePerformanceRows.js`, `study/studyStore.js` and `rooms/roomsStore.js` under features. Quiz list summaries, full details and browser resume IDs have different lifetimes. See `src/lib/quizListCache.ts`, `quizDetailCache.ts`, `quizCacheSync.js` and `src/app/quizResumeStorage.js`. |
| Interaction and rendering | CSS, Tailwind utilities, reusable chart components, icons and themed surfaces. SVG for custom visualizations, browser geometry and pointer events for drawing. `src/components/charts/`, `src/styles/`, `src/app/theme.js`, `src/features/rooms/Board.jsx`. Optional chart dependencies alone do not establish which renderer powers a view. |
| Data and identity | Supabase JS calls Auth, relational tables, Storage and PostgreSQL RPCs. See `src/contexts/AuthContext.tsx`, `src/hooks/useRelationalData.ts`, `src/lib/profileAvatarStorage.js`, `questionImageStorage.ts`. DOMPurify-based content handling is separate from database authorization. See `src/lib/sanitizeHtml.ts` and `sanitizeQuestionHtml.ts`. |
| Server logic | PostgreSQL/PL/pgSQL for transactions, grading, access checks, counters and reporting. Deno TypeScript Edge Functions for chat actions, Ably authorization, Calendar OAuth and two Groq workflows. Five entry directories under `supabase/functions/` plus shared helpers. Several API actions share one endpoint. |
| Communication | Ably for message events, Supabase private channels for live rooms and call signaling, WebRTC peer connections for voice and display tracks, Web Audio for level monitoring. See D3–D5. |
| Documents and production | PDF.js extracts positioned text and drawing operations. pdfmake and report builders generate downloadable content. Playwright drives Chromium through scripted scenarios. Remotion bundles compositions and renders tutorial media. See C1 and D11–D12. |
| Delivery | Vite with React and public metadata plugin, esbuild minification, static content tooling in `scripts/prerender.mjs` and `scripts/publicSiteMetadata.mjs`. Root `package.json` defines build, CNAME copy and gh-pages publication with dotfiles and no Jekyll. `infra/docker-compose.yml` describes Kong, Auth, REST, Realtime, Storage, functions, PostgreSQL and logging services. Neither the live topology nor automatic deployment follows from these files. |
| Verification | Vitest, jsdom and React setup for browser-facing tests. Node suites use PGlite and a schema fixture. Playwright scripts in `docs/redesign/` exercise layouts and flows. No tracked GitHub Actions workflow was found. |

## C. Significant algorithms

Each entry describes the transformation, output, cost or engineering constraint, and observable behavior. Constants below come from the reviewed version. Paths beginning with `engine/` or `report/` here are under `src/features/study/`. Calculated examples illustrate rules and contain no student data.

### C1. Extract scores and graphical bands from a report

**Input and problem.** A PDF can encode section scores as text and domain performance as painted rectangles. Plain text extraction loses the latter. `report/extract.js:7–84` (`checkFile`, `pathBoxes`, `filledBoxes`, `extractPages`) bounds file processing at 10 MiB, 12 pages, 20 seconds and an operation limit of 60,000. PDF.js runs with evaluation and XFA disabled. Transform matrices put paths and text in page coordinates.

**Processing and output.** `report/parse.js:16–181` groups text into lines, recognizes assessment and score labels, then searches near domain labels. `bandFromBoxes` collapses overdraw within 1.5 x units, takes the last paint, requires seven cells and checks that spacing variation is at most two units. With luminance contrast of at least 40 it splits at the midpoint of light and dark and requires a contiguous filled prefix. A gap or uniform color is ambiguous at this stage. The parser returns candidate values for confirmation. This is layout-dependent geometry, with no general scan OCR established.

`reportProblems` checks assessment ranges, ten-point increments, section sums and dates. `confirmedReport` derives a missing total from both sections and records parsed, corrected or manual provenance. `fingerprintOf` hashes an ordered tuple of confirmed fields with SHA-256 for duplicate identification across input methods. The parser works locally and the save model contains structured values. A fingerprint does not anonymize a score. See `report/report.test.js` and `ui/ScoreDialog.jsx`.

### C2. Estimate proficiency from sparse, biased practice

`engine/evidence.js:11–85` sorts history by time and key, resolves aliases, distinguishes user and catalog IDs, and tallies skills and domains separately. A seen set is updated on first exposure even when unanswered, ungraded or assisted. Only a graded first exposure outside together mode contributes independent evidence. Later retries can demonstrate recovery without increasing first-exposure proficiency. Unmapped rows are counted separately. Sorting costs O(n log n), followed by map accumulation.

For age d days let w = 0.5^(max(0,d)/45). Effective evidence E = Σw. Weighted successes R sum w times 0.6, 1 or 1.3 for easy, medium or hard correct answers. Failures W use 1.3, 1 or 0.7 respectively. Unknown difficulty uses 1. **Estimate = (1 + R)/(2 + R + W)**. This is a smoothed weighted proportion with symmetric pseudo-counts. Four fresh medium successes give 5/6. The same four after 45 days give E = 2 and an early label.

No graded data yields null/unknown. E below 4 yields early, otherwise below 0.60 is weak, 0.60 to below 0.78 developing, and 0.78 or above strong. High confidence starts at E = 10. Recent counts use 60 days. These are engineering thresholds, without calibrated confidence intervals, IRT fitting or validated SAT score prediction. See `engine/config.js`.

### C3. Combine baseline reports with observed needs

`reportSignal` and `buildProfile` in `engine/evidence.js:49–84` accept SAT, PSAT/NMSQT, PSAT 10 and PSAT 8/9. Freshness f uses a 180-day half-life or 0.6 without a date. Band b contributes (7−b)/6 × f × 0.8. A missing band can use max(0, section ceiling−score)/600 × f × 0.8 × 0.5, with ceilings 800, 760, 760 and 720. A report indicates domain priority. It cannot identify a particular skill as weak.

`engine/planner.js:83–126` computes need = t × (1−estimate) + (1−t) × (report need or 0.4), using zero observed deficit when unknown. Trust t is 0, 0.3, 0.75 or 1 by confidence. High bands ≥6 paired with weak practice and low bands ≤3 paired with strong practice produce conflict flags once confidence is medium or high. Section needs sum domain-weighted needs. Math share is 0.5 + clamp(0.4 × (Math need−Reading need), −0.12, 0.12). Explicit focus sets 75% for the chosen section. Output is a time target, with a bounded response to sparse data.

### C4. Size weekly commitments and estimate feasible question counts

`engine/pace.js:5–24` uses nonnegative target gap × 0.2 hours per point clamped to 12–110 hours, or 40 hours if unknown. Divide minutes by remaining weeks (minimum one, default horizon 84 days). Clamp base to 150–600 weekly minutes. Light, steady and intensive scale by 0.65, 1 and 1.45 with 90–780 bounds before spreading and rounding. A tight flag captures demand over 600. These suggested workloads have no demonstrated points-per-hour guarantee.

`personalPace` in `engine/evidence.js:87–96` takes up to 60 recent non-unanswered observations over five seconds per section. With ≥20 samples it selects sorted index floor(n/2), otherwise 71 seconds for Reading & Writing or 95 for Math. Clamp to 60–160% of default and round. `planner.js:22–24,193–207` adds 30 seconds for review or 20 for checks. Capacity is floor(available minutes × 60 / seconds per item) subject to set limits. At default Math pace a 25-minute allocation fits 12 ordinary questions before other caps. Bounded sampling limits outlier influence and sorting cost.

### C5. Schedule tasks under competing constraints

`planWindow`, `planPhases`, `practiceTestDays`, `buildPlan` and `practiceTask` in `engine/planner.js:32–76,139–275` take a profile, preferences, retained tasks, inventory and prior summary. They return dated objectives, reasons, minutes, coverage summaries and an evidence key. Invalid past dates, test day, no availability or empty inventory can block generation. The exam day is excluded. The default undated window is 56 days and the maximum 560. Dates use memoized UTC day numbers.

1. Establish foundation, strengthening and practice periods. Practice uses about 30% of the span capped at 28 days with a final three-day adjustment. Reserve full practice tests backward from the exam around a preferred weekday, with spacing checks and a maximum of seven. A reserved test takes the day if unoccupied and can exceed ordinary availability. The initial day can borrow the smallest positive weekday budget.
2. Subtract retained minutes and slots. Ordinary days allow one to four slots at thresholds 25, 55 and 100 minutes. The eve has a 15-minute cap for new work. Diagnostics can consume a sitting before the final period. Checkpoints require accumulated question volume (40), at least two study days, no practice test in the recent week, sufficient spacing and capacity for at least ten questions, capped at 22.
3. Rank intents by target share × (recent minutes + 20) − minutes already spent on that intent. Targeted/breadth/review shares move from 50/30/20 to 40/35/25 to 30/40/30 percent. Final days use 30/20/50. A strong profile can use 20/50/30. These are allocation targets, never measured completion rates.
4. Prefer the section furthest behind, then relax intent and section preferences. Try capped domains first (30 minutes at low volume, then 45% share), retry without that cap when necessary. Filter out exhausted pools and skills at two uses in the rolling week. Rank practice weaknesses by (domain weight/0.25) × (1−estimate) × 2 × confidence factor (1 or 0.85). Divide by (1 + prior uses) and (1 + 0.5 × domain use), applying 0.3 for a near repeat and 0.5 for depleted fresh supply where applicable.
5. Track planned draws, including mixed sets, and forecast reuse with a 36-day refill setting. Emit only feasible work. A weak skill starts easy/medium. A developing skill with ≥4 medium attempts and ≥75% correct can move up sooner. New evidence can replace the anticipated progression.

This is greedy scheduling with repeated candidate and placement scans. Runtime grows with days, slots, candidates and prior placements. It explains its choices and can leave time unused. There is no proof of global optimality. See `engine/engine.test.js`.

### C6. Cold-start diagnostics and deterministic question allocation

`engine/planner.js:327–356` builds a queue for domains with fewer than two independent grades, available inventory and no retained diagnostic coverage. At ≥12 total independent grades with at most one domain missing it skips the queue. Lower report bands get up to three probes instead of two, minus existing grades. Alternating sections limits order bias. A sitting is sized to the budget and capped at 24.

`engine/select.js:12–end` indexes the bank by key, skill and domain and reuses inventory by array identity in a WeakMap. For N questions and k eligible domains, `share` reserves one per domain when N ≥ k and assigns floor(1 + (N−k) × weight/Σweights), then awards leftover slots by largest fractional remainder. If N < k the highest weights win. Diagnostic quotas use requested probe counts. `selectQuestions` rotates skills within domains. Seeded hash ordering (`engine/evidence.js:122–127`) makes a draw reproducible for fixed inputs.

`draw` spreads fresh items over preferred levels with ceil(count/levels) per level initially. It backfills preferred levels, opens other fresh levels, then allows items seen at least 30 days ago. Explicit mistake reviews can select their requested keys earlier. A taken set prevents within-set duplicates. Missing review keys, relaxed constraints and a short result are observable. Index construction is linear, with additional per-pool ordering and repeated draws. The 30-day draw rule and 36-day planning forecast operate at different stages.

### C7. Reconstruct spaced review from event history

`engine/review.js:6–end` replays chronological graded attempts into a per-question map. A miss resets step zero and increments misses. A correct answer advances only when unassisted and at least one day after the last qualifying event. The due date equals that event date plus 2, 6, 14 or 30 days by step. After the fourth advancement the item becomes retained. An early correct retry on a later day can advance before the due date. Another error resets the schedule. Sort by due date, descending miss count, then key. Cost is O(n + m log m) for n attempts and m distinct missed questions. `planner.js:284–316` groups review by section, limits selected mistakes to eight and can add related work. Recomputing from history avoids maintaining a separate mutable review ledger.

### C8. Replan and reconcile voluntary quizzes

`engine/evidence.js:98–120` and `planner.js:398–437` compare engine version, settings/report key, domain coverage and skill changes. A 0.04 margin around status thresholds reduces churn. Newly weak evidence or several newly measured skills can prompt a refresh. Active plans also react to overdue work and short horizons. Undated plans can refill below 28 remaining days. A completed quiz therefore need not rebuild the entire calendar.

`useStudy.js:15–70` keeps non-planned, pinned and past items, marking overdue planned work missed. `matchVoluntary` groups today's eligible non-unanswered attempts by session and skill, excludes together sessions and already used IDs, and credits a matching planned task when its question count is met. Each session is taken once, irrespective of score. Matching scans grouped sessions for each candidate task. SQL additionally enforces unique owner/session credit. Skipping preserves the task record. Restore returns it to planned. Moving a planned, missed or skipped task sets its date, marks it planned and pins it. Missed volume is not automatically stacked onto tomorrow. See `study_plans_and_reports.sql:111–195` and the later `full_plans_and_auto_usernames.sql`.

### C9. Separate assessment score, answer accuracy and coverage

`pesco_performance_and_calendar.sql:55–85` and `src/features/analytics/studyPerformance.js:5–30,97–119,208–218` work at the grain of one assigned item in a completed quiz. Historical classifications and final outcomes survive across sessions. Let C, I, U, G denote correct, incorrect, unanswered and ungraded, with N their sum.

- Score = 100C/(N−G). Accuracy = 100C/(C+I). Completion = 100(C+I+G)/N. Round to whole percent and return null on zero denominator. Six right, two wrong, one blank and one ungraded yield 67%, 75% and 90%.
- `practiceProgress` groups by source and key, sorts each history, and takes the latest graded result per identity. Latest accuracy = latest correct / identities with grades. Retry means later activity after first miss. Recovery requires a strictly later correct grade. A subsequent failure can coexist with historical recovery.
- Current coverage uses distinct attempted IDs matched to the eligible current catalog divided by eligible catalog size. Historical attempts can survive catalog retirement. See `docs/study-performance-metrics.md`. Filtering by local activity date and checking full assignment counts prevents a skill filter from inheriting the elapsed time of an entire mixed session.

Map aggregation is linear before per-history sorts. These outputs answer different questions from the decayed proficiency model.

### C10. Pacing, weak-skill ranking and improvement

`src/features/analytics/studyPerformance.js:31–95,137–218` filters invalid or negative timings, sorts seconds and interpolates quartiles at index (n−1)p between adjacent samples. It reports sample count, total, mean, median and interquartile endpoints. Full matching quizzes contribute elapsed time once and partial matches use recorded active seconds. The implementation cannot reconstruct every answer edit or reliably recover missing timing. `weakestSkills` groups section/domain/skill and defaults to ≥5 grades, accuracy below 80%, worst first with larger samples breaking ties, returning up to three.

`src/features/analytics/insights.js:45–76` compares median seconds to section target via division. `skillMovers` defaults to at least ten observations, sorts by activity then position, splits at floor(n/2), and reports second-half minus first-half accuracy in percentage points. Difficulty splits describe mix. A change in difficulty can confound improvement. `report/trends.js:5–33` orders dated reports by test date and compares the latest assessment type with itself, requiring two results. Changes within ±30 total or ±20 section points count as level. These are display heuristics, without a significance test. Sorting dominates these transformations.

### C11. Randomized assessments and answer equivalence

`src/lib/drillUtils.ts:113–161` filters preview inventory by drill criteria and prior attempts, then uses a Fisher–Yates-style random swap with j uniformly drawn from 0 through i. This samples without replacement from a copied pool. Custom quizzes can instead use selected items and `src/lib/quiz/questionPrep.js:11–end` to shuffle order and eligible answer choices. Official choices keep their order. `mcqAnswerMapping.ts:18–152` in the same folder resolves IDs, letters and normalized text, remaps the correct option after a shuffle and accommodates legacy answers. The operation is linear in pool size plus option processing.

`src/lib/sprAnswerGrading.ts:8–137` normalizes typed answers, permits five characters or six when negative, checks accepted forms and compares finite numeric fractions/decimals using absolute difference < 10⁻⁹. Numeric parsing rejects zero denominators. Thus 1/2 and 0.5 can agree. `private.grade` in `study_rooms.sql` also checks private accepted forms and numeric tolerance for non-choice items. Cross-runtime parity for every malformed input remains unmeasured.

### C12. Position a floating call without obscuring work

`src/features/calls/callState.js:37–end`, `placeMini`, takes viewport and panel dimensions, occupied rectangles and a preferred point. Generate 13 samples per axis plus positions beside each obstacle, discard out-of-bounds candidates, minimize summed overlap area and then Euclidean distance. With k obstacles the grid search is O((13+2k)² × k). Output includes a clear flag and least-overlap fallback. This is a concrete frontend optimization problem with a finite candidate set, tested in `callState.test.js`.

## D. Major engineering accomplishments

The twelve entries below group the hardest implementation problems by deliverable. **Individual authorship is unestablished for each of D1–D12.** Git evidence after the entries identifies recorded contributors to specific paths. It does not allocate design ownership.

### D1. Make a visual score report usable by a planner

C1–C3 connect a PDF drawing interpreter and human confirmation to a common domain taxonomy. `src/features/study/ui/BatchImport.jsx`, `ScoreDialog.jsx`, `report/parse.js`, `taxonomy.js` and `study_plans_and_reports.sql:1–61` separate extraction from validation and persistence. Database checks include a domain validation trigger and a partial unique baseline index per user. The result is a revisable baseline across four assessment types. Editable values handle layout ambiguity at the cost of a confirmation step. Parser accuracy is unmeasured.

### D2. Keep an adaptive schedule editable across devices

C4–C8 distinguish replaceable projections from student commitments. Preferences and score reports feed a plan with revision, summary and evidence key. Tasks carry plan ID, revision, day, position, status, objective and session link. `save_study_plan` in `full_plans_and_auto_usernames.sql:15–55` locks the current plan, compares the expected revision, returns stale on mismatch, then advances the revision and replaces eligible future work in one SQL operation. Partial unique indexes guard one open plan and one credit per session. Day/position and plan indexes serve calendar reads. `src/features/study/studyStore.js` pages task reads in groups of 1,000. Client computation keeps recommendations explainable and SQL arbitrates conflicting saves. Locks serialize competing edits, so production lock wait time would be useful.

### D3. Coordinate multiplayer assessments with server-controlled scoring

`study_rooms.sql:1–65,190–244,276–398`, `study_room_setup.sql` and `study_room_answer_keys.sql` define a room, membership, answers, notes and private accepted keys. Creation checks 1–30 distinct known questions. One partial unique index limits host membership to one per room. `study_room_command` locks room and membership, checks host-only actions including start, reveal, next, pause, transfer and removal, and ignores outdated position-specific reveal/next commands by returning current state. Together mode rejects submissions at the wrong position or after reveal. Independent mode lets each participant navigate separately. The server grades each user's answer and `private.save_room_result` bridges completed play into quiz history.

`study_room_state` projects the caller's answers, conditionally exposes correctness and returns anonymous picks on reveal. `src/features/rooms/Stage.jsx:95–132` separately supports sharing live selections, waiting for responses or withholding them until reveal. The host client coordinates optional reveal timing. **Shared choices and authoritative correctness have different visibility rules.** Local study assets contain answer material, so this supports collaborative practice without establishing exam-grade secrecy. Room notes persist, are restricted during independent work and have 500-character and 20-per-minute checks. Reusing a note ID is handled by conflict suppression.

### D4. Reconcile live gestures with durable room state

`src/features/rooms/roomsStore.js:50–171` coalesces list notifications, compares incoming versions with the newest accepted snapshot, refetches newer room state, polls as a fallback and sends a 25-second heartbeat. This deals with delayed responses and missed notifications. `live.js:35–135` uses a private Supabase channel with presence keyed by participant. Presence tracks arrivals. Broadcasts carry state, cursors, marks, reactions, shapes, erasures, lines and directed signaling. A greeting prompts state replay for newcomers. Retry delay grows exponentially to 30 seconds.

`Board.jsx` and `shapes.js` handle local zoom and shape rendering. Cursor coordinates are normalized and tied to a question and surface. Updates are paced, incoming shapes cleaned and bounded, and per-sender shape IDs replaced or removed. This supports independent undo and erase without ordering all pointer events through SQL. Room notes have durable storage. Transient drawings and cursor streams have no demonstrated durable replay or CRDT convergence guarantee. `study_room_live_channel.sql` supplies the membership boundary. Client payload filtering alone cannot prove sender identity for each field.

### D5. Establish small-group calls and screen sharing

`src/features/rooms/voice.js:1–79,106–220` uses one RTCPeerConnection per pair. The lower sorted ID offers, reducing simultaneous negotiation. Directed channel messages exchange session descriptions and ICE candidates. Early ICE waits for a remote description. Failed connections trigger bounded retries. Microphone switching and display sharing replace sender tracks. Display capture requests video only at an ideal 10 and maximum 15 fps on supported devices. `src/features/calls/CallProvider.jsx`, `callState.js` and `chat_calls.sql` connect invitations and call state to messaging with private call permissions and ring records.

The stated six-person design implies n(n−1)/2 = 15 possible peer links at full mesh and five per participant. This is a topology calculation, not a load test. The reviewed ICE configuration lists STUN servers. A TURN relay was not established. Network traversal and upload costs remain practical trade-offs.

### D6. Keep direct and group conversations coherent

`supabase/functions/chat-api/index.ts` dispatches authenticated requests to `_shared/chatApiActions.ts` including inbox bootstrap, requests, send, mute, group creation, avatar upload and leaving a group. Privileged writes require explicit checks in handlers. `ably-token/index.ts:25–40` checks active membership before granting requested conversation access. `src/lib/chat/chatAbly.js` and `chatRealtime.js` implement client transport. `src/features/chat/ChatProvider.jsx:322–484` maintains conversation caches, tracks read state, fetches deltas after the latest settled message and upserts arriving messages. This reconciles pushed changes with persisted history. It does not prove exactly-once delivery.

The `private_profiles_and_usernames.sql` migration adds normalized unique handles with format checks, owner reads, contact attempts, direct request rules and moderation paths. A block trigger in `study_rooms.sql:449` propagates separation into rooms. See `supabase/tests/chat.test.js`, `privacy.test.js` and `calls.test.js`. Cross-feature privacy requires checking both database and privileged API paths.

### D7. Search a large catalog while preserving legacy quizzes

`src/lib/localCatalog.ts:1–46,85–210` indexes lightweight preview records, resolves older IDs through aliases and imports Math and Reading & Writing full bodies separately. Lookups use maps and a full-question cache. `resolveQuestionForQuiz` tries the catalog before a stored snapshot. This avoids requiring every body for preview search but still incurs a section-sized first load and an updated catalog can take precedence over historical content.

`src/lib/questionSearchRpc.ts` separates official local search from the user-question `search_question_previews` RPC. Source, section, domain, type, difficulty and query participate in filtering. `src/hooks/useQuestionBankDeepSearch.ts` debounces and guards against stale replies. `src/hooks/useReviewMistakes.ts` combines catalog misses with visible manually logged questions. `src/lib/userPoints.js` treats mistake logging as gamification, separate from catalog progress. `src/features/rank/rankModel.js` derives level = floor(nonnegative integer points/100)+1. Neither rank nor manually logging a mistake establishes proficiency.

### D8. Preserve assessment state and collect trustworthy timing

`src/pages/QuestionSelector.jsx`, `src/features/quiz/QuizManager.jsx:141–188,266–295` and `src/pages/QuizPage.jsx:774,1533 onward` carry selected assignments into a stopwatch or countdown with automatic finish at zero. C11 covers grading. `src/lib/quizLifecycle.js` hydrates thin list records. `quizSummary.js` merges answer maps with legacy per-question fields. `quizTerminalAction.js` retains pending finish/save intent through navigation and checks the action token when clearing. A resume ID locates the session, while persisted details supply the content. This is recovery support, with no guarantee of zero lost work after abrupt device failure.

`src/hooks/useQuizQuestionTiming.js:56–157` tracks focused visible activity, checkpoints on visibility changes and pushes changed entries. `pesco_performance_and_calendar.sql:1–52` validates telemetry batches, scopes to an owned quiz and upserts by quiz/position using maximum cumulative milliseconds and visits, earliest first view and latest last view. Retrying an older batch cannot lower counters. Taking maxima avoids duplicate addition but cannot sum truly independent simultaneous devices. `repair_quiz_number_allocation.sql:1–90` locks tables during repair, reconciles counters against existing numbering and allocates via per-user counter updates, with a trigger guarding positive numbers.

### D9. Deliver reusable analytics and responsive data interfaces

`study_performance_rows` joins owned completed quizzes, question assignments, responses and timing, including a uniqueness guard for fallback question matching. `src/features/analytics/usePerformanceRows.js:6–60` pages in 500-row ranges and normalizes spelling differences. `useSyncExternalStore` publishes shared snapshots. Requests with the same user/revision share a promise. Cache age and quiz revisions control reuse, user changes reset state and only the current request may publish. A failed refresh can retain existing rows. Memory grows with the full paged history. C9–C10 document the formulas.

`src/components/charts/index.jsx` separates ChartCard, ChartTooltip, ZoneTrackList, TimeDonut and PaceRange from aggregation. SVG, loading placeholders and empty states distinguish missing samples from measured zero. `src/features/calendar/CalendarViews.jsx` and `src/features/rooms/Board.jsx` observe container size. `src/features/tutorials/Player.jsx:58–73` handles keyboard input, labeled controls, chapters, captions and accessible seek values. C12 addresses overlay collision. The shared design includes theme initialization, reusable chart and menu surfaces and feature CSS. The checked-in light/dark and 390/768/1280-width captures under `docs/redesign/after/learn/` document review cases. They do not establish WCAG conformance.

The production service worker `public/sw.js:1–26` caches up to 160 fingerprinted same-origin assets, bypasses range requests and excludes ordinary account/API URLs by pattern. This limits stale personalized content in that cache. It provides no general offline quiz guarantee.

### D10. Connect external calendars without losing local ownership

`supabase/functions/google-calendar/index.ts:38–84,120–172,228–end` separates OAuth callback from authenticated completion. It checks expiring state digests, user and browser binding, uses a PKCE verifier, seals tokens with AES-GCM and user ID as additional authenticated data, and refreshes them when needed. `google_calendar_connections.sql` separates OAuth state, connections and local/remote event links with RLS and an expiry index. `src/features/calendar/googleCalendar.js` handles the browser side.

Selected calendars are read in pages, skipping cancelled events and stopping further pagination at a 2,500-event threshold per calendar. Settled results preserve successful calendars while marking incomplete responses. Writes check local ownership where a local ID is supplied and use event links for subsequent updates/deletes. These are explicit API operations. Continuous bidirectional background synchronization was not established. See `docs/google-calendar-setup.md`, `googleCalendarFinish.test.js` and Edge compatibility/OAuth tests.

### D11. Bound model requests and preserve useful exports during failures

`src/lib/quizAiAnalysisClient.ts` hydrates question material. `supabase/functions/quiz-ai-analysis/index.ts:193–335,354–566` authenticates, looks up quiz data, checks a versioned cached report and takes a generation lease. It combines assignments, responses, explanations, timing and earlier history (up to five pages of 1,000 rows). `studentHistory.ts`, `prompt_v5.ts`, `reportVersion.ts`, `reportSchema.ts` and `_shared/groq.ts` separate comparison logic, prompt, reuse, validation and provider access. A normal completion must parse against known positions and skills before acceptance. The application supplies contextual explanations and coaching. The deterministic planner runs separately.

`quiz_coaching_leases.sql:14–50` uses a transaction advisory lock per owner, a 60-second active duplicate guard per quiz and an eight-attempt rolling-hour threshold. The API distinguishes busy and rate-limited responses. A trigger invalidates coaching on relevant quiz changes. These controls bound duplicate work, without measured cost savings or a guarantee against overlapping long requests.

`analytics-report-analysis/index.ts` is a separate authenticated Groq summary path with request-size and JSON checks. `src/features/analytics/AnalyticsPdfDownload.jsx:21–55` runs optional commentary and a dynamic export import in parallel. Failed commentary yields empty text so the report can proceed. `report/reportDocument.js` and `report/reportCharts.js` under analytics generate a pdfmake document and printable SVG charts from range-filtered official practice. Prefer this current source to the legacy PDF description in the metrics note. `src/lib/export/questionBankPdfExport.js:98–197` builds question and answer blocks with asset warnings. `questionCsv.js` serializes a headerless importer format with image markers and comma replacement, which is lossy for original punctuation.

### D12. Automate demonstrations and test database behavior locally

`video/scripts/record.mjs:1–46` starts the application harness, seeds fictional participants and history via `lib/world.mjs`, drives tutorial steps, supports a quick screenshot pass and captures failures. `docs/redesign/harness.mjs` uses Playwright Chromium. `video/scripts/lib/stage.mjs`, `voice.mjs` and `captions.mjs` coordinate screen action, narration and cues. `video/scripts/render.mjs` bundles once, selects compositions and renders media. `src/features/tutorials/library.js`, `transcripts.js` and `Player.jsx` integrate the results. There are 26 tracked MP4s. The process makes demonstrations repeatable with synthetic data. Production time and individual video ownership are unknown.

`supabase/tests/database.mjs` creates disposable in-memory PostgreSQL through PGlite using `base.sql` and migrations, optionally including answer keys. Node suites cover rooms, calls, chat and privacy while browser suites cover planner, parser, analytics, charts, storage, routing and presentation. This tests SQL behavior beyond mocked API returns. A fixture cannot reproduce every hosted policy, concurrent connection or network failure. The older `docs/codebase-manual/20_VERIFICATION_REPORT.md:13–30` reports missing tests and setup. The reviewed tree contains both. No current pass rate is inferred.

### Database and identity boundaries across the twelve systems

| Relationship or operation | Implemented control and remaining uncertainty |
|---|---|
| Account → profile, handle, requests | `src/contexts/AuthContext.tsx:95,219–308` subscribes to auth changes and uses password signup/login, Google OAuth and recovery email through Supabase. Handle lookup and contact requests have separate SQL paths. Email delivery, verification settings, reminder campaigns and push delivery are unverified. Chat updates, call rings and study notices are in-app signals. |
| Account → quizzes → assignments, responses, telemetry | `study_performance_rows` is security invoker with an explicit caller filter. Direct telemetry privileges are revoked then authenticated owner SELECT is granted with RLS. The write RPC scopes the session. `supabase/tests/base.sql` describes pre-existing relations for tests and is not a production schema dump. |
| Account → reports, plans → tasks | Owner/date indexes, baseline/open-plan uniqueness, validation triggers, revision locks and session uniqueness enforce distinct invariants. An RLS declaration alone does not grant access. Check grants, policy predicates and definer functions together. |
| Room → members, answers, notes | Direct grants to ordinary clients are revoked on the four room tables. Caller-aware RPCs project state and apply transitions. Private answer keys support grading. Channel admission is separately defined in `study_room_live_channel.sql`. |
| Conversation → members, invites, messages, receipts | `_shared/chatApiActions.ts:443–485,578–606,1026–1149` includes membership checks and sender checks for modifications. `src/lib/chat/chatAttachments.js:38–160,282–320` validates batches, compresses images to WebP and prepares uploads. Client validation alone cannot establish bucket policy enforcement. |
| External data boundaries | Calendar secrets are handled by Edge code. AI requests send selected educational context to a provider. Provider retention, regulatory compliance, production secrets rotation, backups and deployed RLS coverage require separate evidence. No security certification is implied. |

### Git milestones and contribution evidence

Local HEAD history contains 118 commits under four author strings. `git shortlog -sn HEAD` gives **hulokt drm** 112, **hulokt** 2, **Khaled Hegazy** 3 and **khaled hegazy** 1. These are metadata labels. They may overlap or represent shared work. Counting commits is unsuitable for estimating contribution percentages.

| Commit | Recorded author | Evidence and attribution limit |
|---|---|---|
| d759b07, ab30226 | hulokt | Subjects reference quiz numbering/completion and a history/resume merge. Subject-level evidence only. |
| 53cfb64 | hulokt drm | First tracked addition at the current quiz AI function path, May 4. Later report logic spans further changes. |
| 3ce9228 | hulokt drm | June 4 addition of ChatProvider.jsx. Evidence of chat integration work. |
| 500ed2e | hulokt drm | June 21 addition at localCatalog.ts and sprAnswerGrading.ts. |
| 6454c26 | hulokt drm | December 22 additions at analytics/studyPerformance.js and google-calendar/index.ts. |
| 1a99bbf | khaled hegazy | CNAME creation subject. Insufficient to assign infrastructure ownership. |
| e04aa3d | Khaled Hegazy | December 23 additions at planner.js, rooms/live.js and video/scripts/render.mjs. A broad import can combine many people's work. |
| fe0fe24 | Khaled Hegazy | December 23 revision touches narration, rendering and tutorial scripts. |

Method used for path evidence was `git log --diff-filter=A --format="%h %an %as" -- <path>`, supplemented by commit subjects and change statistics. Earlier locations, squash merges, pair programming and uncommitted design work limit inference. The owner-provided role is attributable to the requester. No Git identity was confirmed as theirs, and the two DevOps engineers, student contributors and owner cannot be mapped reliably to these labels.

## E. Verified measurements

| Metric | Value | Evidence and relevance | Status |
|---|---:|---|---|
| Students | 2,200+ | Owner's platform scale, definition and date pending | Owner-provided |
| Monthly active users | 130 | Owner's activity figure, event definition pending | Owner-provided |
| Collaboration | 2 DevOps engineers, 3 student contributors, 1 business owner | Role context, no management claim | Owner-provided |
| Question inventory | 2,985 distinct IDs | `src/data/catalog/previewIndex.ts` ID set equals union in `questions/math.ts` and `questions/readingWriting.ts`. Confirms retrieval coverage by ID, not unique wording or ownership | Repository-verified |
| Section split | 1,297 Math, 1,688 Reading & Writing | Preview section counts, consistent with full body IDs | Repository-verified |
| Difficulty mix | 1,084 easy, 966 medium, 935 hard | Preview difficulty fields, available inventory rather than a mandated quiz distribution | Repository-verified |
| Taxonomy | 2 sections, 8 domains, 29 normalized skills | 30 raw questionType values collapse to 29 after trimming and case folding, including Cross-Text capitalization. See `taxonomy.js` and `usePerformanceRows.js` | Repository-verified |
| Plan bounds | 56 days rolling, 560 maximum, 4 review gaps | `engine/config.js`. Scope of scheduler rules, no adherence claim | Repository-verified |
| Collaboration | 2 assessment modes, 1–30 questions, up to 6 participants by design | `study_rooms.sql` and `voice.js`. No observed concurrency claim | Repository-verified |
| Edge endpoints | 5 | Five function directories with index.ts. Chat and Calendar multiplex actions | Repository-verified |
| Migration footprint | 12 files, 19 table declarations, 45 distinct qualified function names in 47 declarations | Local migration DDL, including replacements and private helpers. Excludes pre-existing schema from total claims | Repository-verified |
| Database controls | 19 explicit index declarations, 7 trigger declarations, 16 RLS enable statements | Textual migration counts. Exclude implicit indexes and do not express live policy coverage | Repository-verified |
| Test inventory | 31 test files, 253 direct declarations | Tracked .test.js/.jsx/.ts/.mjs files and line-start it( or test( after whitespace. Parameterization and dynamic cases change runtime counts | Repository-verified |
| Tutorial inventory | 26 MP4 files | `public/tutorials/` corroborates owner count. No watch or completion data | Repository-verified |
| Performance and egress | Not measured | Compare fixed catalog searches, cold/warm route loads, transferred bytes and session RPC counts on two revisions. Capture median and p95 under identical conditions | Unmeasured |
| Lighthouse and Core Web Vitals | Not measured | Repeat mobile Lighthouse on fixed builds and report field p75 LCP, INP and CLS separately if authorized aggregate data exists | Unmeasured |
| Parser accuracy and scheduling quality | Not measured | Label synthetic or consented reports by layout, calculate exact matches and abstentions per field. Simulate constrained schedules and measure violations and short draws | Unmeasured |
| Reliability and collaboration latency | Not measured | In isolated multi-browser runs inject disconnects and out-of-order replies. Measure p95 reveal propagation, recovery time, stale saves, duplicates and call join success | Unmeasured |
| Learning gains, retention, automation savings and AI costs | Not measured | Define cohorts and comparison periods, separate repeat attempts, time comparable tutorial edits, and measure generation latency, cache hits and cost per accepted report | Unmeasured |

The twelve algorithm entries and twelve accomplishment groups are editorial groupings. They are not a count of independent inventions. No benchmark, score gain, deployment frequency or time saving should be inferred from source volume or commit messages.

## F. Top 10 résumé-worthy achievements

| Rank | Achievement | Why it is strong engineering evidence |
|---:|---|---|
| 1 | Adaptive planning with protected revisions (C2–C8, D2) | Connects quantitative decisions, scheduling constraints, explainability and database concurrency. |
| 2 | Server-controlled multiplayer progression (D3–D4) | Shows transaction design and how to reconcile asynchronous events with authoritative state. |
| 3 | Graphical SAT report extraction (C1, D1) | Demonstrates geometry, ambiguity handling and structured validation beyond text scraping. |
| 4 | Attempt-level measurement and telemetry (C9–C10, D8–D9) | Correct denominators, partial histories and retry-safe counters show data engineering judgment. |
| 5 | Small-group WebRTC (D5) | Demonstrates negotiation, media lifecycle, connectivity limits and distributed failure handling. |
| 6 | Catalog and grading integrity (C6, C11, D7) | Combines deterministic selection, lazy data access, historical compatibility and numeric grading. |
| 7 | Authenticated chat synchronization (D6) | Combines permission checks, event-driven updates and recovery of missed history. |
| 8 | OAuth calendar integration (D10) | Shows state binding, protected credential storage, event ownership and partial failure handling. |
| 9 | Controlled AI coaching (D11) | Demonstrates schema validation, concurrency control and graceful degradation around an external model. |
| 10 | Reproducible database and tutorial tooling (D12) | Connects realistic fixtures and browser automation to a verifiable 26-video library. |

For backend roles lead with 1, 2, 4 and 8. For frontend roles emphasize 3, 5, 6 and the chart, whiteboard and overlay work in D4, D9 and C12. Select only claims consistent with confirmed responsibilities.

## G. Candidate résumé bullets

These are selectable drafts. Use direct implementation verbs only where personal responsibility is confirmed. For shared work retain collaborative phrasing and specify the component owned. The audience figures describe platform scale without attributing growth to any feature.

- Contributed backend logic, React interfaces and UI/UX design to Parset, a Digital SAT platform serving 2,200+ students with 130 monthly active users.
- Developed a study planner spanning eight SAT domains and 29 skills, balancing exam deadlines, weekly availability, measured pacing and remaining question inventory.
- Separated independent proficiency from repeat and group practice using difficulty-weighted first attempts, a 45-day evidence half-life and minimum sample thresholds.
- Converted SAT and PSAT PDFs into editable study baselines by interpreting positioned text and seven-cell vector graphics in the browser.
- Preserved pinned sessions and completed work during replanning with PostgreSQL row locks, revision checks and unique quiz-credit constraints.
- Implemented two multiplayer assessment modes with server-side grading, host-controlled reveals and version checks that reject stale room snapshots.
- Synchronized cursors and whiteboard annotations over private Realtime channels using paced updates, per-participant shape IDs and join-time state replay.
- Added voice and screen sharing for rooms designed for up to six participants using WebRTC, deterministic offer selection and buffered ICE candidates.
- Supported search and retrieval across 2,985 questions with a local preview index, lazy section imports and ID aliases for older quizzes.
- Built retry-safe question timing with browser focus tracking and PostgreSQL upserts, enabling pacing analysis alongside accuracy, completion and mistake recovery.
- Integrated Google Calendar with PKCE, encrypted token storage and linked event updates, preserving results when individual calendars fail to load.
- Guarded AI quiz coaching against duplicate requests with PostgreSQL generation leases, versioned report reuse and validation against quiz content.
- Kept direct and group conversations synchronized by merging Ably events with incremental history reads and checking membership before granting channel access.
- Automated browser capture and rendering for a 26-video tutorial library using Playwright, synthetic student histories and Remotion.
- Built interactive SVG analytics and printable reports with separate handling for incomplete sessions, missing timing samples and unavailable AI commentary.

## H. Questions requiring my input

1. Which Git author labels belong to you, and which broad commits incorporated work from teammates or other branches? Which two systems did you personally design, implement and debug?
2. What did each DevOps engineer and student contributor own? Did you review code, specify APIs, design interfaces, coordinate releases or maintain production services?
3. What dates and role arrangement should the résumé show? Which features were deployed to parset.org during that period?
4. What counts as a student and an active user, and what month or rolling window produced 130 MAU? Are the 2,200+ cumulative registrations, distinct learners or another measure?
5. Which planner weights and review intervals did you select or tune? Were they tested against student feedback, constrained example schedules or longitudinal results?
6. How many report layouts did you validate, and how often did scores or bands need correction? Did you personally design the geometry parser?
7. Are there existing aggregate before/after measurements for catalog transfer size, load time, API egress, stale quiz saves or duplicate coaching calls? Which release pair and test conditions produced them?
8. What is the largest room actually tested, and were reconnects, simultaneous submissions, restricted networks and host departures exercised? Is a relay configured elsewhere?
9. Which calendar, chat, AI and storage controls were verified in deployment? Is there a separate infrastructure or CI repository that establishes your responsibilities?
10. Which tutorial scripts, recordings, narration or rendering tools did you create? How long did a comparable update take before and after automation?
11. Are there approved aggregate outcomes for plan completion, repeat practice or same-assessment score changes? What comparison group and sample size support any causal claim?

For the next writer, prioritize one defensible engineering decision, one constraint and one observable outcome per bullet. Use three to five complementary bullets after resolving ownership. Keep the rest as interview material.

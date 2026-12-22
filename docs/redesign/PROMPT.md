# Parset UI redesign: implementation brief

You are redesigning Parset, an SAT practice app (React 18, Vite, Tailwind 3, `motion`, Supabase). The current UI works but looks generated: patched-over CSS, statistics dumped as text, browser-default widgets, and marketing images from an old design. The goal is an interface that could sit next to the references without looking weaker.

This is a redesign. Do not polish the existing look. Keep the features, data, routes and copy meaning; replace the visual layer and page composition.

## 0. Before you write code

1. Look at every image in `docs/redesign/references/` and `docs/redesign/before/`.
   - `ref-charts.png`: the target for **all** charts, cards and analytics layout.
   - `ref-login-mobbin.png`: the target for login and signup.
   - `ref-hero-sylve.png`: the target for the homepage hero. Only the website in the upper half matters; ignore the video overlay.
   - Borrow structure, proportion and finish. Do not copy their logos, text, photos or screenshots.
2. Run the app and see the signed-in pages with sample data. No account is needed:
   ```
   npm run dev -- --port 5199
   node docs/redesign/fixture-shots.mjs docs/redesign/after http://localhost:5199
   node docs/redesign/fixture-shots.mjs docs/redesign/after-mobile http://localhost:5199 390 844
   ```
   The script intercepts every external request. The fixture always marks "A" correct, so a mismatch with a real explanation is a fixture artefact. If you add a data source, add it to the fixture.
3. The working tree has a lot of uncommitted work. Do not reset, stash, or discard it. Do not commit, push, deploy, or run migrations unless asked.

**Work in the phase order in section 9. After each phase, take screenshots, compare them with the references, and fix what you see before moving on.**

## 1. Root causes to fix first

These explain most of the visible problems. Fixing pages without fixing these will fail.

**A. Five generations of CSS override each other.** `appEntry.jsx` loads `index.css`, `tokens.css`, `mobile-fixes.css`, `studyWorkspace.css`, `studyPerformance.css`, `performanceV8.css`, `product.css` and `workbench.css` in sequence. With `chat.css` and `AnimatedList.css`, that is about 9,300 lines, 609 `!important`s, 480 distinct hex colours and around 20 corner radii. The homepage stacks another nine files, `Homepage.css` to `HomepageV9.css`. Bugs this causes today:
  - `tokens.css:2598` forces `background: var(--paper) !important` on `.qh-html-content`. That is the white box sitting on the blue-grey explanation panel in quiz results.
  - `product.css:55` sets `display: list-item` on the domain rows and beats the grid in `workbench.css:65`. In Analytics the text runs together as `42/72 correct42 correct / 24 incorrect / 6 unanswered+`, with both a triangle and a plus sign.
  - Review Mistakes and the empty states fall outside the newer font scope, so they render Inter and Fraunces/Times next to the app font.

**B. Browser-default widgets.** Native `<progress>` renders as raw green on grey in Quiz History, Question Bank coverage and time allocation. Native `<details>` triangles and unstyled `<select>`s appear throughout Analytics and results.

**C. Every number is shown, so nothing is important.** Analytics is about 3,900px tall with roughly 14 panels, around 670 of its text nodes are 12–13px, and it prints internal caveats such as "Denominator uses the current Question Bank" to students.

**D. No shared chart system.** Each chart is hand-built with different bar shapes, colours, gradients, tooltips and animation.

**E. Old brand leftovers.** The homepage product images and the cookie banner still show the old black/orange/serif design.

## 2. Design system

Create one source of truth, for example `src/styles/system.css` plus Tailwind theme mapping. Migrate each page to it and delete the old rules for that page in the same phase. **Do not add another override file on top.** By the end, `performanceV8.css`, `product.css`, `workbench.css` and `studyPerformance.css` should be gone, along with the dead parts of `tokens.css`, `index.css` and `studyWorkspace.css`. The active test screen (`QuizPage`) shares some of these files: preserve its look and behaviour, and check it before deleting anything.

**Colour**

| Role | Value |
|---|---|
| Page | `#FFFFFF` |
| Card tray (outer) | `#F5F5F6` |
| Card surface (inner) | `#FFFFFF` |
| Hairline | `#ECECEF` |
| Ink / secondary / tertiary text | `#0E1116` / `#565C66` / `#6B717B` |
| Brand blue: primary buttons, active nav, links, focus only | `#2F5BEA`, hover `#244BCB` |
| Correct: hard / medium / easy | `#0CA678` / `#3FC296` / `#8FDFC2` |
| Incorrect: hard / medium / easy | `#C92A4B` / `#E56A82` / `#F5AEBB` |
| Medium difficulty / warning | `#D97706` |
| Unanswered | `#C9CDD4` |
| Pacing and activity ramp | `#EEF0F3`, `#CCE3FD`, `#84B9F3`, `#338CED`, `#1757AC` |

`#0CA678`, `#C92A4B` and `#D97706` passed a colour-blind separation check, but red against green is close to the limit. Always pair them with position, a label or an icon. The lighter tints are for fills only, never text. Page backgrounds are neutral, not blue-grey. No gradients on cards, bars or stat tiles.

**Type.** One UI family in the workspace: the existing "Parset Workspace"/Geist variable font. A reading serif is allowed only for SAT passage and question text. Remove Fraunces and Inter from the app, and the Google Fonts import in `appFonts.css` once unused. Scale: 12, 13, 14, 16, 20, 24, 32, 44. Body is 14–16. Use 12 only for axis labels and legends. Weights 400, 500 and 600. Tabular numerals for all data.

**Space and shape.** Spacing: 4, 8, 12, 16, 24, 32, 48, 64. Radii: 8 for controls, 12 for inner surfaces, 20 for card trays, full for pills. Every workspace page uses the same shell: max width 1280, 32px gutters (16 on mobile), and the same title baseline. Today the left edge and title position shift between pages.

**The card**, taken from `ref-charts.png`: a `#F5F5F6` tray with 20px radius and 12px padding, holding a white 12px-radius surface with the visual. The title (20px, 500) and one grey sentence sit **below** the white surface, inside the tray. No border and no shadow on the tray. Use this for chart cards. Do not wrap lists, tables or forms in it.

**Icons.** Use one family, `lucide-react`, already in 39 files. 18px in navigation, 16px in controls, stroke 1.75, `currentColor`. Remove Phosphor (only `SidebarLayout.jsx`), Heroicons and `material-icons`. No duotone. No icons beside headings, and none as decoration.

**Controls.** Build once and reuse: Button (primary, secondary, ghost, danger), IconButton, Select and Menu with a real popover, SegmentedControl, Input, Checkbox, Tooltip, Dialog, ProgressBar (divs with `role="progressbar"`), Disclosure (chevron), EmptyState, Skeleton. Use accessible primitives; shadcn is configured if you want it. No native `<progress>`, `<meter>` or visible `<details>` marker may remain in the workspace.

**Motion.** 150–200ms for state changes, 500–700ms with `cubic-bezier(.22,1,.36,1)` for chart entrances. Honour `prefers-reduced-motion` everywhere.

## 3. Chart kit

Build `src/components/charts/` and use it on Analytics, quiz results **and** the homepage. Use SVG or divs with `motion`; no new chart library is needed. Match `ref-charts.png` closely.

| Component | Spec |
|---|---|
| `StackedOutcomeBars` | One bar per period, 34px wide maximum, 3px outer radius, no gaps inside a bar. Bottom to top: incorrect hard, medium, easy, then correct hard, medium, easy. Y labels only, no gridlines or a very faint baseline. 11–12 periods maximum. |
| `ZoneTrack` | The topic row: name and "48 attempts" on the left; a 7px track in three separated rounded segments (red, amber, green); a 13px dot with a white ring at the accuracy value; the percentage on the right at 20px with a small grey `%`. Zones: under 60, 60–80, over 80. The dot takes its zone's colour. |
| `TimeDonut` | 96px, 9px stroke, rounded caps, visible gaps. Centre shows average time per question. Beside it, Easy / Medium / Hard with that level's average on the right. |
| `PaceRange` | Vertical rounded blue capsules, 14px wide, from the 25th to 75th percentile, with a white dot ringed in blue at the median. Dashed horizontal grid. |
| `ActivityGrid` | Two or three month blocks side by side, Monday first, 19px cells with 4px radius and 5px gaps. "Less … More" legend centred below. |
| `QuestionTimeline` | One slim bar per question in the outcome colour, with a dashed line at target pace. Click jumps to the question. |

Shared behaviour:
- **Entrance**, once, when scrolled into view: bars grow from the baseline with a 25ms stagger, donut arcs draw, track dots slide from zero, capsules expand from the median, cells fade in by week, headline numbers count up. When a filter changes, animate from the old value to the new one; do not replay the entrance.
- **Hover and keyboard focus**: a proper tooltip card near the mark (white, 12px radius, soft shadow, date, then coloured rows). Dim the other marks to 45%. Do not use `title` tooltips.
- Every chart has a legend where needed, a text alternative, a skeleton, and an empty state that keeps the chart's shape.
- **Never invent data.** The references compare the student with "platform" averages. Parset has no such benchmark (see `docs/study-performance-metrics.md`). Compare with the student's own previous period, and with SAT target pace: 71 seconds per question for Reading & Writing (64 minutes, 54 questions) and 95 for Math (70 minutes, 44 questions). Label it "SAT pace".

## 4. App shell

**Sidebar.** Replace the navy gradient with a flat `#F7F7F8` rail, 240px, hairline on the right, dark logo. Items are 36px high, 14px/500, secondary text, 18px Lucide icons. Active item: white pill, ink text, blue icon, hairline shadow. Keep the groups and the collapse behaviour. Suggested icons: `Library`, `Zap`, `History`, `ChartColumn`, `Calendar`, `RotateCcw`, `PencilLine`, `MessageCircle`. If a name is missing in the installed version, pick the nearest one.

**Account menu** (`study-account-actions`). Today it is a cramped card with mismatched blue glyphs, squeezed into the sidebar width. Rebuild it as a 260px popover, 14px radius, soft shadow, anchored above the trigger and allowed to overflow the rail. Header: 36px avatar, name, email (truncated). Then Account settings, My rank, Help; a divider; Sign out. Rows are 36px with 16px neutral grey icons. Arrow keys, Escape and outside click work, and focus returns to the trigger.

**Messages.** Clicking Messages must open the **full page** first. Today `ChatProvider.openChat` only sets `open`, and `expanded` starts as `false`, so it opens the 420px floating panel.
- Give it a real route, `/messages`, using the existing expanded layout: conversation list on the left, thread on the right, an empty state in the thread area.
- The header has a "Minimise" button that returns to the previous page and shows the floating panel. The panel has "Open full page" and "Close".
- Leaving `/messages` through the sidebar closes chat; it must not leave a floating panel behind. `openPeopleSection` should land on the full page too.
- Preserve realtime, unread counts, drafts, and hiding chat on `/quiz` routes. On mobile, full page only.

**Cookie banner.** Replace the full-width orange/serif sheet with a small card in the bottom corner, in the new system. Keep the storage key and behaviour. It must never cover form fields or primary buttons.

## 5. Signed-in pages

### Analytics (highest priority)
Rebuild the page around three questions: how am I doing, what should I work on, am I fast enough?

1. **Header**: title, date range segmented control (7 days, 30 days, 90 days, All, Custom), Filters, Download report. Drop the timezone and the "PDF uses official practice" line; put the PDF scope in the download menu.
2. **Headline row**: four plain figures with no boxes and no blue gradient tile: Accuracy, Questions, Sessions, Study time. 32–44px figures, each with one line comparing the previous period. Format time as `7h 32m`, never `452m 5s`.
3. **Main grid**, following `ref-charts.png`:
   - Left, two thirds: one large card with `StackedOutcomeBars` by week, then two inset panels for Reading & Writing and Math. Each has a `ZoneTrack` per domain and a `TimeDonut`. Clicking a domain opens its skills in place. Caption: "Know exactly where you stand".
   - Right, one third: a `PaceRange` card with the SAT pace line, and below it an `ActivityGrid` card with the current streak.
4. **What to practise next**: the three weakest skills with enough attempts, each with accuracy, attempt count and a "Practise" button that opens a prefilled drill (`/drills?section&domain&skill` already works).
5. **Recent sessions**: five rows and a link to Quiz History.
6. **"More detail"** disclosure: skill × difficulty table, question bank coverage, outcomes by session type.

Remove from the main view: the weekday text list, session length counts, the 53-week heatmap, the section table, duplicate outcome totals, the time dot plot, both time-allocation bars and all methodology captions. Put definitions in a small "How this is calculated" dialog. Keep the calculations in `studyPerformance.js` and their tests; extend them for difficulty splits and previous-period comparison. The first viewport at 1440×900 must show the headline row and most of the main chart.

### Quiz results
The page is currently about 14,600px tall because every question is printed in full.
1. **Summary**: score as the hero figure with a ring, one plain sentence ("15 of 22 correct, 2 left blank"), then time and average pace. Remove the repeated grid of six statistics. Actions: "Review mistakes" (primary) and "Practise weak skills". The back link goes above the title.
2. **Performance**: skills as `ZoneTrack` rows beside difficulty. Equal-height columns, no hole under the shorter card. One supporting line per row, not two.
3. **Pacing**: `QuestionTimeline` with the target line.
4. **Coaching report**: see section 6.
5. **Question review**: a two-pane workspace. A sticky, filterable navigator of numbered chips coloured by outcome, and **one question at a time** with Previous, Next and arrow keys. Default to the first incorrect question. Keep the filters, sorting, flags, copy ID, video and edit functions.
6. **Explanations**: delete the forced background in `tokens.css:2598`. The explanation sits directly on the card in the normal text colour, separated by a hairline or space, with no tint and no nested box. Also strip pasted white inline backgrounds from question and explanation HTML; `sanitizeQuestionHtml` only does this today when `answerSurface` is set. Leave tables, figures, MathML and SVG alone.

### Quiz History
Today each session gets its own full date heading, so one row costs two; the native green bar appears; a white rectangle shows behind the toolbar; and the row's three columns float apart.
- One compact list grouped by **month**. Each row: date, title with mode, a section or topic summary, score with a thin outcome bar, question count and time, then a chevron. About 60px per row and clickable as a whole.
- In-progress quizzes are pinned at the top in a "Continue" strip with the new ProgressBar and Resume.
- Titles should help: use section and skill where a quiz has no custom name, with the number secondary, instead of "Quiz #24" on every row.
- Keep search, sort, tabs and the row menu.

### Calendar
Today it is a grid of empty boxes with tiny chips, beside a permanent 20-button rich text toolbar whose editor spills out of its card.
- One toolbar row: month title, previous/next, Today, view switch, New event. Google Calendar becomes a small connection control showing its status.
- Month view: hairline grid on white, no outer card, date at the top left, today as a filled blue circle, selected day as a light ring. Events are full-width 24px pills. Completed: soft green with a check and the score. Planned: blue. In progress: amber. Google: neutral with a coloured dot. Outside days are faint. Rows fill the height with no page scroll at 1440×900.
- Right panel, 320px: the selected day's agenda as proper rows with time, title, status and action. If empty, offer "Plan a session" with two or three suggestions based on weak skills. Below, upcoming sessions.
- Notes become a plain "Add a note" field that grows. The formatting toolbar appears only on focus, limited to bold, italic, list and link; nothing overflows. Preserve autosave and existing rich content.
- Week and day views share the event style and show a current-time line. Dragging to reschedule is optional; do it only if the rest is finished.

### Review Mistakes
- Same shell, title size and controls as every other page.
- Top: number of mistakes to review, a small breakdown by topic (`ZoneTrack` or slim bars), and one primary button, "Review 10 now", which works without selecting anything first.
- Filters become one row above the list, not a permanent sidebar. The "Missed / Logged" tabs stay. Do not repeat the tab name as a heading.
- Rows: question text (two lines), then skill · difficulty · when missed · times missed. Remove "Wrong" and "Question Bank", which are the same on every row. Bulk actions appear only when something is selected.
- **Fix the preview text.** Rows show raw entities (`&Aacute;lvarez`, `Neul&auml;nder`), "______ blank", and sometimes a fragment such as "These are called kinematic variables." The decoders in `src/lib/previewText.ts` and `scripts/catalog/previewUtils.mjs` know only a few entities and must stay in step. Decode all entities, remove the screen-reader word "blank", prefer the start of the passage or question, add tests, and rebuild the catalog with `npm run catalog:build` if its inputs are available. If they are not, fix it at display time and say so.

### Question Bank and Practice Drills (improve, do not reinvent)
- **Bank**: keep the table. Put section, domain, skill, difficulty and status filters visibly in one row, with removable chips. Move the hash ID to hover or the preview. Replace the empty "Unattempted" text with a quiet dot. "Start quiz" lives in a bar that appears once something is selected; the current grey 3D disabled button goes. Clicking a row opens the preview.
- **Drills**: keep the three illustrated cards, matched to the new type and radius, on the shared shell (the page currently has a different background and title position). Fill the empty lower half with "Recommended for you" (weak skills, one click to start) and recent drills.

## 6. Coaching report

Students find it short and impersonal. Causes:
- `quiz-ai-analysis/index.ts` sends the model **this quiz only**: no history, trend or repeated weakness.
- `prompt_v3.ts` tells the model to stay short and to avoid most interpretation.
- `parseCoachingReport` rejects the **whole** report if one question reference or skill name is wrong. The student then sees the generic fallback, "Compare your choice with the explanation for …".

Change it:
1. Add a `student_history` object to the payload, computed on the server from the signed-in student's own rows: per-skill attempts and accuracy before this quiz, change over their last sessions, skills missed repeatedly, usual pace by difficulty, and previous coaching priorities with whether they improved. Aggregates only, scoped to the authenticated user.
2. Rewrite the prompt so the report covers: what happened, what is different from their usual results, the two or three patterns that cost most points with the actual question and the reasoning trap in the chosen answer, a concrete technique for each, pacing against their own norm, and a plan for the next three sessions. Aim for 450–700 words for 10 or more questions, less for tiny quizzes. Keep the existing rules on untrusted input, honest evidence and no predicted scores.
3. Validate per item: drop invalid references or entries and keep the rest. Only fail when the summary is unusable. Increase the version and prompt revision, and update the matching version checks in `coachingVersion.js`. Saved older reports must still render.
4. Present it as a designed report: a lead paragraph; pattern cards with an inline question preview and "Go to question"; before/after skill figures; a plan with "Start this drill" buttons. Show a skeleton while generating. If it fails, show the real cause category and a retry, not fake coaching.
5. Do not deploy. Tell the owner which functions and secrets need deploying; several of these files are untracked, so the live version may be older than this repo.

## 7. Login and signup

Follow `ref-login-mobbin.png`: a dark split screen, `#141414`, half form and half visual, edge to edge. No floating rounded blue gradient panel and no single tilted parabola card.
- **Form**: centred, about 400px wide. Logo mark, "Welcome back" at 36px, a pill "Continue with Google", an "or" divider, a 56px email field with a clear white focus ring, a white pill "Continue", then the terms line. Links for signup, forgot password and home stay easy to find.
- **Two steps**: email first, then password slides in with the email shown and editable. Never reveal whether an account exists. Password managers must still work: keep a real `username` field in the same form as the password. Signup asks for name and password in step two. Preserve validation, errors, rate-limit messages, confirmation and redirect behaviour.
- **Visual**: a wall of tiles rotated about 45°, in three or four columns, bleeding off every edge and drifting very slowly in alternate directions (still under reduced motion). Build the tiles as real components with sample content: maths and reading question cards, `StackedOutcomeBars`, `ZoneTrack`, `ActivityGrid`, a donut, a geometry figure, a mistake card, a calendar day. Vary the backgrounds (white, ink, and a few confident flat colours) and scale so it has the density of the reference. It is decorative, so hide it from assistive technology.
- Below 900px show the form only. Forgot and reset password pages share the layout.

## 8. Homepage

Collapse the nine stacked homepage stylesheets into one as you rebuild sections. Below, "keep" means keep the content and idea, but bring it into the new system.

1. **Hero**: the current photo has the student wedged under a table beam behind a juice bottle, brown and blurry under a navy wash. Replace it. Follow `ref-hero-sylve.png`: one sharp, calm, full-bleed photograph with real depth, a small precise information row on a strict grid (short headline, one sentence, two text links or a button), and a giant "PARSET" wordmark spanning the full width at the bottom. Use a licensed photograph (Unsplash is fine, keep the credit), such as an architectural library or a study desk by a window; it must be good at 2560px wide. Provide AVIF and a mobile crop. Remove the animated selection box on "terms." and the double-chevron "Scroll down".
2. **Navigation**: when crossing between dark and light sections, text and background change at different moments and the links become unreadable (`before/home-question.png` and `home-practice-to-test.png` caught this). Switch theme in one step, keep contrast at 4.5:1 throughout, and align the bar with the content grid.
3. **Explore your SAT study tools**: replace the tilted word wheel with a clear tab list and a large product view. **All current product images show the old black/orange interface**, with visible erased text. Until the app is finished, render the new chart and card components live with sample data in a simple window frame. Put them behind one `ProductShot` component so real screenshots can be dropped in later.
4. **Try an SAT-style question**: make it look like the real Parset test screen: slim top bar with section, timer and question number, a passage/question split, answer rows with letter badges and cross-out, and a footer with Check. Replace the grammar worksheet on the right with an explanation that appears after answering. Keep the original question text.
5. **Track your SAT performance**: use the new chart kit in the exact composition of `ref-charts.png`, with sample data labelled as such. Remove the grouped blue/mauve bars, the three mini-stat cards and the black glowing ring card.
6. **Inside Parset**: remove the scroll-hijacking warped carousel. Sections 3 and 6 show the same five things, so merge them into one.
7. **Getting started**: three or four steps using `ProductShot`. Images must not be cropped mid-text.
8. **From practice to test day**: keep it, with consistent image radius and better crops.
9. **Questions about Parset**: the section above is white, but `.v4-faq` paints `--reviews-surface` (`#F5F7FA`) behind the curve, so two coloured notches appear in the corners. That colour belonged to a reviews section that no longer sits between them. Make the backing match the section above **and** give the FAQ panel a visibly different fill (for example `#F5F5F6` on white), so the curve reads as a shape. No seam or notch at any width.
10. **Closing call to action and footer**: same type and button system.

Vary the section layouts. Do not repeat "large heading at top left, box below" for the whole page.

## 9. Order of work

1. System tokens, controls and chart kit, shown on a temporary dev-only page with real, empty, loading and tiny-data states.
2. Shell: sidebar, account menu, Messages, cookie banner.
3. Analytics.
4. Quiz results and explanations, then Quiz History.
5. Calendar, then Review Mistakes.
6. Login and signup.
7. Homepage.
8. Question Bank and Drills.
9. Coaching backend.
10. Delete dead CSS, icon packages and unused vendor components. Remove the dev-only page.

## 10. What not to produce

- Blue gradient tiles, blue-grey page tints, coloured left borders on cards, glows, glass, or a pill around every value.
- A card inside a card inside a card, or a grid of identical boxes. The tray-and-surface chart card is the one exception.
- Three or more facts joined with "·" under every number.
- Text smaller than 12px, uppercase letter-spaced labels, or serif headings in the app.
- Explanations of how the software works in the student's face.
- Sample or invented figures presented as real, including testimonials and platform averages.

## 11. Done means

- [ ] `npm test` and `npm run build` pass. Add tests for new calculations, entity decoding, per-item coaching validation and Messages opening full page.
- [ ] Screenshots of every page at 1440×900 and 390×844, compared with `references/` and `before/`. List what still falls short and fix it.
- [ ] Every page checked with no data, one quiz, and a full history; and with long names and long skill titles.
- [ ] No horizontal page scroll at 390px. Touch targets at least 44px on mobile.
- [ ] Text contrast at least 4.5:1, visible focus, full keyboard use, reduced motion respected.
- [ ] No native `<progress>`, `<meter>` or `<details>` marker in the workspace; one icon library; one UI font.
- [ ] CSS totals reported before and after: lines, `!important` count, distinct colours. All three should drop sharply.
- [ ] Taking a quiz, resuming, the PDF report, Google Calendar and chat still work. State plainly what you could not test.

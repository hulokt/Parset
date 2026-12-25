# Parset · Complete product feature inventory

**Student workflow and storyboard reference · 24 December 2026**

The quickest way to understand Parset is to follow a decision. A student can start with a score report, see a recommended session, answer a question, open a slow response directly from a chart and turn that discovery into a fresh drill. A second student can join the same problem without taking over the first student's answer.

## Evidence and reading guide

This snapshot uses the SatLog working tree at **fe0fe24 plus local changes**. The current study engine, setup screens, store and default-schedule migration were included. Source takes precedence over an older tutorial or built asset. The existing local build had different workload recommendations from the current source. Use current source for the fixed weekday presets and confirm minute totals in the filming build.

The entries group closely related buttons, modes and states. Each page opens with its purpose, entry path and layout. Each row then gives a control or recognisable visual landmark, the steps, conditions and intended outcome. A slash separates choices, an arrow describes a sequence and an ellipsis can represent a changing count. Descriptions of charts, system states and unavailable actions are not promised literal button text. The referenced source bundle beneath each page applies to its rows. In JSON each row links to that page's evidence by ID.

| Code | Evidence standard |
|---|---|
| V | Implemented and observed in the synthetic local build. A visible control or display was observed, or a described transition was exercised. This does not certify all branches or persistence. |
| I | Implemented in current source. Interaction or complete outcome not independently tested here. |
| P | Partial evidence. A preference or UI is present but the downstream operation is unconfirmed. |
| X | External integration, provider, permission or device capability required. No external account was authorized for this review. |
| U | Unavailable in the stated context, no reachable control established, or a documented fallback. |
| L | Planned only. No roadmap claim is assigned without explicit evidence. |

**Video key.** A essential, B useful if time allows, C visual only, D separate tutorial, E administrative or irrelevant. Seconds indicate an isolated illustration of each control group. Zero means omit from the main overview. Multiple rows can be visible during one shot. The timed cut at the end is the recommended combined sequence.

### Verification record

- Used the existing static build with the local Playwright harness, Edge in headless mode, PGlite and invented users. No recordings, new video, narration, live student accounts, production database operations or deployments. The bundled Playwright Chromium executable was unavailable. An installed browser ran the isolated checks.
- Opened Home, Bank, Drills, Plan, History, Analytics, Calendar, both mistake pages, Messages, Study Together, My rank, Tutorials and all five account sections. Observed a new-account and history-backed Home, the account menu, New event dialog, a seeded history result and the no-score plan path through preview and Start this plan. The history fixture included eight Algebra items with four correct.
- Selected a bank row, used Start quiz → Continue → Start quiz, pressed 1, checked a response and advanced to final review. Finish Quiz was clicked but the screen was still on review at the end of the short observation. A separate completed history row opened correctly. Do not infer that submission failed or that it was verified. Use an already saved result for a reliable cut.
- Examined route definitions, nested dialogs and handlers, relevant migrations, authenticated functions, local scripts and fixtures. The checked-in browser checks include home, plan, quiz, pages, messages, rooms, calls, learn, front and prerender scenarios under `docs/redesign/`. Their assertions are evidence of intended behavior. The full suite was not rerun. The browser harness intercepts services, so local chat or simulated identities cannot establish provider delivery.
- Checked metadata for all 26 tutorial MP4s under `public/tutorials/` and the existing 389.1-second walkthrough in `video/walkthrough/deliverables/`. All reported 1920 × 1080. Reviewed the tutorial catalog, scripted interactions, chapter structure and synthetic harness. This was a metadata and source inspection, not a frame-by-frame screening. The older walkthrough does not establish current controls. No screenshot files are included.
- High-confidence navigation references are `src/components/layout/SidebarLayout.jsx:36–88,181–198`, `src/app/routes.js`, `src/app/App.jsx:1126–1496` and `src/publicSite/metadata.js`. Public /home and signed-in /today are different. Route case matters in handoffs. No general student right-click command surface was identified. Look for the visible dots, tooltips, row actions, touch actions and double-click behavior documented below.

## Sidebar in display order

Enter through the left rail or Open menu on mobile. Every standard row from Home through Study Together is for signed-in students. Admin rows are appended only for administrators. The bottom account button opens the final six choices in the recorded order. The logo above the list leads to /home. The help and website destinations themselves are public.

| # | Category | Visible label | Path or action | Nested content |
|---:|---|---|---|---|
| 1 | Top | Home | /today | Daily recommendation, week, Scores and topic panels |
| 2 | Practice | Question Bank | /questionBank | Table, preview drawer, setup, schedule and export |
| 3 | Practice | Practice Drills | /drills | Section cards, recommendations, two-step setup |
| 4 | Progress | Study Plan | /plan | Guide or active week, task menus, plan options |
| 5 | Progress | Quiz History | /history | All, Completed, In progress and /history/:quizId |
| 6 | Progress | Analytics | /analytics | Period, filters, expandable topics and report |
| 7 | Progress | Calendar | /calendar | Month, Week, Day, Agenda and connection settings |
| 8 | Mistakes | Review Mistakes | /review-mistakes | Missed and Logged by you |
| 9 | Mistakes | Log Mistakes | /mistakeLog | Editor, personal list and import |
| 10 | Collaboration | Messages | /messages | All, Unread, Groups, Requests, people and thread views |
| 11 | Collaboration | Study Together | /study-together | Invitations, room setup, open and finished rooms |
| 12 | Admin | Admin Logger | /adminQuestionLog | Shared catalog and reports |
| 13 | Admin | System Test Lab | /system-test-lab | Test filters, logs and proofs |
| 14 | Account menu | Account settings | /account/preferences | Preferences, Messages, Security, Data, Notifications |
| 15 | Account menu | My rank | /myRank | Tier progress, activity and milestones |
| 16 | Account menu | Tutorials | /learn | Library, Transcript and /learn/:id |
| 17 | Account menu | Help | /help | Public search and help topics |
| 18 | Account menu | Appearance | inline | Device, Light, Dark |
| 19 | Account menu | Sign out | action | Ends session |

### Other paths

Quiz and results are contextual, as are room details, calls, report dialogs and compact chats. Account subroutes use /account/preferences, /account/messages, /account/security, /account/data and /account/notifications. Tutorial details use a lesson ID. Public links and authentication are listed separately after the workspace. Browser location does not change for every dialog or tab.

## Student workspace

### P01 · Workspace · `signed-in routes`

Sign in to move between study tools. The left rail groups links above your identity and badges.

**Demo idea** · Open the avatar menu to reveal My rank. Return to Home.

**Source** · `src/components/layout/SidebarLayout.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F001 | **Collapse sidebar / Expand sidebar** | Use the arrow next to the brand. The narrow rail keeps icons and tooltips and remembers its width. | I | C · 3s |
| F002 | **Open menu / Close menu** | On a small screen open the navigation drawer. Pick a link or dismiss the overlay to return to the page. | I | D · 4s |
| F003 | **Parset website** | Click the brand above Home to visit the public site. | I | C · 2s |
| F004 | **Account menu** | Open the bottom identity row for Account settings, My rank, Tutorials, Help, Appearance and Sign out in that order. Help opens /help. | V | C · 4s |
| F005 | **Appearance** | Choose Device, Light or Dark here or in Preferences to change the workspace theme. | I | D · 3s |
| F006 | **Sign out** | Use the last account action to end the authenticated session. | I | D · 2s |
| F007 | **Messages / Study Together** | Look beside these links for unread and waiting counts before switching away from work. | I | C · 2s |

### P02 · Home · `/today`

After sign-in, see a greeting, a changing next step and progress cards. The layout depends on onboarding, history, date and plan status.

**Demo idea** · Show an active student's next session, then open the full plan.

**Source** · `src/pages/TodayPage.jsx`, `src/features/study/ui/Hero.jsx`, `src/features/study/ui/QuickStart.jsx`, `src/features/study/ui/Standing.jsx`, `src/features/study/ui/WeekStrip.jsx`, `src/features/tutorials/Watch.jsx`, `src/features/study/ui/Journey.jsx`, `docs/redesign/home-check.mjs`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F008 | **Have you taken the SAT before?** | On an unplanned account choose Yes, I have, Only a PSAT or a practice test, or Not yet to start the appropriate setup branch in Study Plan. | V | A · 5s |
| F009 | **Starting check** | Under Or jump straight in choose the 16-question check covering all eight topics. Finish it to give the planner a starting sample. | I | B · 4s |
| F010 | **Try five questions** | Use the quick mix for about ten minutes without setting up a plan. Question Bank and Study Together are alternative shortcuts. | I | B · 3s |
| F011 | **Next step** | Read the suggested task, estimated work and rationale. Start it or resume existing work to enter the quiz. Today's sessions supply other scheduled choices. | I | A · 6s |
| F012 | **Continue it** | If an unfinished quiz is offered, choose its banner to return to saved work. | I | B · 4s |
| F013 | **This week** | Inspect daily workload and progress. Use Open the full plan to work with later dates. | I | B · 4s |
| F014 | **Mistakes to try again** | Read today's due count and upcoming returns. Review due work or use See all mistakes to reach Review Mistakes. | V | B · 4s |
| F015 | **Scores** | Inspect the goal and baseline. Add scores opens the report workflow. Multiple dated results support trends. | V | B · 4s |
| F016 | **Your topics** | Compare first-try topic counts and strengths by section. Open Analytics for the broader history. | V | B · 4s |
| F017 | **Study Together** | Choose Open a room to invite a friend from the collaboration page. | I | C · 3s |
| F018 | **See what changes** | When recent evidence warrants a different mix, inspect the proposed plan or choose Update sessions. Started work stays in place. | I | B · 5s |
| F019 | **Resume my plan / Continue my plan** | The hero distinguishes paused work from incomplete setup. Choose its action to rebuild from today or continue onboarding. | I | D · 4s |
| F020 | **Your SAT is today / How did it go?** | At the exam boundary follow the test-day guidance. Afterward use Add my scores or Choose the next date to begin another cycle. | I | D · 4s |
| F021 | **Do five extra questions** | When planned work is covered, launch a short additional mixed set. | I | D · 3s |
| F022 | **Try again / Reload** | If recommendations or the plan fail to load, retry the affected area or use Open Question Bank for independent practice. | I | D · 3s |
| F023 | **Start now / Continue** | Use the hero action on an assigned task. On a full-test day the external Bluebook action replaces the internal quiz launch. | I | A · 4s |
| F024 | **Earlier week / Later week** | Move through the week strip and pick a date. Inspect minutes and completion marks or the rest, test-day and empty states. | I | B · 4s |
| F025 | **Open in Tutorials** | Use a contextual play icon or the new-user tutorial invitation to open the player in a dialog. Follow the link into the complete lesson. | I | C · 3s |
| F026 | **Your topics → topic row** | Expand a domain for the skill breakdown and any disagreement between reported levels and observed practice. The seven-step indicator comes from the baseline report. | I | B · 4s |
| F027 | **Today / Full practice test** | Inspect the journey graphic for progress toward the exam and reserved tests. Use the week strip or plan for actions. | I | C · 2s |

### P03 · Question Bank · `/questionBank`

Practice rail. Search official items in a paged table with selection toolbar, difficulty, status and preview controls.

**Demo idea** · Narrow Reading & Writing, inspect one question and start a small quiz.

**Source** · `src/pages/QuestionSelector.jsx`, `src/components/quiz/QuestionTable.jsx`, `src/components/quiz/QuestionPreview.jsx`, `src/features/bank/BankDialogs.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F028 | **Reading & Writing / Math** | Use the section switch above the table to change the pool. The catalog has 1,688 reading and 1,297 math items. | V | A · 3s |
| F029 | **Search by keyword or question ID** | Type into the search box to narrow matches or locate a known ID. Clear the query to restore sorting. | I | A · 4s |
| F030 | **Topic / Skill** | Open Filters or the dropdown row. Pick a domain and a matching skill for targeted work. All topics and All skills widen the pool. | I | A · 4s |
| F031 | **Difficulty** | Select Easy, Medium or Hard, or All levels to mix them. | I | B · 3s |
| F032 | **Status** | Choose Any status, Not attempted, Attempted, Correct, Incorrect, Mixed or Flagged. Completed attempts supply outcomes. Mixed results distinguish inconsistent answers. | I | B · 4s |
| F033 | **Marked for review** | Look for the bookmark on flagged rows and hover the status for a recorded timestamp when present. Flagged filters those rows. | I | C · 2s |
| F034 | **Sort** | Choose Shuffled, Unsolved first or Last answered outside search. Shuffled also requests randomized quiz order. | I | B · 3s |
| F035 | **Clear all / Clear filters** | Reset refinements or clear a no-match search to recover the full list. | I | D · 2s |
| F036 | **Copy ID** | Use the row ID control to take a reference to another search. | I | C · 2s |
| F037 | **Preview** | Open the row's preview drawer. Inspect metadata, passage, figures and choices. Try again reloads failed detail. | I | A · 5s |
| F038 | **Check / Show answer** | In the drawer select an option and Check, or reveal directly. Inspect worked text, images and an available video. This local check does not complete a quiz. | I | B · 5s |
| F039 | **Add to quiz / Remove from quiz** | Toggle the current item inside its drawer, then close it to continue assembling a set. | I | B · 3s |
| F040 | **Selected questions** | Tick row boxes and monitor the selected count. Selecting at least one enables the four toolbar actions. | V | A · 3s |
| F041 | **Select every question on this page** | Use the header checkbox for the visible page. Previous page and Next page move through groups of 50. | I | D · 4s |
| F042 | **Select all / Clear** | Use the count-bearing toolbar command for all matches across pages. Clear removes selection. | I | B · 3s |
| F043 | **Start quiz** | Open Set up your quiz. Check the count and difficulty breakdown, choose Practice or Test, then Continue to Timer. Back revisits Mode. | V | A · 5s |
| F044 | **Stopwatch / Countdown** | Stopwatch counts up. Countdown ends at zero. Select a suggested duration, 10, 20, 30 or Other for 1–180 whole minutes. Start quiz opens the assessment. | V | A · 4s |
| F045 | **Schedule** | Choose Today, Tomorrow, Saturday, Next week or a date in the mini calendar. Duplicate quick dates collapse. Add to calendar saves the set. Follow Open calendar. | I | B · 5s |
| F046 | **Study together** | Send selected IDs to the room builder, then check room capacity and invite connections. A room accepts at most 30 questions. | I | B · 4s |
| F047 | **Export → Questions** | Choose the questions-only printable PDF to work offline without solutions. | I | B · 4s |
| F048 | **Questions and answers** | Choose the second PDF format to include correct answers, explanations and available video links. | I | B · 4s |
| F049 | **Spreadsheet** | Choose this export to copy CSV for pasting into a spreadsheet. It does not create a hosted sheet. | I | D · 3s |

### P04 · Practice Drills · `/drills`

Practice rail. Section cards show new inventory and accuracy. Recommendations and recent sessions depend on prior work.

**Demo idea** · Start from a weak skill and reveal the suggested time.

**Source** · `src/pages/DrillsPage.jsx`, `src/lib/drillUtils.ts`, `src/features/analytics/studyPerformance.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F050 | **Start drill** | Choose Reading & Writing, Math or Both sections. Check New questions and Your accuracy before opening the setup. | V | A · 4s |
| F051 | **Recommended for you** | Choose Start on a suggested skill. The app looks for weaker skills with at least five graded answers, below 80% accuracy and unused questions. Up to three suggestions appear. | I | A · 5s |
| F052 | **Topics / Skill** | Select topic tiles with available counts. A focused recommendation or deep link can constrain Skill. Remove skill widens it. Empty topics are disabled. | I | B · 4s |
| F053 | **Difficulty** | Pick All, Easy, Medium or Hard before advancing to size and timing. | I | B · 3s |
| F054 | **Questions** | Use the stepper up to 50 or quick counts 5, 10, 15, 20 or 30. A shortage notice limits the draw to matching new items. | I | B · 4s |
| F055 | **Time limit** | Use section-paced suggested minutes, 5, 15, 30 or Other within 1–180 minutes. Start drill randomly draws new questions and starts a countdown. The drill setup has no separate Test switch. | I | A · 4s |
| F056 | **Recent drills** | Choose an existing row to resume unfinished work or inspect results. Quiz History opens the broader list. | I | B · 3s |

### P05 · Study Plan · `/plan`

Progress rail or Home. Setup pairs questions with Your plan so far. A saved plan shows a timeline, weekly tasks, milestones and workload.

**Demo idea** · Use two demo states to move from baseline confirmation to an active week. Show a pinned task surviving an update.

**Source** · `src/pages/PlanPage.jsx`, `src/features/study/ui/PlanGuide.jsx`, `src/features/study/ui/TaskList.jsx`, `src/features/study/ui/PlanFacts.jsx`, `src/features/study/ui/PlanMap.jsx`, `src/features/study/useStudy.js`, `src/features/study/engine/pace.js`, `src/features/study/engine/planner.js`, `src/features/study/ui/bits.jsx`, `src/features/study/engine/review.js`, `docs/redesign/plan-check.mjs`, `src/features/study/engine/engine.test.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F057 | **Starting point** | Choose Yes, I have for SAT scores, Only a PSAT or a practice test for another result, or Not yet for a short diagnostic. The last route proceeds directly to test date. | V | A · 4s |
| F058 | **Upload my score reports / I know my scores** | Drop one or more PDFs or choose Type them in. Check the score workflow below. I do not have them now bypasses import. | I | B · 5s |
| F059 | **Where do I find the PDF?** | Expand the help under upload to see College Board sign-in, result details and download instructions. | I | D · 3s |
| F060 | **Test day** | Choose a listed date and compare time remaining and registration notices. Continue advances. See dates and register on College Board opens an outside site. | V | A · 4s |
| F061 | **I am taking it at school** | Enter Your school’s test day when the published weekend dates do not apply. | I | B · 4s |
| F062 | **I have not decided yet** | Choose a rolling eight-week schedule and supply a test date later. | I | B · 3s |
| F063 | **Goal score** | Drag in ten-point steps up to 1600, use Lower goal, Higher goal or Quick goals, or select No goal for now. Continue. This is a target, never a predicted score. | V | A · 4s |
| F064 | **Light / Steady / Intensive** | Choose a workload. Current source defines Light as 30 minutes Mon/Tue/Thu/Sat, Steady as 60 Mon–Fri and Intensive as 120 Mon–Sat. Check the commitment and tight-goal warning. The older local build shows different minute totals. | I | A · 6s |
| F065 | **Set each day myself** | Change each weekday independently from 0 to 180 minutes in five-minute steps. Zero is a rest day. Keep at least one usable day. | I | A · 5s |
| F066 | **Full practice tests on** | Choose a weekday for reserved tests or No practice tests. These can occupy an entire sitting beyond the usual budget. | I | B · 4s |
| F067 | **I usually start at** | Enter an optional time for calendar placement. This is separate from session duration. | I | B · 3s |
| F068 | **Sections** | Choose Balanced, More Reading or More Math to steer the section mix. | I | B · 3s |
| F069 | **Your plan so far** | Click a reached step or Back to revise answers. Finish later leaves setup. Return from Home to continue when offered. | I | D · 3s |
| F070 | **Build my plan** | Review Your first days with dates, reasons, question counts and minutes. Back adjusts availability. Start this plan commits a nonempty preview and returns to Home. Save my plan applies edits. | V | A · 6s |
| F071 | **Your plan at a glance** | Inspect weeks, phase boundaries and full tests. Move between reachable weeks and compare section colors with the dated tasks below. | I | A · 5s |
| F072 | **Week by week** | Read daily task groups and the Reading & Writing, Math, Mixed and Full test key. Earlier sessions exposes prior work. See it in your calendar switches to Calendar. | I | B · 5s |
| F073 | **Starting check / Focus / Coverage** | Read the reason on each task. The check samples missing evidence, Focus targets a need and Coverage reaches less-tested or stronger skills. The planned check can be shorter than the standalone 16-item check. | I | B · 5s |
| F074 | **Review / Checkpoint** | Review brings missed material back after increasing gaps. Checkpoint mixes timed questions to reassess a section. The final days favor review and lighter work. A fresh miss restarts spaced review. | I | B · 5s |
| F075 | **Start / Start early / Resume** | On a normal session use the date-sensitive action to launch or continue the assigned set. Submit to record completion. Suitable same-day voluntary work can satisfy a matching skill task once. | I | A · 4s |
| F076 | **Move to another day** | Open the task dots, choose a permitted Day and Move. The new date becomes pinned. In-progress sessions do not offer this move. | I | A · 5s |
| F077 | **Pin to this day / Unpin** | In a planned task menu protect its position during regeneration or release it for future changes. | I | B · 3s |
| F078 | **Skip / Bring back** | Skip planned work without deleting its record. Bring back is offered for skipped tasks dated today or later. Past unstarted tasks become Not done. Move a missed task to a usable day. | I | B · 4s |
| F079 | **Open Bluebook** | On a Full practice test open the external College Board tool. Complete the test there. No embedded full-test simulator is implied. | X | B · 5s |
| F080 | **I took it / Add scores** | Mark an external test complete to open score entry. A completed test still offers Add scores. | I | B · 4s |
| F081 | **Sessions done / Where your time goes** | Read progress, upcoming full test, registration information and topic allocation. Review them opens due mistakes. See all dates links to scheduling information. | I | C · 4s |
| F082 | **Change plan** | Revisit date, goal, schedule and focus. Inspect the preview and Save my plan. Finished, started and pinned work is retained. | I | B · 5s |
| F083 | **Choose sessions again** | Use More plan options to recalculate unstarted sessions. Compare Topic, Now and Updated in What would change. Keep my plan cancels or Update sessions applies. | I | A · 5s |
| F084 | **Print** | Use More plan options to open the browser print workflow for a paper plan. | I | D · 3s |
| F085 | **Pause plan / Resume plan** | Pause the active schedule. Resume builds from today using current evidence. | I | B · 4s |
| F086 | **End plan** | Choose the end command and confirm, or Keep it. Distinguish ending from a temporary pause. | I | D · 3s |
| F087 | **Study plans are not switched on yet** | If server support is absent, follow Go to Home for practice suggestions. Reload handles a separate connection failure. | U | D · 0s |
| F088 | **Week** | Hover over the plan map to preview week totals. Select a reachable week or use its range input and Enter to open it. The mouse preview returns to this week on exit. | I | B · 5s |
| F089 | **Build the basics / Strengthen and mix / Practice like test day / Light review** | Choose an available phase to move to its dates. Check Now, Finished and estimated workload. Finished phases are disabled. | I | B · 5s |
| F090 | **No sessions ahead** | Check past tasks or change availability. If a session has no new items left, skip it or choose another bank topic. | I | C · 3s |

### P06 · Scores · `/today · /plan`

Open Scores on Home or the report step in Study Plan. Confirm structured results in a dialog before using them.

**Demo idea** · Use a synthetic PDF with seven-cell bands and correct one field before saving.

**Source** · `src/features/study/ui/Reports.jsx`, `src/features/study/ui/ScoreDialog.jsx`, `src/features/study/ui/BatchImport.jsx`, `src/features/study/ui/ScoreTrend.jsx`, `src/features/study/report/parse.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F091 | **Choose your score report PDFs** | Drop or browse for PDFs. Parsing runs locally. Verify the detected assessment, date, section totals and bands. For unsupported layouts use manual entry. | I | A · 6s |
| F092 | **Show my report / Hide my report** | Toggle the document preview to compare detected values against the original. Unreadable pages may require manual correction. | I | B · 4s |
| F093 | **Enter scores yourself** | Select Test and Date taken. Choose Official or Practice and supply total or section values. SAT, PSAT/NMSQT, PSAT 10 and PSAT 8/9 have separate scales. Correct out-of-range values and inconsistent sums. | I | B · 5s |
| F094 | **Knowledge and Skills** | Optionally count filled boxes for each topic, choose the corresponding band or Not shown. Older incompatible skill sections may be omitted. | I | B · 4s |
| F095 | **Add another result** | Review a batch oldest first, confirm each intended result and finish. Duplicate detection uses confirmed values. Cancel before confirmation to avoid saving. | I | D · 5s |
| F096 | **Use for my plan** | In the saved result menu choose the baseline. Check Used for your plan before regenerating. A broad report band guides probes, while actual answers refine skill priorities. | I | A · 4s |
| F097 | **Correct scores / Delete** | Edit a saved result or confirm Delete these scores. Deletion removes its planning signal while leaving practice history intact. | I | D · 3s |
| F098 | **Scores** | Compare dated tests of the same assessment and the goal. A trend needs at least two dated results. Small changes can be described as level. | I | B · 4s |
| F099 | **Confirm scores** | Check what we read appears for parsed reports. Correct the values and confirm. A duplicate shows an existing-report warning. Batch import accepts up to 12 files. | I | B · 4s |
| F100 | **Topics that moved** | Hover a plotted test to compare section values. Read changes in reported topic levels out of seven below the chart. | I | B · 4s |

### P07 · Quiz · `/quiz · /quiz/:quizId`

Entered from a bank set, drill, plan, mistake review, calendar or resume link. Header tools surround a timer, question workspace and bottom navigation. The base route requires session context.

**Demo idea** · Demonstrate one reading item with highlighting and feedback. Cut to a prepared Math item for calculator and reference. Avoid exposing unrelated account content.

**Source** · `src/pages/QuizPage.jsx`, `src/components/quiz/examParts.jsx`, `src/components/quiz/MathQuizTools.jsx`, `src/components/quiz/SprDirectionsPanel.jsx`, `src/components/quiz/QuestionDetailsModal.jsx`, `src/components/common/VideoWindow.jsx`, `src/hooks/useQuizQuestionTiming.js`, `src/features/quiz/QuizManager.jsx`, `src/components/quiz/DesmosGraphingCalculator.jsx`, `src/components/quiz/ScientificCalculator.jsx`, `docs/redesign/quiz-check.mjs`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F101 | **Practice** | Choose Practice in bank setup to answer and check as you go. A selected answer can be changed until checked. Review feedback before moving on. | V | A · 4s |
| F102 | **Test** | Choose Test before choosing a timer. Work through unanswered or flagged items and submit before viewing solutions. Mode and timer are independent. | I | A · 4s |
| F103 | **Directions** | Open the header directions, read the relevant instructions and close them without submitting. | I | C · 2s |
| F104 | **Elapsed** | Watch the Stopwatch count up. It has no deadline. The footer identifies Practice mode or the corresponding test state. | V | C · 2s |
| F105 | **Countdown** | Choose a timed set. Watch the remaining display enter its urgent state at one minute. Reaching zero triggers auto-finish. Hiding the clock does not remove the limit. | I | B · 4s |
| F106 | **Pause timer / Resume timer** | On Practice with a stopwatch use the pause icon and press it again to continue. Manual pause is absent in Test and on countdowns. | I | B · 3s |
| F107 | **Hide / Show** | Use the timer control to reduce distraction and restore the display when needed. | I | C · 2s |
| F108 | **Paused for review** | After checking in Practice or entering the final review screen, look for the paused indication. It is distinct from saving and exiting. | V | B · 3s |
| F109 | **Resize passage pane** | On split reading items drag the divider or use its horizontal arrow keys. Scroll passage and question independently to keep evidence visible. | I | B · 4s |
| F110 | **Expand passage** | Open an enlarged passage where offered and use Close passage preview. Click a figure to inspect it, then Close figure preview. | I | B · 3s |
| F111 | **View question details** | Use the question details control to inspect Section, Domain, Question type, Difficulty, Format and SAT ID when available. | I | D · 3s |
| F112 | **Highlight** | Open the pencil toolbar, choose a highlight color and select supporting text. Use this on the working question rather than the final review grid. | I | A · 5s |
| F113 | **A–D** | Click an available multiple-choice answer or press 1–4. Replace your selection while the question is unlocked. Number keys skip inputs, dialogs and modified keystrokes. | V | A · 4s |
| F114 | **Eliminate answers** | Toggle elimination and cross out an unselected distractor, then restore it if needed. A crossed-out choice cannot be used normally until restored. This applies to choices only. | I | A · 4s |
| F115 | **Mark for Review** | Toggle the flag by the question number. Find the marked symbol in the navigator and revisit the item before finishing. | I | A · 3s |
| F116 | **Enter your answer** | For a student-produced response type a number, fraction or decimal. Open Student-produced response directions for accepted notation. Allow five characters for a positive response and six including a negative sign. Convert mixed numbers. | I | A · 5s |
| F117 | **Calculator** | On Math questions open the tool and switch between Graphing and Scientific. Close to restore work area. Tool visibility follows Math context, not the answer format. | I | B · 4s |
| F118 | **Graphing** | Use the embedded Desmos graphing interface to explore an equation. Requires the external calculator to load. | X | B · 4s |
| F119 | **Scientific** | Switch calculator tabs for numeric computations without plotting. | I | B · 3s |
| F120 | **Reference** | On Math open Reference Sheet for formulas and figures, then dismiss it without leaving the question. | I | B · 3s |
| F121 | **Check Answer** | In Practice make a valid selection or enter a response. Check Answer reveals correctness and locks the checked response. Test withholds this action. | V | A · 5s |
| F122 | **Explanation** | After checking, compare correct and incorrect choices and read supplied reasoning or inspect its figure. Content varies by question. | I | B · 4s |
| F123 | **Open in YouTube** | Use a linked video explanation when available. The video window has a close control and external fallback. A video is conditional on that item and network access. | X | B · 4s |
| F124 | **Previous / Next** | Move between items with bottom controls. Enter advances outside interactive targets, text fields, dialogs and modified-key combinations. Next on the last item opens review. | V | C · 2s |
| F125 | **Question navigator** | Click the bottom position count. Read Current, Answered, Unanswered and Marked for review. Pick a number to jump, use arrow keys within the grid, or Close navigation. | I | A · 4s |
| F126 | **More → Save and Exit** | Use the top overflow to persist the attempt. Find the unfinished row under Quiz History → In progress and Resume. Keep the tab open until save completes. | I | B · 4s |
| F127 | **Enter Full Screen / Exit Full Screen** | Open More and toggle the browser display. Unsupported browsers report an unavailable action. | I | D · 3s |
| F128 | **Review your answers** | After the last question inspect the answered count and flag legend. Choose a number or Back to Questions to revisit a response. Checked Practice responses stay locked. | V | A · 4s |
| F129 | **Finish Quiz** | Submit from final review. Successful completion creates a history/result entry and supplies practice data. In the isolated run the review screen remained visible during the short wait. Verify a successful transition separately before filming. | I | A · 4s |
| F130 | **Live AI tutor** | No in-question freeform coaching field was identified. Use the post-quiz Coaching report for AI feedback. | U | D · 0s |
| F131 | **Question highlights** | Select yellow, pink or blue when marking text. Inspect highlighted passage evidence alongside the choices. | I | B · 4s |
| F132 | **Time-out scoring** | Drill, Test and countdown completion paths treat unanswered items as wrong. The result review can still identify Left blank. Check the review grid before finishing. | I | C · 3s |
| F133 | **Clear** | Choose Clear in the highlight palette to remove marks. Click the pencil again to return to normal selection. | I | B · 3s |
| F134 | **Expand / Restore size** | Move the calculator or reference window by its header and resize from its corner. Expand or restore, then close the panel. | I | D · 4s |
| F135 | **Fold / Show video** | On a supported linked explanation use the floating video's title bar to move it. Arrow keys move and Shift+arrows resize. Fold, restore, enlarge or close while retaining the question. | X | D · 4s |

### P08 · Quiz results · `/history/:quizId`

Submit or open a completed history row. A score summary leads to performance cards, a coaching area and question review.

**Demo idea** · Select a slow pacing bar, inspect the solution and jump to a focused drill.

**Source** · `src/features/quiz/results/QuizResults.jsx`, `src/features/quiz/results/QuestionReview.jsx`, `src/features/quiz/results/CoachingReport.jsx`, `src/pages/QuizHistory.jsx`, `supabase/functions/quiz-ai-analysis/index.ts`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F136 | **Score** | Read title, mode, date, score ring, answer summary, total and available per-question timing. Three other scored sessions enable a comparison with the usual score. | V | A · 4s |
| F137 | **Review mistakes** | Jump to the first incorrect question with that filter applied. If there are only omissions, open Left blank instead. | I | A · 4s |
| F138 | **Practice weak skills** | When a weaker graded skill exists, follow the button to a focused Practice Drills setup. | I | A · 4s |
| F139 | **Skills in this quiz** | Choose a lowest-first skill bar to open the first non-correct question in that group, or the first item when all were correct. | I | A · 4s |
| F140 | **Difficulty** | Compare Easy, Medium and Hard counts and scores. These tracks have no jump handler. Filter difficulty in Question review instead. | I | C · 3s |
| F141 | **Time** | Inspect average time by difficulty. With up to three skills the donut gets its own card, otherwise it sits in Difficulty. | I | C · 3s |
| F142 | **Pacing** | Hover or focus a timed bar to inspect the item. Compare with section pace, then click the bar to open the corresponding question. Mixed sets can have separate pace marks. | I | A · 5s |
| F143 | **Question review** | Select a numbered tile, Previous or Next. Left and right arrows step through eligible items outside editing contexts. Check outcome, flag and recorded timing. | I | A · 4s |
| F144 | **Show** | Filter All, Incorrect, Left blank, Flagged, Correct, Not graded or Took longest. Only nonempty subsets appear. Show all questions resets a no-match state. | I | B · 4s |
| F145 | **Sort and filter** | Choose Quiz order, Missed first or Slowest first, then narrow by Topic, Skill and Difficulty. The visible number list follows those filters. | I | B · 4s |
| F146 | **Your answer / Correct answer** | Read the attempt beside the solution. Expand passage or explanation images and use Copy question ID to locate the same item in the bank. | I | B · 4s |
| F147 | **Save changes / Discard** | Where editing is enabled choose another answer to change the recorded response. Save changes persists edits or Discard abandons them. This edits history rather than creating a repeat session. | I | D · 5s |
| F148 | **Write my report** | In Coaching report request AI analysis of the saved quiz. It uses answers, supplied explanations, timing and available earlier practice. Wait for Writing your coaching report or use Try again on failure. No freeform prompt is required. | X | A · 6s |
| F149 | **The mistakes to fix first** | Inspect prioritized errors, why a choice was tempting and Try this guidance. Compare Before with This quiz where earlier evidence exists. | X | B · 5s |
| F150 | **What to work on / What worked / Your pacing** | Read coaching observations about weaknesses, strengths and timing. Get a fuller report may be offered for an earlier version. Report content varies. | X | B · 4s |
| F151 | **Your next three sessions** | Choose Start this drill from a suggested session to open a targeted practice setup. Check available new inventory before starting. | X | B · 4s |
| F152 | **Quiz History** | Use the top return link to compare another attempt. Try again reloads missing question details where offered. | I | C · 2s |
| F153 | **Go to question …** | Follow a numbered coaching link to inspect the quiz item that supports a recommendation. Saved reports can load on reopening. A completed quiz without saved analysis can initiate generation automatically. | X | B · 4s |

### P09 · Quiz History · `/history`

Progress rail. Month headings group date, title, quiz number, skills, score and time or unfinished counts.

**Demo idea** · Switch to In progress, then use a completed row for results.

**Source** · `src/features/quiz/results/HistoryList.jsx`, `src/components/quiz/SessionRow.jsx`, `src/pages/QuizHistory.jsx`, `docs/redesign/pages-check.mjs`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F154 | **All / Completed / In progress** | Switch status counts to locate finished sessions or unfinished work. | V | A · 3s |
| F155 | **Search quizzes** | Enter a skill, topic or quiz number. Use Clear search to recover the full list. | I | B · 3s |
| F156 | **Month / Sort quizzes** | Choose a month when multiple months exist. Use Newest first or Oldest first to reverse order. | I | B · 3s |
| F157 | **Show … more** | Scroll below the first 40 matches and request up to another 40 at a time. | I | C · 2s |
| F158 | **Resume** | Choose an unfinished row with its answered progress bar to continue in Quiz. | I | A · 3s |
| F159 | **Completed session row** | Open a scored row to inspect /history/:quizId. For another attempt use practice or review actions. No general exact-set replay command was established. | V | A · 3s |
| F160 | **Delete quiz** | Use the row deletion control and verify the intended record before confirming. Inspect the refreshed list afterward. | I | D · 3s |
| F161 | **Actions for …** | Open the row dots for deletion. Search additionally matches titles, detail text, section and mode. Month filters show counts. | I | D · 3s |

### P10 · Analytics · `/analytics`

Progress rail. Time controls sit above headline figures, topic and pace panels, recommendations, deeper charts and sessions. These are stacked sections and disclosures.

**Demo idea** · Expand a weaker topic, select a scatter point to practice and briefly show a score bar opening history.

**Source** · `src/pages/AnalyticsPage.jsx`, `src/features/analytics/InsightSections.jsx`, `src/features/analytics/insights.js`, `src/features/analytics/AnalyticsPdfDownload.jsx`, `src/components/charts/index.jsx`, `src/components/charts/insights.jsx`, `supabase/functions/analytics-report-analysis/index.ts`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F162 | **7 days / 30 days / 90 days / All / Custom** | Choose a period. Custom exposes From and Until. Compare the range against earlier activity when available. | V | A · 3s |
| F163 | **Filters → Source** | Start on Official practice. Switch to Logged questions or Unclassified practice to isolate different evidence. | I | B · 4s |
| F164 | **Section / Topic / Skill** | Select a section, then topic and skill. Upstream changes clear incompatible choices. Only matching assignments feed the breakdown. | I | B · 4s |
| F165 | **Difficulty / Session type** | Narrow by level or session type such as Practice, Practice drill or Timed test. Reset filters returns to official practice defaults. | I | B · 3s |
| F166 | **How this is calculated** | Open the help icon for metric definitions. Accuracy counts graded answers. Session score can also count blanks against the student. | I | C · 3s |
| F167 | **Accuracy / Questions / Sessions / Study time** | Read accuracy, submitted answers, completed sessions and time. Full matching sessions use elapsed time. Partial matches use recorded item time. Missing earlier evidence is labeled. | V | A · 4s |
| F168 | **Correct / Incorrect** | Inspect the outcome chart across the chosen period. Hover or focus chart marks for values where offered. Difficulty shading distinguishes levels. | I | B · 3s |
| F169 | **Reading & Writing / Math** | Expand a topic track with underlying practice to reveal weakest-first skills and attempt counts. Not practiced indicates no sample. This is inline expansion. | I | A · 5s |
| F170 | **See how you pace** | Switch sections when both are available. Compare typical timed answers and spread against the corresponding pace reference. | I | B · 4s |
| F171 | **What to practice next** | Read suggested weak skills and choose Practice to enter a focused drill. Additional evidence or fresh questions may be needed. | I | A · 4s |
| F172 | **What stands out** | Scan generated highlights based on recorded practice. These patterns depend on the sample and are distinct from requested AI commentary. | I | C · 3s |
| F173 | **Progress → Accuracy by section** | Compare the sections over time using the plot and legend. Gaps need more practice data. | I | B · 3s |
| F174 | **Skills on the move** | Compare earlier and later halves of sufficiently sampled skill attempts. Changes represent percentage points, not projected SAT gains. | I | B · 3s |
| F175 | **Every session score** | Select a plotted session to open its saved result in Quiz History. | I | A · 4s |
| F176 | **Total answers over time** | Read the cumulative volume curve to distinguish practice frequency from accuracy. | I | C · 2s |
| F177 | **Speed → Speed and accuracy by skill** | Inspect the point for a skill and select it to open a focused drill. Thinly sampled skills may be missing. | I | A · 5s |
| F178 | **How speed affects accuracy** | Compare accuracy across answering-speed groups to see where rushing may coincide with mistakes. | I | B · 3s |
| F179 | **Right answers and wrong answers** | Compare typical recorded time on correct versus incorrect answers. | I | C · 3s |
| F180 | **Habits → When you do your best work** | Inspect the weekday/time-of-day grid for attempt counts and accuracy. Sparse cells are weak evidence. | I | B · 4s |
| F181 | **Staying power** | Compare accuracy by question position to check for late-session drops. | I | C · 3s |
| F182 | **Time spent answering** | Inspect active answering time by period. This differs from full elapsed session length. | I | C · 2s |
| F183 | **Topics and mistakes → Your practice and the real test** | Switch sections and compare actual topic practice shares against approximate test distribution. | I | B · 4s |
| F184 | **Turning mistakes around** | Compare missed, retried and corrected questions. Follow Review Mistakes for another attempt. | I | B · 4s |
| F185 | **Every skill at every level** | Scan the weakest-first matrix by Easy, Medium, Hard, Overall and Usual time. Read missing cells as unpracticed and use the color key. | V | B · 4s |
| F186 | **Recent sessions** | Choose a session to inspect its result or Quiz History for the list. | I | B · 3s |
| F187 | **More detail** | Expand Question Bank questions tried for official coverage and Results by session type for answered, accuracy and completion comparisons. | I | B · 4s |
| F188 | **Download report** | Select Last 7 days, Last 30 days, Last 90 days or All time for a PDF of official practice. Choose the report range explicitly. Other dashboard filters are not a promise of identical PDF content. | I | B · 4s |
| F189 | **Report commentary** | During PDF creation a separate authenticated AI request can add commentary. A failed request can leave a usable report without text. No ongoing chat is opened. | X | D · 3s |

### P11 · Calendar · `/calendar`

Progress rail. A date toolbar controls a calendar and selected-day panel containing sessions, events and notes.

**Demo idea** · Show a busy week and fit a study block around a class. Use synthetic titles.

**Source** · `src/pages/CalendarPage.jsx`, `src/features/calendar/CalendarViews.jsx`, `src/features/calendar/CalendarDialogs.jsx`, `src/features/calendar/DayPanel.jsx`, `src/features/calendar/CalendarNotes.jsx`, `src/components/ui/NoteField.jsx`, `src/app/App.jsx`, `supabase/functions/google-calendar/index.ts`, `docs/redesign/pages-check.mjs`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F190 | **Month / Week / Day / Agenda** | Change from month grid to hourly week or day, or the upcoming two-week agenda. Previous, Next and Today reposition the view. | V | A · 3s |
| F191 | **Selected day** | Click a date for its details. Double-click a month cell to open event creation directly. Select a listed event to inspect its status and details. | I | B · 3s |
| F192 | **New event / Add** | Enter Title, Starts, Ends, times and Details or choose All day. Check the dates, choose a destination and Save to block study time. | V | A · 4s |
| F193 | **Find a free time** | Use the event editor suggestion to find space around recorded commitments. Inspect the proposed slot before saving. | I | B · 4s |
| F194 | **Repeat** | Choose Does not repeat, Weekly for 4 weeks or Weekly for 12 weeks when available. Check destination restrictions before relying on recurrence. | I | B · 3s |
| F195 | **Edit / Remove** | On an editable event change details and save, or open Confirm removal. A linked copy can offer Parset only or Both. Cancel keeps it. | I | D · 4s |
| F196 | **Plan a session** | On an empty upcoming day choose the planning action or a suggested weak skill. A skill opens a prefilled practice event. An event title alone does not generate a quiz. | I | B · 4s |
| F197 | **Start / Resume / Results** | Choose an assigned quiz or plan item. Start a scheduled bank quiz on its assigned date, resume active work or open recorded results. Open in my plan follows a plan link. Future plan tasks have their own Start early rule. | I | B · 4s |
| F198 | **Coming up** | Check the day panel for upcoming commitments and earlier completed study with scores. | I | C · 2s |
| F199 | **Daily Notes** | Choose a day and type a reminder in Notes. Edits autosave by date. Open full size for longer notes. Try again handles failed saves. | I | B · 4s |
| F200 | **Text style** | In the note toolbar choose Text, Title, Heading, Quote or Code. Select text and apply Bold, Italic, Underline or Strikethrough. | I | D · 4s |
| F201 | **Text color / Highlight** | Pick a swatch for selected text or its background. Clear formatting removes styling. | I | D · 4s |
| F202 | **Bulleted list / Numbered list** | Make a checklist-style outline or ordered steps. Add link accepts a Link address. Enter applies and Escape cancels link editing. | I | D · 3s |
| F203 | **Undo / Redo** | Use toolbar history. Tooltips identify Ctrl or Command with B, I, U and Z for bold, italic, underline and undo. | I | D · 3s |
| F204 | **Connect Google Calendar** | Open Google Calendar, authorize the external account, return to Parset and inspect granted calendars. Configuration and permission are required. | X | B · 4s |
| F205 | **Show in this calendar** | Toggle Parset sessions, Google events and individual Google calendars. Hide titles and show only busy times preserves availability without exposing names. | X | B · 4s |
| F206 | **Allow adding events to Google** | Grant writing and choose a destination under Save new events to. In an editor use Parset, Google Calendar or Parset and Google Calendar as allowed. | X | D · 4s |
| F207 | **Also update the Google Calendar copy** | For a linked edit choose whether the remote copy changes. Check it afterward. No continuous two-way mirror is established. | X | D · 4s |
| F208 | **Sync now / Reconnect / Disconnect** | Refresh remote data, repeat authorization after limited access, or disconnect. Some calendars can load while others fail. | X | D · 3s |
| F209 | **Date grid shortcuts** | Focus a day number in Month. Left and right move one day. Up and down move seven days within the available grid. | I | D · 3s |
| F210 | **New event, date and hour** | In Week or Day select an empty hourly slot to prefill the event time. In Month choose the extra-event count to inspect a busy date. | I | B · 3s |

### P12 · Review Mistakes · `/review-mistakes`

Mistakes rail. A quick-review count and topic breakdown sit above a filterable list with difficulty, misses, dates and preview.

**Demo idea** · Choose a topic from the breakdown and retry two actual misses.

**Source** · `src/pages/ReviewMistakesPage.jsx`, `src/hooks/useReviewMistakes.ts`, `src/components/quiz/QuestionPreview.jsx`, `src/lib/questionAttemptStatus.ts`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F211 | **Missed / Logged by you** | Choose missed catalog questions from practice or visible entries saved in Log Mistakes. Correcting an official miss can remove it from the active queue without erasing history. | V | A · 4s |
| F212 | **Mistakes by topic** | Pick one of the largest topic groups to apply that filter. The breakdown shows up to four topics. | I | B · 3s |
| F213 | **Search mistakes** | Type a query, then combine Section, Topic, Skill and Difficulty. When switches Any time or Last 7 days. Clear filters restores results. | I | B · 4s |
| F214 | **Preview** | Open an item to inspect earlier answer context when available. Try a choice and Check or Show answer to see the explanation before deciding what to retry. | I | B · 4s |
| F215 | **Review … now** | Choose the quick button for the first ten or fewer filtered questions. A single match uses Review it now. | I | A · 3s |
| F216 | **Review selected** | Tick individual items, a 25-item page or all matches. Verify the selected count, Clear if necessary, then start a focused review quiz. | I | A · 4s |
| F217 | **Missed / Last missed** | Compare frequency with recency in the list. Use Analytics → Turning mistakes around for aggregate recovery and History for original sessions. | I | C · 3s |
| F218 | **Log a mistake / Start a drill** | Use the appropriate empty-state action to add outside work or generate fresh practice. | I | D · 3s |

### P13 · Log Mistakes · `/mistakeLog`

Mistakes rail. Log a mistake pairs a question form with Your logged questions. Personal content is separate from the public catalog.

**Demo idea** · Paste a synthetic external problem, set the correct choice and show it under Logged by you.

**Source** · `src/pages/QuestionLogger.jsx`, `src/lib/parseAnswerChoicesPaste.js`, `src/lib/parseSatQuestionBankPaste.js`, `src/lib/export/questionCsv.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F219 | **Section / Domain / Question Type** | Choose Reading & Writing or Math, then classify the content. Reading requires its topic and type. Math validation is more permissive. | V | B · 3s |
| F220 | **Passage Text / Question** | For reading provide passage content and a prompt. Math can use passage, image or question text. Complete the visible required fields before saving. | I | B · 4s |
| F221 | **Passage Image / Explanation Image** | Paste an image with Ctrl+V in the relevant area. Inspect the preview or Remove it. Use only invented or authorized material. | I | B · 4s |
| F222 | **Answer Choices** | Fill A–D, mark the correct choice and check the Correct indicator. Pasting a recognizable choice block can populate several fields. Empty Math choices can default to letter placeholders. | I | B · 4s |
| F223 | **Explanation / Difficulty** | Optionally record why an answer works and classify it Easy, Medium or Hard for later filtering. | I | B · 3s |
| F224 | **Add Question** | Save a complete personal item and check Your logged questions. Open Review Mistakes → Logged by you for another attempt. | I | B · 3s |
| F225 | **Drafts (3 fields only)** | A section, domain and question type with no substantive question or options can create a hidden stub. Complete the content before expecting a reviewable question. | I | D · 3s |
| F226 | **Recognized SAT paste** | Paste a supported bank-style text block into the form. Inspect parsed fields and correct any omissions. Multiple parsed questions enter a batch flow. | I | D · 5s |
| F227 | **Paste CSV** | Paste rows into the import dialog, inspect complete and draft counts, then Import Questions. Use compatible field order from a prior export. | I | D · 6s |
| F228 | **Import progress** | Step with Previous and Next Question, review the current item, then Finish Import or Import All when available. Cancel import asks for confirmation. | I | D · 5s |
| F229 | **Search questions…** | Find a personal row in Your logged questions. Select to populate the form. Arrow navigation is available outside import. Use Copy Question ID when present. | I | D · 4s |
| F230 | **Update Question** | Change the loaded item and save the update. With no changes the edit area exposes deletion instead. Check which row is active. | I | D · 4s |
| F231 | **Bulk selection** | Enable the list selection mode, select intended records and inspect the count on Delete. Avoid destructive steps during a demo. | I | D · 4s |
| F232 | **More actions** | Open the logged-list overflow for Paste CSV, Clean Duplicates and Delete All. Skip destructive operations during demonstrations. | I | D · 3s |
| F233 | **Question bank item ID / In Bluebook** | Catalog-only fields belong to the admin embedding of this form. Student logging does not publish official questions. | U | E · 0s |
| F234 | **Clean Duplicates** | Under More actions choose duplicate cleanup only after checking the intended collection. Keep this off camera on any real account. | I | D · 3s |
| F235 | **Export Questions** | A modal with Export as PDF and Copy CSV exists in the logger source but no reachable open action was found. Use Account → Data for personal CSV and Question Bank for catalog exports. | U | E · 0s |

### P14 · Messages · `/messages`

Collaboration rail. An inbox opens direct and group threads. The companion panel keeps chat within reach while studying.

**Demo idea** · Show an accepted connection and launch a room from the conversation. Use two synthetic accounts.

**Source** · `src/features/chat/ChatInbox.jsx`, `src/features/chat/ChatHome.jsx`, `src/features/chat/ChatPeople.jsx`, `src/features/chat/ChatRequests.jsx`, `src/features/chat/ChatConversation.jsx`, `src/features/chat/ChatGroupSettings.jsx`, `src/features/chat/ChatCreateGroupForm.jsx`, `src/features/chat/ChatPanel.jsx`, `src/features/chat/ChatProvider.jsx`, `src/lib/chat/convCacheUtils.js`, `src/lib/chat/chatAttachments.js`, `src/components/account/ReportDialog.jsx`, `docs/redesign/messages-check.mjs`, `supabase/functions/chat-api/index.ts`, `supabase/functions/ably-token/index.ts`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F236 | **All / Unread / Groups** | Use the top inbox filters. Read unread indicators, latest activity, muted or pinned status and saved draft previews. | V | A · 3s |
| F237 | **Search your chats** | Type a query to narrow existing conversations. Use Add someone new for a person outside this list. | I | B · 3s |
| F238 | **Open in a small window** | Switch to the compact panel while working elsewhere. Open full page restores the inbox. Close dismisses the panel. | I | B · 4s |
| F239 | **Add a friend** | Choose or copy your username. Enter an exact username or email under Add someone new, add an optional note and Send request. The neutral response does not disclose whether an account exists. | I | B · 4s |
| F240 | **Requests** | Review incoming connections and group invites. Accept to connect or Decline. Check Sent to Cancel a pending request. | I | B · 3s |
| F241 | **People you study with** | Search connections. Pick Message, Call or Study together for a friend. A connection is needed for ordinary direct chat. | I | B · 3s |
| F242 | **Message** | Open the conversation and type. Enter sends and Shift+Enter starts a new line. Inspect the most recent delivery state. Unsent text can appear as Draft in the inbox. | I | A · 4s |
| F243 | **Emoji** | Open the face button, select an emoji and include it in a message. | I | C · 2s |
| F244 | **Attach pictures or text files** | Use the attachment picker or drop files in the conversation. Inspect or remove pending files. The client compresses images and checks up to four files at 100 KiB each after preparation. | I | B · 4s |
| F245 | **Message actions → Reply** | Open a bubble menu, select Reply and type underneath the quoted context. Escape cancels the reply. | I | B · 3s |
| F246 | **Edit** | Choose an editable own message or press ArrowUp in an empty composer to begin editing a recent message. Submit to update or Escape to cancel. Edited content carries a marker. | I | D · 3s |
| F247 | **Copy / Delete** | Copy a message from its actions or delete an eligible own message. Other people's messages offer safety actions instead. | I | D · 3s |
| F248 | **Try again / Remove** | On failed outgoing content retry the send or remove the failed item. Retry loading a conversation separately if needed. | I | D · 3s |
| F249 | **Search this chat** | Search within an open thread. Move with Earlier match and Later match or Close search. | I | B · 3s |
| F250 | **New messages** | Look for the unread divider, online indicator where shared and sending or read status on the latest outgoing message. | I | C · 3s |
| F251 | **Pin / Unpin** | Open inbox row actions to move a chat above ordinary recency order or release it. Pins are local to the account on the device. | I | D · 3s |
| F252 | **Mute / Unmute** | Use conversation options to silence a thread or restore notifications. This is separate from account-wide muting. | I | D · 3s |
| F253 | **Block / Unblock** | Open Chat options for a direct connection. Blocking limits contact and invitations. Unblock from the conversation or blocked people list. | I | D · 4s |
| F254 | **Report** | Open an eligible message or person menu, choose What is wrong?, optionally add Details and Send report to the moderation queue. | I | D · 4s |
| F255 | **Remove connection** | Use direct chat options to end the connection. Group membership instead has Leave group. | I | D · 3s |
| F256 | **New group** | Enter Group name, select connected people, decide whether Members can invite others and choose Create group. | I | B · 4s |
| F257 | **Group details** | Open group settings. With permission Edit Name and Description, Change group photo, adjust invitation privileges and Save or Cancel. | I | D · 4s |
| F258 | **Add people / Remove from group** | Inspect current and Invited members. Invite eligible connections or use membership controls if authorized. | I | D · 4s |
| F259 | **Archive group / Leave group** | Use the role-appropriate group management action. Archiving and leaving are separate choices. | I | D · 3s |
| F260 | **Study together** | Choose the thread or friend action to carry participants into room setup. A call is also accessible without creating an assessment. | I | A · 4s |
| F261 | **Edit and reply shortcuts** | From an empty composer use ArrowUp to recall an editable item. Use Save after editing. The attachment picker is disabled while editing. | I | D · 3s |
| F262 | **Go to the latest message** | Scroll away from the bottom of a long conversation. Choose the jump button to return to recent messages and see the count of new arrivals. | I | B · 3s |
| F263 | **Back to conversations** | On narrow screens tap a message for actions and use Back to conversations to return to the list. | I | D · 3s |

### P15 · Study Together · `/study-together`

Collaboration rail. The room builder shares the page with invitations, open rooms and past sessions.

**Demo idea** · Preselect a friend, five questions and Solve together. Show the invitation on a second account.

**Source** · `src/pages/StudyTogetherPage.jsx`, `src/features/rooms/NewRoom.jsx`, `src/features/rooms/CreateRoom.jsx`, `src/features/rooms/Setup.jsx`, `src/features/rooms/InviteToast.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F264 | **Who is joining?** | Choose connected people or copy your handle and use Add a friend. Hosts can open the room before inviting. An available username is needed. | V | A · 4s |
| F265 | **Solve together** | Select the shared mode to discuss one question at a time with host-led reveals. | I | A · 4s |
| F266 | **Race the clock** | Choose independent progress through the same set. Others can see counts instead of private choices. No limit can remove the race deadline. | I | B · 4s |
| F267 | **Topic / Difficulty / Questions** | Select Everything, All Math, All Reading & Writing or an individual topic. Choose All, Easy, Medium or Hard and a quick count of 5, 10, 15, 20 or 30. | I | B · 4s |
| F268 | **Time for each question** | For shared work choose No limit, 30 seconds, 1 minute, 90 seconds or 2 minutes. The host manages the reveal timer. | I | B · 3s |
| F269 | **Time limit** | In independent mode use Test pace, a minute preset such as 5, 10, 15, 30 or 45, or No limit. | I | B · 3s |
| F270 | **Choose exact skills or plan it for later** | Open advanced setup. Choose section, topics or a specific skill and difficulty, configure timing and invite people. Question Bank selections can supply the exact set and constrain changes. | I | B · 5s |
| F271 | **Room name / Plan it for later** | Give a room a recognizable name and set a future date and time. Scheduling is limited to the server's accepted window of roughly 60 days. | I | B · 4s |
| F272 | **Open the room** | Create a private room and enter its lobby. Invited and joined participants count toward the six-person capacity. | I | A · 3s |
| F273 | **Invitations → Join / Decline** | Open an invitation and join with your username. The temporary invite notice also offers Not now to dismiss it. | I | B · 3s |
| F274 | **Open rooms / Finished** | Reenter an existing room or inspect the recap of a prior one. Reveal additional finished entries when the list is long. | I | C · 3s |
| F275 | **Study rooms are not switched on yet** | A missing backend shows Open Messages instead. Try again handles a separate fetch failure. | U | D · 0s |

### P16 · Room and recap · `/study-together/:roomId`

Join an invitation or open a room. A lobby leads to an assessment and recap. Host controls manage the group. Each participant supplies an individual response.

**Demo idea** · Use two connected synthetic browsers. Show different choices, a shared annotation and one host reveal.

**Source** · `src/pages/StudyRoomPage.jsx`, `src/features/rooms/Lobby.jsx`, `src/features/rooms/Stage.jsx`, `src/features/rooms/Settings.jsx`, `src/features/rooms/RoomPeople.jsx`, `src/features/rooms/RoomChat.jsx`, `src/features/rooms/Board.jsx`, `src/features/rooms/Side.jsx`, `src/features/rooms/RoomNotesPage.jsx`, `src/features/rooms/Meeting.jsx`, `src/features/rooms/RoomQuestion.jsx`, `src/features/rooms/InviteDialog.jsx`, `src/features/rooms/RoomScreenPanel.jsx`, `src/features/rooms/callLink.js`, `docs/redesign/rooms-check.mjs`, `supabase/tests/rooms.test.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F276 | **Lobby → People** | Inspect attendees and invitations. Hosts use Invite friends → Invite and Done to fill available places. Participants wait for Start. | I | B · 3s |
| F277 | **The session / More options** | As host inspect and adjust permitted setup before starting. A chosen bank set can fix count and mode. Use Room chat for coordination. | I | B · 4s |
| F278 | **Copy room link** | Open Room options and copy the link. Only invited people can use it. Cancel this room is a host action. Leave room is the individual exit. | I | D · 3s |
| F279 | **Use another meeting app** | The host pastes a supported meeting URL and chooses Share the link. Zoom, Google Meet, Teams, Discord, Whereby and Jitsi links can open externally. Remove withdraws the shared link. | X | D · 4s |
| F280 | **Start** | Host starts the assessment. Joined students see the selected set. Shared mode follows the host's position. Independent participants navigate their own items. | I | A · 3s |
| F281 | **Show each other’s answers** | Host opens Session settings and chooses As people choose, Once everyone has chosen or With the answer. This controls pick display separately from grading. | I | A · 5s |
| F282 | **Live cursors** | Host enables pointers in shared mode. Move across the same item so peers see a position relative to the shared surface. | I | B · 3s |
| F283 | **Shared marks** | Enable visibility of highlights and crossed-out options. Participants use Highlight and elimination to explain reasoning without changing another person's selection. | I | A · 4s |
| F284 | **Whiteboard and notes** | Host enables the Board and Notes tools for shared mode. Disabling hides those tools. | I | B · 3s |
| F285 | **Reveal automatically** | Host can reveal when everyone has chosen. A per-question countdown can also initiate reveal. Manual reveal remains a separate action. | I | B · 4s |
| F286 | **Reveal answers** | Each student chooses an option or types a response. Watch the picked count. Host reveals, locking the item and exposing feedback and Explanation. Host advances the group. | I | A · 5s |
| F287 | **Question navigator / Back to the group** | Revisit a previously revealed item and return to the live question. Looking back does not change the group's position. | I | B · 4s |
| F288 | **Pause for everyone / Resume for everyone** | Host toggles the room timer and participation state. Individual display controls do not grant host authority. | I | B · 3s |
| F289 | **Reactions / Hand raised** | Use the reaction or hand control to ask for attention. Who is here shows participation and call indicators. | I | C · 3s |
| F290 | **People → Nudge / Make host** | Open participant actions to get attention. The host can transfer control, manage seats or remove a participant. Report and Block are personal safety actions. | I | D · 4s |
| F291 | **Take over as host** | If the host has been away long enough, an eligible participant sees the recovery action. It is conditional on room state. | I | D · 3s |
| F292 | **Chat** | In lobby, shared work or recap, type a message and Send. Message actions include Copy and Report. Active independent practice restricts discussion. | I | B · 4s |
| F293 | **Session tools** | Use Chat, People, Board, Notes or Screen as allowed. Drag Resize this panel on wide screens. Close panel restores question space. The independent assessment dock exposes People only. | I | B · 3s |
| F294 | **Board → Pen / Highlighter** | Draw on the shared sheet with an individual color. Choose Color and thickness including Your color, Black, Blue, Orange or Green and Thin, Medium or Thick. | I | A · 5s |
| F295 | **Shapes** | Choose Line, Arrow, Rectangle, Circle or Axes. Drag on the board to illustrate a relationship. Add text for a label. | I | B · 4s |
| F296 | **Undo / Redo / Clear what I drew** | Revise your own contributions. Erasing or clearing your work is scoped to you. | I | B · 3s |
| F297 | **Zoom out / Fit the whole board / Zoom in / Grid** | Adjust your view for precision. Other participants retain their own framing. | I | C · 3s |
| F298 | **Notes → Start writing** | Type in shared lines, use Heading or List and the current-question shortcut. A line another person holds can be read-only. Copy all exports the group text. Preserve useful work before leaving. | I | B · 5s |
| F299 | **Calculator / Reference** | Use Math tools on relevant shared problems. Directions, passage resizing and figure enlargement help read the prompt. | I | B · 3s |
| F300 | **Finish your set?** | In independent mode move through questions privately. Choose Keep working or Finish. Wait for others before the complete group recap appears. | I | B · 4s |
| F301 | **End for everyone / Leave room** | Host can end the group session. Individuals can leave or choose Stay if prompted. Reconnecting clients may queue unsent answers and retry. | I | D · 3s |
| F302 | **Open full results** | After completion inspect a personal result and open the full report or Review mistakes. The recap can list Questions and Who took part. | I | A · 4s |
| F303 | **Share my score with this room** | Opt into Shared scores. A private score need not appear. Do not present this as an automatic platform-wide ranking. | I | B · 4s |
| F304 | **Shared notes / Plan another room** | Revisit available notes and chat, inspect individual questions and their solutions, or use the follow-up action to arrange another session. | I | B · 3s |
| F305 | **Next question / See the recap** | After a shared reveal the host advances the whole room or opens the recap on the last question. Picking a choice alone does not advance the group. | I | A · 4s |
| F306 | **Text / Move around** | Choose Text and place a board label. Enter accepts or Escape cancels. Move around pans the sheet. Larger board and Smaller board change available space when offered. | I | B · 3s |
| F307 | **Shared notes keyboard** | Enter adds a line. Backspace on an empty line removes styling or the line. Up and down at line boundaries move between editors. | I | D · 3s |
| F308 | **Reconnecting the live tools** | In a connection interruption check saving indicators. A live tools interruption can leave chat and answers available. Avoid promising that every unsent mark is durable. | I | C · 2s |
| F309 | **I am ready / Not ready yet** | Guest toggles readiness in the lobby. Start requires another joined person and no joined guests still waiting. Pending invitations can join later. | I | A · 4s |
| F310 | **Raise your hand / Lower your hand** | Open Reactions and signal the host without sending a message. Reopen and lower the hand when done. | I | C · 2s |

### P17 · Calls and screen sharing · `/messages · /study-together/:roomId`

Call controls appear from conversations and rooms. A floating view lets students return to other work.

**Demo idea** · Use a synthetic tab and paired consenting demo accounts. Show interface state only if permissions are unavailable.

**Source** · `src/features/calls/CallProvider.jsx`, `src/features/calls/CallStage.jsx`, `src/features/calls/CallParts.jsx`, `src/features/calls/CallPill.jsx`, `src/features/rooms/voice.js`, `src/features/rooms/RoomScreenPanel.jsx`, `docs/redesign/calls-check.mjs`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F311 | **Call / Join the call** | Start from a conversation or join room audio. Respond to the incoming invitation and allow microphone access. Joining can turn on the microphone. | X | B · 4s |
| F312 | **Microphone and speaker** | Toggle mute and choose available input and supported output devices. Inspect speaking or microphone-off indicators. | X | B · 3s |
| F313 | **Share your screen** | On a supported computer choose a tab or window in the browser picker. Peers join the call to watch. Stop sharing returns to voice only. Some mobile devices can only watch. | X | A · 5s |
| F314 | **Screen / Watch** | Open a shared display in the room panel or call window. Use Full screen where supported. Only share isolated synthetic content. | X | B · 3s |
| F315 | **Minimize call** | Continue studying with the compact call. Hide or Show screen and Open the call to restore it. The floating view tries to avoid occupied controls. | I | B · 3s |
| F316 | **Call controls** | Inspect call length, leave the call, or use participant Report and Block. Blocking a participant can also end your participation. | I | D · 3s |
| F317 | **Incoming call** | Answer or decline a ring. Ringing alone does not open the microphone. Cancel call ends an unanswered outgoing invitation. | X | B · 4s |
| F318 | **Floating call controls** | Press Escape to shrink a call or change pages. Move the compact window, reveal controls from its small indicator and reopen the full stage. Screen sharing permits one presenter at a time. | I | B · 3s |

### P18 · My rank · `/myRank`

Account menu → My rank. Personal level, points, study streaks, tier ladder, milestones and activity history.

**Demo idea** · Flash a populated activity calendar and the next milestone.

**Source** · `src/pages/Profile.jsx`, `src/features/rank/rankModel.js`, `src/lib/userPoints.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F319 | **Your level** | Compare total points with the next level. Each 100 points advances a level starting at 1. Check the distance to the next named tier. | V | B · 4s |
| F320 | **Ranks** | Read Rookie 1, Beginner 5, Intermediate 10, Advanced 20, Expert 30, Master 40 and Legend 50. These are personal level thresholds. | V | C · 3s |
| F321 | **Current streak / Days practiced** | Inspect consistency separately from points. Practice days shades recent calendar dates from Less to More. | V | C · 3s |
| F322 | **Milestones** | Read the current and next goals for Questions answered, Quizzes finished, Longest streak, Mistakes corrected and Perfect scores. | V | B · 4s |
| F323 | **How to earn points** | Read the displayed rules. Finish a quiz +25, score 90% or more +15, log a mistake +10, edit a logged question +5. Start a drill returns to practice. Award persistence was not tested. | V | C · 3s |
| F324 | **Rankings** | No student-wide leaderboard, ranking filters or dedicated Rankings route was found. Shared room scores are optional and local to a room. | U | E · 0s |

### P19 · Tutorials · `/learn · /learn/:id`

Account menu → Tutorials or contextual video links. A player sits beside a searchable categorized library and timed transcript. Public equivalents use /tutorials.

**Demo idea** · Show a transcript jump and the action returning to the product.

**Source** · `src/features/tutorials/Learn.jsx`, `src/features/tutorials/Player.jsx`, `src/features/tutorials/library.js`, `src/features/tutorials/progress.js`, `src/features/tutorials/Watch.jsx`, `docs/redesign/learn-check.mjs`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F325 | **All tutorials** | Browse 26 videos, expand or collapse categories and compare duration, watched counts and Now showing. Select a title to open its own route. | V | B · 3s |
| F326 | **Search tutorials** | Type a topic to filter the library. Clear search or Show all tutorials restores it. | I | B · 3s |
| F327 | **Hide library** | Use the library toggle to give the player more space. Reopen to choose a lesson. | I | C · 2s |
| F328 | **Transcript** | Switch views, select a timestamped chapter or sentence to seek there and follow the current line. Scrolling lets you inspect another passage. | I | B · 4s |
| F329 | **Play / Continue / Watch again** | Start or resume playback, scrub Position, inspect chapter markers or replay after ending. Previous and Up next move through the library. | I | B · 4s |
| F330 | **Speed** | Choose 0.75x, 1x, 1.25x, 1.5x or 2x. Volume, mute, captions and fullscreen adjust viewing. Speed, volume and caption settings are remembered. | I | C · 3s |
| F331 | **Player shortcuts** | Focus the player. K or Space toggles playback, left/right seek five seconds, J/L ten seconds, M mutes, C toggles captions and F toggles fullscreen. Form controls retain relevant native keys. | I | D · 4s |
| F332 | **Lesson action** | Follow the action below the video to the relevant page. At the end of the collection look for an unwatched lesson or finish action. | I | B · 3s |
| F333 | **Watch the tutorial** | On supported page headers use the play icon to open that page’s contextual tutorial. Close the dialog to resume the task or Open in Tutorials to see chapters. | I | B · 3s |
| F334 | **Search within spoken content** | Enter a term used in the lesson transcript. Inspect matching lessons, clear the query and collapse completed categories. Reloading can restore position without starting audio. | I | D · 3s |
| F335 | **Getting started with Parset** · /learn/getting-started | Getting started. Select the lesson in All tutorials or visit /tutorials/getting-started. One minute through the whole app, from your plan to your first session with a friend. Use Go to Home to reach /today. Chapters — 0s Home, 8s Your plan, 19.9s Practice, 35.2s Your progress, 43.7s Plan your time, 47.6s Study with friends. Library duration 69s. | I | D · 0s |
| F336 | **Setting up your account** · /learn/account | Getting started. Select the lesson in All tutorials or visit /tutorials/account. Your photo and name, light or dark, who can find you, and which emails you get. Use Open your account to reach /account/preferences. Chapters — . Library duration 33s. | I | D · 0s |
| F337 | **Understanding your dashboard** · /learn/dashboard | Getting started. Select the lesson in All tutorials or visit /tutorials/dashboard. What each part of Home tells you, from your next session to your topics. Use Go to Home to reach /today. Chapters — . Library duration 36s. | I | D · 0s |
| F338 | **Importing your SAT score report** · /learn/score-report | Study plans. Select the lesson in All tutorials or visit /tutorials/score-report. Upload the PDF from College Board so your plan starts from your real level. Use Open your study plan to reach /plan. Chapters — . Library duration 37s. | I | D · 0s |
| F339 | **Generating your first study plan** · /learn/first-plan | Study plans. Select the lesson in All tutorials or visit /tutorials/first-plan. Four short questions, and you have a plan that runs up to test day. Use Open your study plan to reach /plan. Chapters — . Library duration 42s. | I | D · 0s |
| F340 | **Understanding daily recommendations** · /learn/daily-recommendations | Study plans. Select the lesson in All tutorials or visit /tutorials/daily-recommendations. Why Parset picks the sessions it picks, and what to do when one does not fit. Use See today’s sessions to reach /today. Chapters — . Library duration 43s. | I | D · 0s |
| F341 | **Adjusting your study schedule** · /learn/adjust-schedule | Study plans. Select the lesson in All tutorials or visit /tutorials/adjust-schedule. Move a session, change your test date or study days, or pause the whole plan. Use Open your study plan to reach /plan. Chapters — . Library duration 35s. | I | D · 0s |
| F342 | **Using the Question Bank effectively** · /learn/question-bank | Practice and quizzes. Select the lesson in All tutorials or visit /tutorials/question-bank. Filter by topic, skill and difficulty to find exactly what you want to practice. Use Open the Question Bank to reach /questionBank. Chapters — . Library duration 40s. | I | D · 0s |
| F343 | **Creating custom practice sessions** · /learn/custom-practice | Practice and quizzes. Select the lesson in All tutorials or visit /tutorials/custom-practice. Choose your own questions, a mode and a timer, and use the tools inside a quiz. Use Build a quiz to reach /questionBank. Chapters — . Library duration 40s. | I | D · 0s |
| F344 | **Using Practice Drills** · /learn/practice-drills | Practice and quizzes. Select the lesson in All tutorials or visit /tutorials/practice-drills. Short timed sets that Parset puts together for you. Use Start a drill to reach /drills. Chapters — . Library duration 31s. | I | D · 0s |
| F345 | **Understanding quiz results** · /learn/quiz-results | Practice and quizzes. Select the lesson in All tutorials or visit /tutorials/quiz-results. Read your score, skills, difficulty and time, and find the questions worth another look. Use Open Quiz History to reach /history. Chapters — . Library duration 36s. | I | D · 0s |
| F346 | **Reviewing and logging mistakes** · /learn/review-mistakes | Practice and quizzes. Select the lesson in All tutorials or visit /tutorials/review-mistakes. Every missed question in one list, plus the ones you bring from somewhere else. Use Review your mistakes to reach /review-mistakes. Chapters — . Library duration 35s. | I | D · 0s |
| F347 | **Navigating the analytics dashboard** · /learn/analytics | Your progress. Select the lesson in All tutorials or visit /tutorials/analytics. The numbers, the dates, the filters, and the report you can download. Use Open Analytics to reach /analytics. Chapters — . Library duration 42s. | I | D · 0s |
| F348 | **Finding your strengths and weaknesses** · /learn/strengths | Your progress. Select the lesson in All tutorials or visit /tutorials/strengths. Go from a topic to the exact skill that needs work, and start practicing it. Use Open Analytics to reach /analytics. Chapters — . Library duration 35s. | I | D · 0s |
| F349 | **Accuracy, completion and pacing** · /learn/pacing | Your progress. Select the lesson in All tutorials or visit /tutorials/pacing. See whether you are fast enough for the real test, and where the time goes. Use Open Analytics to reach /analytics. Chapters — . Library duration 46s. | I | D · 0s |
| F350 | **Tracking improvement over time** · /learn/improvement | Your progress. Select the lesson in All tutorials or visit /tutorials/improvement. The charts that show whether the work is paying off. Use Open Analytics to reach /analytics. Chapters — . Library duration 39s. | I | D · 0s |
| F351 | **Planning study sessions** · /learn/planning-sessions | Calendar. Select the lesson in All tutorials or visit /tutorials/planning-sessions. Your plan is already in the calendar. Add your own events around it. Use Open the Calendar to reach /calendar. Chapters — . Library duration 33s. | I | D · 0s |
| F352 | **Using daily notes** · /learn/daily-notes | Calendar. Select the lesson in All tutorials or visit /tutorials/daily-notes. A page for every day, for formulas, questions and reminders. Use Open the Calendar to reach /calendar. Chapters — . Library duration 25s. | I | D · 0s |
| F353 | **Connecting Google Calendar** · /learn/google-calendar | Calendar. Select the lesson in All tutorials or visit /tutorials/google-calendar. See your classes and plans beside your study sessions. Use Open the Calendar to reach /calendar. Chapters — . Library duration 35s. | I | D · 0s |
| F354 | **Finding and inviting friends** · /learn/friends | Studying with friends. Select the lesson in All tutorials or visit /tutorials/friends. Add someone by their exact username, and answer the people who add you. Use Add a friend to reach /messages. Chapters — . Library duration 31s. | I | D · 0s |
| F355 | **Using Messages** · /learn/messages | Studying with friends. Select the lesson in All tutorials or visit /tutorials/messages. Write, reply, send a picture of your work, and keep a chat open while you study. Use Open Messages to reach /messages. Chapters — . Library duration 30s. | I | D · 0s |
| F356 | **Calling a friend and sharing your screen** · /learn/calls | Studying with friends. Select the lesson in All tutorials or visit /tutorials/calls. Talk inside Parset, show what you are working on, and keep studying during the call. Use Open Messages to reach /messages. Chapters — . Library duration 34s. | I | D · 0s |
| F357 | **Creating and joining a Study Together session** · /learn/study-together | Studying with friends. Select the lesson in All tutorials or visit /tutorials/study-together. Open a room, invite people, and join one when somebody invites you. Use Open a room to reach /study-together. Chapters — . Library duration 30s. | I | D · 0s |
| F358 | **Solving questions collaboratively** · /learn/solving-together | Studying with friends. Select the lesson in All tutorials or visit /tutorials/solving-together. Pick your own answer, see what your friends picked, and reveal it together. Use Open a room to reach /study-together. Chapters — . Library duration 33s. | I | D · 0s |
| F359 | **Using the shared whiteboard and notes** · /learn/whiteboard-notes | Studying with friends. Select the lesson in All tutorials or visit /tutorials/whiteboard-notes. Draw on the same board, and write one page of notes that everyone keeps. Use Open a room to reach /study-together. Chapters — . Library duration 35s. | I | D · 0s |
| F360 | **Configuring collaborative sessions** · /learn/room-settings | Studying with friends. Select the lesson in All tutorials or visit /tutorials/room-settings. Work side by side or race, choose exact questions, and decide what everyone can see. Use Open a room to reach /study-together. Chapters — . Library duration 39s. | I | D · 0s |

### P20 · Account settings · `/account/preferences`

Account menu → Account settings. /account defaults to Preferences. The identity header, section navigation and Support & legal links stay available across settings.

**Demo idea** · Open the avatar menu, show the appearance switch and return to study.

**Source** · `src/pages/AccountPage.jsx`, `src/components/account/ProfileAvatarPickerModal.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F361 | **Profile** | Inspect identity, member date and read-only email. Edit Display name or Bio up to 280 characters. Use Save changes when unsaved edits are indicated. | V | B · 3s |
| F362 | **Upload photo** | Choose a file, drag to frame it and adjust Zoom. Save photo uses a square crop. Cancel or Remove photo as needed. | I | D · 4s |
| F363 | **Appearance** | Choose Device, Light or Dark. Device follows system preference. The same compact switch is in the avatar menu. | V | C · 3s |
| F364 | **Sound effects** | Toggle quiz feedback on this device independently of email or chat preferences. | I | C · 2s |
| F365 | **Support & legal** | Choose Contact, Help, Terms or Privacy for the corresponding public resource. | I | D · 3s |

### P21 · Message settings · `/account/messages`

Account settings → Messages. Identity and contact controls are distinct from the chat inbox.

**Demo idea** · Reveal the privacy switches without exposing contact data.

**Source** · `src/pages/AccountPage.jsx`, `src/components/account/AccountChatSettings.jsx`, `src/components/account/UsernameForm.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F366 | **Username** | Choose 3–20 characters beginning with a letter. Use letters, digits or underscores and Save username. A taken or reserved name can be rejected. | V | B · 3s |
| F367 | **Let people add me by username / Let people add me by email** | Toggle each exact-match discovery method independently. There is no browseable student directory. | I | D · 3s |
| F368 | **Take new requests** | Switch whether new connection requests are accepted. Existing conversations remain a separate setting. | I | D · 3s |
| F369 | **Mute chat notifications** | Silence chat notifications generally rather than one thread. Check the saving indicator. | I | D · 3s |
| F370 | **Show online status in conversations** | Toggle whether conversation partners can see your presence. | I | D · 3s |

### P22 · Security · `/account/security`

Account settings → Security. The password form handles sign-in password changes.

**Demo idea** · Use the empty form only. Return through Preferences.

**Source** · `src/pages/AccountPage.jsx`, `src/contexts/AuthContext.tsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F371 | **Update password** | Enter Current Password, New Password and Confirm New Password, then submit. Resolve mismatches or reauthentication failures. Use recovery if the old password is unavailable. | X | D · 3s |

### P23 · Data · `/account/data`

Account settings → Data. Export options separate account records from questions and statistics.

**Demo idea** · Show file types only. Never open personal exports in a demo.

**Source** · `src/pages/AccountPage.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F372 | **Export All Data (JSON)** | Choose the complete export for questions, quizzes, calendar, results, study plan and analytics. Download availability depends on accessible records. | V | D · 3s |
| F373 | **Export Questions (CSV)** | Choose the question-only export for a spreadsheet-friendly local copy. | I | D · 2s |
| F374 | **Export Analytics (JSON)** | Download the analytics subset for independent inspection. | I | D · 2s |

### P24 · Notifications · `/account/notifications`

Account settings → Notifications. Profile preferences describe permitted email subjects.

**Demo idea** · Use a quick visual of the switches. No delivered email is required.

**Source** · `src/pages/AccountPage.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F375 | **Product & progress email** | Opt into study and product updates. The preference surface is present. Sending jobs were not verified. | P | D · 3s |
| F376 | **Weekly digest** | Choose whether to receive a quiz and trend summary. Delivery timing is unverified. | P | D · 3s |
| F377 | **Achievements** | Set milestone and streak email preference. No guaranteed delivery demonstrated. | P | D · 3s |
| F378 | **Study reminders** | Set preference for nudges around usual study days. This alone does not create scheduled events. | P | D · 3s |

## Internal routes

### P25 · Admin Logger · `/adminQuestionLog`

Admin rail only. Shared catalog tooling and student moderation are privileged.

**Demo idea** · Exclude from student footage.

**Source** · `src/pages/AdminPage.jsx`, `src/pages/QuestionLogger.jsx`, `src/components/account/AbuseReports.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F379 | **Catalog management** | Administrators access the shared logger, import, duplicate checks and official metadata including question bank IDs and Bluebook status. Do not demonstrate writes. | I | E · 0s |
| F380 | **Reports from students** | Admins review evidence and record What was done before Close report. No real reports were accessed. | I | E · 0s |

### P26 · System Test Lab · `/system-test-lab`

Admin rail only. Restricted diagnostic controls expose test results and technical details.

**Demo idea** · Exclude all diagnostic screens.

**Source** · `src/pages/SystemTestLab.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F381 | **Run Controls** | Administrator filters include smoke, auth, writes, real service, local and weak assertions. Strict mode and display filters refine diagnostics. Do not run in demonstrations. | I | E · 0s |
| F382 | **Request proof / Cleanup proof / Export Results** | Inspect assertion and cleanup evidence, logs and result exports only in designated testing contexts. | I | E · 0s |

## Public pages and account access

### P27 · Public website · `/home`

The root / leads to the public home experience. Signed-in Home is /today. Public pages provide examples and navigation.

**Demo idea** · A short sample is optional. Prefer actual signed-in practice for the main overview.

**Source** · `src/pages/Homepage.jsx`, `src/app/LandingPage.jsx`, `src/components/homepage/PracticeExample.jsx`, `src/publicSite/PublicLayout.jsx`, `docs/redesign/front-check.mjs`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F383 | **Try an SAT-style question** | On the homepage choose a sample, answer and Check Answer. Show explanation reveals reasoning. Previous and Next switch samples. | I | B · 4s |
| F384 | **Highlight / Mark for Review / Eliminate answers** | Use the public sample's tools, including restoring crossed options. Sample activity does not establish a persisted quiz. | I | C · 3s |
| F385 | **Sign in / Get started** | Use navigation to reach authentication. On public information pages use the mobile menu, Skip to content, breadcrumbs, On this page and footer links where present. | I | C · 3s |
| F386 | **Feature gallery** | Scroll between scenes, use the next control or select a scene dot. Use the skip action to leave the gallery. Phone and reduced-motion layouts avoid fixed scroll scenes. | I | C · 4s |

### P28 · Create an account · `/signup`

Open from the public site. A staged form asks for account details and confirmation.

**Demo idea** · Keep registration out of the opening. Use a previously confirmed fixture for the main demo.

**Source** · `src/pages/SignupPage.jsx`, `src/publicSite/AccountForm.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F387 | **Continue → Create account** | Enter Email address, Continue, then First name, Last name and Password. Edit the address if needed. Check Terms of service and Privacy policy before submission. | X | D · 4s |
| F388 | **Confirm your email** | Open the confirmation link from email. Use resend when available, Use a different email or Already confirmed? Sign in. Errors allow correction. | X | D · 3s |

### P29 · Sign in · `/login`

Open from public navigation or protected redirects. Email and provider sign-in lead to the workspace.

**Demo idea** · Use an existing demo session. Avoid credential entry on screen.

**Source** · `src/pages/LoginPage.jsx`, `src/publicSite/AccountForm.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F389 | **Email address → Continue** | Enter the address, proceed to Password, then Sign in. Forgot password? opens recovery and Create an account opens signup. | X | D · 3s |
| F390 | **Google** | Choose the Google sign-in button from login or signup and complete external authorization. The callback restores app navigation. | X | D · 3s |

### P30 · Account confirmation · `/auth/callback`

Reached by a confirmation or provider redirect. Students see setup progress or recovery guidance.

**Demo idea** · Omit transient states. The next useful page is Home or a valid return destination.

**Source** · `src/pages/AuthCallbackPage.jsx`, `src/contexts/AuthContext.tsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F391 | **Setting up your account** | Wait for session establishment after using a valid callback. A raw URL without its authentication context is not a demo entry point. | X | D · 2s |

### P31 · Password recovery · `/forgot-password`

Follow Forgot password? to request email help.

**Demo idea** · Omit from overview.

**Source** · `src/pages/ForgotPasswordPage.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F392 | **Reset your password** | Enter Email address and request recovery. The response avoids confirming whether an account exists. Check spam or Return to sign in. | X | D · 2s |

### P32 · Password reset · `/reset-password`

Open a valid recovery link. The form checks the link before accepting a replacement.

**Demo idea** · Omit from overview.

**Source** · `src/pages/ResetPasswordPage.jsx`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F393 | **Set a new password** | Enter and confirm a new password. After Password updated use Continue. An expired link offers Request a new reset link. | X | D · 3s |

### P33 · SAT practice tools · `/features`

Public information page. Follow Start practicing or Browse tutorials for the practice-to-review workflow.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F394 | **SAT practice tools** | Follow Start practicing or Browse tutorials for the practice-to-review workflow. | I | D · 0s |

### P34 · SAT practice quizzes · `/practice-tests`

Public information page. Read about custom sets and timed practice, then Open Question Bank or use the official full-length practice link.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F395 | **SAT practice quizzes** | Read about custom sets and timed practice, then Open Question Bank or use the official full-length practice link. | I | D · 0s |

### P35 · SAT study planning · `/study-plans`

Public information page. Explore planning and scheduling guidance before entering the signed-in tools.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F396 | **SAT study planning** | Explore planning and scheduling guidance before entering the signed-in tools. | I | D · 0s |

### P36 · Pricing · `/pricing`

Public information page. Inspect the free account feature list and Common questions. Choose Create a free account to register.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F397 | **Pricing** | Inspect the free account feature list and Common questions. Choose Create a free account to register. | I | D · 0s |

### P37 · About Parset · `/about`

Public information page. Read why the workspace exists and explore a study workflow.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F398 | **About Parset** | Read why the workspace exists and explore a study workflow. | I | D · 0s |

### P38 · Blog · `/blog`

Public information page. The index says No articles published yet and directs visitors to tutorials. Do not promise a published article feed.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F399 | **Blog** | The index says No articles published yet and directs visitors to tutorials. Do not promise a published article feed. | I | D · 0s |

### P39 · Parset tutorials · `/tutorials`

Public information page. Use the searchable player and library described under Tutorials. Open /tutorials/:slug or a supported ?at= time link without entering the workspace.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F400 | **Parset tutorials** | Use the searchable player and library described under Tutorials. Open /tutorials/:slug or a supported ?at= time link without entering the workspace. | I | D · 0s |

### P40 · Help center · `/help`

Public information page. Use Search help to narrow questions, open an answer and follow recovery, support or relevant study links.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F401 | **Help center** | Use Search help to narrow questions, open an answer and follow recovery, support or relevant study links. | I | D · 0s |

### P41 · Contact Parset · `/contact`

Public information page. Choose email links for support, general questions, feedback, privacy or security reports. A mail client is required.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F402 | **Contact Parset** | Choose email links for support, general questions, feedback, privacy or security reports. A mail client is required. | X | D · 0s |

### P42 · Privacy policy · `/privacy-policy`

Public information page. Review data practices and contact guidance. Use the document navigation to find a section.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F403 | **Privacy policy** | Review data practices and contact guidance. Use the document navigation to find a section. | I | D · 0s |

### P43 · Terms of service · `/terms`

Public information page. Review access conditions and service terms before registering.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F404 | **Terms of service** | Review access conditions and service terms before registering. | I | D · 0s |

### P44 · Cookies and browser storage · `/cookies`

Public information page. Read about cookies and stored browser state.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F405 | **Cookies and browser storage** | Read about cookies and stored browser state. | I | D · 0s |

### P45 · Service status · `/status`

Public information page. Public monitoring is unavailable. Use Help center or Contact support.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F406 | **Service status** | Public monitoring is unavailable. Use Help center or Contact support. | U | D · 0s |

### P46 · Workspace overview · `/dashboard`

Public information page. Follow Question Bank, Quiz History, Analytics or Calendar links to protected routes. The personalized dashboard is /today.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F407 | **Workspace overview** | Follow Question Bank, Quiz History, Analytics or Calendar links to protected routes. The personalized dashboard is /today. | I | D · 0s |

### P47 · Parset on mobile · `/mobile`

Public information page. Follow browser sign-in or practice links. No native download is established.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F408 | **Parset on mobile** | Follow browser sign-in or practice links. No native download is established. | I | D · 0s |

### P48 · Privacy requests · `/gdpr`

Public information page. Read the privacy policy or contact Parset for request instructions.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F409 | **Privacy requests** | Read the privacy policy or contact Parset for request instructions. | I | D · 0s |

### P49 · Careers · `/careers`

Public information page. No openings are listed. Follow About Parset.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F410 | **Careers** | No openings are listed. Follow About Parset. | I | D · 0s |

### P50 · Press · `/press`

Public information page. Open product information or a contact link.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F411 | **Press** | Open product information or a contact link. | I | D · 0s |

### P51 · Community · `/community`

Public information page. Follow Tutorials or Help center. This page is a resource directory.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F412 | **Community** | Follow Tutorials or Help center. This page is a resource directory. | I | D · 0s |

### P52 · API documentation · `/api-docs`

Public information page. Public API documentation is unavailable. Follow Help center or Contact Parset.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F413 | **API documentation** | Public API documentation is unavailable. Follow Help center or Contact Parset. | U | D · 0s |

### P53 · Coming soon · `/coming-soon/:slug`

Public information page. The placeholder leads to Explore features. No feature release date is implied.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F414 | **Coming soon** | The placeholder leads to Explore features. No feature release date is implied. | U | D · 0s |

### P54 · Page not found · `/404`

Public information page. Use Back to home or Help center. Unknown protected navigation can return signed-in users to Home.

**Demo idea** · Omit from the main overview. Use the public site navigation or direct link for reference.

**Source** · `src/publicSite/PublicContent.jsx`, `src/publicSite/metadata.js`

| ID | Control, state or destination | Access, options and student outcome | Evidence | Video |
|---|---|---|---|---|
| F415 | **Page not found** | Use Back to home or Help center. Unknown protected navigation can return signed-in users to Home. | I | D · 0s |

## Quiz mode and availability matrix

| Entry or context | During the attempt | Timing and outcome |
|---|---|---|
| Bank → Practice | Check Answer and supplied feedback after an answer. Checked responses lock. | Stopwatch can be manually paused. Countdown auto-finishes. |
| Bank → Test | No immediate check. Flag and revisit before submitting. | Stopwatch or countdown. No manual Practice pause. |
| Drills | Timed selection from unused inventory. The launch supplies a time limit and defaults to Practice in QuizManager. | No independent mode picker. Blanks treated as wrong in finish logic. |
| Plan → Starting check | Diagnostic uses testing mode. | No explicit checkpoint countdown supplied. |
| Plan → Checkpoint | Mixed assessment in testing mode. | Countdown from objective duration. |
| Plan → Focus, Coverage, Review | Ordinary plan launches use practice mode. | Estimated task minutes are not necessarily enforced deadlines. |
| Reading & Writing | Passage, prompt, options and highlights where text exists. | No dedicated Math tools on a reading-only question set. |
| Math | Choices or typed numeric response. Graphing, Scientific and Reference are available in Math context. | Elimination is for multiple choice. Formula reference and calculator are separate windows. |
| Room → Solve together | Shared position, separate picks, host reveal. | Room controls govern visibility and per-question time. |
| Room → Race the clock | Each student navigates independently. The active side panel offers People. | Room time limit or no limit, followed by individual finish and group recap. |

See `src/features/study/useStudy.js:85–96`, `src/features/quiz/QuizManager.jsx:152–175`, `src/pages/QuizPage.jsx:430–493,945–954,1448,1533–1661,1835–1934`, `src/features/rooms/Side.jsx:12`. For keyboard use, number keys answer a solo choice, Enter advances, arrows move within navigation or result review, and divider arrows adjust pane size. These depend on focus. Do not promise a global shortcut for every toolbar icon, a dedicated text-size setting, a freeform AI tutor or an embedded official full-length test.

## What is distinctive for students

1. **Graphical score information becomes something actionable.** A student can correct extracted topic bands, choose the baseline and see whether independent first tries agree. The original PDF is processed locally. Repeated answers and together-mode assistance have separate roles in the evidence model.
2. **A student can disagree with the schedule.** Move and pin a specific session, skip another and compare unstarted work before accepting a recalculation. A missed day need not double the next day's workload. A matching voluntary session can count once.
3. **A chart can take a student back to the actual problem.** A result skill leads to the first non-correct item, a pacing bar to that exact question, a session score to its result and a skill scatter point to a new drill. Difficulty tracks display a summary. They do not offer the same navigation.
4. **Mistakes have several lives.** The immediate missed list, manual outside questions and due reviews serve different purposes. The planner can schedule returns after 2, 6, 14 and 30 days. Same-day corrections do not advance that schedule. A later miss restarts it. This is not a guaranteed four-notification sequence.
5. **Students can decide when to compare answers.** A host can make choices visible live, after everyone has picked or only with the solution. The board keeps personal undo histories. The independent mode supports a different social contract, including optional score sharing.
6. **Course help can return directly to work.** Search spoken lesson content, jump by transcript timestamp, then follow the lesson-specific action. This makes the tutorial library useful while learning an unfamiliar control.

Ordinary support features such as theme selection, password recovery, basic search and a printable export are useful context. They do not warrant comparative claims or lengthy opening shots.

## AI, availability and evidence boundaries

- **Two AI surfaces.** Saved quiz coaching can start automatically or be requested. Its inputs come from saved work and related history. Numbered links and drills make it actionable. Optional commentary on the analytics PDF is a different request and can fail independently. A regular stored explanation, linked video, skill recommendation, report parser or timetable is not evidence of generative AI.
- **Distinct records.** The current official bank has 2,985 IDs across eight domains and 29 normalized skills. Selection, a temporary preview check, a quiz answer, a flag and a logged personal question are different states. There is no independently verified general favorites collection. The Home first-try view and Analytics attempts can legitimately differ.
- **Availability.** The protected router checks identity. Admin links require admin status. Study plans, usernames and rooms can show unavailable states when backend capabilities are missing. Google authorization, signed-in chat transport, external videos, Desmos, screen capture, microphone access, clipboard and fullscreen depend on configuration or device state. The explicit switches in Account and Session settings are user preferences. Do not treat a fallback message as a product roadmap.
- **Server references.** See the migrations ending in `study_plans_and_reports.sql`, `full_plans_and_auto_usernames.sql`, `study_default_schedule.sql`, `study_rooms.sql`, `study_room_setup.sql`, `study_room_live_channel.sql`, `chat_calls.sql`, `quiz_coaching_leases.sql` and `private_profiles_and_usernames.sql` in `supabase/migrations/`. These establish source-level constraints, not the live migration state.
- **Privacy.** Use invented report scores, fictitious usernames and chat, a blank browser profile and a single demo tab. Keep personal calendars, authentication screens, report identifiers and admin views out of frame. External features should be shown only with a working demonstration account.

## Connected student workflows

1. **Create an account** · /signup → Email address → Continue → First name, Last name and Password → Create account → email link → /auth/callback → Home. Use /login for a confirmed account.

2. **Plan from scores** · Home → Yes, I have → Upload my score reports → choose synthetic SAT PDF → Check what we read → correct fields → Confirm scores → Continue → test date → Continue → Goal score → Continue → Steady or Set each day myself → Build my plan → Start this plan → Home.

3. **Start without scores** · Study Plan → Not yet → I have not decided yet → Continue → No goal for now → Light → Build my plan → Start this plan → open the Starting check. The QuickStart card is a separate immediate route.

4. **Change commitments** · Study Plan → Week by week → task dots → Move to another day → Day → Move → confirm pinned state → Change plan → revise weekdays → Build my plan → Save my plan → check preserved session.

5. **Practice a weak skill** · Home → Open Analytics → select a date range → expand a topic → What to practice next → Practice → review the focused drill → Continue → choose Questions and Time limit → Start drill. A speed/accuracy dot can serve as the entry.

6. **Custom Reading & Writing set** · Question Bank → Reading & Writing → Topic → Skill → Difficulty → Preview → Add to quiz → close drawer → repeat selection → Start quiz → Practice → Continue → Stopwatch → Start quiz → choose an answer → Check Answer → Next → review grid → Finish Quiz.

7. **Timed Math** · Question Bank → Math → pick a set → Start quiz → Test → Continue → Countdown → Other → Minutes → Start quiz → Calculator or Reference → answer → Mark for Review → navigator → revisit → Next on last item → Finish Quiz. No immediate Check Answer.

8. **Recover interrupted work** · Quiz → More → Save and Exit → Quiz History → In progress → Resume → finish. Alternatively use Continue it on Home when offered.

9. **Inspect a slow answer** · Quiz History → Completed → open a session with timing → Pacing → select a long bar → Question review → Explanation → Sort and filter → Slowest first. A difficulty track alone does not navigate.

10. **Turn feedback into practice** · Completed result → Coaching report → use saved report or Write my report when available → Go to question … → inspect reasoning → Your next three sessions → Start this drill. Without AI use Practice weak skills.

11. **Retry past mistakes** · Review Mistakes → Missed → pick a topic → When → Last 7 days → select rows → Review selected → answer and finish → Analytics → Turning mistakes around. Allow new results to load before comparing.

12. **Bring in an outside question** · Log Mistakes → Reading & Writing → Domain → Question Type → Passage Text → Question → Answer Choices → mark correct → Explanation → Difficulty → Add Question → Review Mistakes → Logged by you → select → Review selected.

13. **Track several weeks** · Analytics → 90 days → Filters → Official practice → choose section → Skills on the move → Every session score → open an earlier result → return to Analytics → Download report → Last 90 days. For actual exam changes use dated same-assessment reports on Home.

14. **Schedule selected work** · Question Bank → select items → Schedule → Tomorrow → Add to calendar → Open calendar → select the assigned day → Start on that day. Use a Study Plan task for an early start demonstration.

15. **Fit practice around classes** · Calendar → Google Calendar → Connect Google Calendar → authorize → choose calendars → Hide titles and show only busy times → Week → blank slot → New event editor → Find a free time → Save to → Save → Notes. Use a synthetic local class event when Google is unavailable.

16. **Study together** · Account settings → Messages → Save username if needed → Messages → Add a friend → exact username → Send request → second account opens Requests → Accept → Study Together → select friend → Solve together → Open the room → guest Join → I am ready → host Start → each picks → host Reveal answers → Next question → See the recap.

17. **Independent room** · Study Together → Race the clock → topic, count and Time limit → Open the room → guest joins and marks ready → host starts → answer independently → Finish → wait for recap → optionally Share my score with this room.

18. **Collaborate over voice** · Accepted conversation → Call → peer answers → allow microphone → Share your screen → select synthetic tab → Minimize call → open a question → Stop sharing → end call. A room invitation alone does not start microphone access.

19. **Find help in context** · Open a supported page's play icon → Open in Tutorials → Transcript → select a time → follow the lesson action back to study. Account menu → Tutorials is the general entry.

## Parset · Video feature map

**3:35 total · 215 seconds · 10 scenes.** This is a shot plan. The spoken column identifies concepts only. Use a synthetic account with an active plan as the opening state. Show the setup path with a separate fixture, then return to the same task. Pre-stage long transitions and use cuts between account states.

| Time | Page and demonstration | Explain aloud | Visual only | Required state |
|---|---|---|---|---|
| 0:00–0:20 (20s) | **Home /today** · Start with a recommendation and visible reason. Expand Your topics and briefly point to the report band. | How a first attempt and a report lead to a next task | Greeting and progress marks | Active plan, confirmed baseline, mixed results |
| 0:20–0:44 (24s) | **Home → Study Plan /plan** · Cut to score confirmation, choose date and show Set each day myself. Cut to the generated week and Move to another day. | How a report becomes a schedule students can change | Goal, phases and pinned indicator | Separate onboarding fixture with local synthetic PDF, then a saved plan |
| 0:44–0:59 (15s) | **Study Plan → Calendar /calendar** · Follow See it in your calendar. Pick Week, show a class and a study block, type a short note. | How practice fits around existing commitments | Daily Notes formatting and calendar selector | Synthetic class and dated plan items |
| 0:59–1:22 (23s) | **Question Bank /questionBank** · Choose Reading & Writing, narrow Skill, preview an item, Add to quiz and open Start quiz. Choose Practice and Stopwatch. | How to control topic and feedback timing | Status, Schedule, Study together and Export | Preselected short set with one more item to add |
| 1:22–1:54 (32s) | **Quiz /quiz/:quizId** · Highlight evidence, cross out an option, flag, answer and Check Answer. Cut to Math Calculator and Reference. Return to the prepared review grid. | What students can try before checking a solution and how Test differs | Timer, question count and flags | Two prepared sessions, worked explanation and Math prompt |
| 1:54–2:18 (24s) | **Quiz History → /history/:quizId** · Choose a completed row. Select a long pacing bar, show the explanation, then a coaching question link if available. | How a slow or missed question becomes a concrete next step | Difficulty and skill breakdown | Seeded completed quiz with varied timing, optionally a valid saved report |
| 2:18–2:34 (16s) | **Review Mistakes /review-mistakes → Log Mistakes /mistakeLog** · Choose a topic and select misses. Show Logged by you and the external question form. | How students retry both online and outside mistakes | Image paste and classification | Active catalog misses plus one complete invented personal entry |
| 2:34–2:58 (24s) | **Analytics /analytics → Practice Drills /drills** · Compare 30 days, expand a topic, select a skill dot and show count and pace in drill setup. | How to distinguish slow from inaccurate work and practice the same skill | Trend, coverage and suggested duration | Several weeks of timed history, ten or more responses on target skill, fresh inventory |
| 2:58–3:26 (28s) | **Messages /messages → Study Together → /study-together/:roomId** · Use Study together from a friend. Cut to a ready lobby, host Start, two picks, shared mark, Board and Reveal answers. | How students discuss the same problem while keeping separate choices | Voice, Notes and Screen controls | Two synthetic connections in separate browsers, shared mode, guest ready, marks enabled |
| 3:26–3:35 (9s) | **Home /today → Account menu → My rank /myRank** · Return to the next session, then show activity and the next milestone. | How to pick up tomorrow | Tutorials menu and tier ladder | Populated practice days, active plan |

### Continuity and contingencies

- Start with the task a student can act on today. Use the report to explain its origin, then show the calendar as the destination of the weekly schedule.
- Move from available time to choosing questions. Keep the same reading skill visible through selection and practice. Make the change to the separate Math session obvious.
- Use a completed result with timing and a known miss. The pacing bar is the link to the question. Difficulty is visual context. If coaching is unavailable, use Practice weak skills. Avoid relying on a live submit or model response.
- The missed item explains the retry queue. The longer history explains why a student might prefer a new drill. Use at least five timed answers for the illustrated skill and enough unused items.
- Transition from individual study to a known friend. A guest uses I am ready before the host starts. Show two choices before Reveal answers. Without a connected second browser stay in setup and avoid implying a live exchange.
- Keep external calendars, provider permission prompts and actual screen sharing out of the critical path. A local class event illustrates the same planning problem. Use anonymized synthetic material only.
- For a shorter edit, drop the final rank shot, cut 8 seconds from onboarding, 6 from Calendar, 5 from Log Mistakes and 7 from the collaboration setup. The remaining sequence is 3:00. Preserve the answer check, pacing jump and shared reveal.

### Priority guide

A actions drive the story. B actions support it if time permits. C details can remain visible. D belongs in a dedicated tutorial and E stays out of student footage. The complete inventory assigns a duration and priority to every entry. The scene budget includes shared screen time and should not be added to those durations.

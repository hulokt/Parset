# Chapter 18 — Glossary

| Term | Meaning in this project |
|------|-------------------------|
| Parset | Public product name defined in `src/branding/brand.js` |
| SatLog | Repository / historical internal name; appears in storage keys (`satlog-auth`) and SQL helper names (`satlog_*`) |
| SPA | Single-page application (Vite + React Router) |
| Local catalog | Bundled SAT questions under `src/data/catalog` |
| Remote catalog | Postgres table `catalog_questions` |
| Catalog meta | Singleton `catalog_meta` versioning row |
| Catalog version | Integer in local bundle (`CATALOG_VERSION`) and sometimes on quiz_questions |
| SAT ID / question id | Text identifier for a question; may be aliased via `idAliases` |
| Preview | Short text for list UI; DB generated column `preview_text` or local preview index |
| MCQ | Multiple-choice question |
| SPR | Student-produced response (math free-response), graded via `sprAnswerGrading.ts` |
| Mistake log | Personal questions in `user_questions` / `/mistakeLog` |
| Question bank | `/questionBank` browsing local catalog |
| Quiz | Row in `quizzes` with child questions/responses |
| Quiz number | Per-user integer from `get_next_quiz_number` / `user_quiz_counters` |
| Snapshot | `question_snapshot` JSON frozen on a quiz question row |
| Question source | `user`, `catalog`, `snapshot`, `unknown` |
| AI analysis | Groq-produced JSON stored in `quizzes.ai_analysis_json` |
| Rank / points | Gamification via `user_stats` and `awardPoints` |
| Admin | User listed in `admins` |
| Protected route | React gate requiring login |
| RLS | Postgres row-level security |
| Edge function | Deno function under `supabase/functions` |
| chat-api | Multiplexed POST edge API for chat actions |
| Ably token | Short-lived auth for Ably realtime |
| PKCE | Auth code flow used by supabase-js client |
| satlog-auth | localStorage/session persistence key for Supabase auth |
| System Test Lab | Admin in-app live test runner |
| gh-pages | Deploy branch/tool for GitHub Pages |
| Bluebook | Flag `is_bluebook` on catalog questions (official digital SAT association) |
| Settele | External video explanation source used by catalog scripts |
| DEFINER | SECURITY DEFINER Postgres function (runs with owner privileges) |
| Signed URL | Time-limited Storage download/upload URL |
| Revision bump | Client counter that invalidates dependent caches |
| Legacy quiz id | Old string id kept for migration compatibility |
| Newton’s Cradle | Loading spinner component |
| Coming soon page | Placeholder route `/coming-soon/:slug` |

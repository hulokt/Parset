# Chapter 1 — Discovery Plan

## Purpose

This chapter records how the Parset (SatLog) repository was inspected before writing the rest of the manual. Nothing in later chapters should rely on folder-name guesses alone.

## Product identity (verified)

| Claim | Evidence |
|-------|----------|
| Public product name is **Parset** | `src/branding/brand.js`, `public/manifest.json`, `index.html` meta tags |
| Repository folder name is **SatLog** | Workspace path; auth storage key `satlog-auth` |
| App is a browser SPA, not Next.js SSR | Vite entry `index.html` → `src/app/main.jsx`; no `next.config` |
| Production site | GitHub Pages uses the hostname in `public/CNAME`. The app and Edge Functions share `webOrigin` from `supabase/functions/_shared/webOrigin.js`. |

## Repository areas that need inspection

| Area | Path | Why |
|------|------|-----|
| App bootstrap | `index.html`, `src/app/` | Startup, routing, providers |
| Pages | `src/pages/` | User-facing screens |
| Features | `src/features/` | Quiz, analytics, chat, system-test-lab |
| Data access | `src/hooks/`, `src/lib/` | Supabase clients, caches, mappers |
| Local catalog | `src/data/catalog/` | Bundled SAT question bank |
| Edge functions | `supabase/functions/` | Server-side chat, AI, Ably tokens |
| Local infra | `infra/` | Docker Supabase stack for local dev |
| Catalog tooling | `scripts/catalog/` | Build/enrich local catalog |
| Static assets | `public/` | SPA hosting helpers, branding |
| Build config | `vite.config.js`, `package.json`, Tailwind/PostCSS | Build and deploy |
| Agent skills | `.agents/skills/` | Cursor/Supabase guidance (not runtime) |
| Informal notes | `Notes.txt` | Product backlog only — not architecture truth |

## Tools available for inspection

| Tool | Use in this documentation effort |
|------|----------------------------------|
| Filesystem search / read | Source of truth for code behavior |
| Git | Commit hash, history context |
| npm scripts | Verified install/build/test/deploy commands |
| Supabase MCP (`list_tables`, `execute_sql`, `list_migrations`, `list_edge_functions`, `get_advisors`) | Live schema, RLS policy names, functions, triggers, buckets — **read-only** |
| Browser tools | Not required for the manual; SPA behavior inferred from code |

## Safe commands that may be run

These commands do not modify production data or schema:

- `git status`, `git log`, `git rev-parse HEAD`
- Directory listings
- `npm run build` (local Vite production build into `dist/`)
- `npm test` / `npm run test:watch` (Vitest — may fail if setup file missing)
- Supabase MCP read queries (`SELECT` against catalog views of `pg_policies`, `pg_proc`, `storage.buckets`, etc.)

Commands that must **not** be run for this documentation task:

- `npm run deploy` / `gh-pages`
- Any Supabase `apply_migration` or DDL
- Writes to user tables
- Commits (unless explicitly requested later)

## Apparent entry points

| Entry | File | Role |
|-------|------|------|
| Browser HTML | `index.html` | Loads `/src/app/main.jsx`, SPA path decode for GitHub Pages |
| React mount | `src/app/main.jsx` | `ReactDOM.createRoot` → `<App />` |
| App shell | `src/app/App.jsx` | Providers, route table, auth guards |
| Route constants | `src/app/routes.js` | Canonical path helpers |
| Edge: quiz AI | `supabase/functions/quiz-ai-analysis/index.ts` | Groq analysis + quiz write-back |
| Edge: analytics AI | `supabase/functions/analytics-report-analysis/index.ts` | Report narrative |
| Edge: chat | `supabase/functions/chat-api/index.ts` | Multiplexed chat actions |
| Edge: Ably | `supabase/functions/ably-token/index.ts` | Ably token requests |
| Catalog build | `scripts/catalog/build-local-catalog.mjs` | Regenerates `src/data/catalog/*` |

## Systems external to the repository

| System | Role | Configured via |
|--------|------|----------------|
| Supabase project (remote) | Auth, Postgres, Storage, Edge Functions | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (+ server secrets in hosted functions) |
| Ably | Realtime chat transport | `ABLY_API_KEY` on edge; client uses `ably-token` |
| Groq | LLM for AI analyses | `GROQ_API_KEY` on edge functions |
| GitHub Pages | Static hosting | `gh-pages` branch, `public/CNAME` |
| Google Fonts CDN | Fraunces + Inter | Preloads in `index.html` |
| Desmos (optional UI) | Graphing calculator | `VITE_DESMOS_API_KEY` |
| Google OAuth | Sign-in provider | Supabase Auth dashboard + client `signInWithOAuth` |

## Questions that must be answered

1. What does the product do for an end user?
2. How does the SPA start and authenticate?
3. Where does question content live (local bundle vs `catalog_questions`)?
4. How are quizzes persisted (`quizzes` / `quiz_questions` / `quiz_responses`)?
5. How is chat secured (client vs edge vs RLS)?
6. What is the real security boundary versus UI-only guards?
7. How is the app built and deployed?
8. What is missing from the repo (migrations history, unit tests, README)?
9. Which marketing routes are real product vs placeholder?
10. What remains uncertain after inspection?

## Progress checklist

- [x] Top-level directory inventory
- [x] `package.json` scripts and dependencies
- [x] Vite / Vitest / Tailwind config
- [x] App entry and provider tree
- [x] Route table (`routes.js` + `App.jsx`)
- [x] Auth client and `AuthContext`
- [x] Hooks and lib data-access map
- [x] Local catalog layout
- [x] Edge functions inventory
- [x] Live Supabase tables (verbose columns + FKs)
- [x] RLS policy names
- [x] Public functions / triggers
- [x] Storage buckets
- [x] Migration names from remote project
- [x] Module-level caches
- [x] Full manual chapters 02–20 written and verified
- [x] Print HTML assembled
- [x] Verification commands executed and recorded
- [x] Combined manual + PDF generated

## Discovery method notes

- **No root README** exists; product description comes from `index.html` meta and runtime code.
- **No `supabase/migrations/` folder** in the repo. Schema truth for documentation is the connected remote project via MCP, cross-checked against client/edge usage.
- **`Notes.txt`** lists future product ideas (home tab questionnaire, teacher accounts, etc.). Those are backlog items, not implemented features unless code proves otherwise.
- **Marketing `APIDocsPage`** describes fictional `/api/...` paths. Real APIs are Supabase REST, Storage, Auth, and `/functions/v1/*`.

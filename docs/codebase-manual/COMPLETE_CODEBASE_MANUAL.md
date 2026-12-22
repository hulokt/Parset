# Parset Codebase Onboarding Manual

**Product:** Parset (repository: SatLog)
**Generation date:** 2026-07-12  
**Git commit:** `1856096f07796206abffd95c440148055fe25aca`  
**Documentation scope:** Full repository + read-only Supabase inspection; documentation files only under docs/codebase-manual/  
**Verification status:** Build succeeded; no unit tests found. See Verification Report.

## Table of contents

1. 01 DISCOVERY PLAN
2. 02 REPOSITORY INVENTORY
3. 03 TECHNOLOGY STACK
4. 04 APPLICATION STARTUP
5. 05 SYSTEM ARCHITECTURE
6. 06 ROUTES AND ENTRY POINTS
7. 07 DATABASE AND STORAGE
8. 08 FEATURE CATALOG
9. 09 FEATURE WALKTHROUGHS
10. 10 AUTHENTICATION AND SECURITY
11. 11 STATE CACHING AND SYNCHRONIZATION
12. 12 EXTERNAL SERVICES
13. 13 BUILD TEST AND DEPLOYMENT
14. 14 DEBUGGING GUIDE
15. 15 DEVELOPER LESSONS
16. 16 HOW TO CHANGE THE CODEBASE
17. 17 RISK MAP
18. 18 GLOSSARY
19. 19 CODE REFERENCE
20. UNCERTAIN FINDINGS
21. 20 VERIFICATION REPORT



<div class="page-break"></div>

---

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


<div class="page-break"></div>

---

# Chapter 2 — Repository Inventory

## Useful repository tree

```
SatLog/
├── index.html                 # SPA shell + GH Pages path decode
├── package.json               # Scripts and dependencies
├── vite.config.js             # Build, chunking, terser
├── vitest.config.js           # Test runner (setup file missing)
├── tailwind.config.js
├── postcss.config.js
├── components.json            # shadcn/ui style registry config
├── jsconfig.json              # Path aliases for editor
├── Notes.txt                  # Informal product backlog (not architecture)
├── sat_math_question_bank.json
├── sat_question_bank_max_speed.json   # Source banks for catalog scripts
├── .env.local                 # Local secrets (gitignored) — do not commit
├── dist/                      # Generated Vite build output
├── public/                    # Static assets served as-is
├── src/                       # Application source
├── supabase/functions/        # Deno edge functions
├── scripts/                   # Catalog pipeline + SQL helpers
├── infra/                     # Local Docker Supabase stack
├── docs/codebase-manual/      # This documentation (temporary)
├── .agents/                   # Cursor agent skills
├── .cursor/                   # MCP config
└── .github/                   # Workflows folder present; no workflow files found
```

## Top-level directories

### `src/` — Application source (current)

**Why it exists:** All React UI, hooks, lib utilities, feature modules, and bundled catalog data.

**Contains:** Source code (JSX/TS/CSS), static catalog TS modules, assets (audio, reference sheet).

**Used by:** Vite dev server and production bundle.

**Read first:**
1. `src/app/main.jsx`
2. `src/app/App.jsx`
3. `src/app/routes.js`
4. `src/lib/supabaseClient.ts`
5. `src/contexts/AuthContext.tsx`

**Do not change casually:** `src/data/catalog/**` (generated by catalog scripts), large caches in `src/lib/*Cache*`, `QuizManager.jsx`.

**Status:** Current primary codebase (~211 files under `src/`).

Subfolders:

| Folder | Role |
|--------|------|
| `app/` | Entry, router, lazy pages, title sync |
| `pages/` | Route-level screens (36 files) |
| `features/quiz/` | `QuizManager.jsx` |
| `features/analytics/` | Dashboard hooks + PDF report |
| `features/chat/` | Chat UI + `ChatProvider` |
| `features/system-test-lab/` | Admin live feature tests |
| `components/` | Layout, quiz widgets, UI primitives |
| `hooks/` | Data hooks (questions, quizzes, catalog, review) |
| `lib/` | Supabase, caches, chat API, grading, export |
| `contexts/` | Auth, dark mode (disabled), sound, undo |
| `data/catalog/` | Local SAT catalog (versioned bundle) |
| `legal/` | Terms/privacy content modules |
| `assets/`, `styles/` | Media and design tokens |

### `public/` — Static hosting assets (current)

**Why:** Files copied into `dist/` root for GitHub Pages.

**Important files:**
- `CNAME` — custom hostname for GitHub Pages
- `404.html` — SPA fallback redirect trick for client routes
- `auth-callback-redirect.html` — OAuth helper
- `manifest.json` — PWA-ish metadata
- `_headers` — cache/security headers (host-dependent)
- `branding/`, `images/` — logos and marketing images

**Do not change casually:** `404.html` and the matching decode script in `index.html` (SPA deep links break without them).

### `supabase/` — Edge functions only (current, incomplete vs remote)

**Contains:** `functions/` (4 functions + `_shared`), `.temp/` CLI cache (local).

**Does not contain in-repo:** `migrations/`, `config.toml`.

**Read first:** `functions/chat-api/index.ts`, `functions/_shared/chat.ts`, `functions/_shared/chatApiActions.ts`.

**Do not change casually:** Chat shared auth helpers; AI prompt files affect production LLM output.

**Status:** Current for deployed function source; schema lives remotely.

### `scripts/` — Tooling (current for catalog pipeline)

| Path | Role |
|------|------|
| `catalog/build-local-catalog.mjs` | Builds `src/data/catalog/*` |
| `catalog/fetch-supabase-id-map.mjs` | ID map from remote catalog |
| `catalog/fill-settele-video-links.mjs` | Video enrichment (Playwright) |
| `catalog/import-supabase-videos.mjs` | Import videos into Supabase |
| `catalog/catalog-recovery.mjs` | Recovery utility |
| `migrate-catalog-to-v1.sql` | One-off SQL for catalog ID remapping |

**Status:** Current operational tooling. Large JSON banks at repo root feed these scripts.

### `infra/` — Local Supabase Docker stack (current for local backend)

| Path | Role |
|------|------|
| `docker-compose.yml` | Studio, Kong, Auth, REST, Realtime, Storage, DB, Functions, etc. |
| `kong/kong.yml` | API gateway routes |
| `logging/vector.yml` | Log shipping for local stack |
| `db/roles.sql`, `db/jwt.sql` | Local DB bootstrap |
| `db/init/03-drop-legacy-questions.sql` | Empty placeholder |

**Status:** Local development aid. Not the production deploy path for the SPA.

### `dist/` — Generated build output

**Status:** Generated. Safe to delete and regenerate with `npm run build`. Do not hand-edit.

### `node_modules/` — Dependencies

**Status:** Generated by `npm install`. Not source.

### `.agents/` — Cursor agent skills

Supabase and Postgres best-practice skills for AI assistants. Not imported by the app at runtime.

### `.cursor/` — Editor MCP config

Points at enabled MCP servers (including Supabase). Not runtime.

### `.github/` — CI

Folder exists; **no workflow YAML files were found** at inspection time. CI status: uncertain / unused.

### `.vscode/` — Editor settings

Present; contents may be empty or gitignored. Not application runtime.

### `docs/codebase-manual/` — This manual

Temporary documentation only.

## Root files a new developer should read first

1. `package.json` — scripts and stack
2. `index.html` — product framing + SPA redirect
3. `vite.config.js` — build behavior
4. `src/app/App.jsx` — real application structure
5. `src/lib/supabaseClient.ts` — backend connection

## Root files that are risky or special

| File | Note |
|------|------|
| `.env.local` | Secrets — never commit or paste into docs |
| `sat_*_question_bank.json` | Large source datasets for catalog build |
| `Notes.txt` | Backlog; may describe unimplemented work |
| `skills-lock.json` | Agent skill lockfile |

## Directory status summary

| Directory | Kind | Status |
|-----------|------|--------|
| `src/` | Source | Current |
| `public/` | Assets/config | Current |
| `supabase/functions/` | Server source | Current |
| `scripts/` | Tooling | Current |
| `infra/` | Local infra | Current |
| `dist/` | Generated | Regenerable |
| `docs/codebase-manual/` | Docs | Temporary |
| `.agents/`, `.cursor/` | Dev tooling | Current for AI workflow |
| `.github/workflows` | CI | Uncertain (empty) |
| Root question bank JSON | Data inputs | Current for scripts |


<div class="page-break"></div>

---

# Chapter 3 — Technology Stack

Every technology below was verified from dependency files, imports, configuration, or live service inspection. Technologies not present (for example Redux, Next.js, Prisma) are omitted intentionally.

## Programming languages

| Language | Where | Essential? |
|----------|-------|------------|
| JavaScript (ES modules) | Most of `src/`, scripts | Yes |
| TypeScript | Many `src/lib/*.ts`, hooks, edge shared modules | Yes (mixed JS/TS codebase) |
| SQL | `scripts/*.sql`, remote Postgres, `infra/db/*` | Yes for data layer |
| Deno TypeScript | `supabase/functions/**` | Yes for edge |
| HTML/CSS | `index.html`, `src/index.css`, Tailwind classes | Yes |

`jsconfig.json` provides editor path resolution; there is no strict project-wide `tsc` build step in `package.json`.

## Frontend framework and routing

| Tech | Why used | Where | Config | Heavy dependents | Essential? |
|------|----------|-------|--------|------------------|------------|
| React 18 | UI components | Entire `src/` | — | All pages | Yes |
| React DOM | Mount | `src/app/main.jsx` | — | Entry | Yes |
| Vite 5 | Dev server + bundler | `vite.config.js` | Same | Build/deploy | Yes |
| React Router DOM 7 | Client routes | `src/app/App.jsx`, `routes.js` | basename `/` | All navigation | Yes |

## Styling and UI

| Tech | Why | Where | Essential? |
|------|-----|-------|------------|
| Tailwind CSS 3 | Utility styling | `tailwind.config.js`, components | Yes |
| PostCSS + Autoprefixer | CSS pipeline | `postcss.config.js` | Yes |
| Design tokens | Brand colors/type | `src/styles/tokens.css` | Yes |
| lucide-react / Heroicons | Icons | Layout and pages | Yes (UI) |
| Framer Motion / Motion | Animation | Optional deps; chunked separately | Optional but used |
| GSAP / OGL | Homepage motion/WebGL effects | Marketing/homepage components | Used on public site |
| shadcn-style registry | `components.json` | UI primitives under `src/components/ui/` | Pattern, not a runtime service |
| MathLive | Math input | Quiz SPR answers | Feature-essential for math SPR |
| react-calendar | Calendar UI | Calendar page | Feature-essential |
| react-window | Virtualized lists | Large lists (question bank) | Performance |

## Backend / BaaS

| Tech | Why | Where | Config | Essential? |
|------|-----|-------|--------|------------|
| Supabase JS client | Auth, DB, Storage, Functions invoke | `src/lib/supabaseClient.ts` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Yes |
| Supabase Auth (GoTrue) | Email/password, Google OAuth, PKCE | AuthContext + hosted Auth | Supabase dashboard | Yes |
| Postgres | Persistent app data | Remote project; local via `infra/` | MCP/live | Yes |
| Supabase Storage | Images/attachments | `questionImageStorage.ts`, avatar helpers, chat | Buckets | Yes for media |
| Supabase Edge Functions (Deno) | Secrets + privileged chat/AI | `supabase/functions/` | Hosted secrets | Yes for chat/AI |
| PostgREST | Auto REST for tables | Via supabase-js `.from()` | RLS | Yes |

## Realtime and messaging

| Tech | Why | Where | Essential? |
|------|-----|-------|------------|
| Ably | Chat realtime channels | `src/lib/chat/chatAbly.js`, `ably-token` edge | Yes for chat UX |
| Supabase Realtime | Catalog admin sync channel | `useCatalogGlobal.ts` (`catalog_questions_changes_shared`) | Used for admin catalog |

## AI

| Tech | Why | Where | Essential? |
|------|-----|-------|------------|
| Groq API | LLM for quiz + analytics narrative | Edge functions; `groq-sdk` also in package.json | Feature-essential for AI analysis |
| Prompt modules | Prompt versioning | `prompt_v2.ts`, `prompt.ts` | Yes for AI quality |

## Data / search / export (client)

| Tech | Why | Essential? |
|------|-----|------------|
| Fuse.js (optionalDependency) | Fuzzy search utilities | Used where imported |
| Chart.js + react-chartjs-2 (optional) | Analytics charts | Analytics feature |
| pdfmake / html-to-pdfmake / jspdf / html2canvas | PDF exports | Export features |
| DOMPurify | HTML sanitization | Security for rendered HTML |
| sharp | Image processing in Node scripts / tooling | Catalog/tooling |
| IndexedDB (via custom cache) | Catalog preview persistence | `catalogPreviewPersistentCache.ts` |

## Auth-related libraries

Authentication is implemented with `@supabase/supabase-js` only (no NextAuth, Clerk, Auth0). Session key: `satlog-auth`. Flow type: PKCE.

## Testing tools

| Tech | Status |
|------|--------|
| Vitest | Configured (`vitest.config.js`); scripts `test`, `test:watch` |
| Testing Library | In `devDependencies` |
| jsdom | Vitest environment |
| Playwright | Present for catalog scraping scripts; **no** `playwright.config` for app E2E |
| Unit test files | **None found** (`*.test.*` / `*.spec.*`) |
| `src/test/setup.js` | Referenced by Vitest but **missing** at inspection |
| System Test Lab | In-app admin live tests against Supabase |

## Build and deploy

| Tech | Why | Essential? |
|------|-----|------------|
| npm / package-lock | Dependency lock | Yes |
| Vite build + terser | Production bundle; strips `console.log` | Yes |
| gh-pages | Deploy `dist/` to `gh-pages` branch | Production deploy path |
| copyfiles | Copy `CNAME` into `dist` on predeploy | Deploy |
| Docker Compose | Local Supabase stack | Optional local backend |

## Hosting and domains

| Piece | Evidence |
|-------|----------|
| GitHub Pages | `deploy` script, SPA `404.html` trick |
| Custom domain | `public/CNAME` → hostname of the `homepage` URL in `package.json` |
| No Vercel/Netlify app configs found | — |

## State management

**Not used:** Redux, Zustand, Jotai, Recoil, React Query, SWR.

**Used:**
- React Context (`Auth`, `DarkMode`, `SoundSettings`, `Undo`, `ChatProvider`)
- Module-level Maps/caches in `src/lib/`
- Component `useState` / `useEffect`

## Monitoring / analytics / feature flags

| System | Finding |
|--------|---------|
| Application analytics (Amplitude, etc.) | Not found in dependencies |
| Error monitoring (Sentry, etc.) | Not found |
| Feature flags service | Not found; behavior gated by auth/admin/route |
| `dbLogger.ts` | Local debug logging helper for Supabase queries when enabled |

## Environment variable names (no values)

**Client (Vite):**
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (also `VITE_SUPABASE_PUBLISHABLE_KEY` may appear in local env files)
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (fallback aliases)
- `VITE_DEBUG_SUPABASE_QUERIES`
- `VITE_DESMOS_API_KEY`
- `VITE_ABLY_TOKEN_ENDPOINT` (if used for override)
- `VITE_ADMIN_PASSWORD` (name seen in local env listing — treat as sensitive; verify whether still referenced)

**Edge / scripts (server):**
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `GROQ_API_KEY`, `ABLY_API_KEY`
- Script-specific: `SETTELE_*`, `DRY_RUN`, `BATCH`, etc.

There is **no** committed `.env.example`.

## Stack diagram

```mermaid
flowchart TB
  subgraph client [Browser_SPA]
    React[React_Vite]
    Tailwind[Tailwind]
    LocalCat[Local_Catalog_Bundle]
  end
  subgraph supabase [Supabase]
    Auth[Auth_PKCE]
    DB[Postgres_RLS]
    Storage[Storage]
    Edge[Edge_Functions]
  end
  Ably[Ably]
  Groq[Groq]
  Pages[GitHub_Pages]

  Pages --> React
  React --> Auth
  React --> DB
  React --> Storage
  React --> Edge
  React --> LocalCat
  Edge --> DB
  Edge --> Groq
  Edge --> Ably
  React --> Ably
```


<div class="page-break"></div>

---

# Chapter 4 — Application Startup

## Commands that start the app

| Command | What it runs | Result |
|---------|--------------|--------|
| `npm install` | Installs dependencies from `package-lock.json` | `node_modules/` |
| `npm run dev` | `vite` | Dev server serving `index.html` with HMR |
| `npm run build` | `vite build` | Production assets in `dist/` |
| `npm run preview` | `vite preview` | Serves built `dist/` locally |
| `npm run deploy` | `predeploy` then `gh-pages -d dist -b gh-pages` | Publishes to GitHub Pages |

Local optional backend: Docker stack via `infra/docker-compose.yml` (not started by `npm run dev`).

## Startup sequence

```mermaid
sequenceDiagram
  participant Browser
  participant IndexHTML as index.html
  participant Main as main.jsx
  participant App as App.jsx
  participant Auth as AuthProvider
  participant Supa as SupabaseAuth
  participant Router as ReactRouter

  Browser->>IndexHTML: Load the production site or localhost
  IndexHTML->>IndexHTML: Decode GH Pages ?/path if present
  IndexHTML->>Main: Module /src/app/main.jsx
  Main->>Main: Import CSS tokens
  Main->>App: createRoot render App
  App->>Router: BrowserRouter basename=/
  App->>Auth: AuthProvider mount
  Auth->>Supa: onAuthStateChange + getSession
  Supa-->>Auth: session or null
  Auth->>Auth: loadCurrentProfile if user
  App->>Router: Match Routes
  Router-->>Browser: First screen Homepage or redirect
```

## Step-by-step

### 1. HTML shell — `index.html`

- Uses Parset metadata from `src/branding/brand.js` and links to the web app manifest.
- Inline script rewrites GitHub Pages SPA URLs from `?/path` back to `/path` (pairs with `public/404.html`).
- Loads the Vite module: `/src/app/main.jsx`.

### 2. Module entry — `src/app/main.jsx`

Symbol: default mount via `ReactDOM.createRoot(document.getElementById('root'))`.

Imports global CSS:
- `src/index.css`
- `src/styles/tokens.css`
- `src/styles/mobile-fixes.css`

Renders only `<App />` (no `StrictMode`, no providers here).

### 3. Configuration loaded by Vite

- `vite.config.js`: React plugin, `base: '/'`, manual chunks, terser drops `console.log` in production.
- Env: Vite injects `import.meta.env.VITE_*` from `.env.local` (local) or CI secrets (deploy).

### 4. Supabase client initialization — `src/lib/supabaseClient.ts`

On first import (pulled in by Auth and data hooks):

- Reads URL + anon key (`VITE_SUPABASE_*` preferred, `NEXT_PUBLIC_*` fallback).
- Throws if missing.
- `createClient` with PKCE, `persistSession: true`, `storageKey: 'satlog-auth'`, `detectSessionInUrl: true`, `autoRefreshToken: true`.
- Custom fetch timeout and header behavior for `/functions/v1/`.

### 5. Provider tree — `src/app/App.jsx` function `App`

Order:

1. `Router` (`react-router-dom` `BrowserRouter`, basename `/`)
2. `PageTitleSync` — document titles from `src/lib/pageTitles.js`
3. `AuthProvider` — session + profile
4. `DarkModeProvider` — API present; dark mode currently forced off
5. `SoundSettingsProvider` — `localStorage` sound preference
6. `UndoProvider` — undo toast stack
7. `Suspense` → `AppContent` (route table)

`ChatProvider` mounts later, only inside `ProtectedRoute`.

### 6. Session restoration — `AuthProvider` in `src/contexts/AuthContext.tsx`

1. Subscribe to `supabase.auth.onAuthStateChange`.
2. `initializeAuth`: short delay → `getSession()` → set `user`/`session`.
3. If user: `loadCurrentProfile` + `syncProviderProfile`.
4. Optional pending display name from `localStorage` key `satlog:pendingDisplayName`.
5. Set `loading` false.

Until `loading` is false, protected routes show `NewtonsCradle`.

### 7. Routes registered — `AppContent` in `App.jsx`

Uses constants from `src/app/routes.js`. Highlights:

- `/` → redirect `/home`
- Public: home, login, signup, auth callback, reset password, marketing/legal
- Protected (require user + wrap `ChatProvider`): mistake log, question bank, review, drills, quiz, history, analytics, calendar, profile, account
- Admin protected (`useIsAdmin`): `/adminQuestionLog`, `/system-test-lab`
- Catch-all `*` → home or question bank depending on auth

Heavy pages use lazy wrappers from `src/app/LazyPages.jsx` (`QuestionLogger`, `QuizPage`, `AnalyticsPage`, `CalendarPage`).

### 8. Initial network requests

Typical first paint when visiting `/home` logged out:

1. Static assets + JS chunks
2. Possibly no Supabase data calls beyond auth `getSession`
3. Homepage may load marketing images from `/images/...`

When logged in on a protected route:

1. Auth session restore
2. `profiles` select via `loadCurrentProfile`
3. Feature-specific loads (quizzes list, catalog previews, chat bootstrap via edge, etc.)

### 9. Initial client state

| Store | Created when | Contents |
|-------|--------------|----------|
| Auth context | AuthProvider mount | user, session, profile, loading |
| Sound settings | SoundSettingsProvider | boolean from localStorage |
| Undo stack | UndoProvider | empty |
| Module caches | First data hook use | quiz list/detail, questions, etc. |
| Chat state | Entering ProtectedRoute | ChatProvider bootstraps via `chat-api` |

### 10. Final first screen

| Condition | First meaningful UI |
|-----------|---------------------|
| Visit `/` or `/home`, logged out | `Homepage.jsx` |
| Visit protected path, logged out | Redirect to `/login` |
| Visit `/login` while logged in | `RedirectIfAuthed` → `/questionBank` |
| OAuth return `/auth/callback` | `AuthCallback` then navigate to `/questionBank` |

## Environment variables required at startup

Must be present for the client to boot past Supabase import:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (or aliases documented in chapter 3)

Without them, `supabaseClient.ts` throws and the app fails to initialize data layer modules.

## Related files

| File | Role |
|------|------|
| `public/404.html` | GH Pages deep-link bounce |
| `src/app/PageTitleSync.jsx` | Title updates on navigation |
| `src/components/ui/NewtonsCradle.jsx` | Loading indicator |
| `src/pages/Homepage.jsx` | Public landing |


<div class="page-break"></div>

---

# Chapter 5 — System Architecture

## High-level architecture

Parset is a **static SPA** talking to a **managed Supabase backend**, plus two specialized external APIs (Ably, Groq) reached primarily through Edge Functions.

```mermaid
flowchart LR
  User[Student_Browser]
  Pages[GitHub_Pages_CDN]
  SPA[React_SPA]
  Auth[Supabase_Auth]
  REST[PostgREST_Postgres]
  Stor[Supabase_Storage]
  Edge[Edge_Functions]
  Ably[Ably]
  Groq[Groq]

  User --> Pages --> SPA
  SPA --> Auth
  SPA --> REST
  SPA --> Stor
  SPA --> Edge
  SPA --> Ably
  Edge --> REST
  Edge --> Stor
  Edge --> Ably
  Edge --> Groq
```

### Major boundaries

| Boundary | Responsibility |
|----------|----------------|
| Browser SPA | UI, client validation, caching, local catalog reads |
| Supabase Auth | Identity, JWT sessions, OAuth |
| Postgres + RLS | Durable user/catalog/chat data; row security |
| Storage | Question images, avatars, chat attachments |
| Edge Functions | Privileged chat writes, Ably tokens, Groq calls, quiz AI write-back |
| Local catalog bundle | ~2985 SAT questions shipped in JS modules |
| GitHub Pages | Hosts only static files |

## Runtime architecture

While the app runs:

1. **Auth JWT** travels with supabase-js requests (PostgREST, Storage, Functions with `verify_jwt`).
2. **Most CRUD** for quizzes, mistakes, calendar, profile, stats uses direct `.from(table)` from the browser under RLS.
3. **Chat mutations** go through `chat-api` (service role / privileged server logic), not casual client inserts for messages.
4. **Ably** delivers realtime chat events after the client obtains a token from `ably-token`.
5. **AI analysis** posts JSON to edge functions; functions call Groq and may update `quizzes.ai_analysis_json`.
6. **Catalog practice** resolves question bodies from `src/data/catalog` via `localCatalog.ts`; remote `catalog_questions` is mainly for admin/sync/meta.

```mermaid
flowchart TB
  subgraph browser [Browser]
    UI[Pages_and_Features]
    Hooks[Hooks_and_Caches]
    Local[localCatalog]
    ChatUI[ChatProvider]
  end
  subgraph edge [Edge]
    ChatAPI[chat-api]
    AblyTok[ably-token]
    QuizAI[quiz-ai-analysis]
    AnAI[analytics-report-analysis]
  end
  DB[(Postgres)]
  UI --> Hooks
  Hooks --> DB
  UI --> Local
  ChatUI --> ChatAPI
  ChatUI --> AblyTok
  ChatUI --> Ably
  QuizAI --> Groq
  AnAI --> Groq
  QuizAI --> DB
  ChatAPI --> DB
```

## Code architecture

Responsibility split:

| Layer | Location | Examples |
|-------|----------|----------|
| Routes / shell | `src/app/` | `App.jsx`, `routes.js`, `LazyPages.jsx` |
| Screens | `src/pages/` | `QuestionSelector.jsx`, `QuizHistory.jsx` |
| Feature modules | `src/features/` | `QuizManager`, analytics report, chat UI, system-test-lab |
| Shared components | `src/components/` | Sidebar, calculators, modals |
| Data hooks | `src/hooks/` | `useRelationalData`, `useUserQuestions`, `useCatalogGlobal` |
| Facades / caches | `src/lib/` | supabase client, quiz caches, chat API wrappers |
| Context | `src/contexts/` | Auth, sound, undo |
| Edge | `supabase/functions/` | Deno handlers |
| Tooling | `scripts/catalog/` | Offline catalog build |

Important pattern: **pages compose hooks**; hooks call **supabase** or **lib helpers**; chat UI calls **`chatApi` wrappers** that invoke edge functions.

## Data architecture

### Origins of question content

| Source | Storage | Used for |
|--------|---------|----------|
| Local catalog | `src/data/catalog/questions/*.ts` + `previewIndex.ts` | Question bank practice, quiz composition for catalog items |
| User questions | `user_questions` table | Personal mistake log / custom questions |
| Snapshots | `quiz_questions.question_snapshot` JSONB | Freeze question text at quiz time |
| Remote catalog | `catalog_questions` | Admin editing, meta version, legacy/admin sync |

### User progress data

| Concept | Tables |
|---------|--------|
| Quizzes | `quizzes`, `quiz_questions`, `quiz_responses`, `user_quiz_counters` |
| Mistakes log | `user_questions` |
| Calendar | `calendar_events` (optional `linked_quiz_id`) |
| Rank | `user_stats` updated by `awardPoints` |
| Profile | `profiles` |
| Chat | `chat_*` tables |
| Newsletter | `newsletter_subscribers` |

### Data movement example (complete a quiz)

1. UI in `QuizManager` / quiz page updates runtime state.
2. Persist path in `useRelationalData` / `useAllQuizzes` writes `quizzes` + child rows.
3. Caches updated via `quizCacheSync` / list+detail caches.
4. `awardPoints` may upsert `user_stats`.
5. History page can request AI analysis → edge → Groq → `quizzes.ai_analysis_json`.

## Security architecture

```mermaid
flowchart TB
  UIGate[ProtectedRoute_UI]
  AdminGate[ProtectedAdminRoute_plus_admins_table]
  JWT[Supabase_JWT]
  RLS[Postgres_RLS]
  EdgeAuth[authenticateRequest_on_edge]
  Service[Service_role_in_edge_only]

  UIGate --> JWT
  AdminGate --> JWT
  JWT --> RLS
  JWT --> EdgeAuth
  EdgeAuth --> Service
  Service --> RLS_bypass[Privileged_DB_ops]
```

| Check | Kind | Enforced where |
|-------|------|----------------|
| Must be logged in to see app pages | UI | `ProtectedRoute` |
| Must be admin for admin pages | UI + DB read | `useIsAdmin` → `admins` |
| Users only see own quizzes/questions | Security | RLS policies `*_own` |
| Catalog writes admin only | Security | RLS on `catalog_questions` |
| Chat writes | Security | Edge `authenticateRequest` + server actions |
| AI endpoints | Security | Edge `verify_jwt: true` |

**Critical teaching point:** React route guards are **not** sufficient security. Anyone can call PostgREST with a stolen/anonymous key subject to RLS. Real protection is RLS + edge auth + never shipping the service role to the browser.

## Local vs production topology

| Concern | Production | Local optional |
|---------|------------|----------------|
| SPA host | GitHub Pages | `vite` / `vite preview` |
| Supabase | Hosted project | `infra/docker-compose.yml` |
| Edge functions | Deployed to Supabase | Local functions service in compose |
| Domain | Hostname in `public/CNAME` | localhost |

## What this architecture is not

- Not a Next.js / SSR app
- Not a separate Express/Nest API (marketing API docs are fictional)
- Not Redux-centric
- Not offline-first for quizzes (local catalog is bundled; user data needs network)


<div class="page-break"></div>

---

# Chapter 6 — Routes and Entry Points

This chapter lists every meaningful way to enter the system: browser routes, edge functions, npm scripts, and admin lab runners.

## A. Browser routes

Defined in `src/app/routes.js`, rendered in `src/app/App.jsx`.

### Auth and shell

| Path | Auth | Handler / page | Notes |
|------|------|----------------|-------|
| `/` | Public | `<Navigate to=/home>` | |
| `/home` | Public | `Homepage.jsx` | Marketing landing |
| `/login` | Public; redirect if authed | `LoginPage.jsx` via `RedirectIfAuthed` | |
| `/signup` | Public; redirect if authed | `SignupPage.jsx` | |
| `/auth/callback` | Public | `AuthCallback` in `App.jsx` | PKCE/OAuth exchange |
| `/reset-password` | Public | `ResetPasswordPage.jsx` | Email recovery |
| `/404` | Public | Inline `NotFoundPage` in `App.jsx` | |

### Core product (protected)

All use `ProtectedRoute` → requires `user`; wraps `ChatProvider`.

| Path | Page | Main dependencies |
|------|------|-------------------|
| `/mistakeLog` | `QuestionLogger.jsx` (lazy) | `useUserQuestions`, images storage |
| `/questionBank` | `QuestionSelector.jsx` | local catalog, answer summary caches |
| `/review-mistakes` | `ReviewMistakesPage.jsx` | `useReviewMistakes` |
| `/drills` | `DrillsPage.jsx` | drill utils + quiz creation |
| `/quiz`, `/quiz/:quizId` | `QuizPage.jsx` (lazy) → `QuizManager` | relational quiz hooks |
| `/history/:quizId?` | `QuizHistory.jsx` | quiz list/detail, AI analysis fetch |
| `/analytics` | `AnalyticsPage.jsx` (lazy) | analytics feature + edge AI |
| `/calendar` | `CalendarPage.jsx` (lazy) | `useRelationalCalendarEvents` |
| `/myRank` | `Profile.jsx` | `userStatsLoader`, points |
| `/account` | redirect → `/account/preferences` | |
| `/account/:section` | `AccountPage.jsx` | preferences / messages / security |

**Input/output pattern:** React props + hooks; persistence via Supabase under RLS. Errors typically toast/inline UI; auth failure redirects to `/login`.

### Admin (protected admin)

| Path | Guard | Page |
|------|-------|------|
| `/adminQuestionLog` | `ProtectedAdminRoute` | `AdminPage.jsx` |
| `/system-test-lab` | `ProtectedAdminRoute` | `SystemTestLab.jsx` |

Admin check: `useIsAdmin()` reads `admins` for `user_id`.

### Marketing / legal (public)

| Path | Page file | Status note |
|------|-----------|-------------|
| `/about` | `AboutPage.jsx` | Active marketing |
| `/careers` | `CareersPage.jsx` | Marketing |
| `/contact` | `ContactPage.jsx` | Marketing |
| `/privacy-policy` | `PrivacyPolicyPage.jsx` | Legal |
| `/terms` | `TermsPage.jsx` | Legal |
| `/help` | `HelpCenterPage.jsx` | Marketing/help |
| `/blog` | `BlogPage.jsx` | Marketing |
| `/cookies` | `CookiePolicyPage.jsx` | Legal |
| `/press` | `PressPage.jsx` | Marketing |
| `/dashboard` | `DashboardPage.jsx` | Marketing shell (not app dashboard) |
| `/study-plans` | `StudyPlansPage.jsx` | Marketing |
| `/practice-tests` | `PracticeTestsPage.jsx` | Marketing |
| `/mobile` | `MobileAppPage.jsx` | Marketing |
| `/gdpr` | `GDPRPage.jsx` | Legal |
| `/community` | `CommunityPage.jsx` | Marketing |
| `/tutorials` | `TutorialsPage.jsx` | Marketing |
| `/api-docs` | `APIDocsPage.jsx` | **Documents fictional `/api` paths** — not real backend |
| `/status` | `StatusPage.jsx` | Marketing |
| `/features` | `FeaturesPage.jsx` | Marketing |
| `/pricing` | `PricingPage.jsx` | Marketing |
| `/coming-soon/:slug` | Inline `ComingSoonPage` | Placeholder |
| `*` | Navigate home or selector | Catch-all |

## B. Edge function HTTP entry points

Base URL pattern: `{SUPABASE_URL}/functions/v1/{slug}`  
All listed functions have `verify_jwt: true` in the remote project.

### `chat-api` — `supabase/functions/chat-api/index.ts`

| Item | Detail |
|------|--------|
| Method | POST |
| Auth | `authenticateRequest` (Bearer user JWT) |
| Body | `{ action: string, payload: object }` |
| Dispatcher | `dispatchChatAction` in `_shared/chatApiActions.ts` |
| Client | `src/lib/chat/chatApi.js` → `chatApi(action, payload)` |

Actions (client wrappers):

`fetchBootstrap`, `fetchInbox`, `fetchRequests`, `fetchConversation`, `fetchMessagesDelta`, `markMessageDelivered`, `createAttachmentUpload`, `getAttachmentSignedUrl`, `searchUsers`, `fetchContactsForGroupInvite`, `sendDirectRequest`, `respondDirectRequest`, `createGroup`, `inviteToGroup`, `respondGroupInvite`, `sendMessage`, `editMessage`, `deleteMessage`, `markRead`, `deleteDirectChat`, `leaveGroup`, `blockUser`, `updateGroup`, `removeMember`, `promoteMember`, `demoteMember`, `archiveGroup`, `fetchSettings`, `updateSettings`, `unblockUser`, plus group avatar upload action on edge.

Errors: 400/403/404/500 JSON `{ error }` — mapped in `chat-api/index.ts`.

### `ably-token` — `supabase/functions/ably-token/index.ts`

| Item | Detail |
|------|--------|
| Purpose | Issue Ably token request for authenticated user |
| Client | `fetchAblyToken` in `chatApi.js` → `chatAbly.js` |
| Secret | `ABLY_API_KEY` on server |

### `quiz-ai-analysis` — `supabase/functions/quiz-ai-analysis/index.ts`

| Item | Detail |
|------|--------|
| Purpose | Analyze a completed quiz via Groq; store JSON on quiz |
| Client | `QuizHistory.jsx` raw `fetch` + `quizAiAnalysisClient.ts` payload builder |
| Prompt | `prompt_v2.ts` |
| DB | Reads quiz/questions/responses; writes `quizzes.ai_analysis_json` |

### `analytics-report-analysis` — `supabase/functions/analytics-report-analysis/index.ts`

| Item | Detail |
|------|--------|
| Purpose | Narrative for analytics PDF/report |
| Client | `analyticsReportAnalysisApi.js` ← `AnalyticsPage.jsx` |
| Prompt | `prompt.ts` |
| DB tables | None required on function (payload-driven) |

## C. Supabase client data entry (not custom HTTP routes)

These are PostgREST operations, not Express routes:

- `supabase.from('<table>')...`
- `supabase.rpc('search_question_previews' | 'get_next_quiz_number')`
- `supabase.storage.from('<bucket>')...`
- `supabase.auth.*`

## D. npm script entry points

| Script | Entry file / command | Auth / secrets |
|--------|----------------------|----------------|
| `dev` | Vite | Client env |
| `build` | Vite | — |
| `preview` | Vite preview | — |
| `catalog:build` | `scripts/catalog/build-local-catalog.mjs` | Local JSON banks |
| `catalog:fetch-id-map` | `fetch-supabase-id-map.mjs` | Service/anon via `.env.local` |
| `settele:fill-videos` | `fill-settele-video-links.mjs` | Env + Playwright |
| `predeploy` / `deploy` | build + gh-pages | GitHub credentials |
| `test` / `test:watch` | Vitest | — |

Additional scripts not wired in package.json: `catalog-recovery.mjs`, `import-supabase-videos.mjs`.

## E. System Test Lab entry

| Trigger | File | Auth |
|---------|------|------|
| Navigate `/system-test-lab` | `SystemTestLab.jsx` | Admin |
| Run tests | `src/features/system-test-lab/testRunner.js` + `featureTests/*` | Live user JWT against Supabase |

Categories include auth, catalog, admin, newsletter, security tests.

## F. Static HTML helpers

| Path | Role |
|------|------|
| `public/404.html` | GH Pages SPA fallback |
| `public/auth-callback-redirect.html` | OAuth redirect helper page |

## Error handling patterns by entry type

| Entry | Typical error UX |
|-------|------------------|
| Protected route | Redirect `/login` or cradle spinner |
| Admin route | “Not authorized” panel |
| Auth callback | Inline error + link home |
| Edge chat | Thrown messages → HTTP status → client toast/state |
| RLS denial | Empty data or Postgrest error in hooks |
| Vitest | Setup failure if `src/test/setup.js` missing |


<div class="page-break"></div>

---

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


<div class="page-break"></div>

---

# Chapter 8 — Feature Catalog

Features were discovered from routes, pages, hooks, edge functions, and database usage — not from a marketing checklist. Status labels:

- **Active** — wired in router and used against real backend/local catalog
- **Marketing** — public content page; may not drive product data
- **Admin** — requires `admins` row
- **Experimental / lab** — System Test Lab
- **Uncertain / placeholder** — route exists but value is limited or fictional
- **Legacy hooks** — symbols kept for compatibility

---

## 1. Authentication and session

| Field | Detail |
|-------|--------|
| Purpose | Sign up, sign in, Google OAuth, password reset, session restore |
| Entry | `/login`, `/signup`, `/auth/callback`, `/reset-password` |
| Main files | `AuthContext.tsx`, `LoginPage.jsx`, `SignupPage.jsx`, `ResetPasswordPage.jsx`, `AuthCallback` in `App.jsx`, `supabaseClient.ts` |
| Data | `auth.users` (hosted), `profiles` |
| APIs | `supabase.auth.*` |
| Auth req | Public entry; creates session |
| Status | **Active** |

## 2. Homepage and marketing site

| Field | Detail |
|-------|--------|
| Purpose | Public landing and footer legal/marketing pages |
| Entry | `/home` and marketing routes in chapter 6 |
| Main files | `Homepage.jsx`, various `*Page.jsx`, `Footer.jsx` |
| Data | Newsletter insert only from footer |
| Status | **Active** marketing; product depth varies by page |

## 3. Mistake / question logger

| Field | Detail |
|-------|--------|
| Purpose | Create/edit/delete personal SAT questions (mistakes log) |
| Entry | `/mistakeLog` |
| Main files | `QuestionLogger.jsx`, `useUserQuestions.ts`, `questionImageStorage.ts` |
| Data | `user_questions`, `question-images` |
| Auth | Protected |
| Status | **Active** |

## 4. Question bank (local catalog)

| Field | Detail |
|-------|--------|
| Purpose | Browse/filter/search bundled SAT catalog; start practice |
| Entry | `/questionBank` |
| Main files | `QuestionSelector.jsx`, `localCatalog.ts`, `src/data/catalog/*`, `questionBankSummaryCache.ts`, `useQuestionBankDeepSearch.ts` |
| Data | Local TS modules; answer stats from `quiz_responses`; remote `catalog_questions` secondary |
| Auth | Protected |
| Status | **Active** |

## 5. Quizzes and drills

| Field | Detail |
|-------|--------|
| Purpose | Create/take/save quizzes; drill modes |
| Entry | `/quiz`, `/quiz/:quizId`, `/drills` |
| Main files | `QuizPage.jsx`, `QuizManager.jsx`, `DrillsPage.jsx`, `useRelationalData.ts`, `useUserData.ts`, `quizNumbering.js`, `sprAnswerGrading.ts` |
| Data | `quizzes`, `quiz_questions`, `quiz_responses`, `user_quiz_counters` |
| Externals | Desmos optional for graphing |
| Auth | Protected |
| Status | **Active** |

## 6. Quiz history and AI analysis

| Field | Detail |
|-------|--------|
| Purpose | Review past quizzes; request Groq AI analysis |
| Entry | `/history`, `/history/:quizId` |
| Main files | `QuizHistory.jsx`, `quizAiAnalysisClient.ts`, edge `quiz-ai-analysis` |
| Data | Quiz tables + `ai_analysis_json` |
| Externals | Groq via edge |
| Status | **Active** |

## 7. Review mistakes

| Field | Detail |
|-------|--------|
| Purpose | Focus practice on missed catalog/user questions |
| Entry | `/review-mistakes` |
| Main files | `ReviewMistakesPage.jsx`, `useReviewMistakes.ts`, `reviewMistakesCache.ts` |
| Data | `quiz_responses`, `user_questions`, local catalog |
| Status | **Active** |

## 8. Analytics dashboard and PDF report

| Field | Detail |
|-------|--------|
| Purpose | Charts + exportable report with optional AI narrative |
| Entry | `/analytics` |
| Main files | `AnalyticsPage.jsx`, `src/features/analytics/**`, `analyticsReportAnalysisApi.js`, edge `analytics-report-analysis` |
| Data | Derived from quizzes/responses/user questions |
| Externals | Chart.js, pdf libs, Groq |
| Status | **Active** |

## 9. Calendar

| Field | Detail |
|-------|--------|
| Purpose | Schedule study/quiz/reminder events |
| Entry | `/calendar` |
| Main files | `CalendarPage.jsx`, `useRelationalCalendarEvents` |
| Data | `calendar_events` |
| Status | **Active** |

## 10. Rank / profile points

| Field | Detail |
|-------|--------|
| Purpose | Show points, streak, activity rank stats |
| Entry | `/myRank` |
| Main files | `Profile.jsx`, `userPoints.js`, `userStatsLoader.ts` |
| Data | `user_stats` |
| Status | **Active** (backlog in `Notes.txt` mentions fixes — treat UI completeness as possibly evolving) |

## 11. Account settings

| Field | Detail |
|-------|--------|
| Purpose | Preferences, chat privacy settings, security (password), avatar |
| Entry | `/account/:section` (`preferences`, `messages`, `security`) |
| Main files | `AccountPage.jsx`, `profileAvatarStorage.js`, chat settings via `chatApi` |
| Data | `profiles`, `chat_user_settings`, auth user |
| Status | **Active** |

## 12. Realtime chat

| Field | Detail |
|-------|--------|
| Purpose | DMs, groups, requests, attachments, presence-ish UX |
| Entry | Floating chat inside protected routes (`ChatProvider`) |
| Main files | `src/features/chat/**`, `src/lib/chat/**`, edge `chat-api`, `ably-token` |
| Data | All `chat_*` tables; storage `chat-attachments`, `group-avatars` |
| Externals | Ably |
| Status | **Active** |

## 13. Admin catalog tools

| Field | Detail |
|-------|--------|
| Purpose | Admin manage remote `catalog_questions` |
| Entry | `/adminQuestionLog` |
| Main files | `AdminPage.jsx`, `useCatalogGlobal.ts` |
| Data | `catalog_questions`, `catalog_meta`, images |
| Auth | Admin |
| Status | **Admin / Active** |

## 14. System Test Lab

| Field | Detail |
|-------|--------|
| Purpose | Run live feature/security tests as admin |
| Entry | `/system-test-lab` |
| Main files | `SystemTestLab.jsx`, `src/features/system-test-lab/**` |
| Data | Creates/cleans test rows via helpers |
| Status | **Admin / Experimental lab** |

## 15. Newsletter subscribe

| Field | Detail |
|-------|--------|
| Purpose | Capture email from footer |
| Entry | Footer on public pages |
| Main files | `Footer.jsx` |
| Data | `newsletter_subscribers` |
| Auth | Anon insert allowed |
| Status | **Active** (minimal) |

## 16. Points awarding subsystem

| Field | Detail |
|-------|--------|
| Purpose | Award points for actions (add question, complete quiz, etc.) |
| Entry | Called from feature flows via `awardPoints` |
| Main files | `userPoints.js` (`POINTS_CONFIG`) |
| Data | `user_stats` |
| Status | **Active**; `handleQuizEdit` / `handleHighScore` marked legacy no-ops |

## 17. Local catalog build pipeline

| Field | Detail |
|-------|--------|
| Purpose | Regenerate bundled catalog from JSON banks / maps |
| Entry | `npm run catalog:build` etc. |
| Main files | `scripts/catalog/*`, `src/data/catalog/*` |
| Status | **Active tooling** (developer, not end-user) |

## 18. Undo toast system

| Field | Detail |
|-------|--------|
| Purpose | Short-lived undo confirmations for destructive UI actions |
| Entry | Any feature using `useUndo` |
| Main files | `UndoContext.jsx` |
| Status | **Active** utility |

## 19. Sound settings

| Field | Detail |
|-------|--------|
| Purpose | Enable/disable UI sounds |
| Main files | `SoundSettingsContext.jsx`, assets under `src/assets` |
| Status | **Active** utility |

## 20. Dark mode context

| Field | Detail |
|-------|--------|
| Purpose | Historical dark mode API |
| Main files | `DarkModeContext.jsx` — currently forced off / no-op toggle |
| Status | **Legacy / disabled behavior** |

## 21. Fictional public API docs

| Field | Detail |
|-------|--------|
| Purpose | Marketing page describing `/api/...` |
| Entry | `/api-docs` |
| Main files | `APIDocsPage.jsx` |
| Status | **Placeholder / not real backend** |

## Feature count summary

| Category | Count |
|----------|-------|
| Core product features (1–12, 15–16) | 14 |
| Admin / lab | 2 |
| Tooling | 1 |
| Utilities | 2 |
| Disabled/legacy/placeholder | 2+ marketing pages |

Exact marketing page count: 20 public marketing/legal routes listed in chapter 6.


<div class="page-break"></div>

---

# Chapter 9 — Feature Walkthroughs

Each walkthrough traces a realistic action from UI to persistence (and back). Symbols and paths are from the current codebase.

---

## Walkthrough A — Email/password sign-in

1. **Begin:** User opens `/login` → `LoginPage.jsx`.
2. **UI:** Submits email/password form.
3. **Handler:** Calls `signIn` from `useAuth()` → `AuthProvider.signIn` in `AuthContext.tsx`.
4. **Modules:** `supabase.auth.signInWithPassword`.
5. **State:** `onAuthStateChange` sets `session`/`user`; `loading` false.
6. **Validation:** Supabase Auth validates credentials server-side.
7. **Network:** Auth API on Supabase project.
8. **Profile:** `loadCurrentProfile` reads `profiles`; `syncProviderProfile` may upsert.
9. **Authorization:** JWT stored under local storage key `satlog-auth`.
10. **Response:** `{ user, error }` to page.
11. **Caches:** Profile cache populated; prior user caches cleared on user switch.
12. **UI result:** Navigate toward app (selector) when successful.
13. **Failure:** Invalid credentials → error message on login form; no session.

**Google OAuth variant:** `signInWithGoogle` → `signInWithOAuth` → redirect → `/auth/callback` → `exchangeCodeForSession` / `getSession` → `syncProviderProfile` → `/questionBank`.

---

## Walkthrough B — Log a mistake question

1. **Begin:** `/mistakeLog` inside `ProtectedRoute`.
2. **UI:** `QuestionLogger.jsx` editor (lazy-loaded).
3. **Handler:** Save invokes `addQuestion` / `updateQuestion` from `useUserQuestions`.
4. **Modules:** Hook builds row; optional `uploadQuestionImage` → Storage `question-images`.
5. **State:** Local list state updates; `bumpUserQuestionsRevision`.
6. **Validation:** Client field checks; DB constraints on insert.
7. **Network:** `supabase.from('user_questions').insert/update`; storage upload if images.
8. **API:** PostgREST + Storage.
9. **DB:** New/updated `user_questions` row with `user_id = auth.uid()`.
10. **Authz:** RLS `user_q_insert` / `user_q_update`.
11. **Response:** Row data or error to hook.
12. **Caches:** Question detail/search caches invalidated/updated; review mistake caches cleared via revision bump.
13. **UI:** Question appears in logger list.
14. **Failure:** RLS/network → error UI; orphaned uploads possible if insert fails after upload (developer must be careful — see risk map).
15. **Side effect:** Callers may `awardPoints(userId, ...)` for questions added.

---

## Walkthrough C — Browse question bank and start a quiz

1. **Begin:** `/questionBank` → `QuestionSelector.jsx`.
2. **UI:** Filters/search over catalog previews.
3. **Data load:** `localCatalog` / `catalogPreviewIndex` (bundled); deep search hook may use Fuse/local search; user wrong-log search can hit RPC `search_question_previews`.
4. **Answer summary:** `questionBankSummaryCache` / relational answer helpers read `quiz_responses` for attempt status.
5. **User selects questions → create quiz:** Flows into quiz creation via `QuizManager` / drills / selector actions.
6. **Numbering:** `fetchNextQuizNumber` → RPC `get_next_quiz_number`.
7. **Persist planned/in-progress quiz:** `useRelationalAllQuizzes` save path inserts `quizzes`, replaces `quiz_questions`, writes responses as answered.
8. **Canonical IDs:** `canonicalCatalogIdForWrite` / `idAliases` map legacy IDs to catalog v1 IDs.
9. **Authz:** Own-row RLS on quiz tables.
10. **Navigate:** `/quiz/:quizId`.
11. **Failure:** Missing env → client throw; RPC failure → cannot allocate number; RLS → empty save.

---

## Walkthrough D — Answer and complete a quiz

1. **Begin:** `/quiz/:quizId` → `QuizPage.jsx` → `QuizManager.jsx`.
2. **UI:** MCQ choices or SPR (MathLive) input; optional Desmos.
3. **Grading:** `sprAnswerGrading.ts` / MCQ mapping in `src/lib/quiz/mcqAnswerMapping.ts`.
4. **Autosave:** Manager persists runtime state through relational save helpers (`useAllQuizzes` from `useUserData` wrapping relational hooks).
5. **Sanitize:** `sanitizeQuestionForStorage` strips base64/signed URLs; keeps storage paths.
6. **DB writes:** Update `quizzes` status/scores; upsert child `quiz_questions` / `quiz_responses`.
7. **Caches:** `quizListCache`, `quizDetailCache`, `quizCacheSync.upsertQuizSummaryIntoCaches`; bump quiz response revision → clears dependent summary/review caches.
8. **Points:** On completion, `awardPoints` may increment `user_stats`.
9. **UI:** Completed state; link to history.
10. **Failure:** Mid-save network error → stale UI vs DB; delete may hit rate-limit trigger.

---

## Walkthrough E — Request quiz AI analysis

1. **Begin:** `/history/:quizId` → `QuizHistory.jsx`.
2. **UI:** User requests AI analysis.
3. **Payload:** `buildAiAnalysisRequestPayload` in `quizAiAnalysisClient.ts` resolves question text via local catalog / snapshots.
4. **Network:** `fetch` to `/functions/v1/quiz-ai-analysis` with user JWT.
5. **Edge:** Function verifies JWT, loads quiz rows, calls Groq using `GROQ_API_KEY`, uses `prompt_v2.ts`.
6. **DB write:** Updates `quizzes.ai_analysis_json` (service/user client inside function).
7. **Response:** Analysis JSON to client; UI renders sections.
8. **Failure:** Missing Groq key → 500; timeout; quiz not owned → authz failure; client shows error.

---

## Walkthrough F — Review mistakes

1. **Begin:** `/review-mistakes` → `ReviewMistakesPage.jsx`.
2. **Hook:** `useReviewMistakes` combines wrong `quiz_responses` with catalog/user question details.
3. **Caches:** `reviewMistakesCache.ts` holds lists/maps until revision bumps.
4. **User action:** Launch drill/quiz from missed set → rejoins Walkthrough C/D.
5. **Failure:** Stale cache if revision not bumped after writes — look for bump call sites.

---

## Walkthrough G — Analytics report with AI

1. **Begin:** `/analytics` → `AnalyticsPage.jsx`.
2. **Compute:** `useAnalyticsDashboard.js` / `analyticsSnapshot.js` aggregates client-side from quiz/question data already loaded or fetched.
3. **Charts:** Chart.js optional chunk.
4. **Export:** `analyticsPdfExport.js` + report components under `features/analytics/report/`.
5. **AI narrative:** `fetchAnalyticsReportAnalysis` → edge `analytics-report-analysis` → Groq (`prompt.ts`).
6. **DB:** Edge is payload-driven (no required table read); underlying stats still come from user quiz data.
7. **Failure:** Optional chart libs missing → charts degrade; AI edge down → report without narrative.

---

## Walkthrough H — Calendar event CRUD

1. **Begin:** `/calendar` → `CalendarPage.jsx`.
2. **Hook:** `useRelationalCalendarEvents` loads `calendar_events` for user.
3. **Create/update/delete:** Insert/update/delete with RLS own-row policies.
4. **Optional link:** `linked_quiz_id` FK to `quizzes`.
5. **UI:** `react-calendar` rendering.
6. **Failure:** FK violation if linked quiz deleted improperly; RLS blocks cross-user.

---

## Walkthrough I — Rank page

1. **Begin:** `/myRank` → `Profile.jsx`.
2. **Load:** `loadUserStatsForRank` → `user_stats`.
3. **Display:** Points, streak, counters from row (and any derived UI).
4. **Updates:** Indirect via `awardPoints` elsewhere — page is mostly read.
5. **Failure:** Missing row → loader should handle empty/defaults (verify in `userStatsLoader.ts` when extending).

---

## Walkthrough J — Update account avatar and chat settings

1. **Begin:** `/account/preferences` or `/account/messages` / `security`.
2. **Profile save:** `AccountPage.jsx` upserts `profiles`.
3. **Avatar:** `uploadProfileAvatar` → `profile-avatars` bucket; store path in `avatar_url`.
4. **Chat settings:** `chatUpdateSettings` → edge `updateSettings` → `chat_user_settings`.
5. **Password:** `supabase.auth.updateUser` on security section.
6. **Failure:** MIME/size limits (32KB webp avatars); RLS on profiles.

---

## Walkthrough K — Send a chat message

1. **Begin:** Protected app → `ChatProvider` mounts → bootstrap via `chatFetchBootstrap`.
2. **Realtime auth:** `chatAbly.js` calls `fetchAblyToken` → edge `ably-token` → Ably connection.
3. **UI:** `ChatConversation.jsx` send box.
4. **API:** `chatSendMessage` → `chatApi('sendMessage')` → edge `actionSendMessage`.
5. **Edge auth:** `authenticateRequest` validates JWT.
6. **DB:** Insert `chat_messages`; update conversation timestamps; membership checks.
7. **Attachments (optional):** `createAttachmentUpload` → upload to `chat-attachments` → include paths in message.
8. **Realtime:** Ably publishes; peers update UI; receipts via `markMessageDelivered` / `markRead`.
9. **Failure:** Forbidden if not member; Ably token failure → live updates stop but REST may still work; attachment size/MIME rejection.

---

## Walkthrough L — Admin catalog edit

1. **Begin:** `/adminQuestionLog` → `ProtectedAdminRoute` → `useIsAdmin` must be true.
2. **Load:** `useGlobalCatalogQuestions` reads `catalog_questions` (+ realtime channel).
3. **Write:** upsert/update/delete — RLS requires `satlog_is_catalog_admin()`.
4. **Side effect:** Trigger bumps `catalog_meta.version`.
5. **Client preview cache:** May refresh IndexedDB via `catalogPreviewPersistentCache`.
6. **Note:** End-user question bank still primarily uses **local** catalog until `catalog:build` regenerates bundle.
7. **Failure:** Non-admin passes UI only if somehow routed — RLS still blocks writes.

---

## Walkthrough M — Newsletter subscribe

1. **Begin:** Footer email form on public page.
2. **Write:** `supabase.from('newsletter_subscribers').insert({ email })`.
3. **Authz:** Policy allows anon/authenticated INSERT.
4. **Failure:** Duplicate email unique constraint → error toast.

---

## Walkthrough N — System Test Lab run

1. **Begin:** Admin opens `/system-test-lab`.
2. **Runner:** `testRunner.js` executes registered tests from `testRegistry.js` / `featureTests/*`.
3. **Actions:** Live Supabase calls; `cleanupHelpers.js` deletes test artifacts.
4. **Output:** In-UI report; optional `reportExport.js`.
5. **Failure:** Partial cleanup leaves test rows — inspect helpers before re-running.

---

## Cross-cutting failure modes

| Symptom | Likely walkthrough | First files |
|---------|--------------------|-------------|
| Redirect loop to login | A | AuthContext, supabase env |
| Question bank empty | C | `localCatalog`, catalog build |
| Quiz save no-op | D | RLS, `useRelationalData` |
| AI button errors | E/G | Edge logs, Groq secret |
| Chat sends but no live update | K | `ably-token`, `chatAbly.js` |
| Admin cannot save catalog | L | `admins` row, RLS admin fn |


<div class="page-break"></div>

---

# Chapter 10 — Authentication and Security

## How users authenticate

| Method | Code path | Notes |
|--------|-----------|-------|
| Email/password sign-up | `AuthProvider.signUp` → `supabase.auth.signUp` | `emailRedirectTo` forces production domain when on `github.io` |
| Email/password sign-in | `signIn` → `signInWithPassword` | |
| Google OAuth | `signInWithGoogle` → `signInWithOAuth({ provider: 'google' })` | Redirect to `/auth/callback` |
| Password reset | `resetPassword` → `resetPasswordForEmail` | Redirect `/reset-password` |

Client: `src/lib/supabaseClient.ts` — PKCE (`flowType: 'pkce'`), `persistSession`, `detectSessionInUrl`, storage key **`satlog-auth`**.

## Session creation and restore

1. Successful auth writes session to browser storage under `satlog-auth`.
2. On reload, `AuthProvider` calls `getSession` and listens to `onAuthStateChange`.
3. Events handled: `SIGNED_IN`, `SIGNED_OUT`, `TOKEN_REFRESHED`, `USER_UPDATED`, `INITIAL_SESSION`.
4. Profile sync: `loadCurrentProfile` + `syncProviderProfile`.

## Logout

`signOut` → `supabase.auth.signOut()` → context clears user/session/profile and `clearCurrentProfileCache`.

## Protected routes (UI gates)

| Guard | File | Behavior |
|-------|------|----------|
| `ProtectedRoute` | `App.jsx` | Require `user`; else `/login`; wraps `ChatProvider` |
| `ProtectedAdminRoute` | `App.jsx` | Require `user` + `useIsAdmin()`; else unauthorized UI |
| `RedirectIfAuthed` | `App.jsx` | Authed users leaving login/signup → `/questionBank` |

**These are UX gates only.** They do not protect the database by themselves.

## API / data protection (real boundaries)

| Surface | Protection |
|---------|------------|
| PostgREST tables | JWT + **RLS policies** (chapter 7) |
| Storage | Bucket policies + signed URLs for private buckets |
| Edge functions | `verify_jwt: true` + `authenticateRequest` for chat |
| Admin catalog writes | RLS `satlog_is_catalog_admin()` |
| Quiz deletes | Trigger `guard_quiz_delete_rate_limit` |

## Roles and permissions

| Role concept | Mechanism |
|--------------|-----------|
| Anonymous | Can hit public pages; newsletter INSERT; cannot read user tables under RLS |
| Authenticated user | Own rows on quizzes, questions, calendar, stats, profile |
| Catalog admin | Row in `admins` + `satlog_is_catalog_admin()` for catalog mutations |
| Chat member | Membership rows; edge checks; SELECT policies use `chat_is_active_member` |

There is **no** multi-tenant org/teacher role in schema at inspection time (`Notes.txt` wishlist only).

## Administrative access

1. Insert into `admins(user_id)` (ops; function `add_admin_by_email` exists as SECURITY DEFINER).
2. User must be logged in.
3. UI calls `useIsAdmin` (cached on `globalThis.__satlogAdminCache`).
4. Catalog writes still enforced by RLS even if UI bug occurs.

## Secrets — expected names only

| Secret | Where it must live |
|--------|--------------------|
| `VITE_SUPABASE_ANON_KEY` | Browser (publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge/scripts **only** — never Vite `VITE_` |
| `GROQ_API_KEY` | Edge functions |
| `ABLY_API_KEY` | Edge `ably-token` |
| DB password / JWT secret | Supabase project / local `infra` env |

Never commit `.env.local`. Never paste values into docs or PRs.

## UI-only vs server enforcement

| Check | UI only? | Server enforced? |
|-------|----------|------------------|
| Hide admin nav | Yes (`useIsAdmin`) | Writes still need admin RLS |
| Block `/quiz` when logged out | Yes (redirect) | Tables still RLS-protected |
| Prevent reading others’ quizzes | No | RLS `user_id = auth.uid()` |
| Send chat message | Client calls edge | Edge auth + membership |
| Newsletter insert | Form UI | INSERT policy allows anon |

## Security-sensitive areas for developers

1. **Service role** usage in edge/scripts — never import into `src/`.
2. **HTML rendering** of question content — `sanitizeHtml.ts` / `sanitizeQuestionHtml.ts` / DOMPurify.
3. **Signed URL leakage** in logs or quiz snapshots — `sanitizeQuestionForStorage` exists for a reason.
4. **Chat attachments** — MIME/size limits; path authorization via edge.
5. **`add_admin_by_email`** — powerful DEFINER function; ops-only.
6. **Marketing API docs** — do not implement insecure public APIs to “match” fictional docs.
7. **RLS on chat:** client SELECT policies exist; writes primarily via edge — do not weaken without review.
8. **`VITE_ADMIN_PASSWORD`** name appeared in local env listing — verify whether still referenced; passwords in Vite are exposed to browsers.

## Auth callback edge cases

`AuthCallback` handles: OAuth error query params; existing session before exchange; `exchangeCodeForSession`; fallback `getSession` after exchange errors (email confirm). Failures show inline error, not silent pass.


<div class="page-break"></div>

---

# Chapter 11 — State, Caching, and Synchronization

Systems below were found in code. No Redux/React Query layer exists.

## 1. React component state

**What:** Local `useState` / effects inside pages and feature components.  
**Created:** Per mount.  
**Extend safely:** Keep ephemeral UI here; persist via hooks/lib.

## 2. React contexts

| Context | File | Stores | Refresh / notes |
|---------|------|--------|-----------------|
| Auth | `AuthContext.tsx` | user, session, profile, loading | Auth events + `refreshProfile` |
| Dark mode | `DarkModeContext.jsx` | Forced off | Toggle no-op |
| Sound | `SoundSettingsContext.jsx` | boolean | `localStorage` |
| Undo | `UndoContext.jsx` | action stack | Auto-confirm ~5s |
| Chat | `features/chat/ChatProvider.jsx` | inbox, conversations, UI state | Bootstrap + Ably + chatApi |

Chat context only mounts under `ProtectedRoute`.

## 3. Module-level / memory caches (`src/lib`)

| Cache | Contents | Invalidation / staleness |
|-------|----------|--------------------------|
| `currentProfileCache.ts` | Current profile | clear on logout; patch on edit |
| `userStatsLoader.ts` | Rank stats | invalidate after `awardPoints` |
| `questionDataCache.ts` | Question details + search previews | user switch; delete on writes |
| `quizListCache.ts` | Quiz list summaries | clear on load/save/delete |
| `quizDetailCache.ts` | Hydrated quiz | per-user; delete on save/delete |
| `quizCacheSync.js` | Patches list+detail after save | called from persist path |
| `officialPracticeLatestCache.ts` | Latest official practice attempts | response revision bumps |
| `questionBankSummaryCache.ts` | Per-question attempt tallies | response revision |
| `reviewMistakesCache.ts` | Mistake lists/maps | user question + response revisions |
| `userQuestionsRevision.ts` | Monotonic counter | bump clears dependent caches |
| `localCatalog.ts` | Hydrated catalog Map | session memory; static import base |
| `catalogPreviewPersistentCache.ts` | IndexedDB previews | version/meta mismatch rewrite |
| `questionImageStorage.ts` | Signed URL map | TTL expiry |
| `chatAttachments.js` | Attachment signed URLs | TTL |
| `chatAbly.js` | Token request cache | ~55m / reset |
| `chatApi.js` | In-flight dedupe Map | settles with promise |

**Admin cache:** `globalThis.__satlogAdminCache` inside `useIsAdmin`.

## 4. Browser storage

| Key / store | Purpose |
|-------------|---------|
| `satlog-auth` | Supabase session (via supabase-js) |
| Sound preference key | SoundSettingsContext |
| `satlog:pendingDisplayName` | Post-signup display name patch |
| IndexedDB `satlog-catalog` | Catalog preview persistence |

## 5. Server state

Authoritative durable state lives in Postgres + Storage. Client caches are performance layers and can be wrong if invalidation is skipped.

## 6. Realtime synchronization

| Channel | Tech | Purpose |
|---------|------|---------|
| Chat events | Ably | Messages/inbox updates |
| Catalog admin | Supabase Realtime channel `catalog_questions_changes_shared` | Multi-admin catalog sync |

No general-purpose optimistic quiz sync across devices beyond “last save wins” via DB.

## 7. Revision counters pattern

`bumpUserQuestionsRevision` / quiz response revision helpers invalidate summary and review caches without refetching everything immediately. **Common bug:** write path forgets to bump → UI shows stale wrong-answer sets.

## 8. How to extend safely

1. Find an existing cache for the same entity; reuse it.
2. On every successful write, call the same invalidation helpers existing writers use.
3. Scope caches by `userId` and clear on logout/account switch.
4. Do not store signed URLs in Postgres quiz snapshots.
5. Prefer edge for privileged multi-table chat writes rather than new client caches of other users’ private data.

## 9. Failure modes

| Failure | Effect |
|---------|--------|
| Stale module cache | Wrong counts on question bank / review |
| IndexedDB old catalog | Previews disagree with server meta until refresh |
| Ably disconnect | UI may look frozen until REST refresh |
| Auth user switch without clear | Cross-user data flash (mitigated by set*CacheUser helpers — use them) |


<div class="page-break"></div>

---

# Chapter 12 — External Services

Credential **values** are omitted. Only names and call sites.

## 1. Supabase (Auth, Database, Storage, Edge)

| Item | Detail |
|------|--------|
| Purpose | Primary backend |
| Why | Auth + Postgres RLS + Storage + Functions in one project |
| Client config | `src/lib/supabaseClient.ts` via `VITE_SUPABASE_URL` + anon key |
| Call sites | Nearly all hooks/lib pages; edge functions use `SUPABASE_URL` + service/anon |
| Data sent | User content, quiz rows, chat payloads, images |
| Data received | Rows, signed URLs, sessions, function JSON |
| Unavailable | App cannot load user data; local catalog still bundles questions but progress will not persist |
| Client vs server | Both |
| Dev vs prod | `.env.local` vs hosted project; optional `infra/docker-compose.yml` local stack |
| Security | Anon key is public; RLS mandatory; service role server-only |

## 2. Ably

| Item | Detail |
|------|--------|
| Purpose | Realtime chat transport |
| Why | Low-latency messaging decoupled from Supabase Realtime for chat UX |
| Config | `ABLY_API_KEY` on edge; client obtains token via `ably-token` |
| Files | `supabase/functions/ably-token`, `src/lib/chat/chatAbly.js`, `channels.js` |
| Data | Channel auth token requests; message events (not a source of truth — DB is) |
| Unavailable | Chat still may work via REST `chat-api` polling/fetch paths, but live updates degrade |
| Security | Never expose Ably root key to Vite |

## 3. Groq

| Item | Detail |
|------|--------|
| Purpose | LLM for quiz AI analysis and analytics report narrative |
| Config | `GROQ_API_KEY` on edge functions |
| Files | `quiz-ai-analysis`, `analytics-report-analysis`; client fetch wrappers |
| Data sent | Structured quiz/analytics payloads + prompts |
| Data received | JSON analysis text |
| Unavailable | Features show errors; core quiz taking still works |
| Package | `groq-sdk` in dependencies (edge also uses HTTP/SDK patterns) |

## 4. GitHub Pages + GitHub

| Item | Detail |
|------|--------|
| Purpose | Host the Parset web app on the custom domain |
| Config | `gh-pages` npm package; `public/CNAME` |
| Files | `package.json` deploy scripts; `404.html` SPA trick |
| Unavailable | Site down; backend may still be up |
| Security | Only `dist/` published — ensure secrets not bundled (Vite only embeds `VITE_*`) |

## 5. Google Fonts CDN

Loaded in `index.html` (Fraunces, Inter). Offline/print docs should not depend on them for the HTML manual (manual uses system fonts).

## 6. Google OAuth (via Supabase)

The client calls `signInWithOAuth` for Google sign-in. In Supabase Auth, allow the full production callback URL formed by appending `/auth/callback` to `webOrigin` in `supabase/functions/_shared/webOrigin.js`. Keep the local development callbacks in the allowlist.

## 7. Desmos

| Item | Detail |
|------|--------|
| Purpose | Graphing calculator in quiz UI |
| Config | `VITE_DESMOS_API_KEY` |
| Files | `DesmosGraphingCalculator.jsx` (under components/quiz) |
| Unavailable | Calculator widget fails; rest of quiz works |

## 8. Settele video enrichment (tooling)

| Item | Detail |
|------|--------|
| Purpose | Scrape/fill explanation video links for catalog |
| Files | `scripts/catalog/fill-settele-video-links.mjs`, Playwright |
| Config | `SETTELE_*` and Supabase env in scripts |
| Status | Developer tooling, not runtime SPA dependency |

## 9. Local Docker Supabase stack

`infra/docker-compose.yml` runs Kong, Auth, REST, Realtime, Storage, Postgres, etc. Used for local backend parity — not production hosting for the SPA.

## Service failure matrix

| Service down | User-visible impact |
|--------------|---------------------|
| Supabase Auth | Cannot login |
| Postgres/REST | Empty quizzes/mistakes/calendar |
| Storage | Broken images/avatars/attachments |
| Edge functions | No chat mutations / no AI / no Ably tokens |
| Ably | Chat not live |
| Groq | AI sections fail |
| GitHub Pages | Website unreachable |
| Desmos | Math graphing unavailable |


<div class="page-break"></div>

---

# Chapter 13 — Build, Test, and Deployment

Only commands verified from `package.json` and configs are listed.

## Dependency installation

```bash
npm install
```

Uses `package-lock.json`. Requires Node compatible with Vite 5.

## Environment setup

1. Copy secrets into `.env.local` (file is gitignored; **no** `.env.example` in repo).
2. Minimum client vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
3. For catalog scripts / edge local testing: service role, Groq, Ably as needed.
4. Optional: start `infra/docker-compose.yml` for local Supabase.

## Local development

```bash
npm run dev
```

Runs Vite; opens app with HMR. Points at whatever Supabase URL is in env (hosted or local).

## Production build

```bash
npm run build
```

- Vite production build → `dist/`
- Terser minify; drops `console.log` / `console.info` / `console.debug`
- Manual chunks: react-vendor, charts, pdf-utils, ui-icons, motion, data-libs, supabase

Preview locally:

```bash
npm run preview
```

## Type checking

No `tsc --noEmit` script in `package.json`. Mixed JS/TS checked primarily by the editor / Vite transform. **Do not invent a typecheck command** that is not in the repo.

## Linting / formatting

- ESLint packages exist in `devDependencies`.
- **No `.eslintrc*` file found** at inspection time.
- No Prettier config found.
- Therefore no verified `npm run lint` script.

## Unit / integration tests

```bash
npm test          # vitest run
npm run test:watch
```

Config: `vitest.config.js` expects `./src/test/setup.js`.  
**At documentation time:** setup file missing; **no** `*.test.*` / `*.spec.*` files found. Expect failure or empty suite until tests are added.

## End-to-end tests

No Playwright app E2E config. Playwright is used by catalog scraping scripts.

## In-app verification

Admin **System Test Lab** (`/system-test-lab`) runs live tests against Supabase. This is the project’s practical regression harness today.

## Catalog code generation

```bash
npm run catalog:build
npm run catalog:fetch-id-map
npm run settele:fill-videos
```

Regenerates or enriches `src/data/catalog/**` and related maps. Treat generated catalog modules as build artifacts of the pipeline (still committed for runtime).

## Database migration workflow

- Remote migrations exist in the Supabase project (see chapter 7 names).
- **No in-repo `supabase/migrations` folder** — developers must use Supabase CLI linked to the project (or dashboard) for schema changes.
- Helper SQL only: `scripts/migrate-catalog-to-v1.sql`, `infra/db/*`.

## Deployment process

```bash
npm run predeploy   # build + copy public/CNAME into dist
npm run deploy      # gh-pages -d dist -b gh-pages
```

| Step | Detail |
|------|--------|
| Host | GitHub Pages branch `gh-pages` |
| Domain | Match the hostname in `public/CNAME` to the origin in `supabase/functions/_shared/webOrigin.js` and the `homepage` URL in `package.json`. |
| SPA routes | `404.html` + `index.html` decode script |
| Edge functions | **Not** deployed by `npm run deploy` — deploy via Supabase CLI/dashboard separately |

## Preview / production environments

| Env | SPA | Backend |
|-----|-----|---------|
| Local | `vite` | `.env.local` target |
| Production | GitHub Pages | Hosted Supabase |

No Vercel/Netlify project configs found.

## Rollback

- SPA: revert `gh-pages` branch / redeploy previous commit’s `dist`.
- Edge: redeploy previous function version in Supabase.
- DB: migrate down only with explicit ops process — **no automated rollback documented in-repo**.

## Verification after deployment

1. Open `/home` on the production origin defined by `webOrigin`.
2. Deep-link a protected path while logged out → login redirect (SPA fallback works)
3. Login → `/questionBank` loads catalog
4. Create tiny quiz → appears in `/history`
5. If chat/AI changed: send message / run analysis
6. Confirm edge function versions in Supabase match intended release

## Missing from repo (documented honestly)

- CI workflows (folder empty)
- `.env.example`
- Unit test suite
- Automated edge deploy script in npm


<div class="page-break"></div>

---

# Chapter 14 — Debugging Guide

Symptoms are grounded in this codebase’s architecture.

---

### 1. Blank app or crash on load referencing supabase

| | |
|--|--|
| **Likely layer** | Client env / `supabaseClient.ts` |
| **Inspect** | `.env.local` presence of `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; browser console |
| **Network** | None if throw before render |
| **Causes** | Missing env; wrong Vite prefix; importing client before env loaded |
| **Sequence** | Confirm env names → restart `npm run dev` → hard refresh |
| **Confirm** | App renders; AuthProvider leaves loading state |

---

### 2. Always redirected to `/login` despite valid account

| | |
|--|--|
| **Layer** | Auth session |
| **Files** | `AuthContext.tsx`, `supabaseClient.ts`, Application storage `satlog-auth` |
| **Network** | Auth `token` / `user` requests failing |
| **Causes** | Wrong Supabase project URL; third-party cookie/storage blocked; PKCE mismatch on callback; clock skew |
| **Sequence** | Check Application → Local Storage → `satlog-auth` → replay login → watch `onAuthStateChange` |
| **Confirm** | `user` non-null in React devtools / temporary log (avoid shipping logs; prod strips console) |

---

### 3. OAuth returns error on `/auth/callback`

| | |
|--|--|
| **Layer** | Auth callback |
| **Files** | `AuthCallback` in `App.jsx`; Supabase redirect URL allowlist |
| **Causes** | Redirect URL not allowlisted; code already consumed; mismatch between the `github.io` origin and the hostname in `public/CNAME` |
| **Sequence** | Read query `error`/`error_description` → fix dashboard redirect list → retry |
| **Confirm** | Lands on `/questionBank` with session |

---

### 4. Question bank shows far fewer questions than expected

| | |
|--|--|
| **Layer** | Local catalog vs remote |
| **Files** | `src/data/catalog/catalogVersion.ts`, `localCatalog.ts`, `QuestionSelector.jsx` |
| **DB** | Do **not** expect `catalog_questions` row count (~125) to equal local (~2985) |
| **Causes** | Looking at remote table; failed `catalog:build`; filter hiding flagged items |
| **Sequence** | Check `CATALOG_VERSION` / preview index length → rebuild catalog if source JSON updated |
| **Confirm** | Preview count matches catalogVersion comment/count |

---

### 5. Quiz save appears to work but history empty

| | |
|--|--|
| **Layer** | RLS / cache / user mismatch |
| **Files** | `useRelationalData.ts`, quiz caches, RLS policies on `quizzes` |
| **Network** | PostgREST insert/select status |
| **DB** | `quizzes.user_id` vs `auth.uid()` |
| **Causes** | Insert with wrong user_id; RLS; list cache not cleared; completed filter |
| **Sequence** | Network tab insert response → select as same user → clear site data → reload |
| **Confirm** | Row visible in Table Editor for that user; UI after hard reload |

---

### 6. Cannot delete quizzes / cryptic delete error

| | |
|--|--|
| **Layer** | DB trigger rate limit |
| **Files** | `quizDeleteErrors.js`, trigger `guard_quiz_delete_rate_limit`, `profiles.last_quiz_delete_at` |
| **Causes** | Too many deletes too fast |
| **Sequence** | Read error mapper message → wait → retry |
| **Confirm** | Delete succeeds after window |

---

### 7. AI analysis button fails

| | |
|--|--|
| **Layer** | Edge + Groq |
| **Files** | `QuizHistory.jsx`, `quizAiAnalysisClient.ts`, `supabase/functions/quiz-ai-analysis` |
| **Logs** | Supabase Edge function logs; MCP `get_logs` |
| **Network** | POST `/functions/v1/quiz-ai-analysis` status/body |
| **Causes** | Missing `GROQ_API_KEY`; JWT missing; payload too large; function timeout |
| **Sequence** | Check response JSON → edge logs → secret present → retry smaller quiz |
| **Confirm** | `quizzes.ai_analysis_json` populated |

---

### 8. Chat messages send but peers see nothing live

| | |
|--|--|
| **Layer** | Ably token / channels |
| **Files** | `chatAbly.js`, `ably-token`, `chatApi.js` |
| **Network** | `ably-token` invoke; Ably websocket |
| **Causes** | Bad `ABLY_API_KEY`; token expired; channel name mismatch (`channels.js`) |
| **Sequence** | Confirm message row in `chat_messages` → if DB ok, debug Ably → `resetAblyClient` |
| **Confirm** | Second browser receives event |

---

### 9. Chat send returns Forbidden

| | |
|--|--|
| **Layer** | Edge membership checks |
| **Files** | `chatApiActions.ts`, `authenticateRequest` in `_shared/chat.ts` |
| **Causes** | Not active member; blocked; archived group |
| **Sequence** | Inspect membership row → recreate conversation → retry |
| **Confirm** | 200 from `chat-api` |

---

### 10. Images broken in questions

| | |
|--|--|
| **Layer** | Storage signed URLs |
| **Files** | `questionImageStorage.ts` |
| **DB/Storage** | Path in `passage_image_path` / `explanation_image_path`; bucket `question-images` |
| **Causes** | Expired signed URL cached; wrong path; private bucket without sign |
| **Sequence** | Check path → request new signed URL → verify MIME webp |
| **Confirm** | Image loads; cache TTL refreshed |

---

### 11. GitHub Pages deep link 404s

| | |
|--|--|
| **Layer** | Static hosting SPA fallback |
| **Files** | `public/404.html`, decode script in `index.html` |
| **Causes** | Missing 404 trick on deploy; CNAME/base path wrong |
| **Sequence** | Deploy includes `404.html` → visit `/questionBank` cold → should rewrite |
| **Confirm** | React route renders |

---

### 12. Admin page says not authorized

| | |
|--|--|
| **Layer** | `admins` table |
| **Files** | `useIsAdmin`, `ProtectedAdminRoute` |
| **DB** | `select * from admins where user_id = …` (authorized ops only) |
| **Causes** | Missing admin row; stale `__satlogAdminCache` |
| **Sequence** | Confirm row → hard refresh → retry |
| **Confirm** | Admin routes render |

---

### 13. `npm test` fails immediately

| | |
|--|--|
| **Layer** | Vitest setup |
| **Files** | `vitest.config.js` → missing `src/test/setup.js` |
| **Causes** | Setup file absent; no tests |
| **Sequence** | Documented limitation — add setup/tests before relying on CI |
| **Confirm** | Vitest runs green after files exist |

---

### 14. Production missing console logs while debugging

| | |
|--|--|
| **Layer** | Build |
| **Files** | `vite.config.js` terser `drop_console` |
| **Causes** | Expected in production builds |
| **Sequence** | Debug with `npm run dev` or temporary explicit error UI |
| **Confirm** | N/A — by design |


<div class="page-break"></div>

---

# Chapter 15 — Developer Lessons

Progressive course. Complete lessons in order.

---

## Lesson 1 — Orient yourself

**Learn:** Product name, SPA shape, where code lives.  
**Prereq:** None.  
**Mental model:** Browser app + Supabase backend + optional edge AI/chat.  
**Walkthrough:** Read `package.json`, `index.html`, tree in chapter 2. Open `src/app/routes.js`.  
**Important files:** `README` in docs, `02_REPOSITORY_INVENTORY.md`.  
**Data flow:** None yet.  
**Misunderstanding:** Repo name SatLog ≠ product branding Parset.
**Check:** What command starts local UI? (`npm run dev`)  
**Exercise:** List five protected routes from `routes.js`.

---

## Lesson 2 — Boot the app in your head

**Learn:** Startup chain.  
**Prereq:** Lesson 1.  
**Mental model:** HTML → main.jsx → App providers → routes.  
**Walkthrough:** Follow chapter 4 sequence diagram; open `main.jsx` and top of `App.jsx`.  
**Files:** `main.jsx`, `App.jsx`, `supabaseClient.ts`.  
**Misunderstanding:** Providers are not in `main.jsx`.  
**Check:** What storage key holds the session? (`satlog-auth`)  
**Exercise:** Draw the provider nesting order from memory.

---

## Lesson 3 — Auth as a boundary

**Learn:** Session restore and UI vs RLS.  
**Prereq:** Lesson 2.  
**Walkthrough:** Read `AuthContext.tsx` initializeAuth; compare `ProtectedRoute` to a quizzes RLS policy.  
**Misunderstanding:** Hiding a route secures data.  
**Check:** Where is admin-ness stored? (`admins` table)  
**Exercise:** Trace Google login to `/questionBank`.

---

## Lesson 4 — Local catalog vs remote catalog

**Learn:** Practice content is mostly bundled.  
**Prereq:** Lesson 1.  
**Walkthrough:** Open `localCatalog.ts` and `catalogVersion.ts`; compare live `catalog_questions` count conceptually.  
**Misunderstanding:** Editing `catalog_questions` alone updates every student’s bank immediately.  
**Check:** Which script rebuilds the bundle? (`npm run catalog:build`)  
**Exercise:** Find `canonicalCatalogIdForWrite` call sites.

---

## Lesson 5 — Mistake log write path

**Learn:** `user_questions` CRUD.  
**Prereq:** Lessons 3–4.  
**Walkthrough:** Chapter 9 Walkthrough B; read `useUserQuestions.ts` add/update.  
**Data flow:** UI → hook → PostgREST → RLS → caches revision bump.  
**Misunderstanding:** Images are stored as base64 in Postgres (they should be storage paths).  
**Exercise:** Locate image upload helper and bucket name.

---

## Lesson 6 — Quiz persistence

**Learn:** Three-table quiz model.  
**Prereq:** Lesson 5.  
**Walkthrough:** Skim `QuizManager.jsx` save path and `useRelationalData.ts` persist.  
**Data flow:** Runtime state → sanitize → quizzes + quiz_questions + quiz_responses → caches.  
**Misunderstanding:** `legacy_quiz_id` is required for new quizzes (it is legacy).  
**Check:** Which RPC allocates quiz numbers?  
**Exercise:** Name the status enum values from DB check constraint.

---

## Lesson 7 — Caches and revisions

**Learn:** Why the UI can lie after writes.  
**Prereq:** Lesson 6.  
**Walkthrough:** Chapter 11; grep `bumpUserQuestionsRevision` and quiz response bumps.  
**Misunderstanding:** React state alone is enough for multi-page consistency.  
**Exercise:** List three caches cleared when responses change.

---

## Lesson 8 — Edge functions

**Learn:** When the browser must not hold secrets.  
**Prereq:** Lesson 3.  
**Walkthrough:** Read `chat-api/index.ts` and one AI function header.  
**Data flow:** Browser JWT → edge → service privileges / Groq / Ably.  
**Misunderstanding:** `APIDocsPage` paths are real.  
**Exercise:** List four edge slugs deployed.

---

## Lesson 9 — Chat stack

**Learn:** DB truth + Ably transport + edge API.  
**Prereq:** Lesson 8.  
**Walkthrough:** Chapter 9 Walkthrough K; open `ChatProvider.jsx` bootstrap.  
**Misunderstanding:** Inserting into `chat_messages` from the client is the supported path.  
**Exercise:** Name three `chatApi` actions used when opening inbox.

---

## Lesson 10 — Ship a mental change safely

**Learn:** End-to-end change planning.  
**Prereq:** Lessons 1–9.  
**Walkthrough:** Read chapter 16; pick “add a field to user_questions” as a paper exercise.  
**Misunderstanding:** Deploying SPA updates edge functions automatically.  
**Check:** Which npm script does not deploy edge code? (`deploy`)  
**Exercise:** Write a 10-line checklist for adding a calendar event type value (DB check + UI + docs).

---

## Capstone

Trace: create quiz from question bank → complete → view history → run AI analysis. Name every file that must change if you add a new AI section field stored on the quiz.


<div class="page-break"></div>

---

# Chapter 16 — How to Change the Codebase

Patterns below already exist. Do not invent a parallel architecture.

## Identify the correct layer

| If you are changing… | Start here |
|----------------------|------------|
| URL / navigation | `src/app/routes.js` + `App.jsx` (+ `LazyPages.jsx` if heavy) |
| Screen layout | `src/pages/` or `src/features/` |
| Reusable widget | `src/components/` |
| Supabase reads/writes for user data | `src/hooks/` then helpers in `src/lib/` |
| Secrets / multi-user chat / LLM | `supabase/functions/` |
| Bundled SAT content | `scripts/catalog/` → regenerate `src/data/catalog/` |
| Schema / RLS | Supabase migrations on the project (not only docs) |

## Find similar existing code

1. Search for the table name (`.from('quizzes')`) or route constant.
2. Copy the closest hook method’s error handling and cache invalidation.
3. For chat, add an action beside existing ones in `chatApiActions.ts` + wrapper in `chatApi.js`.

## Add a new route / page

1. Add path helper in `routes.js`.
2. Create page under `src/pages/` (or feature module).
3. If large, add lazy export in `LazyPages.jsx`.
4. Register `<Route>` in `App.jsx` with `ProtectedRoute` / public / admin wrapper.
5. Add title in `pageTitles.js` if needed.
6. Link from `Sidebar` / nav only if product requires it.

## Add a new data operation

1. Prefer extending an existing hook (`useUserQuestions`, `useRelationalData`, etc.).
2. Use `user_id: auth user id` matching RLS `with_check`.
3. On success: bump the same revision/cache helpers sibling writes use.
4. Map DB errors to user strings like `quizDeleteErrors.js` does.

## Change the database safely

1. Draft SQL migration in Supabase workflow (remote source of truth).
2. Update RLS policies in the same change when adding columns used in filters.
3. Update TypeScript/JS mappers in `relationalMappers.ts` / hooks.
4. Consider generated columns/triggers (`preview_text`, updated_at).
5. Deploy edge functions if they SELECT/UPDATE the changed shape.
6. SPA deploy separately after API compatibility is preserved.

**Never** put service role keys in the Vite client to “bypass RLS” during development of features.

## Permissions checklist

- UI gate if the page should hide for UX.
- RLS or edge auth for real enforcement.
- Admin features: ensure `admins` + `satlog_is_catalog_admin()` still make sense.
- Storage: update bucket MIME/size policies if uploading new types.

## State and caching checklist

- Scope by user id.
- Clear on logout.
- Invalidate on write.
- Do not cache other users’ private chat bodies in long-lived globals.

## Error handling checklist

- Surface edge `{ error }` messages without leaking internals.
- Use existing toast/undo patterns (`UndoContext`) for destructive actions.
- Remember production builds strip `console.log`.

## Test and verify

1. Manual path through UI for the changed feature.
2. Related pages (history/analytics/review) if data shape changed.
3. Admin System Test Lab categories if touching auth/catalog/security.
4. `npm run build` to ensure the bundle compiles.
5. If adding unit tests, create `src/test/setup.js` first (currently missing).

## Avoid duplicating logic

| Need | Reuse |
|------|-------|
| Supabase client | `supabase` from `supabaseClient.ts` |
| Catalog question body | `getCatalogQuestion` / `resolveQuestionForQuiz` |
| Quiz summary | `buildQuizSummaryFromRuntimeState` |
| Points | `awardPoints` |
| Chat HTTP | `chatApi` wrappers |
| HTML safety | `sanitizeQuestionHtml` / DOMPurify helpers |
| Image paths | `questionImageStorage` |

## Example paper change: new quiz metadata flag

1. Add column `metadata` key usage (jsonb already exists on `quizzes`) **or** typed column via migration.
2. Thread through `QuizManager` runtime state.
3. Persist in relational save path.
4. Display in `QuizHistory.jsx`.
5. Include in AI payload builder if analysis should see it.
6. Invalidate quiz detail cache on save.
7. Build + manual test create/complete/history.

Do not implement this example unless product asks — it is a template only.


<div class="page-break"></div>

---

# Chapter 17 — Risk Map

Items below are **risk / coupling** notes with evidence. “Broken” is not claimed without proof.

## Highly coupled areas

| Area | Why risky | Evidence |
|------|-----------|----------|
| Quiz persist path | Touches three tables + caches + points | `useRelationalData.ts`, `QuizManager.jsx` |
| Local catalog IDs | Aliases + writes + AI payloads | `idAliases.ts`, `canonicalCatalogIdForWrite` |
| Chat edge dispatcher | Many actions, shared auth | `chatApiActions.ts` size/responsibility |
| Auth + profile sync | Session, cache, OAuth edge cases | `AuthContext.tsx`, `syncProviderProfile.js` |

## Large modules (broad responsibility)

- `src/app/App.jsx` — routing, guards, AuthCallback, layout wiring
- `src/features/quiz/QuizManager.jsx` — lifecycle + persistence orchestration
- `src/hooks/useRelationalData.ts` — quizzes, responses, calendar, answers
- `src/hooks/useCatalogGlobal.ts` — catalog admin + `useIsAdmin` + realtime
- `supabase/functions/quiz-ai-analysis/index.ts` — prompt, fetch, DB write-back
- `supabase/functions/_shared/chatApiActions.ts` — nearly all chat mutations

## Circular dependency risk

JS/TS barrel cycles are possible around hooks ↔ lib caches. Prefer importing specific files (`quizListCache`) rather than creating new umbrella barrels.

## Hidden side effects

| Effect | Where |
|--------|-------|
| Cache clears on revision bump | `userQuestionsRevision.ts` and response bump helpers |
| Catalog meta version bump | DB trigger on `catalog_questions` |
| Quiz delete rate limit | Trigger + `profiles.last_quiz_delete_at` |
| Production console stripping | `vite.config.js` terser |
| ChatProvider only on protected routes | Easy to forget when adding “half-public” pages |

## Fragile generated / derived files

| Path | Note |
|------|------|
| `dist/` | Build output |
| `src/data/catalog/questions/*.ts`, `previewIndex.ts` | Produced by catalog scripts — hand-edits get overwritten |
| `scripts/catalog/supabase-catalog-id-map.json` | Tooling artifact |

## Security-sensitive code

- Edge functions with service role
- `add_admin_by_email`
- HTML sanitization paths
- Storage signed URL handling
- Any future use of `VITE_*` secrets (browser-exposed)

## Migration risks

- No in-repo migration history for local review — remote-only names.
- Catalog ID remapping SQL (`migrate-catalog-to-v1.sql`) can corrupt references if re-run carelessly.
- Dual catalog world (125 remote rows vs ~2985 local) confuses ops.

## Caching risks

- Forgetting invalidation after writes → stale analytics/review.
- Cross-user cache if user switch helpers not called.
- IndexedDB catalog previews disagreeing with server meta.

## Race conditions

- Quiz autosave vs navigate-away.
- Ably event vs REST fetch ordering in chat.
- Admin catalog realtime vs local edit.

## Duplicate / parallel implementations

- Marketing `APIDocsPage` vs real Supabase APIs.
- Remote `catalog_questions` vs local catalog (intentional split — still easy to misuse).
- Legacy point handlers `handleQuizEdit` / `handleHighScore` no longer awarding (comments say legacy).

## Legacy compatibility

- `legacy_quiz_id`, `legacy_event_id`
- `idAliases` for catalog IDs
- `NEXT_PUBLIC_*` env aliases
- Dark mode context disabled but still mounted
- `question_source` value `unknown`

## Dead-code / uncertain candidates

| Candidate | Evidence | Certainty |
|-----------|----------|-----------|
| Unit test suite | Config without tests/setup | High — incomplete |
| `.github/workflows` | Empty | High — unused CI |
| Dark mode toggle | No-op implementation | High — disabled |
| Fictional `/api` docs | Marketing page only | High — not backend |
| `VITE_ADMIN_PASSWORD` | Seen in env names | **Uncertain** if still referenced |
| Empty `infra/db/init/03-drop-legacy-questions.sql` | Empty file | Legacy placeholder |
| Some marketing pages | May be thin placeholders | Spot-check before large redesigns |
| `Notes.txt` features | Backlog not code | Not implemented merely by being listed |

## Weak testing

- No unit tests found.
- Vitest setup file missing.
- Reliance on admin System Test Lab + manual QA.
- Edge functions lack in-repo automated tests.

## Areas requiring review before change

1. RLS policies and SECURITY DEFINER functions
2. Quiz save/delete pipelines
3. Catalog ID canonicalization
4. Chat authorization in edge actions
5. AI prompt + PII sent to Groq
6. Deploy scripts (ensure secrets not embedded)
7. Anything touching `auth.users` FKs / cascading deletes

## New developer guidance

Do not start by “cleaning up” `App.jsx` or rewriting caches. First ship a vertical slice using existing hooks, then consider structure with review.


<div class="page-break"></div>

---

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


<div class="page-break"></div>

---

# Chapter 19 — Code Reference

Organized by responsibility. Paths are relative to the repo root.

## Entry points

| Path | Symbol | Purpose | Consumers |
|------|--------|---------|-----------|
| `index.html` | — | HTML shell + SPA decode | Browser |
| `src/app/main.jsx` | mount | React root | Vite |
| `src/app/App.jsx` | `App`, `AppContent`, guards | Router + providers | `main.jsx` |
| `src/app/routes.js` | `routes` | Path constants | App, pages, links |
| `supabase/functions/*/index.ts` | `Deno.serve` | Edge HTTP | Supabase gateway |

## Routes / pages (selected)

| Path | Page module | Purpose |
|------|-------------|---------|
| `/home` | `src/pages/Homepage.jsx` | Landing |
| `/login` | `LoginPage.jsx` | Sign-in |
| `/signup` | `SignupPage.jsx` | Sign-up |
| `/mistakeLog` | `QuestionLogger.jsx` | Mistake editor |
| `/questionBank` | `QuestionSelector.jsx` | Catalog browser |
| `/quiz/:quizId?` | `QuizPage.jsx` | Take quiz |
| `/history/:quizId?` | `QuizHistory.jsx` | History + AI |
| `/analytics` | `AnalyticsPage.jsx` | Analytics |
| `/calendar` | `CalendarPage.jsx` | Calendar |
| `/myRank` | `Profile.jsx` | Rank |
| `/account/:section` | `AccountPage.jsx` | Account |
| `/adminQuestionLog` | `AdminPage.jsx` | Admin catalog |
| `/system-test-lab` | `SystemTestLab.jsx` | Live tests |

## Feature modules

| Path | Symbol | Purpose | Callers |
|------|--------|---------|---------|
| `src/features/quiz/QuizManager.jsx` | `QuizManager`, `QUIZ_STATUS` | Quiz lifecycle | QuizPage |
| `src/features/analytics/useAnalyticsDashboard.js` | hook | Dashboard data | AnalyticsPage |
| `src/features/chat/ChatProvider.jsx` | `ChatProvider` | Chat state | ProtectedRoute |
| `src/features/system-test-lab/testRunner.js` | runner | Execute lab tests | SystemTestLab |

## Contexts / hooks

| Path | Symbol | Purpose |
|------|--------|---------|
| `src/contexts/AuthContext.tsx` | `AuthProvider`, `useAuth` | Session/profile |
| `src/contexts/UndoContext.jsx` | `useUndo` | Undo toasts |
| `src/contexts/SoundSettingsContext.jsx` | `useSoundSettings` | Sound pref |
| `src/contexts/DarkModeContext.jsx` | `useDarkMode` | Disabled dark mode API |
| `src/hooks/useUserQuestions.ts` | `useUserQuestions` | Mistake CRUD |
| `src/hooks/useRelationalData.ts` | `useRelationalAllQuizzes`, calendar, answers | Core relational data |
| `src/hooks/useUserData.ts` | wrappers | Facade over relational hooks |
| `src/hooks/useCatalogGlobal.ts` | `useGlobalCatalogQuestions`, `useIsAdmin` | Admin catalog + admin flag |
| `src/hooks/useReviewMistakes.ts` | hook | Review mistakes |
| `src/hooks/useQuestionBankDeepSearch.ts` | hook | Deep search |

## Lib services / utilities

| Path | Symbol | Purpose |
|------|--------|---------|
| `src/lib/supabaseClient.ts` | `supabase` | Shared client |
| `src/lib/localCatalog.ts` | `getCatalogQuestion`, … | Local bank access |
| `src/lib/userPoints.js` | `awardPoints` | Points upsert |
| `src/lib/quizNumbering.js` | `fetchNextQuizNumber` | RPC wrapper |
| `src/lib/questionSearchRpc.ts` | `searchQuestionPreviews` | Search RPC |
| `src/lib/chat/chatApi.js` | `chatApi`, wrappers | Edge chat client |
| `src/lib/chat/chatAbly.js` | Ably client helpers | Realtime |
| `src/lib/quizAiAnalysisClient.ts` | payload builders | AI request |
| `src/lib/analyticsReportAnalysisApi.js` | `fetchAnalyticsReportAnalysis` | Report AI |
| `src/lib/questionImageStorage.ts` | upload/sign | Question images |
| `src/lib/profileAvatarStorage.js` | avatar upload | Profile/group avatars |
| `src/lib/sprAnswerGrading.ts` | grading | SPR answers |
| `src/lib/sanitizeQuestionHtml.ts` | sanitize | Safe HTML |

## Caches

See chapter 11 for the full list (`*Cache.ts`, revision helpers).

## Database objects

See chapter 7 for tables, RPCs, triggers, buckets.

## Edge integrations

| Slug | Shared modules |
|------|----------------|
| `chat-api` | `_shared/chat.ts`, `chatApiActions.ts` |
| `ably-token` | chat auth helpers |
| `quiz-ai-analysis` | `prompt_v2.ts` |
| `analytics-report-analysis` | `prompt.ts` |

## Configuration / build

| Path | Purpose |
|------|---------|
| `package.json` | Scripts/deps |
| `vite.config.js` | Bundling |
| `vitest.config.js` | Tests |
| `tailwind.config.js` | Tailwind |
| `components.json` | shadcn registry |
| `public/CNAME` | Domain |
| `public/404.html` | SPA fallback |
| `infra/docker-compose.yml` | Local Supabase |

## Scripts

| Path | Purpose |
|------|---------|
| `scripts/catalog/build-local-catalog.mjs` | Generate local catalog |
| `scripts/catalog/fetch-supabase-id-map.mjs` | ID map |
| `scripts/catalog/fill-settele-video-links.mjs` | Video enrichment |
| `scripts/migrate-catalog-to-v1.sql` | Catalog ID migration SQL |

## Test helpers

| Path | Purpose |
|------|---------|
| `src/features/system-test-lab/featureTests/*` | Live tests |
| `src/features/system-test-lab/cleanupHelpers.js` | Cleanup |
| `src/test/setup.js` | **Referenced but missing** |

## Generated

| Path | Purpose |
|------|---------|
| `dist/**` | Vite output |
| `src/data/catalog/questions/*.ts` | Catalog bodies from build script |
| `node_modules/**` | Dependencies |


<div class="page-break"></div>

---

# Uncertain Findings

Items that could not be fully proven from repository code and read-only inspections.

---

### U1 — Whether `VITE_ADMIN_PASSWORD` is still used

- **Unclear (mostly resolved):** Is this env var referenced by application code?
- **Inspected:** Grep for `ADMIN_PASSWORD` across repo excluding `node_modules`/`dist` (verification pass).
- **Evidence:** Name appeared in local env listing during discovery; **no matches** in `src/`, `scripts/`, or `supabase/` — only documentation mentions remain.
- **Why still listed:** Ops may still keep the unused secret in `.env.local`; confirm before deleting from password managers.
- **Verify:** Remove from `.env.local` if unused; search again after future commits.

---

### U2 — Completeness of remote schema vs app expectations

- **Unclear:** Are there views, private schemas, or policies not visible via the queries used?
- **Inspected:** `list_tables` public+storage; `pg_policies` public; `pg_proc` public; buckets.
- **Evidence:** Solid coverage of `public` tables the app touches.
- **Why uncertain:** Auth schema internals, storage policies SQL, and non-public schemas were not fully dumped.
- **Verify:** Supabase dashboard → Authentication/Storage policies; `\dp` in SQL for storage.

---

### U3 — Exact chat INSERT grants for authenticated role

- **Unclear:** Can a malicious client insert into `chat_messages` directly?
- **Inspected:** `pg_policies` — SELECT policies on messages; writes implemented in edge.
- **Evidence:** No INSERT policy listed for `chat_messages` in public policies dump.
- **Why uncertain:** Grants/default privileges or SECURITY DEFINER paths might differ; need explicit privilege check.
- **Verify:** As authenticated user in SQL/API attempt insert (in staging); review `information_schema.role_table_grants`.

---

### U4 — CI status

- **Unclear:** Is any GitHub Action used outside this repo folder?
- **Inspected:** `.github/` — no workflow files found.
- **Evidence:** Empty workflows.
- **Why uncertain:** Could exist only on GitHub UI without files (unlikely) or in another repo.
- **Verify:** GitHub repo Actions tab.

---

### U5 — Production edge function source drift

- **Unclear:** Do deployed edge bundles exactly match `supabase/functions` in commit `1856096`?
- **Inspected:** MCP `list_edge_functions` shows ACTIVE versions; local source present.
- **Evidence:** Functions exist both places; SHA/version numbers differ by function.
- **Why uncertain:** No automated deploy-from-git proof in npm scripts.
- **Verify:** `supabase functions download` / compare dashboard source to git.

---

### U6 — Marketing page depth

- **Unclear:** Which marketing pages are substantive vs thin placeholders?
- **Inspected:** Routes exist; files exist for each marketing path.
- **Evidence:** Not every marketing page was line-audited for content quality.
- **Why uncertain:** Documentation prioritized product data paths.
- **Verify:** Open each marketing route locally and review copy.

---

### U7 — Teacher accounts / study plan features in Notes.txt

- **Unclear:** Any partial implementation?
- **Inspected:** `Notes.txt`; routes for study-plans are marketing pages; no teacher role table.
- **Evidence:** No teacher schema; study-plans is marketing page.
- **Why uncertain:** Partial UI experiments could exist under different names.
- **Verify:** Search `teacher`, `questionnaire`, `study plan` in `src/`.

---

### U8 — Dark mode future intent

- **Unclear:** Will dark mode return?
- **Inspected:** `DarkModeContext.jsx` forces off.
- **Evidence:** Provider still mounted.
- **Why uncertain:** Product decision, not technical.
- **Verify:** Ask product owner before removing context.

---

### U9 — Local Docker stack parity

- **Unclear:** Does `infra/docker-compose.yml` match hosted schema?
- **Inspected:** Compose services list; minimal `infra/db` SQL.
- **Evidence:** Not a full schema dump for local.
- **Why uncertain:** Local stack may be outdated relative to remote migrations.
- **Verify:** Run compose and compare `list_tables` to hosted.

---

### U10 — PDF generation tooling availability

- **Resolved:** Local Google Chrome headless successfully wrote `print/COMPLETE_CODEBASE_MANUAL.pdf` without adding project dependencies.
- **Inspected:** Chrome path under Program Files; `--headless=new --print-to-pdf`.
- **Remaining note:** Mermaid diagrams are not converted to SVG images in the PDF.


<div class="page-break"></div>

---

# Chapter 20 — Verification Report

## Commands run

| Command | Result |
|---------|--------|
| `git rev-parse HEAD` | `1856096f07796206abffd95c440148055fe25aca` |
| Supabase MCP `list_tables` (public, verbose) | Success — 20 public tables documented |
| Supabase MCP `list_migrations` | Success — 8 remote migrations named |
| Supabase MCP `list_edge_functions` | Success — 4 ACTIVE functions |
| Supabase MCP `execute_sql` (policies, indexes, triggers, functions, buckets) | Success — read-only |
| `npm run build` | **Success** (exit 0), ~34s; chunk size warnings for large catalog modules |
| `npm test` / `vitest run` | **Failed** (exit 1): `No test files found` |
| `Test-Path src/test/setup.js` | **False** (missing) |
| `rg ADMIN_PASSWORD` (excluding node_modules/dist) | Matches **only** in this documentation set — not in app/scripts/supabase source |

## Files sampled (path/symbol spot-checks)

| Claim | Sampled | Verdict |
|-------|---------|---------|
| Entry `main.jsx` has no providers | Read file | Confirmed |
| Providers in `App.jsx` | Auth explore agent + routes grep | Confirmed |
| Routes match `routes.js` | Grep `Route path=` in App.jsx | Confirmed |
| Edge chat POST `{action,payload}` | Read `chat-api/index.ts` | Confirmed |
| Local catalog preferred for bank | Data-map agent + `localCatalog.ts` usage | Confirmed |
| RLS quizzes own-row | `pg_policies` qual | Confirmed |
| Storage bucket limits | `storage.buckets` query | Confirmed |
| Vitest setup missing | Path check | Confirmed |
| No `.eslintrc*` | Glob | Confirmed |
| No unit tests | Vitest message | Confirmed |

## Systems checked

- SPA source tree (`src/`)
- Edge functions (`supabase/functions/`)
- Live Postgres public schema + storage buckets
- npm scripts / Vite build
- Auth client configuration
- Chat/AI external service wiring (by code, not live message send)

## Documentation errors found and corrections

| Issue | Correction |
|-------|------------|
| Early note that Vitest would fail on missing setup | Actual failure mode is **no test files** (exit 1); setup file is still missing if tests are added later |
| `VITE_ADMIN_PASSWORD` usage | Updated uncertain finding: **not referenced** in `src/`, `scripts/`, or `supabase/` — leftover env name only |

## Remaining uncertainties

See [UNCERTAIN_FINDINGS.md](UNCERTAIN_FINDINGS.md) (U2–U10 still open; U1 largely resolved as unused in source).

## Parts not fully inspected

- Line-by-line audit of every marketing page
- Storage RLS policy SQL text (bucket flags inspected; policy expressions not fully dumped)
- Live Ably/Groq round-trip in this documentation session
- Exact deployed edge source equality vs git (version numbers only)
- Local Docker compose schema parity
- Private user row contents (intentionally skipped)

## Diagram count in documentation set

Mermaid diagrams appear in chapters 3, 4, 5, and 7 (startup sequence, stack, architecture, ER). Additional flowcharts in architecture chapter. Approximate total: **8** mermaid diagrams across chapter files (plus duplicates when assembled into the complete manual).

## Feature count documented

**21** feature catalog entries in chapter 8 (including tooling/utilities/placeholders).

## Print / PDF status

| Artifact | Status |
|----------|--------|
| `docs/codebase-manual/COMPLETE_CODEBASE_MANUAL.md` | Created (~125 KB) |
| `docs/codebase-manual/print/COMPLETE_CODEBASE_MANUAL.html` | Created (~178 KB), embedded CSS, Letter |
| `docs/codebase-manual/print/COMPLETE_CODEBASE_MANUAL.pdf` | Created via Chrome `--headless=new --print-to-pdf` (~2.2 MB) |
| `docs/codebase-manual/print/PRINT_INSTRUCTIONS.md` | Created (manual reprint steps) |

Mermaid blocks are preserved as code in HTML/PDF (not rasterized to SVG).

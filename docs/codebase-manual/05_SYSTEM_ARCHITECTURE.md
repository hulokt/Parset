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

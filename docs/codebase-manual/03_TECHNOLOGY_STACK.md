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

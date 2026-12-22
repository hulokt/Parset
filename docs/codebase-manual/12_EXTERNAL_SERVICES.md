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

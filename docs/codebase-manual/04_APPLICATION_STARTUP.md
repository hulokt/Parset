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

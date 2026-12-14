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

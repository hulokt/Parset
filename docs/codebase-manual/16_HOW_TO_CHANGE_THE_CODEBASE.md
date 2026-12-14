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

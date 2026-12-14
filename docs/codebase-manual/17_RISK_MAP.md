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

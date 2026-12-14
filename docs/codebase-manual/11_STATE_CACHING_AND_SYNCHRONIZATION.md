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

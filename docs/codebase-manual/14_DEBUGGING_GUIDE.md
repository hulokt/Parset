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

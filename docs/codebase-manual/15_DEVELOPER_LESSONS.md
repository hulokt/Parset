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

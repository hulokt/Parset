# Parset Codebase Manual

Temporary onboarding documentation for the **Parset** application (repository folder name: `SatLog`).

**Generated:** 2026-07-12  
**Git commit:** `1856096f07796206abffd95c440148055fe25aca`  
**Scope:** Evidence-based documentation of the repository and connected Supabase project. No production code was modified.

## How to read this

1. New developers: start at [01_DISCOVERY_PLAN.md](01_DISCOVERY_PLAN.md) and continue in order through chapter 15.
2. Experienced developers: use chapters 06–12 as reference; use [19_CODE_REFERENCE.md](19_CODE_REFERENCE.md) and [18_GLOSSARY.md](18_GLOSSARY.md) for lookup.
3. Printable book: [COMPLETE_CODEBASE_MANUAL.md](COMPLETE_CODEBASE_MANUAL.md) or [print/COMPLETE_CODEBASE_MANUAL.html](print/COMPLETE_CODEBASE_MANUAL.html).

## Chapter index

| # | File | Topic |
|---|------|--------|
| 1 | [01_DISCOVERY_PLAN.md](01_DISCOVERY_PLAN.md) | Discovery scope and checklist |
| 2 | [02_REPOSITORY_INVENTORY.md](02_REPOSITORY_INVENTORY.md) | Top-level layout |
| 3 | [03_TECHNOLOGY_STACK.md](03_TECHNOLOGY_STACK.md) | Languages, frameworks, services |
| 4 | [04_APPLICATION_STARTUP.md](04_APPLICATION_STARTUP.md) | Boot sequence |
| 5 | [05_SYSTEM_ARCHITECTURE.md](05_SYSTEM_ARCHITECTURE.md) | Architecture diagrams |
| 6 | [06_ROUTES_AND_ENTRY_POINTS.md](06_ROUTES_AND_ENTRY_POINTS.md) | Pages, APIs, scripts |
| 7 | [07_DATABASE_AND_STORAGE.md](07_DATABASE_AND_STORAGE.md) | Schema, RLS, storage |
| 8 | [08_FEATURE_CATALOG.md](08_FEATURE_CATALOG.md) | Feature inventory |
| 9 | [09_FEATURE_WALKTHROUGHS.md](09_FEATURE_WALKTHROUGHS.md) | End-to-end flows |
| 10 | [10_AUTHENTICATION_AND_SECURITY.md](10_AUTHENTICATION_AND_SECURITY.md) | Auth and permissions |
| 11 | [11_STATE_CACHING_AND_SYNCHRONIZATION.md](11_STATE_CACHING_AND_SYNCHRONIZATION.md) | State and caches |
| 12 | [12_EXTERNAL_SERVICES.md](12_EXTERNAL_SERVICES.md) | Supabase, Ably, Groq, etc. |
| 13 | [13_BUILD_TEST_AND_DEPLOYMENT.md](13_BUILD_TEST_AND_DEPLOYMENT.md) | Build, test, deploy |
| 14 | [14_DEBUGGING_GUIDE.md](14_DEBUGGING_GUIDE.md) | Project-specific debugging |
| 15 | [15_DEVELOPER_LESSONS.md](15_DEVELOPER_LESSONS.md) | Guided course |
| 16 | [16_HOW_TO_CHANGE_THE_CODEBASE.md](16_HOW_TO_CHANGE_THE_CODEBASE.md) | Safe change patterns |
| 17 | [17_RISK_MAP.md](17_RISK_MAP.md) | Fragile / high-risk areas |
| 18 | [18_GLOSSARY.md](18_GLOSSARY.md) | Terms |
| 19 | [19_CODE_REFERENCE.md](19_CODE_REFERENCE.md) | Symbol index |
| 20 | [20_VERIFICATION_REPORT.md](20_VERIFICATION_REPORT.md) | Verification pass |
| — | [UNCERTAIN_FINDINGS.md](UNCERTAIN_FINDINGS.md) | Unproven items |
| — | [COMPLETE_CODEBASE_MANUAL.md](COMPLETE_CODEBASE_MANUAL.md) | Combined printable manual |

## Product one-liner

Parset is a Vite + React single-page application for SAT preparation: students log mistakes, practice from a local question catalog, take quizzes, review history, view analytics, schedule calendar events, earn rank points, manage an account, and chat in realtime. Backend services are provided by Supabase (Auth, Postgres, Storage, Edge Functions), with Ably for chat transport and Groq for AI analysis.

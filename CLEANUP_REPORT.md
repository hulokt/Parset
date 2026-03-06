# Cleanup Report

## Scope

**Pass 1:** Items identified as high-confidence unused or clearly superseded duplicates with a confirmed active replacement.

**Pass 2:** Non-auto-used SQL scripts (manual maintenance, not loaded by app or infra) and all info/readme files except this report.

Not touched:

- SQL files under `infra/volumes/db/` (used by Docker init)
- backup/auth/deployment files with operational risk
- broader refactors or behavior changes

## SQL File Classification

| File | Category | Reason |
|------|----------|--------|
| `infra/volumes/db/init/01-schema.sql` | Auto-used | Mounted by Docker init |
| `infra/volumes/db/init/02-backups.sql` | Auto-used | Mounted by Docker init |
| `infra/volumes/db/init/03-backup_history.sql` | Auto-used | Mounted by Docker init |
| `infra/volumes/db/roles.sql` | Auto-used | Mounted by Docker init |
| `infra/volumes/db/jwt.sql` | Auto-used | Mounted by Docker init |
| `optimize-snapshot-function.sql` | Manual patch | Deleted – not referenced by app or infra |
| `fix-snapshot-function.sql` | Manual patch | Deleted – not referenced by app or infra |
| `test-backup-functions.sql` | Manual test harness | Deleted – not referenced by app or infra |
| `setup-database.sql` | Manual Supabase setup | Deleted – run manually in SQL Editor, not auto-used |

## Permanently Deleted Files

**Pass 1:**
- `src/components/MembershipSection.jsx`
- `src/components/Header.jsx`
- `src/hooks/useScrollAnimation.js`
- `src/components/AnimatedList.css`
- `src/pages/TermsOfServicePage.jsx`

**Pass 2:**
- `optimize-snapshot-function.sql`
- `fix-snapshot-function.sql`
- `test-backup-functions.sql`
- `setup-database.sql`
- `CLEANUP_AUDIT.md`
- `SIDEBAR_MODERNIZATION.md`
- `GOOGLE_OAUTH_SETUP.md`

## Edited Files

- `src/components/SidebarLayout.jsx`
- `src/components/Homepage.jsx`
- `src/App.jsx`

## Dead Code Removed From Active Files

### `src/components/SidebarLayout.jsx`

- Removed unused import:
  - `DarkModeToggle`

### `src/components/Homepage.jsx`

- Removed unused imports:
  - `Target`
  - `BarChart`
  - `ContainerTextFlip`

### `src/App.jsx`

- Removed unused variable:
  - `isProd`
- Removed unused destructured auth value:
  - `authLoading`
- Removed unused sign-in result binding:
  - `loggedInUser`

## Imports Updated Because Of Cleanup

- `src/components/SidebarLayout.jsx`
  - removed `DarkModeToggle` import
- `src/components/Homepage.jsx`
  - simplified `lucide-react` import to only `ArrowRight`
  - removed `ContainerTextFlip` import
- `src/App.jsx`
  - no import-path changes were required; only unused local values were removed

## Validation Commands Run

### IDE Diagnostics

- Command/tool: `ReadLints` on edited files
- Result: `No linter errors found`

### Typecheck

- Status: `Not run`
- Reason: no `typecheck` script is defined in `package.json`

### Lint

- Status: `Not run`
- Reason: no `lint` script is defined in `package.json`

### Tests

- Status: `Not run`
- Reason:
  - no `test` script is defined in `package.json`
  - no test files were present in the repo audit

### Build

- Command: `npm run build`
- Result: `Success`
- Notes:
  - build completed successfully
  - Vite emitted non-blocking warnings about chunk size and a dynamic/static import overlap for `QuestionLogger.jsx`
  - build also emitted a non-blocking Browserslist age warning and a PostCSS warning

## Cleanup-Related Breakage

- None found
- No broken imports were introduced by the deletions
- Production build succeeded after cleanup

## Remaining Manual-Review Items

- `src/components/QuestionBank.jsx` – duplicate/superseded candidate
- `vitest.config.js` – test scaffolding exists without tests or setup file
- `public/auth-callback-redirect.html` – possibly stale GitHub Pages redirect; auth/deploy risk
- `src/contexts/AuthContext.tsx` – contains debug logging
- `src/App.jsx` – protected-route debug logging remains

## Final Status

- **Pass 1 & 2** completed
- Files were permanently deleted, not archived
- Build re-validated after Pass 2: **Success**
- Working behavior preserved

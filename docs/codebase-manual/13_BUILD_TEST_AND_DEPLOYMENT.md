# Chapter 13 — Build, Test, and Deployment

Only commands verified from `package.json` and configs are listed.

## Dependency installation

```bash
npm install
```

Uses `package-lock.json`. Requires Node compatible with Vite 5.

## Environment setup

1. Copy secrets into `.env.local` (file is gitignored; **no** `.env.example` in repo).
2. Minimum client vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
3. For catalog scripts / edge local testing: service role, Groq, Ably as needed.
4. Optional: start `infra/docker-compose.yml` for local Supabase.

## Local development

```bash
npm run dev
```

Runs Vite; opens app with HMR. Points at whatever Supabase URL is in env (hosted or local).

## Production build

```bash
npm run build
```

- Vite production build → `dist/`
- Terser minify; drops `console.log` / `console.info` / `console.debug`
- Manual chunks: react-vendor, charts, pdf-utils, ui-icons, motion, data-libs, supabase

Preview locally:

```bash
npm run preview
```

## Type checking

No `tsc --noEmit` script in `package.json`. Mixed JS/TS checked primarily by the editor / Vite transform. **Do not invent a typecheck command** that is not in the repo.

## Linting / formatting

- ESLint packages exist in `devDependencies`.
- **No `.eslintrc*` file found** at inspection time.
- No Prettier config found.
- Therefore no verified `npm run lint` script.

## Unit / integration tests

```bash
npm test          # vitest run
npm run test:watch
```

Config: `vitest.config.js` expects `./src/test/setup.js`.  
**At documentation time:** setup file missing; **no** `*.test.*` / `*.spec.*` files found. Expect failure or empty suite until tests are added.

## End-to-end tests

No Playwright app E2E config. Playwright is used by catalog scraping scripts.

## In-app verification

Admin **System Test Lab** (`/system-test-lab`) runs live tests against Supabase. This is the project’s practical regression harness today.

## Catalog code generation

```bash
npm run catalog:build
npm run catalog:fetch-id-map
npm run settele:fill-videos
```

Regenerates or enriches `src/data/catalog/**` and related maps. Treat generated catalog modules as build artifacts of the pipeline (still committed for runtime).

## Database migration workflow

- Remote migrations exist in the Supabase project (see chapter 7 names).
- **No in-repo `supabase/migrations` folder** — developers must use Supabase CLI linked to the project (or dashboard) for schema changes.
- Helper SQL only: `scripts/migrate-catalog-to-v1.sql`, `infra/db/*`.

## Deployment process

```bash
npm run predeploy   # build + copy public/CNAME into dist
npm run deploy      # gh-pages -d dist -b gh-pages
```

| Step | Detail |
|------|--------|
| Host | GitHub Pages branch `gh-pages` |
| Domain | Match the hostname in `public/CNAME` to the origin in `supabase/functions/_shared/webOrigin.js` and the `homepage` URL in `package.json`. |
| SPA routes | `404.html` + `index.html` decode script |
| Edge functions | **Not** deployed by `npm run deploy` — deploy via Supabase CLI/dashboard separately |

## Preview / production environments

| Env | SPA | Backend |
|-----|-----|---------|
| Local | `vite` | `.env.local` target |
| Production | GitHub Pages | Hosted Supabase |

No Vercel/Netlify project configs found.

## Rollback

- SPA: revert `gh-pages` branch / redeploy previous commit’s `dist`.
- Edge: redeploy previous function version in Supabase.
- DB: migrate down only with explicit ops process — **no automated rollback documented in-repo**.

## Verification after deployment

1. Open `/home` on the production origin defined by `webOrigin`.
2. Deep-link a protected path while logged out → login redirect (SPA fallback works)
3. Login → `/questionBank` loads catalog
4. Create tiny quiz → appears in `/history`
5. If chat/AI changed: send message / run analysis
6. Confirm edge function versions in Supabase match intended release

## Missing from repo (documented honestly)

- CI workflows (folder empty)
- `.env.example`
- Unit test suite
- Automated edge deploy script in npm

# Uncertain Findings

Items that could not be fully proven from repository code and read-only inspections.

---

### U1 — Whether `VITE_ADMIN_PASSWORD` is still used

- **Unclear (mostly resolved):** Is this env var referenced by application code?
- **Inspected:** Grep for `ADMIN_PASSWORD` across repo excluding `node_modules`/`dist` (verification pass).
- **Evidence:** Name appeared in local env listing during discovery; **no matches** in `src/`, `scripts/`, or `supabase/` — only documentation mentions remain.
- **Why still listed:** Ops may still keep the unused secret in `.env.local`; confirm before deleting from password managers.
- **Verify:** Remove from `.env.local` if unused; search again after future commits.

---

### U2 — Completeness of remote schema vs app expectations

- **Unclear:** Are there views, private schemas, or policies not visible via the queries used?
- **Inspected:** `list_tables` public+storage; `pg_policies` public; `pg_proc` public; buckets.
- **Evidence:** Solid coverage of `public` tables the app touches.
- **Why uncertain:** Auth schema internals, storage policies SQL, and non-public schemas were not fully dumped.
- **Verify:** Supabase dashboard → Authentication/Storage policies; `\dp` in SQL for storage.

---

### U3 — Exact chat INSERT grants for authenticated role

- **Unclear:** Can a malicious client insert into `chat_messages` directly?
- **Inspected:** `pg_policies` — SELECT policies on messages; writes implemented in edge.
- **Evidence:** No INSERT policy listed for `chat_messages` in public policies dump.
- **Why uncertain:** Grants/default privileges or SECURITY DEFINER paths might differ; need explicit privilege check.
- **Verify:** As authenticated user in SQL/API attempt insert (in staging); review `information_schema.role_table_grants`.

---

### U4 — CI status

- **Unclear:** Is any GitHub Action used outside this repo folder?
- **Inspected:** `.github/` — no workflow files found.
- **Evidence:** Empty workflows.
- **Why uncertain:** Could exist only on GitHub UI without files (unlikely) or in another repo.
- **Verify:** GitHub repo Actions tab.

---

### U5 — Production edge function source drift

- **Unclear:** Do deployed edge bundles exactly match `supabase/functions` in commit `1856096`?
- **Inspected:** MCP `list_edge_functions` shows ACTIVE versions; local source present.
- **Evidence:** Functions exist both places; SHA/version numbers differ by function.
- **Why uncertain:** No automated deploy-from-git proof in npm scripts.
- **Verify:** `supabase functions download` / compare dashboard source to git.

---

### U6 — Marketing page depth

- **Unclear:** Which marketing pages are substantive vs thin placeholders?
- **Inspected:** Routes exist; files exist for each marketing path.
- **Evidence:** Not every marketing page was line-audited for content quality.
- **Why uncertain:** Documentation prioritized product data paths.
- **Verify:** Open each marketing route locally and review copy.

---

### U7 — Teacher accounts / study plan features in Notes.txt

- **Unclear:** Any partial implementation?
- **Inspected:** `Notes.txt`; routes for study-plans are marketing pages; no teacher role table.
- **Evidence:** No teacher schema; study-plans is marketing page.
- **Why uncertain:** Partial UI experiments could exist under different names.
- **Verify:** Search `teacher`, `questionnaire`, `study plan` in `src/`.

---

### U8 — Dark mode future intent

- **Unclear:** Will dark mode return?
- **Inspected:** `DarkModeContext.jsx` forces off.
- **Evidence:** Provider still mounted.
- **Why uncertain:** Product decision, not technical.
- **Verify:** Ask product owner before removing context.

---

### U9 — Local Docker stack parity

- **Unclear:** Does `infra/docker-compose.yml` match hosted schema?
- **Inspected:** Compose services list; minimal `infra/db` SQL.
- **Evidence:** Not a full schema dump for local.
- **Why uncertain:** Local stack may be outdated relative to remote migrations.
- **Verify:** Run compose and compare `list_tables` to hosted.

---

### U10 — PDF generation tooling availability

- **Resolved:** Local Google Chrome headless successfully wrote `print/COMPLETE_CODEBASE_MANUAL.pdf` without adding project dependencies.
- **Inspected:** Chrome path under Program Files; `--headless=new --print-to-pdf`.
- **Remaining note:** Mermaid diagrams are not converted to SVG images in the PDF.

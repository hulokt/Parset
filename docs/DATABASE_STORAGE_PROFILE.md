# Database Storage Profile

**Derived from raw SQL storage-profile dump exported from Supabase.**

**Purpose:** Storage-only analysis of table sizes, row sizes, JSONB/TOAST usage, and likely storage waste. No runtime behavior, no code flow. Numbers and observations come only from the provided dump.

---

## SECTION 1 — Executive Overview

### What This Dump Contains

This storage profile is built from exported SQL query results that capture:

- **Table size** — Total relation size (table + indexes + TOAST) per `public` table
- **Index size** — Space used by indexes
- **TOAST size** — Space used by The Oversized-Attribute Storage Technique (large values moved out-of-line)
- **Row size** — Per-row and per-column byte estimates
- **user_data breakdown** — Size by `data_type` (JSONB `data` column)
- **Largest rows** — Samples of the biggest rows in key tables
- **Column heaviness** — Average bytes for heavy JSONB columns
- **JSONB columns** — Which columns are JSONB
- **TOAST usage** — Which tables rely most on TOAST

### Storage Cost Types Visible

| Type | What it measures |
|------|------------------|
| **Table size** | Heap (main row storage) only |
| **Index size** | B-tree and other indexes |
| **TOAST size** | Large column values stored out-of-line (typically text, JSONB, bytea) |
| **Total size** | Table + indexes + TOAST |
| **Row size** | Bytes per row (total or per-column) |
| **JSONB size** | Size of `user_data.data`, `backups.snapshot`, `backup_history.data` |
| **Bucket/object size** | Not present in dump — no storage bucket data provided |

---

## SECTION 2 — Table Storage Summary

### Every App Table (from dump)

| Table | Estimated Rows | Total Size | Table Size | Index Size | TOAST Size |
|-------|----------------|------------|------------|------------|------------|
| backup_history | -1 | 709 MB | 8 kB | 80 kB | 709 MB |
| user_data | 21 | 55 MB | 32 kB | 64 kB | 55 MB |
| backups | -1 | 17 MB | 8 kB | 48 kB | 17 MB |
| user_questions | 309 | 15 MB | 472 kB | 120 kB | 15 MB |
| catalog_questions | 50 | 592 kB | 112 kB | 104 kB | 352 kB |
| newsletter_subscribers | -1 | 64 kB | 8 kB | 48 kB | 8 kB |
| admins | 1 | 24 kB | 8 kB | 16 kB | 0 |
| user_stats | 0 | 16 kB | 0 | 16 kB | 0 |

*Note: `estimated_rows: -1` indicates the dump did not provide a row count for that table.*

### Interpretation

- **backup_history (709 MB)** — Largest table. Almost all size is TOAST (99.99%), i.e. large JSONB `data` column. Likely many full backup snapshots stored repeatedly.
- **user_data (55 MB)** — Second largest. 21 rows, ~2.6 MB average per row. TOAST is 99.77% of total. Heavy JSONB `data` blobs.
- **backups (17 MB)** — Third. Same pattern: small heap, large TOAST from `snapshot` JSONB.
- **user_questions (15 MB)** — 309 rows. TOAST 96% of total; large `passagetext`, `explanation`, `answerchoices`, images.
- **catalog_questions (592 kB)** — 50 rows. 59% TOAST.
- **newsletter_subscribers, admins, user_stats** — Very small; negligible.

---

## SECTION 3 — Average Row Size Summary

### From Dump (where row count available)

| Table | Row Count | Avg Total Bytes/Row | Avg Table Bytes/Row |
|-------|-----------|--------------------|---------------------|
| user_data | 21 | 2,754,072 | 1,560 |
| user_questions | 309 | 52,333 | 1,564 |
| catalog_questions | 50 | 12,124 | 2,294 |
| admins | 1 | 24,576 | 8,192 |
| user_stats | 0 | 0 | 0 |
| backup_history | -1 | (not valid) | (not valid) |
| backups | -1 | (not valid) | (not valid) |
| newsletter_subscribers | -1 | (not valid) | (not valid) |

### Why This Matters

- **user_data**: ~2.75 MB per row on average. With 21 rows, most bytes are in a few very large rows. Indicates oversized JSONB payloads.
- **user_questions**: ~52 KB per row. High for question rows; likely passage text, images, and JSONB answer choices.
- **catalog_questions**: ~12 KB per row. Moderate for question rows with passage/explanation.
- **backup_history, backups**: Row counts not provided in dump; per-row averages not computed. Total size indicates very large rows (full snapshots).

---

## SECTION 4 — user_data Analysis

### By data_type (from dump)

| data_type | Row Count | Total Bytes | Avg Bytes/Row | Max Bytes | Min Bytes |
|-----------|-----------|-------------|---------------|-----------|-----------|
| sat_master_log_questions | 2 | 14,130,542 | 7,065,271 | 8,533,320 | 5,597,222 |
| user_questions | 1 | 7,590,784 | 7,590,784 | 7,590,784 | 7,590,784 |
| sat_master_log_all_quizzes | 7 | 6,873,480 | 981,926 | 4,770,630 | 5 |
| sat_master_log_question_answers | 6 | 3,786 | 631 | 1,506 | 5 |
| sat_master_log_catalog_questions | 1 | 937 | 937 | 937 | 937 |
| sat_master_log_calendar_events | 4 | 492 | 123 | 260 | 5 |

### Heaviest data_type Values

1. **sat_master_log_questions** — 2 rows, ~14.1 MB total, avg ~7 MB/row, max 8.5 MB. Very heavy; question arrays with full question objects (passage, images, etc.).
2. **user_questions** — 1 row, ~7.4 MB. Single large JSONB blob; likely legacy or duplicate of user_questions table content.
3. **sat_master_log_all_quizzes** — 7 rows, ~6.7 MB total. High variance: max 4.7 MB, min 5 bytes. Active quiz users have large quiz history blobs.

### Why Problematic

- Question blobs (sat_master_log_questions, user_questions) store full question payloads including passage text and images. Same questions may exist in `user_questions` table → duplication.
- Quiz history stores full quiz objects with embedded questions, multiplying size.
- `user_questions` as a data_type in user_data appears to duplicate the relational `user_questions` table.

---

## SECTION 5 — Largest Rows Analysis

### user_data (largest 5 from dump)

| data_type | data_size_bytes | user_id |
|-----------|------------------|---------|
| sat_master_log_questions | 8,533,320 (~8.3 MB) | 6aab6383-... |
| user_questions | 7,590,784 (~7.4 MB) | 90937b78-... |
| sat_master_log_questions | 5,597,222 (~5.5 MB) | 90937b78-... |
| sat_master_log_all_quizzes | 4,770,630 (~4.7 MB) | 6aab6383-... |
| sat_master_log_all_quizzes | 1,811,528 (~1.8 MB) | 90937b78-... |

**Pattern:** Large question arrays and quiz arrays. Rows in the 5–8 MB range are common for power users.

### backups (largest rows from dump)

| data_type | snapshot_size_bytes | user_id |
|-----------|---------------------|---------|
| sat_master_log_questions | 8,533,320 (~8.3 MB) | 6aab6383-... |
| sat_master_log_all_quizzes | 4,770,630 (~4.7 MB) | 6aab6383-... |
| user_questions | 4,165,628 (~4.1 MB) | 6aab6383-... |
| catalog_questions_table | 73,198 (~71 kB) | 6aab6383-... |
| sat_master_log_catalog_questions | 937 | 6aab6383-... |
| sat_master_log_calendar_events | 5 | 6aab6383-... |
| sat_master_log_question_answers | 5 | 6aab6383-... |

**Pattern:** Direct mirror of user_data snapshots. Largest rows match user_data sizes. 7 rows per user; each is a full snapshot of one data type.

### backup_history (sample from dump)

All sampled rows have `source_table: "backups"`, `row_count: 7`, `data_size_bytes: 20,390,964` (~19 MB) or 20,389,004 or 12,951,440 (one recent 12 MB entry). 27 entries shown; timestamps span 2025-10-29 to 2026-03-08.

**Pattern:** Each system snapshot is ~19–20 MB. Multiple snapshots taken in short intervals (e.g. several within minutes on 2025-10-29). Total 709 MB with ~27 sampled → likely 35+ snapshots or more if sample is partial.

### catalog_questions (largest 5 from dump)

| row_size_bytes | id |
|----------------|-----|
| 8,953 | catalog-1765179013829-591487-0 |
| 6,998 | catalog-1765167283936-493166-0 |
| 6,937 | catalog-1765179854605-49026-0 |
| 6,536 | catalog-1765179813874-777110-0 |
| 6,493 | catalog-1765179992612-762691-0 |

**Pattern:** Max ~9 KB per row. Reading & Writing questions with passage text and explanation. Not suspicious for question rows.

### user_questions (largest 5 from dump)

| row_size_bytes | id |
|----------------|-----|
| 468,148 (~457 kB) | 1754948099267-230940-196 |
| 358,577 (~350 kB) | 1755136836126-976901 |
| 357,012 (~349 kB) | 1754948099267-511983-107 |
| 336,334 (~328 kB) | 1754948099267-628308-38 |
| 331,073 (~323 kB) | 1754948099267-302288-39 |

**Pattern:** Largest rows 300–460 KB. Likely passage text, explanation, and/or embedded images (base64 or long text). These are question rows; images in passageimage/explanationimage drive size.

---

## SECTION 6 — Column Heaviness Analysis

### Average bytes per heavy column (from dump)

| Table | Column | Avg Bytes |
|-------|--------|-----------|
| user_data | data | 1,361,906 |
| backups | snapshot | 2,506,246 |
| backup_history | data | 20,150,853 |

### Interpretation

- **user_data.data**: ~1.36 MB average per row. Confirms huge JSONB blobs.
- **backups.snapshot**: ~2.5 MB average. Snapshots are full copies of user_data blobs.
- **backup_history.data**: ~20 MB average per row. Each history row is a full system snapshot (all backups table content). This is the main storage driver.

Storage is dominated by these JSONB columns. Table heaps and indexes are tiny; almost all space is in TOAST from these columns.

---

## SECTION 7 — JSONB and TOAST Analysis

### Tables with JSONB (from dump)

| Table | Column |
|-------|--------|
| backup_history | data |
| backups | snapshot |
| catalog_questions | answerchoices |
| user_data | data |
| user_questions | answerchoices |

### TOAST dependency (from dump)

| Table | Total Bytes | TOAST Bytes | TOAST % of Total |
|-------|-------------|-------------|------------------|
| backup_history | 743,235,584 | 743,145,472 | 99.99% |
| user_data | 57,835,520 | 57,704,448 | 99.77% |
| backups | 18,309,120 | 18,251,776 | 99.69% |
| user_questions | 16,171,008 | 15,532,032 | 96.05% |
| catalog_questions | 606,208 | 360,448 | 59.46% |
| newsletter_subscribers | 65,536 | 8,192 | 12.50% |
| admins | 24,576 | 0 | 0% |
| user_stats | 16,384 | 0 | 0% |

### Interpretation

- **backup_history, user_data, backups**: ~100% TOAST. JSONB `data`/`snapshot` columns exceed inline storage limit; values stored in TOAST.
- **user_questions**: 96% TOAST. Large passagetext, explanation, answerchoices, passageimage, explanationimage.
- **catalog_questions**: 59% TOAST. Moderate use from passage/explanation and answerchoices.
- **admins, user_stats**: No TOAST; small rows.

### Implications

- Most storage cost is in a few large JSONB/text columns.
- Compression in TOAST helps but cannot offset the volume of duplicated full snapshots.
- Reducing JSONB payload size (e.g. stripping images, shortening text) would directly reduce TOAST and total size.

---

## SECTION 8 — Storage Bucket Analysis

**No bucket or object data is present in the provided dump.**

Supabase Storage (buckets, objects, object sizes) was not exported. The app documentation indicates no storage buckets are used for uploads; images are base64 or URLs in table columns. So bucket usage is likely zero or negligible, but this cannot be confirmed from the dump.

---

## SECTION 9 — Probable Storage Waste Signals

Based only on the dump:

| Signal | Evidence |
|--------|----------|
| **backup_history bloat** | 709 MB total; each row ~20 MB; many snapshots with identical or near-identical content (backups table snapshot). 27+ entries in sample, many within minutes. |
| **Duplicate question storage** | user_data.sat_master_log_questions (~14 MB) + user_data.user_questions (~7.4 MB) overlap with user_questions table (15 MB). Same logical data in multiple places. |
| **Full snapshot duplication** | backups table (17 MB) holds snapshots; backup_history (709 MB) holds full snapshots of backups. Triple storage: source tables → backups → backup_history. |
| **Oversized user_data rows** | Rows up to 8.5 MB; avg ~2.75 MB. Question and quiz arrays with full embedded objects. |
| **Oversized user_questions rows** | Rows up to 457 KB; likely passage/explanation + images. |
| **TOAST-heavy structures** | backup_history, user_data, backups, user_questions all 96–100% TOAST. Indicates many oversized payloads. |
| **Backup cadence** | Multiple snapshots within minutes (2025-10-29 sample) suggests high snapshot frequency or retries, multiplying storage. |

---

## SECTION 10 — Top Priorities for Storage Optimization

Ranked by severity (based only on dump):

| Priority | Concern | Approx. Impact |
|----------|---------|----------------|
| 1 | **backup_history** | 709 MB; main cost; full snapshots stored repeatedly |
| 2 | **user_data question blobs** | 55 MB; sat_master_log_questions + user_questions data_types; duplication with user_questions table |
| 3 | **backups table** | 17 MB; redundant with source tables; also snapshot source for backup_history |
| 4 | **user_questions large rows** | 15 MB; 300–460 KB rows; passage/explanation/images |
| 5 | **user_data quiz blobs** | sat_master_log_all_quizzes up to 4.7 MB per user; full quiz+question payloads |
| 6 | **catalog_questions** | 592 kB; lower priority but 50 rows at ~12 KB each |

---

## SECTION 11 — Raw Appendix

### Largest tables (by total size)

| Table | Total Bytes | Total Pretty |
|-------|-------------|--------------|
| backup_history | 743,235,584 | 709 MB |
| user_data | 57,835,520 | 55 MB |
| backups | 18,309,120 | 17 MB |
| user_questions | 16,171,008 | 15 MB |
| catalog_questions | 606,208 | 592 kB |

### Largest average row sizes (where available)

| Table | Rows | Avg Bytes/Row |
|-------|------|---------------|
| user_data | 21 | 2,754,072 |
| user_questions | 309 | 52,333 |
| catalog_questions | 50 | 12,124 |

### Heaviest user_data data_type values

| data_type | Total Bytes | Avg Bytes |
|-----------|-------------|-----------|
| sat_master_log_questions | 14,130,542 | 7,065,271 |
| user_questions | 7,590,784 | 7,590,784 |
| sat_master_log_all_quizzes | 6,873,480 | 981,926 |

### Largest individual rows (user_data)

| data_type | data_size_bytes |
|-----------|-----------------|
| sat_master_log_questions | 8,533,320 |
| user_questions | 7,590,784 |
| sat_master_log_questions | 5,597,222 |
| sat_master_log_all_quizzes | 4,770,630 |

### Largest individual rows (backup_history sample)

| data_size_bytes | source_table |
|-----------------|--------------|
| 20,390,964 | backups |
| 12,951,440 | backups (one recent) |

### Bucket totals

*Not present in dump. Unknown.*

### TOAST-heavy tables

| Table | TOAST % |
|-------|---------|
| backup_history | 99.99% |
| user_data | 99.77% |
| backups | 99.69% |
| user_questions | 96.05% |
| catalog_questions | 59.46% |

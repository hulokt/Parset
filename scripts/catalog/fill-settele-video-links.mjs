#!/usr/bin/env node
/**
 * One-off / batch: fill catalog_questions.explanation_video_url from Settele library
 * for rows that have question_bank_item_id but no video URL yet.
 *
 * Env: SUPABASE_URL or VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * Optional: BATCH (max catalog rows to attempt this run; default = all candidates)
 *
 * Run: npm run settele:fill-videos
 */

import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright';

const NO_RESULTS_RE = /sorry,\s*your\s*search\s*returned\s*no\s*results/i;

function normalizeWatchUrl(href) {
  if (!href || typeof href !== 'string') return null;
  let u = href.trim();
  if (!u) return null;
  if (u.startsWith('//')) u = `https:${u}`;
  else if (!/^https?:\/\//i.test(u)) {
    u = `https://setteletutoring.com${u.startsWith('/') ? u : `/${u}`}`;
  }
  try {
    const url = new URL(u);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\//, '').split('/')[0]?.split('?')[0] ?? '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return `https://www.youtube.com/watch?v=${id}`;
      return null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return `https://www.youtube.com/watch?v=${v}`;
      const m = url.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{11})/);
      if (m) return `https://www.youtube.com/watch?v=${m[1]}`;
    }
  } catch {
    return null;
  }
  return null;
}

function createSupabase() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL (or VITE_SUPABASE_URL) or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function videoUrlEmpty(v) {
  return v == null || String(v).trim() === '';
}

/**
 * @param {import('playwright').Page} page
 * @param {string} satId
 * @param {number} waitMs
 */
async function lookupSetteleWatchUrl(page, satId, waitMs) {
  await page.goto('https://setteletutoring.com/library', {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
  await page.waitForLoadState('networkidle', { timeout: 90000 }).catch(() => {});

  await page.getByText('Search the Question Bank').first().click({ timeout: 45000 });

  const searchInput = page.locator('input').last();
  await searchInput.waitFor({ state: 'visible', timeout: 45000 });
  await searchInput.fill('');
  await searchInput.fill(satId);

  await page.getByRole('button', { name: /^search$/i }).click({ timeout: 30000 });

  const youtubeLink = page.getByRole('link', { name: /youtube explanation/i });
  const deadline = Date.now() + waitMs;

  while (Date.now() < deadline) {
    const noResults = await page
      .getByText(NO_RESULTS_RE)
      .first()
      .isVisible()
      .catch(() => false);
    if (noResults) return { kind: 'no_video' };

    const n = await youtubeLink.count();
    if (n > 0) {
      const visible = await youtubeLink.first().isVisible().catch(() => false);
      if (visible) {
        const rawHref = await youtubeLink.first().getAttribute('href');
        const watchUrl = normalizeWatchUrl(rawHref);
        if (watchUrl) return { kind: 'found', watchUrl };
        return { kind: 'no_video' };
      }
    }
    await page.waitForTimeout(350);
  }
  return { kind: 'failed', reason: 'timeout waiting for Settele result UI' };
}

async function main() {
  const batchCap = process.env.BATCH ? Math.max(1, Number(process.env.BATCH)) : Infinity;
  const waitMs = 45000;

  const supabase = createSupabase();
  const browser = await chromium.launch({ headless: true });

  let remaining =
    batchCap === Infinity ? Number.MAX_SAFE_INTEGER : Math.floor(batchCap);
  let attempted = 0;
  let rangeStart = 0;
  const pageSize = 200;

  try {
    while (remaining > 0) {
      const rangeEnd = rangeStart + pageSize - 1;
      const { data: pageRows, error } = await supabase
        .from('catalog_questions')
        .select('id, question_bank_item_id, explanation_video_url')
        .not('question_bank_item_id', 'is', null)
        .order('id', { ascending: true })
        .range(rangeStart, rangeEnd);

      if (error) {
        console.error('Supabase select error:', error.message);
        process.exit(1);
      }
      if (!pageRows?.length) break;

      for (const row of pageRows) {
        if (remaining <= 0) break;

        const sat = String(row.question_bank_item_id ?? '').trim();
        if (!sat || !videoUrlEmpty(row.explanation_video_url)) continue;

        console.log(`processing SAT ID ${sat} (catalog_questions.id=${row.id})`);

        const pwPage = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
        let result;
        try {
          result = await lookupSetteleWatchUrl(pwPage, sat, waitMs);
        } catch (e) {
          const msg = e && typeof e === 'object' && 'message' in e ? e.message : String(e);
          console.log(`lookup failed SAT ${sat}: ${msg}`);
          result = { kind: 'failed', reason: msg };
        } finally {
          await pwPage.close();
        }

        attempted += 1;
        remaining -= 1;

        if (result.kind === 'no_video') {
          console.log(`no video found SAT ${sat}`);
          continue;
        }

        if (result.kind === 'failed') {
          console.log(`lookup failed SAT ${sat}: ${result.reason}`);
          continue;
        }

        const { data: fresh, error: freshErr } = await supabase
          .from('catalog_questions')
          .select('explanation_video_url')
          .eq('id', row.id)
          .maybeSingle();

        if (freshErr) {
          console.log(`lookup failed SAT ${sat}: could not re-read row (${freshErr.message})`);
          continue;
        }

        if (!videoUrlEmpty(fresh?.explanation_video_url)) {
          console.log(`skip SAT ${sat}: explanation_video_url already set`);
          continue;
        }

        const { error: upErr } = await supabase
          .from('catalog_questions')
          .update({
            explanation_video_url: result.watchUrl,
            lastupdated: new Date().toISOString(),
          })
          .eq('id', row.id);

        if (upErr) {
          console.log(`lookup failed SAT ${sat}: update error ${upErr.message}`);
          continue;
        }

        console.log(`found URL ${result.watchUrl} — saved to catalog_questions.id=${row.id}`);
      }

      rangeStart += pageRows.length;
      if (pageRows.length < pageSize) break;
    }
  } finally {
    await browser.close();
  }

  console.log(`done; attempted ${attempted} lookup(s) this run`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

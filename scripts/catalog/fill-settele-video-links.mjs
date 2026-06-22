#!/usr/bin/env node
/**
 * Scrapes Settele's question bank for YouTube explanation links.
 * Writes scripts/catalog/settele-video-enrichment.json, then run catalog:build
 * to merge those URLs into the local catalog.
 *
 * Env:
 *   DRY_RUN=1           — log only, do not write enrichment file
 *   BATCH               — max lookups this run (default: all missing)
 *   SETTELE_WAIT_MS     — per-lookup timeout (default 8000)
 *   SETTELE_CONCURRENCY — concurrent browser pages (default 3)
 *   IMPORT_SUPABASE=1   — seed enrichment from catalog_questions when available
 *   HEADFUL=1           — show browser window
 *   SLOWMO=250          — slow motion ms between Playwright actions
 *   DEBUG_SETTELE=1     — verbose logging
 *   SETTELE_EXTRA_KEYS=1 — also try external_id, uId, and Supabase catalog aliases
 *   SETTELE_STORAGE_STATE — Playwright storage state JSON from a logged-in Settele session
 *
 * Run: npm run settele:fill-videos
 * Single ID: node --env-file=.env.local scripts/catalog/fill-settele-video-links.mjs --id ac472881
 * Dry run: DRY_RUN=1 npm run settele:fill-videos
 */

function parseOnlyIdArg() {
  const idx = process.argv.indexOf('--id')
  if (idx >= 0 && process.argv[idx + 1]) return String(process.argv[idx + 1]).trim()
  return process.env.SETTELE_ID?.trim() || null
}

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const ENRICHMENT_PATH = path.join(__dirname, 'settele-video-enrichment.json')
const MATH_SRC = path.join(ROOT, 'sat_math_question_bank.json')
const RW_SRC = path.join(ROOT, 'sat_question_bank_max_speed.json')
const SUPABASE_MAP = path.join(__dirname, 'supabase-catalog-id-map.json')
const DEFAULT_AUTH_PATH = path.join(__dirname, 'auth.json')

const DEBUG = process.env.DEBUG_SETTELE === '1' || process.env.DEBUG_SETTELE === 'true'
const FORCE = process.env.FORCE === '1' || process.env.FORCE === 'true'
const EXTRA_KEYS = process.env.SETTELE_EXTRA_KEYS === '1' || process.env.SETTELE_EXTRA_KEYS === 'true'
const DEFAULT_WAIT_MS = 8000
const NOT_FOUND_VALUE = 'URL not found'
const NO_RESULTS_RE = /sorry,\s*your\s*search\s*returned\s*no\s*results|no\s*results\s*found/i
const NO_VIDEO_CONFIRMED_RE = /\bno\s+(?:video|explanation\s+video)\b/i
const BLOCKED_RE =
  /\b(sign\s*in\s+to|log\s*in\s+to|please\s+log\s*in|please\s+sign\s*in|create\s+an\s+account\s+to|subscription\s+required|membership\s+required|access\s+denied|captcha)\b/i
const YT_ID_RE = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i

function youtubeWatchFromText(text) {
  if (!text) return null
  const m = String(text).match(YT_ID_RE)
  return m ? `https://www.youtube.com/watch?v=${m[1]}` : null
}

function isFoundUrl(value) {
  return typeof value === 'string' && Boolean(normalizeWatchUrl(value))
}

function normalizeWatchUrl(href) {
  if (!href || typeof href !== 'string') return null
  let u = href.trim()
  if (!u) return null
  if (u.startsWith('//')) u = `https:${u}`
  else if (!/^https?:\/\//i.test(u)) {
    u = `https://setteletutoring.com${u.startsWith('/') ? u : `/${u}`}`
  }
  try {
    const url = new URL(u)
    const host = url.hostname.replace(/^www\./i, '').toLowerCase()
    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\//, '').split('/')[0]?.split('?')[0] ?? ''
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return `https://www.youtube.com/watch?v=${id}`
      return null
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v')
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return `https://www.youtube.com/watch?v=${v}`
      const m = url.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{11})/)
      if (m) return `https://www.youtube.com/watch?v=${m[1]}`
    }
  } catch {
    return null
  }
  return null
}

function loadSupabaseMap() {
  if (!fs.existsSync(SUPABASE_MAP)) return {}
  return JSON.parse(fs.readFileSync(SUPABASE_MAP, 'utf8'))
}

// Build the list of questions to look up, with optional extra ID fields for search.
function loadCatalogQuestions() {
  const supabaseMap = loadSupabaseMap()
  const catalogIdsByQuestionId = {}
  for (const [catalogId, bankId] of Object.entries(supabaseMap)) {
    const qid = String(bankId ?? '').trim()
    if (!qid) continue
    if (!catalogIdsByQuestionId[qid]) catalogIdsByQuestionId[qid] = []
    catalogIdsByQuestionId[qid].push(String(catalogId))
  }

  const out = []
  for (const [file, section] of [
    [MATH_SRC, 'Math'],
    [RW_SRC, 'Reading & Writing'],
  ]) {
    if (!fs.existsSync(file)) continue
    const rows = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!Array.isArray(rows)) continue
    for (const row of rows) {
      const questionId = String(row?.questionId ?? '').trim()
      if (!questionId) continue
      const externalId = row?.external_id
        ? String(row.external_id).trim()
        : row?.externalid
          ? String(row.externalid).trim()
          : null
      out.push({
        questionId,
        section,
        uId: row?.uId ? String(row.uId).trim() : null,
        externalId,
        catalogIds: catalogIdsByQuestionId[questionId] ?? [],
        lookupKeys: buildLookupKeys({
          questionId,
          uId: row?.uId ? String(row.uId).trim() : null,
          externalId,
          catalogIds: catalogIdsByQuestionId[questionId] ?? [],
        }),
      })
    }
  }
  return out
}

function buildLookupKeys({ questionId, uId, externalId, catalogIds }) {
  const keys = []
  const seen = new Set()
  const add = (field, value) => {
    const v = String(value ?? '').trim()
    if (!v || seen.has(v)) return
    seen.add(v)
    keys.push({ field, value: v })
  }
  // Settele labels hex questionId as "Educator ID" in search results.
  add('questionId', questionId)
  if (!EXTRA_KEYS) return keys
  add('external_id', externalId)
  add('uId', uId)
  for (const cid of catalogIds ?? []) add('catalogId', cid)
  return keys
}

function normalizeEnrichment(raw) {
  const base = raw && typeof raw === 'object' ? raw : {}
  const enrichment = {}
  const add = (questionId, value) => {
    const qid = String(questionId ?? '').trim()
    if (!qid) return
    const url = normalizeWatchUrl(String(value ?? ''))
    enrichment[qid] = url || NOT_FOUND_VALUE
  }

  for (const [qid, value] of Object.entries(base)) {
    add(qid, value)
  }
  return enrichment
}

function loadEnrichment() {
  if (!fs.existsSync(ENRICHMENT_PATH)) {
    return normalizeEnrichment({})
  }
  return normalizeEnrichment(JSON.parse(fs.readFileSync(ENRICHMENT_PATH, 'utf8')))
}

function ensureAllQuestionIds(enrichment, questions) {
  for (const q of questions) {
    if (!Object.prototype.hasOwnProperty.call(enrichment, q.questionId)) {
      enrichment[q.questionId] = NOT_FOUND_VALUE
    }
  }
}

/** Write enrichment after each lookup so a crash mid-batch does not lose progress. */
function persistEnrichment(enrichment, dryRun) {
  if (dryRun) return
  fs.writeFileSync(ENRICHMENT_PATH, `${JSON.stringify(enrichment, null, 2)}\n`, 'utf8')
}

function log(...args) {
  if (DEBUG) console.log('[settele]', ...args)
}

function shouldSkipLookup(enrichment, questionId) {
  return !FORCE && isFoundUrl(enrichment[questionId])
}

function writeLookupResult(enrichment, question, result) {
  if (result.kind === 'found') {
    enrichment[question.questionId] = normalizeWatchUrl(result.watchUrl) || result.watchUrl
  } else {
    enrichment[question.questionId] = NOT_FOUND_VALUE
  }
}

async function extractYoutubeFromResultRow(page, searchTerm) {
  return page.evaluate((term) => {
    const ytRe = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i
    const blocks = [...document.querySelectorAll('.bubble-r-container')]
    const leaf = blocks
      .filter((block) => {
        const text = block.textContent || ''
        return text.includes(term) && (text.includes('Educator ID') || text.includes('Student ID'))
      })
      .sort((a, b) => (a.textContent?.length ?? 0) - (b.textContent?.length ?? 0))[0]
    if (!leaf) return { rowFound: false }

    let walk = leaf
    const linkHrefs = []
    const buttonLabels = []
    const svgHrefs = []
    let bestHtml = leaf.innerHTML || ''

    for (let step = 0; step < 14; step += 1) {
      const html = walk.innerHTML || ''
      if (ytRe.test(html) || html.includes('Watch on YouTube') || html.includes('fa-youtube-play')) {
        bestHtml = html
      }
      for (const a of walk.querySelectorAll('a[href]')) {
        linkHrefs.push(a.getAttribute('href') || a.href || '')
      }
      for (const btn of walk.querySelectorAll('button')) {
        buttonLabels.push((btn.textContent || btn.getAttribute('aria-label') || '').trim().slice(0, 80))
      }
      for (const use of walk.querySelectorAll('use[href]')) {
        svgHrefs.push(use.getAttribute('href') || '')
      }
      const parent = walk.parentElement?.closest(
        '.bubble-r-container-wrapper, .bubble-element.Group, .bubble-r-container',
      )
      if (!parent || parent === walk) break
      walk = parent
    }

    for (const href of linkHrefs) {
      const m = href.match(ytRe)
      if (m) {
        return {
          rowFound: true,
          watchUrl: `https://www.youtube.com/watch?v=${m[1]}`,
          source: 'anchor_href',
          debug: { rowText: (leaf.textContent || '').slice(0, 500), linkHrefs, buttonLabels, svgHrefs },
        }
      }
    }

    const htmlMatch = bestHtml.match(ytRe)
    if (htmlMatch) {
      return {
        rowFound: true,
        watchUrl: `https://www.youtube.com/watch?v=${htmlMatch[1]}`,
        source: 'row_html',
        debug: { rowText: (leaf.textContent || '').slice(0, 500), linkHrefs, buttonLabels, svgHrefs },
      }
    }

    return {
      rowFound: true,
      watchUrl: null,
      debug: {
        rowText: (leaf.textContent || '').slice(0, 500),
        linkHrefs: [...new Set(linkHrefs)].slice(0, 20),
        buttonLabels: [...new Set(buttonLabels)].slice(0, 20),
        svgHrefs: [...new Set(svgHrefs)].slice(0, 20),
        hasExpandMore: bestHtml.includes('expand_more'),
        hasExpandLess: bestHtml.includes('expand_less'),
        hasWatchOnYoutube: bestHtml.includes('Watch on YouTube'),
        hasFaYoutubePlay: bestHtml.includes('fa-youtube-play'),
      },
    }
  }, String(searchTerm))
}

async function searchResultVisible(page, searchTerm) {
  const info = await extractYoutubeFromResultRow(page, searchTerm).catch(() => ({ rowFound: false }))
  return Boolean(info?.rowFound)
}

async function ensureResultRowExpanded(page, searchTerm) {
  return page.evaluate((term) => {
    const blocks = [...document.querySelectorAll('.bubble-r-container')]
    const leaf = blocks
      .filter((block) => {
        const text = block.textContent || ''
        return text.includes(term) && (text.includes('Educator ID') || text.includes('Student ID'))
      })
      .sort((a, b) => (a.textContent?.length ?? 0) - (b.textContent?.length ?? 0))[0]
    if (!leaf) return 'no_row'
    if (leaf.querySelector('use[href*="expand_less"]')) return 'already_expanded'
    const expandMore = leaf.querySelector('use[href*="expand_more"]')?.closest('button')
    if (expandMore) {
      expandMore.click()
      return 'expanded'
    }
    return 'no_expand_control'
  }, String(searchTerm))
}

async function clickYoutubeControls(page, searchTerm) {
  const popupPromise = page.context().waitForEvent('page', { timeout: 4000 }).catch(() => null)
  const clicked = await page.evaluate((term) => {
    const blocks = [...document.querySelectorAll('.bubble-r-container')]
    let walk = blocks
      .filter((block) => {
        const text = block.textContent || ''
        return text.includes(term) && (text.includes('Educator ID') || text.includes('Student ID'))
      })
      .sort((a, b) => (a.textContent?.length ?? 0) - (b.textContent?.length ?? 0))[0]
    if (!walk) return false
    for (let step = 0; step < 14; step += 1) {
      const watchLink = [...walk.querySelectorAll('a[href*="youtube.com/watch"], a[href*="youtu.be/"]')].find((a) =>
        /watch on youtube/i.test(a.textContent || ''),
      )
      if (watchLink) {
        watchLink.click()
        return 'watch_link'
      }
      const ytBtn = walk.querySelector('use[href*="youtube-play"], use[href*="fa-youtube-play"]')?.closest('button')
      if (ytBtn) {
        ytBtn.click()
        return 'youtube_button'
      }
      const parent = walk.parentElement?.closest(
        '.bubble-r-container-wrapper, .bubble-element.Group, .bubble-r-container',
      )
      if (!parent || parent === walk) break
      walk = parent
    }
    return false
  }, String(searchTerm))
  if (!clicked) return null

  await page.waitForTimeout(1200)
  const popup = await popupPromise
  if (popup) {
    await popup.waitForLoadState('domcontentloaded', { timeout: 8000 }).catch(() => {})
    const watchUrl = normalizeWatchUrl(popup.url())
    if (watchUrl) {
      await popup.close().catch(() => {})
      return watchUrl
    }
  }
  for (const p of page.context().pages()) {
    const watchUrl = normalizeWatchUrl(p.url())
    if (watchUrl) {
      if (p !== page) await p.close().catch(() => {})
      return watchUrl
    }
  }
  return null
}

async function scrapeYoutubeNearTerm(page, searchTerm) {
  return page.evaluate((term) => {
    const html = document.body.innerHTML
    const idx = html.indexOf(String(term))
    if (idx < 0) return null
    const slice = html.slice(Math.max(0, idx - 8000), idx + 12000)
    const direct = slice.match(
      /https?:[^"'\\s]*(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i,
    )
    if (direct) return `https://www.youtube.com/watch?v=${direct[1]}`
    return null
  }, String(searchTerm))
}

// Walk the Settele result row: expand it, then pull a YouTube link from HTML or clicks.
async function findYoutubeLink(page, searchTerm) {
  if (!searchTerm) return null

  let info = await extractYoutubeFromResultRow(page, searchTerm)
  if (info?.watchUrl) return info.watchUrl

  const expandState = await ensureResultRowExpanded(page, searchTerm)
  log('expand state', expandState)
  if (expandState === 'expanded') await page.waitForTimeout(1500)

  info = await extractYoutubeFromResultRow(page, searchTerm)
  if (info?.watchUrl) return info.watchUrl

  let watchUrl = await scrapeYoutubeNearTerm(page, searchTerm)
  if (watchUrl) return watchUrl

  watchUrl = await clickYoutubeControls(page, searchTerm)
  if (watchUrl) return watchUrl

  info = await extractYoutubeFromResultRow(page, searchTerm)
  return info?.watchUrl ?? null
}

async function classifySearchResult(page, searchTerm) {
  const info = await extractYoutubeFromResultRow(page, searchTerm)
  if (!info?.rowFound) return null

  const watchUrl = await findYoutubeLink(page, searchTerm)
  if (watchUrl) return { kind: 'found', watchUrl, debug: info.debug }

  const rowText = info.debug?.rowText || ''
  if (NO_VIDEO_CONFIRMED_RE.test(rowText)) {
    return { kind: 'no_video_confirmed', debug: info.debug }
  }

  return { kind: 'failed', reason: 'video_link_not_extracted', debug: info.debug }
}

async function detectBlocked(page) {
  const body = (await page.locator('body').innerText().catch(() => '')).slice(0, 4000)
  if (BLOCKED_RE.test(body)) return 'blocked_login_or_paywall'
  const title = await page.title().catch(() => '')
  if (BLOCKED_RE.test(title)) return 'blocked_login_or_paywall'
  return null
}

async function openQuestionBankSearch(page) {
  await page.goto('https://setteletutoring.com/library', {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  })
  await page.waitForLoadState('networkidle', { timeout: 90000 }).catch(() => {})

  const blocked = await detectBlocked(page)
  if (blocked) return { ok: false, reason: blocked }

  const searchBtn = page.getByText('Search the Question Bank', { exact: true }).first()
  await searchBtn.waitFor({ state: 'visible', timeout: 45000 })
  await searchBtn.click({ timeout: 15000, force: true })
  await page.waitForTimeout(1200)

  let input = await findSearchInput(page)
  if (!input) {
    const lastInput = page.locator('input').last()
    if (await lastInput.isVisible().catch(() => false)) input = lastInput
  }
  if (input) return { ok: true, input }
  return { ok: false, reason: 'search_ui_not_found' }
}

async function findSearchInput(page) {
  const candidates = [
    page.locator('[placeholder*="ID" i], [placeholder*="search" i], [placeholder*="question" i]'),
    page.getByPlaceholder(/id|search|question|uuid/i),
    page.locator('input[type="search"]'),
    page.locator('input[type="text"]:visible'),
  ]
  for (const loc of candidates) {
    const count = await loc.count().catch(() => 0)
    for (let i = 0; i < Math.min(count, 8); i += 1) {
      const el = loc.nth(i)
      const visible = await el.isVisible().catch(() => false)
      if (visible) return el
    }
  }
  return null
}

async function submitSearch(page, input, searchTerm) {
  await input.click({ timeout: 10000 })
  await input.fill('')
  await input.fill(searchTerm)
  log('search term', searchTerm)

  const submitters = [
    () => page.getByRole('button', { name: /^search$/i }).click({ timeout: 5000 }),
    () => page.locator('button').filter({ has: page.locator('use[href*="search"]') }).first().click({ timeout: 5000 }),
    () => input.press('Enter'),
  ]
  for (const submit of submitters) {
    try {
      await submit()
      await page.waitForTimeout(800)
      return true
    } catch {
      /* next */
    }
  }
  return false
}

async function lookupWithKey(page, inputRef, searchTerm, waitMs) {
  let input = inputRef.current
  if (!input || !(await input.isVisible().catch(() => false))) {
    const opened = await openQuestionBankSearch(page)
    if (!opened.ok) return { kind: 'failed', reason: opened.reason }
    input = opened.input
    inputRef.current = input
  }

  const submitted = await submitSearch(page, input, searchTerm)
  if (!submitted) return { kind: 'failed', reason: 'search_submit_failed' }

  const deadline = Date.now() + waitMs
  while (Date.now() < deadline) {
    const blocked = await detectBlocked(page)
    if (blocked) return { kind: 'failed', reason: blocked }

    const noResults = await page
      .getByText(NO_RESULTS_RE)
      .first()
      .isVisible()
      .catch(() => false)
    if (noResults) return { kind: 'no_video_confirmed' }

    const classified = await classifySearchResult(page, searchTerm)
    if (classified) return classified

    await page.waitForTimeout(350)
  }

  for (let grace = 0; grace < 12; grace += 1) {
    const classified = await classifySearchResult(page, searchTerm)
    if (classified) return classified
    await page.waitForTimeout(500)
  }

  const rowVisible = await searchResultVisible(page, searchTerm).catch(() => false)
  if (!rowVisible) return { kind: 'failed', reason: 'not_found' }
  return { kind: 'failed', reason: 'timeout' }
}

// Try each lookup key (questionId, external_id, uId, catalogId) until one works.
async function lookupSetteleForQuestion(page, inputRef, question, waitMs) {
  const attempts = []
  let lastFailure = { kind: 'failed', reason: 'all lookup keys exhausted', lookupKeyUsed: null }

  for (const { field, value } of question.lookupKeys) {
    log(`try ${field}=${value} for questionId=${question.questionId}`)
    let result
    try {
      result = await lookupWithKey(page, inputRef, value, waitMs)
    } catch (e) {
      const msg = e && typeof e === 'object' && 'message' in e ? e.message : String(e)
      result = { kind: 'failed', reason: msg }
    }
    attempts.push({ field, result })
    if (result.kind === 'found') {
      return { ...result, lookupKeyUsed: field }
    }
    if (result.kind === 'failed') {
      lastFailure = { ...result, lookupKeyUsed: field }
      log(`key ${field} failed:`, result.reason)
      if (result.reason === 'blocked_login_or_paywall') return lastFailure
      if (result.reason === 'video_link_not_extracted') return lastFailure
      if (result.reason === 'timeout' || result.reason === 'not_found') {
        continue
      }
      continue
    }
    if (result.kind === 'no_video_confirmed') {
      log(`key ${field}: no_video_confirmed — trying next lookup key`)
    }
  }

  if (attempts.length > 0 && attempts.every((a) => a.result.kind === 'no_video_confirmed')) {
    return { kind: 'no_video_confirmed', lookupKeyUsed: attempts[attempts.length - 1].field }
  }
  return lastFailure
}

function createSupabaseOptional() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

// Optional: seed enrichment from catalog_questions before browser lookups.
async function importSupabaseVideos(enrichment) {
  if (process.env.IMPORT_SUPABASE !== '1') return 0
  const supabase = createSupabaseOptional()
  if (!supabase) return 0
  let imported = 0
  let start = 0
  const pageSize = 500
  while (true) {
    const { data, error } = await supabase
      .from('catalog_questions')
      .select('question_bank_item_id, explanation_video_url')
      .not('question_bank_item_id', 'is', null)
      .range(start, start + pageSize - 1)
    if (error) break
    if (!data?.length) break
    for (const row of data) {
      const sat = String(row.question_bank_item_id ?? '').trim()
      const url = row.explanation_video_url
      if (!sat || url == null || String(url).trim() === '') continue
      const watch = normalizeWatchUrl(String(url)) || String(url).trim()
      enrichment[sat] = watch
      imported += 1
    }
    start += data.length
    if (data.length < pageSize) break
  }
  return imported
}

async function createLookupPage(browser, contextOptions) {
  const context = await browser.newContext(contextOptions)
  await context.route('**/*', (route) => {
    const type = route.request().resourceType()
    if (type === 'image' || type === 'media' || type === 'font') {
      return route.abort()
    }
    return route.continue()
  })
  const page = await context.newPage({ viewport: { width: 1400, height: 1000 } })
  return { context, page, inputRef: { current: null } }
}

async function main() {
  const dryRun = process.env.DRY_RUN === '1' || process.env.DRY_RUN === 'true'
  const batchCap = process.env.BATCH ? Math.max(1, Number(process.env.BATCH)) : Infinity
  const waitMs = Number(process.env.SETTELE_WAIT_MS) || DEFAULT_WAIT_MS
  const concurrency = Math.max(1, Number(process.env.SETTELE_CONCURRENCY) || 3)
  const headful = process.env.HEADFUL === '1' || process.env.HEADFUL === 'true'
  const slowMo = Number(process.env.SLOWMO) || 0
  const onlyId = parseOnlyIdArg()

  const catalogQuestions = loadCatalogQuestions()
  const enrichment = loadEnrichment()
  ensureAllQuestionIds(enrichment, catalogQuestions)
  persistEnrichment(enrichment, dryRun)

  const supabaseImported = await importSupabaseVideos(enrichment)
  if (supabaseImported > 0) persistEnrichment(enrichment, dryRun)

  const stats = {
    questionsChecked: catalogQuestions.length,
    skippedAlreadyKnown: 0,
    attemptedLookups: 0,
    videosFound: 0,
    urlNotFound: 0,
    blocked: 0,
    errors: 0,
  }

  let candidates = catalogQuestions.filter((q) => {
    if (!onlyId && shouldSkipLookup(enrichment, q.questionId)) {
      stats.skippedAlreadyKnown += 1
      return false
    }
    return true
  })

  if (onlyId) {
    candidates = candidates.filter(
      (q) =>
        q.questionId === onlyId ||
        q.lookupKeys.some((k) => k.value === onlyId),
    )
    if (!candidates.length) {
      const forceLookup = catalogQuestions.find(
        (q) =>
          q.questionId === onlyId ||
          q.lookupKeys.some((k) => k.value === onlyId),
      )
      if (forceLookup) candidates = [forceLookup]
    }
    if (!candidates.length) {
      console.error(`No catalog question matched --id ${onlyId}`)
      process.exit(1)
    }
    console.log(`Single-ID mode: ${onlyId} → questionId=${candidates[0].questionId}`)
  }

  if (batchCap !== Infinity) candidates = candidates.slice(0, batchCap)
  let nextIndex = 0
  let shouldStop = false

  const browser =
    dryRun
      ? null
      : await chromium.launch({ headless: !headful, slowMo: slowMo > 0 ? slowMo : undefined })

  const storageStatePath =
    process.env.SETTELE_STORAGE_STATE?.trim() ||
    (fs.existsSync(DEFAULT_AUTH_PATH) ? DEFAULT_AUTH_PATH : '')
  const contextOptions =
    storageStatePath && fs.existsSync(storageStatePath) ? { storageState: storageStatePath } : {}
  if (storageStatePath && fs.existsSync(storageStatePath)) {
    console.log(`Using Settele storage state: ${storageStatePath}`)
  }

  async function processQuestion(worker, q) {
    console.log(
      `${dryRun ? '[dry-run] ' : ''}lookup questionId=${q.questionId} (${q.section}) keys=[${q.lookupKeys.map((k) => k.field).join(', ')}]`,
    )
    stats.attemptedLookups += 1

    if (dryRun) return

    let result
    try {
      result = await lookupSetteleForQuestion(worker.page, worker.inputRef, q, waitMs)
    } catch (e) {
      const msg = e && typeof e === 'object' && 'message' in e ? e.message : String(e)
      console.log(`lookup failed questionId=${q.questionId}: ${msg}`)
      result = { kind: 'failed', reason: msg, lookupKeyUsed: null }
    }

    if (result.kind === 'failed' && result.reason === 'timeout') {
      const keyField = result.lookupKeyUsed
      const keyEntry = q.lookupKeys.find((k) => k.field === keyField) ?? q.lookupKeys[0]
      const retryTerm = keyEntry?.value ?? q.questionId
      const reclassified = await classifySearchResult(worker.page, retryTerm)
      if (reclassified) {
        result = { ...reclassified, lookupKeyUsed: keyField ?? keyEntry?.field ?? null }
        log('reclassified after timeout as', reclassified.kind, reclassified.reason || reclassified.watchUrl)
      }
    }

    writeLookupResult(enrichment, q, result)
    persistEnrichment(enrichment, dryRun)

    if (result.kind === 'found') {
      stats.videosFound += 1
      console.log(`found questionId=${q.questionId}: ${enrichment[q.questionId]}`)
    } else {
      stats.urlNotFound += 1
      console.log(`URL not found questionId=${q.questionId}`)
      if (result.reason === 'blocked_login_or_paywall') {
        stats.blocked += 1
        shouldStop = true
        console.log('Settele appears blocked by login/paywall text on the page.')
      } else if (result.kind === 'failed' && result.reason !== 'not_found') {
        stats.errors += 1
      }
    }
  }

  async function workerLoop(workerId) {
    const worker = dryRun ? { page: null, inputRef: { current: null } } : await createLookupPage(browser, contextOptions)
    try {
      while (!shouldStop) {
        const q = candidates[nextIndex]
        nextIndex += 1
        if (!q) break
        await processQuestion(worker, q)
      }
    } finally {
      if (worker.page) await worker.page.close().catch(() => {})
      if (worker.context) await worker.context.close().catch(() => {})
      log(`worker ${workerId} stopped`)
    }
  }

  try {
    const workerCount = dryRun ? 1 : Math.min(concurrency, candidates.length || 1)
    await Promise.all(Array.from({ length: workerCount }, (_, index) => workerLoop(index + 1)))
  } finally {
    if (browser) await browser.close()
  }

  persistEnrichment(enrichment, dryRun)

  console.log('Settele video enrichment summary:', {
    ...stats,
    candidates: candidates.length,
    waitMs,
    concurrency: dryRun ? 0 : Math.min(concurrency, candidates.length || 1),
    extraKeys: EXTRA_KEYS,
    supabaseImported,
  })
  if (dryRun) {
    console.log('DRY_RUN — enrichment file not written. Re-run without DRY_RUN to persist.')
  } else {
    console.log(`Wrote ${ENRICHMENT_PATH}`)
    console.log('Run npm run catalog:build to regenerate catalog artifacts with video links.')
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

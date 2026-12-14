#!/usr/bin/env node
/**
 * One-way import: copy explanation_video_url from Supabase catalog_questions
 * into settele-video-enrichment.json. Does not overwrite URLs already on disk.
 * Run catalog:build afterward to apply links to the local catalog.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ENRICHMENT_PATH = path.join(__dirname, 'settele-video-enrichment.json')
const YT_ID_RE = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i

function normalizeWatchUrl(href) {
  if (!href) return null
  const m = String(href).match(YT_ID_RE)
  return m ? `https://www.youtube.com/watch?v=${m[1]}` : null
}

function loadEnrichment() {
  if (!fs.existsSync(ENRICHMENT_PATH)) return {}
  return JSON.parse(fs.readFileSync(ENRICHMENT_PATH, 'utf8'))
}

async function main() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('Missing SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
    process.exit(1)
  }
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const enrichment = loadEnrichment()
  let imported = 0
  let skipped = 0
  let start = 0
  const pageSize = 500
  // Paginate through catalog_questions; only fill empty enrichment slots.
  while (true) {
    const { data, error } = await sb
      .from('catalog_questions')
      .select('question_bank_item_id, explanation_video_url')
      .not('question_bank_item_id', 'is', null)
      .range(start, start + pageSize - 1)
    if (error) throw error
    if (!data?.length) break
    for (const row of data) {
      const sat = String(row.question_bank_item_id ?? '').trim()
      const watch = normalizeWatchUrl(row.explanation_video_url)
      if (!sat || !watch) continue
      const existing = enrichment[sat]
      if (existing && String(existing).trim() === watch) {
        skipped += 1
        continue
      }
      if (existing && String(existing).trim() && String(existing).trim() !== watch) {
        console.warn(`skip ${sat}: enrichment has different URL`)
        skipped += 1
        continue
      }
      enrichment[sat] = watch
      imported += 1
    }
    if (data.length < pageSize) break
    start += pageSize
  }
  fs.writeFileSync(ENRICHMENT_PATH, `${JSON.stringify(enrichment, null, 2)}\n`, 'utf8')
  const totalUrls = Object.values(enrichment).filter((value) => normalizeWatchUrl(value)).length
  console.log(`Supabase import: added ${imported}, skipped ${skipped}, total URLs ${totalUrls}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

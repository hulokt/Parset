/**
 * Writes scripts/catalog/supabase-catalog-id-map.json from Supabase REST.
 * Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or anon key with SELECT on catalog_questions.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(__dirname, 'supabase-catalog-id-map.json')

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const key =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY

async function main() {
  if (!url || !key) {
    console.warn('Missing Supabase env — keeping existing supabase-catalog-id-map.json if present')
    process.exit(0)
  }
  const res = await fetch(
    `${url.replace(/\/$/, '')}/rest/v1/catalog_questions?select=id,question_bank_item_id&question_bank_item_id=not.is.null`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    },
  )
  if (!res.ok) throw new Error(`Supabase fetch failed: ${res.status}`)
  const rows = await res.json()
  const map = {}
  for (const row of rows ?? []) {
    if (row?.id && row?.question_bank_item_id) map[String(row.id)] = String(row.question_bank_item_id)
  }
  fs.writeFileSync(OUT, JSON.stringify(map, null, 2), 'utf8')
  console.log(`Wrote ${Object.keys(map).length} Supabase id aliases to ${OUT}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

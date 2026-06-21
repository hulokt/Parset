/**
 * Build local SAT catalog artifacts from uploaded JSON exports.
 * Usage: node scripts/catalog/build-local-catalog.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { computePreviewText } from './previewUtils.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const OUT = path.join(ROOT, 'src/data/catalog')
const ENRICHMENT_PATH = path.join(__dirname, 'settele-video-enrichment.json')

const MATH_SRC = path.join(ROOT, 'sat_math_question_bank.json')
const RW_SRC = path.join(ROOT, 'sat_question_bank_max_speed.json')
const SUPABASE_MAP = path.join(__dirname, 'supabase-catalog-id-map.json')

const CATALOG_VERSION = 1

function stripHtmlLoose(raw) {
  if (raw == null) return ''
  return String(raw)
    .replace(/<[^>]+>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function loadVideoEnrichment() {
  if (!fs.existsSync(ENRICHMENT_PATH)) return {}
  try {
    const parsed = JSON.parse(fs.readFileSync(ENRICHMENT_PATH, 'utf8'))
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    console.warn('Could not parse settele-video-enrichment.json — using empty enrichment')
    return {}
  }
}

function resolveVideoUrl(enrichment, questionId, satItemId) {
  const direct = enrichment?.[questionId]
  if (typeof direct === 'string' && direct.startsWith('https://www.youtube.com/watch?v=')) {
    return direct.trim()
  }
  const bySat = enrichment?.[satItemId]
  if (typeof bySat === 'string' && bySat.startsWith('https://www.youtube.com/watch?v=')) {
    return bySat.trim()
  }
  return null
}

function mapDifficulty(raw) {
  const d = String(raw ?? 'M').toUpperCase()
  if (d === 'E') return 'Easy'
  if (d === 'H') return 'Hard'
  return 'Medium'
}

function isInvalidRow(row) {
  if (!row || typeof row !== 'object') return true
  const blob = JSON.stringify(row)
  if (blob.includes('NoSuchKey') || blob.includes('null.json')) return true
  const qid = row.questionId
  if (!qid || typeof qid !== 'string' || !qid.trim()) return true
  const stem = row.stem
  if (!stem || typeof stem !== 'string' || !stripHtmlLoose(stem)) return true
  const type = String(row.type ?? 'mcq').toLowerCase()
  if (type === 'mcq') {
    const opts = Array.isArray(row.answerOptions) ? row.answerOptions : []
    const keys = Array.isArray(row.keys) ? row.keys : []
    if (!opts.length || !keys.length) return true
  } else {
    const keys = Array.isArray(row.keys) ? row.keys : row.correct_answer
    if (!keys || (Array.isArray(keys) && keys.length === 0)) return true
  }
  const rationale = row.rationale
  if (!rationale || typeof rationale !== 'string' || !stripHtmlLoose(rationale)) return true
  return false
}

function letterForKey(keys, answerOptions) {
  const key = Array.isArray(keys) ? keys[0] : keys
  if (key == null) return ''
  const opts = Array.isArray(answerOptions) ? answerOptions : []
  const idx = opts.findIndex((o) => String(o?.id) === String(key))
  if (idx >= 0 && idx < 4) return ['A', 'B', 'C', 'D'][idx]
  // fallback: if key is already A-D
  const s = String(key).trim().toUpperCase()
  if (['A', 'B', 'C', 'D'].includes(s)) return s
  // SPR numeric / text
  return String(key)
}

function normalizeRow(row, section) {
  const id = String(row.questionId).trim()
  const passageText = row.stimulus != null ? String(row.stimulus) : ''
  const questionText = String(row.stem)
  const type = String(row.type ?? 'mcq').toLowerCase()
  let answerChoices
  if (type === 'mcq' && Array.isArray(row.answerOptions)) {
    answerChoices = {}
    const letters = ['A', 'B', 'C', 'D']
    row.answerOptions.slice(0, 4).forEach((opt, i) => {
      if (opt?.content) answerChoices[letters[i]] = String(opt.content)
    })
  }
  const correctAnswer = letterForKey(row.keys ?? row.correct_answer, row.answerOptions)
  const satId = String(row.questionId).trim()
  return {
    id,
    origin: 'catalog',
    section,
    domain: String(row.primary_class_cd_desc ?? row.domain ?? 'Unknown'),
    questionType: String(row.skill_desc ?? row.questiontype ?? 'Unknown'),
    difficulty: mapDifficulty(row.difficulty ?? row.score_band_range_cd),
    passageText: passageText || undefined,
    questionText,
    answerChoices: answerChoices && Object.keys(answerChoices).length ? answerChoices : undefined,
    correctAnswer,
    explanation: String(row.rationale),
    questionBankItemId: satId,
    explanationVideoUrl: null,
    isBluebook: true,
    hidden: false,
    itemType: type,
    uId: row.uId ? String(row.uId) : undefined,
    externalId: row.external_id ? String(row.external_id) : row.externalid ? String(row.externalid) : undefined,
    previewText: computePreviewText(passageText, questionText, section),
    isPreviewOnly: false,
  }
}

function loadJson(file) {
  const raw = fs.readFileSync(file, 'utf8')
  const parsed = JSON.parse(raw)
  if (!Array.isArray(parsed)) throw new Error(`${file} must be a JSON array`)
  return parsed
}

function loadSupabaseMap() {
  if (!fs.existsSync(SUPABASE_MAP)) {
    console.warn('No supabase-catalog-id-map.json — catalog-* aliases skipped')
    return {}
  }
  return JSON.parse(fs.readFileSync(SUPABASE_MAP, 'utf8'))
}

function writeTs(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
}

function serializeRecord(obj) {
  return JSON.stringify(obj, null, 0)
}

function main() {
  const mathRaw = loadJson(MATH_SRC)
  const rwRaw = loadJson(RW_SRC)
  const supabaseMap = loadSupabaseMap()
  const videoEnrichment = loadVideoEnrichment()

  const byId = new Map()
  const previews = []
  const idAliases = {}
  let skipped = 0
  let videosAttached = 0

  const ingest = (row, section) => {
    if (isInvalidRow(row)) {
      skipped += 1
      return
    }
    const q = normalizeRow(row, section)
    const video = resolveVideoUrl(videoEnrichment, q.id, q.questionBankItemId)
    if (video) {
      q.explanationVideoUrl = video
      videosAttached += 1
    }
    if (byId.has(q.id)) return
    byId.set(q.id, q)
    previews.push({
      id: q.id,
      origin: 'catalog',
      section: q.section,
      domain: q.domain,
      questionType: q.questionType,
      difficulty: q.difficulty,
      questionBankItemId: q.questionBankItemId,
      isBluebook: q.isBluebook,
      previewText: q.previewText,
      explanationVideoUrl: q.explanationVideoUrl ?? null,
      isPreviewOnly: true,
    })
    idAliases[q.id] = q.id
    if (q.uId) idAliases[q.uId] = q.id
    if (q.externalId) idAliases[q.externalId] = q.id
  }

  for (const row of mathRaw) ingest(row, 'Math')
  for (const row of rwRaw) ingest(row, 'Reading & Writing')

  for (const [supabaseId, bankId] of Object.entries(supabaseMap)) {
    if (bankId && byId.has(String(bankId))) {
      idAliases[String(supabaseId)] = String(bankId)
    }
  }

  const mathQuestions = {}
  const rwQuestions = {}

  for (const q of byId.values()) {
    const full = { ...q }
    delete full.isPreviewOnly
    if (q.section === 'Math') mathQuestions[q.id] = full
    else rwQuestions[q.id] = full
  }

  writeTs(
    path.join(OUT, 'catalogVersion.ts'),
    `/** Auto-generated — do not edit by hand */\nexport const CATALOG_VERSION = ${CATALOG_VERSION}\nexport const CATALOG_QUESTION_COUNT = ${byId.size}\n`,
  )

  writeTs(
    path.join(OUT, 'previewIndex.ts'),
    `/** Auto-generated catalog preview rows */\nimport type { CatalogPreviewRow } from '../../lib/localCatalogTypes'\n\nexport const catalogPreviewIndex: CatalogPreviewRow[] = ${JSON.stringify(previews, null, 2)} as CatalogPreviewRow[]\n`,
  )

  writeTs(
    path.join(OUT, 'idAliases.ts'),
    `/** Auto-generated id alias map (legacy Supabase ids → canonical questionId) */\nexport const catalogIdAliases: Record<string, string> = ${JSON.stringify(idAliases, null, 2)}\n`,
  )

  writeTs(
    path.join(OUT, 'questions/math.ts'),
    `/** Auto-generated Math full questions */\nimport type { LocalCatalogQuestion } from '../../../lib/localCatalogTypes'\n\nexport const mathQuestions: Record<string, LocalCatalogQuestion> = ${JSON.stringify(mathQuestions, null, 2)} as Record<string, LocalCatalogQuestion>\n`,
  )

  writeTs(
    path.join(OUT, 'questions/readingWriting.ts'),
    `/** Auto-generated Reading & Writing full questions */\nimport type { LocalCatalogQuestion } from '../../../lib/localCatalogTypes'\n\nexport const readingWritingQuestions: Record<string, LocalCatalogQuestion> = ${JSON.stringify(rwQuestions, null, 2)} as Record<string, LocalCatalogQuestion>\n`,
  )

  const stats = {
    catalogVersion: CATALOG_VERSION,
    total: byId.size,
    math: Object.keys(mathQuestions).length,
    readingWriting: Object.keys(rwQuestions).length,
    aliases: Object.keys(idAliases).length,
    skipped,
    videosAttached,
  }
  writeTs(
    path.join(OUT, 'generated/stats.json'),
    JSON.stringify(stats, null, 2),
  )

  console.log('Built local catalog:', stats)
}

main()

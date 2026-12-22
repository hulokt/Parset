/**
 * Builds the local SAT catalog from College Board JSON exports.
 * Usage: node scripts/catalog/build-local-catalog.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { computePreviewText } from '../../src/lib/previewCore.js'
import { writeStudyPreviews } from './studyPreviews.mjs'
import {
  attemptRecoverRow,
  loadBuiltCatalogSources,
  loadQuizSnapshotRecoveryByBankId,
  loadSupabaseRecoveryByBankId,
  normalizeAlternateRowShape,
} from './catalog-recovery.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const OUT = path.join(ROOT, 'src/data/catalog')
const ENRICHMENT_PATH = path.join(__dirname, 'settele-video-enrichment.json')
const AUDIT_PATH = path.join(__dirname, 'catalog-build-audit.json')
const RECOVERY_AUDIT_PATH = path.join(__dirname, 'catalog-recovery-audit.json')

const MATH_SRC = path.join(ROOT, 'sat_math_question_bank.json')
const RW_SRC = path.join(ROOT, 'sat_question_bank_max_speed.json')
const SUPABASE_MAP = path.join(__dirname, 'supabase-catalog-id-map.json')

const CATALOG_VERSION = 1
const MATH_DOMAIN_ALIASES = {
  'Problem-Solving and Data Analysis': 'Problem Solving and Data Analysis',
  'Problem Solving and Data Analysis': 'Problem Solving and Data Analysis',
  Algebra: 'Algebra',
  'Advanced Math': 'Advanced Math',
  'Geometry and Trigonometry': 'Geometry and Trigonometry',
}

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
  // Enrichment keys may be questionId or SAT item id — try both.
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

function normalizeMathDomain(raw, section) {
  const label = String(raw ?? 'Unknown').trim()
  if (section !== 'Math') return label || 'Unknown'
  return MATH_DOMAIN_ALIASES[label] ?? label
}

// Broken AWS exports return NoSuchKey or an empty stem — these cannot be fixed locally.
function isAwsFetchErrorRow(row) {
  if (!row || typeof row !== 'object') return false
  if (row.name === 'NoSuchKey') return true
  const blob = JSON.stringify(row)
  if (blob.includes('"name":"NoSuchKey"')) return true
  if (!row.stem || !stripHtmlLoose(row.stem)) {
    if (blob.includes('NoSuchKey') || blob.includes('null.json')) return true
  }
  return false
}

// Row must have id, stem, and answer keys before we keep it in the catalog.
function getSkipReason(row) {
  if (!row || typeof row !== 'object') return 'not_object'
  if (isAwsFetchErrorRow(row)) return 'aws_fetch_error'
  const qid = row.questionId
  if (!qid || typeof qid !== 'string' || !String(qid).trim()) return 'missing_question_id'
  const stem = row.stem
  if (!stem || typeof stem !== 'string' || !stripHtmlLoose(stem)) return 'missing_stem'
  const type = String(row.type ?? 'mcq').toLowerCase()
  if (type === 'mcq') {
    const opts = Array.isArray(row.answerOptions) ? row.answerOptions : []
    const keys = Array.isArray(row.keys) ? row.keys : []
    if (!opts.length) return 'missing_mcq_options'
    if (!keys.length) return 'missing_mcq_keys'
  } else {
    const keys = Array.isArray(row.keys) ? row.keys : row.correct_answer
    if (!keys || (Array.isArray(keys) && keys.length === 0)) return 'missing_spr_key'
  }
  return null
}

function letterForKey(keys, answerOptions) {
  const key = Array.isArray(keys) ? keys[0] : keys
  if (key == null) return ''
  const opts = Array.isArray(answerOptions) ? answerOptions : []
  const idx = opts.findIndex((o) => String(o?.id) === String(key))
  if (idx >= 0 && idx < 4) return ['A', 'B', 'C', 'D'][idx]
  const s = String(key).trim().toUpperCase()
  if (['A', 'B', 'C', 'D'].includes(s)) return s
  return String(key)
}

// Turn a raw College Board row into the app's LocalCatalogQuestion shape.
function normalizeRow(row, section) {
  const id = String(row.questionId).trim()
  const passageText = row.stimulus != null ? String(row.stimulus) : ''
  const questionText = String(row.stem)
  const type = String(row.type ?? 'mcq').toLowerCase()
  const letters = ['A', 'B', 'C', 'D']
  let answerChoices
  let answerChoiceIds
  if (type === 'mcq' && Array.isArray(row.answerOptions)) {
    answerChoices = {}
    answerChoiceIds = {}
    row.answerOptions.slice(0, 4).forEach((opt, i) => {
      if (opt?.content) {
        answerChoices[letters[i]] = String(opt.content)
        if (opt?.id) answerChoiceIds[letters[i]] = String(opt.id)
      }
    })
  }
  const correctOptionId = Array.isArray(row.keys) && row.keys[0] != null ? String(row.keys[0]) : undefined
  const correctAnswer = letterForKey(row.keys ?? row.correct_answer, row.answerOptions)
  const satId = String(row.questionId).trim()
  const domain = normalizeMathDomain(row.primary_class_cd_desc ?? row.domain ?? 'Unknown', section)
  return {
    id,
    origin: 'catalog',
    section,
    domain,
    questionType: String(row.skill_desc ?? row.questiontype ?? 'Unknown'),
    difficulty: mapDifficulty(row.difficulty ?? row.score_band_range_cd),
    passageText: passageText || undefined,
    questionText,
    answerChoices: answerChoices && Object.keys(answerChoices).length ? answerChoices : undefined,
    answerChoiceIds: answerChoiceIds && Object.keys(answerChoiceIds).length ? answerChoiceIds : undefined,
    correctOptionId,
    correctAnswer,
    explanation: row.rationale != null ? String(row.rationale) : '',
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

function bumpCount(map, key, amount = 1) {
  map[key] = (map[key] ?? 0) + amount
}

// First pass: count kept, skipped, recovered, and duplicate rows per section.
// Math rows may be repaired via catalog-recovery before we mark them skipped.
function auditRows(rows, section, recoveryAudit) {
  const audit = {
    section,
    rawTotal: rows.length,
    keptTotal: 0,
    recoveredTotal: 0,
    skippedTotal: 0,
    duplicateTotal: 0,
    skippedByReason: {},
    recoveredByReason: {},
    recoveredByDomain: {},
    unrecoverableByDomain: {},
    rawByDomain: {},
    keptByDomain: {},
    skippedByDomain: {},
    skippedExamples: {},
    recoveredExamples: {},
    unrecoverableByQuestionId: {},
  }

  const keptIds = new Set()

  for (const row of rows) {
    const rawDomain = String(row?.primary_class_cd_desc ?? row?.domain ?? 'Unknown')
    const domain = normalizeMathDomain(rawDomain, section)
    bumpCount(audit.rawByDomain, domain)

    let workingRow = row
    let reason = getSkipReason(workingRow)
    if (reason && recoveryAudit) {
      const recovered = attemptRecoverRow(workingRow, section, recoveryAudit.sources, getSkipReason)
      if (recovered?.row && !recovered.unrecoverableReason && recovered.source) {
        workingRow = recovered.row
        reason = null
        audit.recoveredTotal += 1
        bumpCount(audit.recoveredByReason, recovered.source)
        bumpCount(audit.recoveredByDomain, domain)
        const recoveredExamples = audit.recoveredExamples[recovered.source] ?? []
        if (recoveredExamples.length < 3) {
          recoveredExamples.push({
            questionId: recovered.questionId,
            domain: rawDomain,
            normalizedDomain: domain,
            source: recovered.source,
          })
          audit.recoveredExamples[recovered.source] = recoveredExamples
        }
        if (recoveryAudit) {
          bumpCount(recoveryAudit.recoveredBySource, recovered.source)
          bumpCount(recoveryAudit.recoveredByDomain, domain)
          recoveryAudit.recoveredRows.push({
            questionId: recovered.questionId,
            domain,
            source: recovered.source,
          })
        }
      } else if (recovered?.unrecoverableReason) {
        audit.unrecoverableByQuestionId[recovered.questionId] = recovered.unrecoverableReason
        bumpCount(audit.unrecoverableByDomain, domain)
        if (recoveryAudit) {
          bumpCount(recoveryAudit.unrecoverableByReason, recovered.unrecoverableReason)
          bumpCount(recoveryAudit.unrecoverableByDomain, domain)
          recoveryAudit.unrecoverableRows.push({
            questionId: recovered.questionId,
            domain,
            reason: recovered.unrecoverableReason,
          })
        }
      }
    }

    if (reason) {
      audit.skippedTotal += 1
      bumpCount(audit.skippedByReason, reason)
      bumpCount(audit.skippedByDomain, domain)
      const examples = audit.skippedExamples[reason] ?? []
      if (examples.length < 3) {
        examples.push({
          questionId: row?.questionId ?? null,
          domain: rawDomain,
          normalizedDomain: domain,
          type: row?.type ?? null,
          hasStem: Boolean(stripHtmlLoose(row?.stem)),
          hasRationale: Boolean(stripHtmlLoose(row?.rationale)),
          hasAnswerOptions: Array.isArray(row?.answerOptions) ? row.answerOptions.length : 0,
          hasKeys: Array.isArray(row?.keys) ? row.keys.length : 0,
        })
        audit.skippedExamples[reason] = examples
      }
      continue
    }

    const id = String(workingRow.questionId).trim()
    if (keptIds.has(id)) {
      audit.duplicateTotal += 1
      continue
    }

    keptIds.add(id)
    audit.keptTotal += 1
    bumpCount(audit.keptByDomain, domain)
  }

  return audit
}

async function main() {
  const mathRaw = loadJson(MATH_SRC)
  const rwRaw = loadJson(RW_SRC)
  const supabaseMap = loadSupabaseMap()
  const videoEnrichment = loadVideoEnrichment()

  // Gather Math question IDs that fail validation so recovery can look them up.
  const brokenMathIds = mathRaw
    .filter((row) => getSkipReason(row))
    .map((row) => String(row?.questionId ?? '').trim())
    .filter(Boolean)

  // Recovery pulls from the last built catalog, Supabase, and quiz snapshots.
  const recoverySources = {
    builtCatalog: loadBuiltCatalogSources(ROOT),
    supabaseByBankId: await loadSupabaseRecoveryByBankId(brokenMathIds),
    quizSnapshotsByBankId: await loadQuizSnapshotRecoveryByBankId(brokenMathIds),
  }

  const recoveryAudit = {
    generatedAt: new Date().toISOString(),
    mathRawTotal: mathRaw.length,
    keptWithoutRecovery: 0,
    recoveredTotal: 0,
    unrecoverableTotal: 0,
    recoveredBySource: {},
    recoveredByDomain: {},
    unrecoverableByReason: {},
    unrecoverableByDomain: {},
    recoveredRows: [],
    unrecoverableRows: [],
    unrecoverableByQuestionId: {},
    sources: recoverySources,
  }

  const mathAudit = auditRows(mathRaw, 'Math', recoveryAudit)
  const rwAudit = auditRows(rwRaw, 'Reading & Writing', null)

  const byId = new Map()
  const previews = []
  const idAliases = {}
  let skipped = 0
  let recovered = 0
  let videosAttached = 0

  // Second pass: normalize, recover Math rows, attach videos, and build alias maps.
  const ingest = (row, section) => {
    let workingRow = normalizeAlternateRowShape(row)
    let reason = getSkipReason(workingRow)
    if (reason && section === 'Math') {
      const hit = attemptRecoverRow(workingRow, section, recoverySources, getSkipReason)
      if (hit?.row && !hit.unrecoverableReason && hit.source) {
        workingRow = hit.row
        reason = null
        recovered += 1
      }
    }
    if (reason) {
      skipped += 1
      return
    }
    const q = normalizeRow(workingRow, section)
    // Attach YouTube link from settele-video-enrichment.json when present.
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

  // Map legacy Supabase catalog UUIDs to canonical questionId for old quiz links.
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

  const builtMathByDomain = {}
  for (const q of Object.values(mathQuestions)) {
    bumpCount(builtMathByDomain, q.domain)
  }

  recoveryAudit.keptWithoutRecovery = mathAudit.keptTotal - mathAudit.recoveredTotal
  recoveryAudit.recoveredTotal = recovered
  recoveryAudit.unrecoverableTotal = mathAudit.skippedTotal
  recoveryAudit.unrecoverableByQuestionId = mathAudit.unrecoverableByQuestionId

  const recoveryReport = { ...recoveryAudit }
  delete recoveryReport.sources
  fs.writeFileSync(RECOVERY_AUDIT_PATH, `${JSON.stringify(recoveryReport, null, 2)}\n`, 'utf8')

  const auditReport = {
    generatedAt: new Date().toISOString(),
    catalogVersion: CATALOG_VERSION,
    math: {
      ...mathAudit,
      builtByDomain: builtMathByDomain,
      note:
        'Rows with aws_fetch_error are broken source exports (NoSuchKey / missing stem) and cannot be rebuilt from sat_math_question_bank.json without re-fetching those question IDs.',
    },
    readingWriting: rwAudit,
    totals: {
      raw: mathRaw.length + rwRaw.length,
      kept: byId.size,
      recovered,
      skipped,
      mathKept: Object.keys(mathQuestions).length,
      readingWritingKept: Object.keys(rwQuestions).length,
      videosAttached,
    },
  }

  fs.writeFileSync(AUDIT_PATH, `${JSON.stringify(auditReport, null, 2)}\n`, 'utf8')

  writeTs(
    path.join(OUT, 'catalogVersion.ts'),
    `/** Auto-generated — do not edit by hand */\nexport const CATALOG_VERSION = ${CATALOG_VERSION}\nexport const CATALOG_QUESTION_COUNT = ${byId.size}\n`,
  )

  writeTs(
    path.join(OUT, 'previewIndex.ts'),
    `/** Auto-generated catalog preview rows */\nimport type { CatalogPreviewRow } from '../../lib/localCatalogTypes'\n\nexport const catalogPreviewIndex: CatalogPreviewRow[] = ${JSON.stringify(previews, null, 2)} as CatalogPreviewRow[]\n`,
  )

  fs.writeFileSync(path.join(OUT, 'studyPreviewsMath.json'), writeStudyPreviews(Object.values(mathQuestions)), 'utf8')
  fs.writeFileSync(path.join(OUT, 'studyPreviewsReadingWriting.json'), writeStudyPreviews(Object.values(rwQuestions)), 'utf8')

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
    kept: byId.size,
    recovered,
    skipped,
    unrecoverable: mathAudit.skippedTotal,
    videosAttached,
    mathByDomain: builtMathByDomain,
  }
  writeTs(
    path.join(OUT, 'generated/stats.json'),
    JSON.stringify(stats, null, 2),
  )

  console.log('Built local catalog:', stats)
  console.log(`Wrote audit report: ${AUDIT_PATH}`)
  console.log(`Wrote recovery audit: ${RECOVERY_AUDIT_PATH}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

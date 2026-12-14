/**
 * Helpers to repair broken Math catalog rows before the build skips them.
 * Tries alternate field names, the last built catalog, Supabase rows,
 * and saved quiz question snapshots — in that order.
 */
import fs from 'node:fs'
import path from 'node:path'

function stripHtmlLoose(raw) {
  if (raw == null) return ''
  return String(raw)
    .replace(/<[^>]+>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Same question data sometimes arrives under different property names.
export function normalizeAlternateRowShape(row) {
  if (!row || typeof row !== 'object') return row
  const next = { ...row }

  if (!next.stem && next.questionText) next.stem = next.questionText
  if (!next.stem && next.questiontext) next.stem = next.questiontext
  if (!next.stimulus && next.passageText) next.stimulus = next.passageText
  if (!next.stimulus && next.passagetext) next.stimulus = next.passagetext
  if (!next.rationale && next.explanation != null) next.rationale = next.explanation

  if (!Array.isArray(next.answerOptions) || !next.answerOptions.length) {
    const choices = next.answerChoices ?? next.answerchoices
    if (choices && typeof choices === 'object' && !Array.isArray(choices)) {
      const ids = next.answerChoiceIds ?? {}
      next.answerOptions = ['A', 'B', 'C', 'D']
        .filter((letter) => choices[letter] != null && String(choices[letter]).trim())
        .map((letter) => ({
          id: ids[letter] ?? letter,
          content: String(choices[letter]),
        }))
    }
  }

  if (!Array.isArray(next.keys) || !next.keys.length) {
    const correct = next.correctAnswer ?? next.correctanswer
    const opts = Array.isArray(next.answerOptions) ? next.answerOptions : []
    if (correct && opts.length) {
      const letter = String(correct).trim().toUpperCase()
      if (['A', 'B', 'C', 'D'].includes(letter)) {
        const idx = ['A', 'B', 'C', 'D'].indexOf(letter)
        const opt = opts[idx]
        if (opt?.id) next.keys = [String(opt.id)]
        else next.keys = [letter]
      } else if (next.correctOptionId) {
        next.keys = [String(next.correctOptionId)]
      }
    } else if (next.correctOptionId) {
      next.keys = [String(next.correctOptionId)]
    }
  }

  if (!next.type && (next.itemType || next.item_type)) {
    next.type = String(next.itemType ?? next.item_type).toLowerCase()
  }

  return next
}

// Convert a built LocalCatalogQuestion back into raw export shape for recovery.
export function catalogQuestionToRawRow(q, section) {
  if (!q || typeof q !== 'object') return null
  const letters = ['A', 'B', 'C', 'D']
  const choices = q.answerChoices ?? {}
  const ids = q.answerChoiceIds ?? {}
  const answerOptions = letters
    .filter((letter) => choices[letter] != null && String(choices[letter]).trim())
    .map((letter) => ({
      id: ids[letter] ?? letter,
      content: String(choices[letter]),
    }))
  const correctLetter = String(q.correctAnswer ?? '').trim().toUpperCase()
  const correctIdx = letters.indexOf(correctLetter)
  const keyId =
    q.correctOptionId ??
    (correctIdx >= 0 ? ids[letters[correctIdx]] ?? letters[correctIdx] : correctLetter)

  return {
    questionId: String(q.id ?? q.questionBankItemId ?? '').trim(),
    stem: q.questionText,
    stimulus: q.passageText,
    answerOptions,
    keys: keyId ? [String(keyId)] : [],
    rationale: q.explanation ?? '',
    type: String(q.itemType ?? 'mcq').toLowerCase(),
    primary_class_cd_desc: q.domain,
    skill_desc: q.questionType,
    difficulty: q.difficulty,
    uId: q.uId,
    external_id: q.externalId,
    section,
  }
}

export function supabaseCatalogRowToRaw(row) {
  if (!row || typeof row !== 'object') return null
  const choices = row.answerchoices ?? row.answerChoices
  const answerOptions = []
  if (choices && typeof choices === 'object' && !Array.isArray(choices)) {
    for (const letter of ['A', 'B', 'C', 'D']) {
      const content = choices[letter]
      if (content != null && String(content).trim()) {
        answerOptions.push({ id: letter, content: String(content) })
      }
    }
  }
  const correct = String(row.correctanswer ?? row.correctAnswer ?? '').trim().toUpperCase()
  const keys = correct && ['A', 'B', 'C', 'D'].includes(correct) ? [correct] : []

  return normalizeAlternateRowShape({
    questionId: row.question_bank_item_id ?? row.questionBankItemId,
    stem: row.questiontext ?? row.questionText,
    stimulus: row.passagetext ?? row.passageText,
    answerOptions,
    keys,
    rationale: row.explanation ?? '',
    type: 'mcq',
    primary_class_cd_desc: row.domain,
    skill_desc: row.questiontype ?? row.questionType,
    difficulty: row.difficulty,
    section: row.section,
  })
}

export function quizSnapshotToRaw(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return null
  return normalizeAlternateRowShape({
    questionId:
      snapshot.questionBankItemId ??
      snapshot.question_bank_item_id ??
      snapshot.id ??
      snapshot.questionId,
    stem: snapshot.questionText ?? snapshot.questiontext,
    stimulus: snapshot.passageText ?? snapshot.passagetext,
    answerChoices: snapshot.answerChoices ?? snapshot.answerchoices,
    answerChoiceIds: snapshot.answerChoiceIds,
    correctAnswer: snapshot.correctAnswer ?? snapshot.correctanswer,
    correctOptionId: snapshot.correctOptionId,
    rationale: snapshot.explanation ?? '',
    type: snapshot.itemType ?? snapshot.item_type ?? 'mcq',
    primary_class_cd_desc: snapshot.domain,
    skill_desc: snapshot.questionType ?? snapshot.questiontype,
    difficulty: snapshot.difficulty,
    section: snapshot.section,
  })
}

// math.ts / readingWriting.ts embed JSON after "= " — parse without running TS.
function parseBuiltCatalogTs(filePath) {
  if (!fs.existsSync(filePath)) return new Map()
  const text = fs.readFileSync(filePath, 'utf8')
  const marker = '= '
  const idx = text.indexOf(marker)
  if (idx < 0) return new Map()
  const jsonText = text.slice(idx + marker.length).replace(/\s+as\s+Record<[^>]+>\s*$/, '')
  try {
    const obj = JSON.parse(jsonText)
    const map = new Map()
    for (const [id, q] of Object.entries(obj ?? {})) {
      map.set(String(id), q)
    }
    return map
  } catch {
    return new Map()
  }
}

export function loadBuiltCatalogSources(root) {
  const outDir = path.join(root, 'src/data/catalog/questions')
  const math = parseBuiltCatalogTs(path.join(outDir, 'math.ts'))
  const rw = parseBuiltCatalogTs(path.join(outDir, 'readingWriting.ts'))
  const byBankId = new Map()
  for (const q of math.values()) {
    const bankId = String(q.questionBankItemId ?? q.id ?? '').trim()
    if (bankId) byBankId.set(bankId, q)
  }
  for (const q of rw.values()) {
    const bankId = String(q.questionBankItemId ?? q.id ?? '').trim()
    if (bankId) byBankId.set(bankId, q)
  }
  return byBankId
}

// Fetch catalog_questions rows from Supabase in chunks (PostgREST in-filter limit).
export async function loadSupabaseRecoveryByBankId(bankIds) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY
  const map = new Map()
  if (!url || !key || !bankIds.length) return map

  const chunkSize = 80
  for (let i = 0; i < bankIds.length; i += chunkSize) {
    const chunk = bankIds.slice(i, i + chunkSize)
    const filter = chunk.map((id) => `"${id}"`).join(',')
    const endpoint = `${url.replace(/\/$/, '')}/rest/v1/catalog_questions?select=*&question_bank_item_id=in.(${filter})`
    const res = await fetch(endpoint, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
    if (!res.ok) continue
    const rows = await res.json()
    for (const row of rows ?? []) {
      const bankId = String(row?.question_bank_item_id ?? '').trim()
      if (bankId) map.set(bankId, row)
    }
  }
  return map
}

// Scan quiz_questions snapshots — often the only copy of a slim catalog row.
export async function loadQuizSnapshotRecoveryByBankId(bankIds) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY
  const map = new Map()
  if (!url || !key || !bankIds.length) return map

  const res = await fetch(
    `${url.replace(/\/$/, '')}/rest/v1/quiz_questions?select=question_snapshot&question_snapshot=not.is.null&limit=5000`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  )
  if (!res.ok) return map

  const rows = await res.json()
  const wanted = new Set(bankIds)
  for (const row of rows ?? []) {
    const snap = row?.question_snapshot
    if (!snap || typeof snap !== 'object') continue
    const bankId = String(
      snap.questionBankItemId ?? snap.question_bank_item_id ?? '',
    ).trim()
    if (!bankId || !wanted.has(bankId) || map.has(bankId)) continue
    if (!stripHtmlLoose(snap.questionText ?? snap.questiontext)) continue
    map.set(bankId, snap)
  }
  return map
}

// Try each recovery source until we get a row that passes getSkipReason.
export function attemptRecoverRow(row, section, sources, getSkipReason) {
  const questionId = String(row?.questionId ?? '').trim()
  const domain = String(row?.primary_class_cd_desc ?? row?.domain ?? 'Unknown')

  const tryRow = (candidate, source) => {
    if (!candidate) return null
    const reason = getSkipReason(candidate)
    if (!reason) return { row: candidate, source }
    return null
  }

  let hit = tryRow(normalizeAlternateRowShape(row), 'alternate_fields')
  if (hit) return { ...hit, questionId, domain, unrecoverableReason: null }

  const built = sources.builtCatalog.get(questionId)
  if (built) {
    hit = tryRow(catalogQuestionToRawRow(built, section), 'built_catalog')
    if (hit) return { ...hit, questionId, domain, unrecoverableReason: null }
  }

  const sup = sources.supabaseByBankId.get(questionId)
  if (sup) {
    hit = tryRow(supabaseCatalogRowToRaw(sup), 'supabase_catalog_questions')
    if (hit) return { ...hit, questionId, domain, unrecoverableReason: null }
  }

  const snap = sources.quizSnapshotsByBankId.get(questionId)
  if (snap) {
    hit = tryRow(quizSnapshotToRaw(snap), 'quiz_questions.question_snapshot')
    if (hit) return { ...hit, questionId, domain, unrecoverableReason: null }
  }

  const reason = getSkipReason(row)
  let unrecoverableReason = reason ?? 'unknown'
  if (reason === 'aws_fetch_error') {
    unrecoverableReason =
      'aws_fetch_error_no_stem: source export is NoSuchKey/null.json with no question body in sat_math_question_bank.json; requires re-fetch from College Board/AWS'
  }

  return {
    row,
    source: null,
    questionId,
    domain,
    unrecoverableReason,
  }
}

export function bumpCount(map, key, amount = 1) {
  map[key] = (map[key] ?? 0) + amount
}

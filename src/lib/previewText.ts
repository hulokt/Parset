/**
 * Client-side preview line for optimistic UI. Must stay aligned with
 * `public.compute_question_preview_text` in the database (first sentence ≈ split on '.', HTML stripped, max 160).
 */

import { extractMathPromptHtml, isMathSection } from './mathQuestionContent'

const ENTITY_MAP: Record<string, string> = {
  nbsp: ' ',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  amp: '&',
  lt: '<',
  gt: '>',
  hellip: '…',
}

export function decodeHtmlEntities(raw: string): string {
  return raw.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    const e = String(entity).toLowerCase()
    if (e.startsWith('#x')) {
      const code = parseInt(e.slice(2), 16)
      return Number.isFinite(code) ? String.fromCharCode(code) : match
    }
    if (e.startsWith('#')) {
      const code = parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCharCode(code) : match
    }
    return ENTITY_MAP[e] ?? match
  })
}

const QUESTION_START_RE =
  /^(what|which|how|if|solve|find|determine|calculate|compute|for\s|the\s|a\s|an\s|in\s|at\s|is\s|are\s|was\s|were\s)/i

function humanizeMathAlttext(alt: string): string {
  let s = alt
    .replace(/\bStartFraction\b/gi, '')
    .replace(/\bEndFraction\b/gi, '')
    .replace(/\bStartRoot\b/gi, '√(')
    .replace(/\bEndRoot\b/gi, ')')
    .replace(/\bStartAbsoluteValue\b/gi, '|')
    .replace(/\bEndAbsoluteValue\b/gi, '|')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\btimes\b/gi, '×')
    .replace(/\bnegative\b/gi, '-')
    .replace(/\bpositive\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (s.length > 120) s = s.slice(0, 117) + '…'
  return s
}

// Prefer the last question sentence — passage text often appears first in exports.
function pickBestPreviewSentence(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const sentences = cleaned.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
  if (sentences.length === 0) return cleaned

  const withQuestion = sentences.filter((s) => s.includes('?'))
  if (withQuestion.length) return withQuestion[withQuestion.length - 1]

  const questionLike = sentences.filter((s) => QUESTION_START_RE.test(s) && s.length > 12)
  if (questionLike.length) return questionLike[questionLike.length - 1]

  const longEnough = sentences.filter((s) => s.length >= 20)
  if (longEnough.length) return longEnough[longEnough.length - 1]

  return sentences[sentences.length - 1] || cleaned
}

function htmlToPlainText(raw: string): string {
  let s = raw
  s = s.replace(/<div[^>]*\bsr-only\b[^>]*>[\s\S]*?<\/div>/gi, ' ')
  s = s.replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
  s = s.replace(/<style[\s\S]*?<\/style>/gi, ' ')
  s = s.replace(/<figure[^>]*>[\s\S]*?<\/figure>/gi, ' ')
  s = s.replace(/\{[^}]*\}/g, ' ')
  s = s.replace(/<math[\s\S]*?<\/math>/gi, ' ')
  s = s.replace(/<[^>]+>/gi, ' ')
  s = decodeHtmlEntities(s)
  return s.replace(/\s+/g, ' ').trim()
}

/** Strip tags and SVG/CSS noise; prefer visible question text over MathML alttext. */
export function extractPlainPreviewFromHtml(
  raw: string | null | undefined,
  opts?: { isMath?: boolean },
): string {
  if (raw == null) return ''
  let s = String(raw)

  if (opts?.isMath) {
    s = extractMathPromptHtml(s)
  } else {
    s = s.replace(/<div[^>]*\bsr-only\b[^>]*>[\s\S]*?<\/div>/gi, ' ')
    s = s.replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    s = s.replace(/<style[\s\S]*?<\/style>/gi, ' ')
    s = s.replace(/<figure[^>]*>[\s\S]*?<\/figure>/gi, ' ')
  }

  const plain = htmlToPlainText(s)
  if (plain.length >= 8 && !/^(StartFraction|[a-z])$/i.test(plain)) {
    return pickBestPreviewSentence(plain)
  }

  const alttext = String(raw).match(/\balttext="([^"]+)"/i)?.[1]
  if (alttext) {
    const human = humanizeMathAlttext(decodeHtmlEntities(alttext))
    if (human.length >= 3) return human
  }

  return pickBestPreviewSentence(plain)
}

export function stripHtmlLoose(raw: string | null | undefined): string {
  return extractPlainPreviewFromHtml(raw)
}

// Truncated stems like "Which of the" need MathML alttext to read well in list rows.
function looksIncompletePreview(text: string): boolean {
  const t = String(text ?? '').trim()
  if (!t) return true
  if (t.endsWith('?')) return false
  if (/^(which|what|how|if|the|a|an)\s+\w+(\s+\w+)?$/i.test(t) && t.length < 48) return true
  return false
}

export function computePreviewTextClient(
  passage?: string | null,
  questionText?: string | null,
  section?: string | null,
): string {
  const isMath = isMathSection(section)
  const p = extractPlainPreviewFromHtml(passage, { isMath })
  const q = extractPlainPreviewFromHtml(questionText, { isMath: true })
  let base = isMath ? q || p : p || q
  if (!base) return ''

  if (looksIncompletePreview(base) && questionText) {
    const alttextMatches = String(questionText).match(/\balttext="([^"]+)"/gi) || []
    const alts = alttextMatches
      .map((m) => m.replace(/^.*="/, '').replace(/"$/, ''))
      .map((a) => humanizeMathAlttext(decodeHtmlEntities(a)))
      .filter((a) => a.length >= 2)
    if (alts.length) {
      const suffix = alts[alts.length - 1]
      if (!base.includes(suffix.slice(0, 20))) {
        base = `${base} ${suffix}`.trim()
      }
    }
  }

  const sentence = pickBestPreviewSentence(base)
  const chosen = looksIncompletePreview(sentence) && base.length > sentence.length ? base : sentence
  return chosen.length > 160 ? `${chosen.slice(0, 157).trim()}…` : chosen
}

export function localPreviewTextMatches(row: Record<string, unknown>, needle: string): boolean {
  const n = needle.trim().toLowerCase()
  if (!n) return true
  const haystack = [
    row.previewText,
    row.preview_text,
    row.id,
    row.section,
    row.domain,
    row.questionType,
    row.questiontype,
    row.questionBankItemId,
    row.question_bank_item_id,
  ]
    .filter((x) => x != null && String(x).length > 0)
    .map((x) => String(x).toLowerCase())
    .join(' ')
  return haystack.indexOf(n) >= 0
}

export function filterPreviewsByLocalNeedle<T extends Record<string, unknown>>(rows: T[], needle: string): T[] {
  const t = needle.trim()
  if (!t) return rows
  return rows.filter((r) => localPreviewTextMatches(r, t))
}


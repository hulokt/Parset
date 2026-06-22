/**
 * Build short preview text for question bank cards from HTML passage + stem.
 * Mirrors src/lib/previewText.ts so the catalog build stays self-contained.
 */

const SR_ONLY_RE = /<div[^>]*\bsr-only\b[^>]*>[\s\S]*?<\/div>/gi
const SVG_RE = /<svg[\s\S]*?<\/svg>/gi
const STYLE_RE = /<style[\s\S]*?<\/style>/gi
const FIGURE_RE = /<figure[^>]*>[\s\S]*?<\/figure>/gi

function decodeHtmlEntities(raw) {
  return String(raw).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    const e = String(entity).toLowerCase()
    if (e === 'nbsp') return ' '
    if (e === 'rsquo' || e === 'lsquo') return "'"
    if (e === 'rdquo' || e === 'ldquo') return '"'
    if (e.startsWith('#x')) {
      const code = parseInt(e.slice(2), 16)
      return Number.isFinite(code) ? String.fromCharCode(code) : match
    }
    if (e.startsWith('#')) {
      const code = parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCharCode(code) : match
    }
    return match
  })
}

function extractMathPromptHtml(stem) {
  if (!stem) return ''
  let html = String(stem)
  html = html.replace(SR_ONLY_RE, ' ')
  html = html.replace(STYLE_RE, ' ')
  html = html.replace(FIGURE_RE, ' ')
  html = html.replace(SVG_RE, ' ')
  html = html.replace(/\{[^}]*\}/g, ' ')
  html = html.replace(/<p[^>]*>\s*<\/p>/gi, ' ')
  return html.trim() || String(stem)
}

const QUESTION_START_RE =
  /^(what|which|how|if|solve|find|determine|calculate|compute|for\s|the\s|a\s|an\s)/i

function pickBestPreviewSentence(text) {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const sentences = cleaned.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
  if (!sentences.length) return cleaned
  const withQ = sentences.filter((s) => s.includes('?'))
  if (withQ.length) return withQ[withQ.length - 1]
  const ql = sentences.filter((s) => QUESTION_START_RE.test(s) && s.length > 12)
  if (ql.length) return ql[ql.length - 1]
  const long = sentences.filter((s) => s.length >= 20)
  if (long.length) return long[long.length - 1]
  return sentences[sentences.length - 1] || cleaned
}

function humanizeMathAlttext(alt) {
  let s = alt
    .replace(/\bStartFraction\b/gi, '')
    .replace(/\bEndFraction\b/gi, '')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\btimes\b/gi, '×')
    .replace(/\s+/g, ' ')
    .trim()
  if (s.length > 120) s = s.slice(0, 117) + '…'
  return s
}

function htmlToPlainText(raw) {
  let s = String(raw)
  s = s.replace(SR_ONLY_RE, ' ')
  s = s.replace(SVG_RE, ' ')
  s = s.replace(STYLE_RE, ' ')
  s = s.replace(FIGURE_RE, ' ')
  s = s.replace(/\{[^}]*\}/g, ' ')
  s = s.replace(/<math[\s\S]*?<\/math>/gi, ' ')
  s = s.replace(/<[^>]+>/gi, ' ')
  return decodeHtmlEntities(s).replace(/\s+/g, ' ').trim()
}

// Strip tags and figures, then pick the best sentence for a card snippet.
export function extractPlainPreviewFromHtml(raw, opts = {}) {
  if (raw == null) return ''
  let s = String(raw)
  if (opts.isMath) s = extractMathPromptHtml(s)
  else {
    s = s.replace(SR_ONLY_RE, ' ')
    s = s.replace(SVG_RE, ' ')
    s = s.replace(STYLE_RE, ' ')
    s = s.replace(FIGURE_RE, ' ')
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

function looksIncompletePreview(text) {
  const t = String(text ?? '').trim()
  if (!t) return true
  if (t.endsWith('?')) return false
  if (/^(which|what|how|if|the|a|an)\s+\w+(\s+\w+)?$/i.test(t) && t.length < 48) return true
  return false
}

// Math uses the stem; R&W prefers passage text. Fall back to alttext when stem is thin.
export function computePreviewText(passage, questionText, section) {
  const isMath = /math/i.test(String(section ?? ''))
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
  const trimmed = chosen.length > 160 ? `${chosen.slice(0, 157).trim()}…` : chosen
  return trimmed
}

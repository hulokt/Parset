/**
 * Math question layout: keep full question experience on the right for Math.
 * Left panel only for explicit passage/stimulus fields (not stem figures).
 */

const SR_ONLY_RE = /<div[^>]*\bsr-only\b[^>]*>[\s\S]*?<\/div>/gi

export function isMathSection(section: unknown): boolean {
  return /math/i.test(String(section ?? ''))
}

/** @deprecated Math stems render on the right; stimulus split is disabled for Math. */
export function extractMathStimulusHtml(stem: string): string {
  return ''
}

/** Full Math stem HTML for the right panel (includes graphs/images in stem). */
export function extractMathPromptHtml(stem: string): string {
  if (!stem) return ''
  return String(stem).trim()
}

export type MathDisplayParts = {
  passageHtml: string
  promptHtml: string
  hasStimulus: boolean
}

export function getMathDisplayParts(question: {
  section?: string
  passageText?: string
  passagetext?: string
  questionText?: string
  questiontext?: string
  passageImage?: string | null
  passageImagePath?: string | null
} | null | undefined): MathDisplayParts | null {
  if (!question || !isMathSection(question.section)) return null
  const passage = String(question.passageText ?? question.passagetext ?? '').trim()
  const stem = String(question.questionText ?? question.questiontext ?? '').trim()
  const hasExplicitPassage = Boolean(
    passage || question.passageImage || question.passageImagePath,
  )
  return {
    passageHtml: passage,
    promptHtml: stem,
    hasStimulus: hasExplicitPassage,
  }
}

export function getPassageHtmlForQuestion(question: Record<string, unknown> | null | undefined): string {
  if (!question) return ''
  if (isMathSection(question.section)) {
    return String(question.passageText ?? question.passagetext ?? '').trim()
  }
  const passage = String(question.passageText ?? question.passagetext ?? '').trim()
  if (passage) return passage
  const hasImage = Boolean(question.passageImage || question.passageImagePath)
  const stem = String(question.questionText ?? question.questiontext ?? '').trim()
  if (!hasImage && stem) return stem
  return ''
}

export function getPromptHtmlForQuestion(question: Record<string, unknown> | null | undefined): string {
  if (!question) return ''
  const stem = String(question.questionText ?? question.questiontext ?? '').trim()
  if (isMathSection(question.section)) return stem
  const math = getMathDisplayParts(question as Parameters<typeof getMathDisplayParts>[0])
  if (math) return math.promptHtml
  return stem
}

export function shouldShowPassagePanel(question: Record<string, unknown> | null | undefined): boolean {
  if (!question) return false
  if (shouldShowSprDirectionsPanel(question)) return false
  if (isMathSection(question.section)) {
    const passage = String(question.passageText ?? question.passagetext ?? '').trim()
    return Boolean(passage || question.passageImage || question.passageImagePath)
  }
  const passageHtml = getPassageHtmlForQuestion(question)
  return Boolean(passageHtml || question.passageImage || question.passageImagePath)
}

/** Left panel for Math SPR: SAT student-produced response directions. */
export function shouldShowSprDirectionsPanel(question: Record<string, unknown> | null | undefined): boolean {
  if (!question) return false
  const type = String(question.itemType ?? question.itemtype ?? question.type ?? '').toLowerCase()
  const isSpr = type === 'spr'
  if (!isSpr) return false
  return isMathSection(question.section)
}

/** Plain preview helper — strip sr-only for text extraction only. */
export function stripMathSrOnly(html: string): string {
  return String(html).replace(SR_ONLY_RE, ' ')
}

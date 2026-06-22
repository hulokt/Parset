// SAT student-produced response grading — normalize typed answers and compare to accepted forms.

function stripSpaces(s: string): string {
  return s.replace(/\s+/g, '').trim()
}

/** Normalize typed SPR value for storage and comparison. */
export function normalizeSprAnswer(raw: unknown): string {
  if (raw == null) return ''
  let s = String(raw).trim()
  if (!s) return ''
  // Users may paste LaTeX from notes; fold common forms before character filtering.
  s = s.replace(/^\$+|\$+$/g, '')
  s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
  s = s.replace(/\\dfrac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
  s = s.replace(/\^\{([^}]+)\}/g, '^$1')
  s = s.replace(/\^(\d+)/g, '^$1')
  s = s.replace(/\\left|\\right/g, '')
  s = s.replace(/\\,/g, '')
  return filterSprInput(s)
}

/** SAT SPR character limit: 5 positive, 6 negative (includes sign). */
export function getSprMaxLength(value: string): number {
  return String(value).startsWith('-') ? 6 : 5
}

/**
 * Restrict live SPR entry to SAT-valid characters and length.
 * Allows digits, one decimal point, one slash, and a leading negative sign.
 */
export function filterSprInput(raw: string): string {
  if (!raw) return ''
  let out = ''
  let hasDot = false
  let hasSlash = false

  for (let i = 0; i < raw.length; i += 1) {
    const c = raw[i]
    if (c === '-') {
      if (out.length === 0) out = '-'
      continue
    }
    if (c >= '0' && c <= '9') {
      out += c
      continue
    }
    if (c === '.' && !hasDot && !hasSlash) {
      hasDot = true
      out += c
      continue
    }
    if (c === '/' && !hasSlash && out.length > 0 && out !== '-') {
      hasSlash = true
      hasDot = false
      out += c
    }
  }

  const maxLen = getSprMaxLength(out)
  if (out.length > maxLen) out = out.slice(0, maxLen)
  return out
}

/** True when raw input contained characters that were stripped. */
export function sprInputHadInvalidChars(raw: string, filtered: string): boolean {
  if (!raw) return false
  const stripped = raw.replace(/[\s,%$]/g, '')
  return stripped !== filtered && stripped.length > 0
}

function parseNumeric(s: string): number | null {
  const t = stripSpaces(s.replace(/,/g, ''))
  if (!t) return null
  if (/^[+-]?\d+\/\d+$/.test(t)) {
    const [a, b] = t.split('/').map(Number)
    if (b === 0 || !Number.isFinite(a) || !Number.isFinite(b)) return null
    return a / b
  }
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

function answersEquivalent(user: string, correct: string): boolean {
  const u = normalizeSprAnswer(user)
  const c = normalizeSprAnswer(correct)
  if (!u || !c) return false
  if (u === c) return true
  if (u.toLowerCase() === c.toLowerCase()) return true

  const nu = parseNumeric(u)
  const nc = parseNumeric(c)
  if (nu != null && nc != null) {
    return Math.abs(nu - nc) < 1e-9
  }

  // Accept equivalent fractions written differently
  const fracU = u.match(/^([+-]?\d+)\/(\d+)$/)
  const fracC = c.match(/^([+-]?\d+)\/(\d+)$/)
  if (fracU && fracC) {
    const a = Number(fracU[1]) / Number(fracU[2])
    const b = Number(fracC[1]) / Number(fracC[2])
    return Math.abs(a - b) < 1e-9
  }

  return false
}

// No answer choices usually means SPR; explicit itemType wins when present.
export function isSprQuestion(question: {
  itemType?: string
  item_type?: string
  type?: string
  answerChoices?: Record<string, string>
} | null | undefined): boolean {
  if (!question) return false
  const t = String(question.itemType ?? question.item_type ?? question.type ?? '').toLowerCase()
  if (t === 'spr') return true
  if (t === 'mcq') return false
  const choices = question.answerChoices
  return !choices || Object.keys(choices).length === 0
}

export function evaluateSprCorrect(
  question: { correctAnswer?: string; correctanswer?: string },
  userAnswer: unknown,
): boolean {
  const correct = String(question.correctAnswer ?? question.correctanswer ?? '').trim()
  if (!correct) return false
  const user = normalizeSprAnswer(userAnswer)
  if (!user) return false

  // Multiple accepted forms separated by |
  const accepted = correct.split('|').map((s) => s.trim()).filter(Boolean)
  if (accepted.length === 0) accepted.push(correct)

  return accepted.some((a) => answersEquivalent(user, a))
}

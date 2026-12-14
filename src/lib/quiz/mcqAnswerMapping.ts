// MCQ answer helpers used by the quiz, history, preview, and grading.

export const MCQ_LETTERS = ['A', 'B', 'C', 'D'] as const
export type McqLetter = (typeof MCQ_LETTERS)[number]

export type McqQuestionLike = {
  answerChoices?: Record<string, string>
  answerChoiceIds?: Record<string, string>
  correctAnswer?: string
  correctanswer?: string
  correctOptionId?: string
  options?: string[]
  itemType?: string
  type?: string
}

/** Strip letter prefixes and collapse whitespace for stable choice comparison. */
export function normalizeMcqChoiceText(raw: unknown): string {
  if (raw == null) return ''
  return String(raw)
    .replace(/^[A-Da-d]\)\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isMcqLetter(value: unknown): value is McqLetter {
  return MCQ_LETTERS.includes(String(value).trim().toUpperCase() as McqLetter)
}

// Figure out which letter (A-D) is correct. Checks ids and choice text, not just the stored letter.
export function resolveMcqCorrectLetter(question: McqQuestionLike | null | undefined): string {
  if (!question) return ''
  const choices = question.answerChoices ?? {}
  const raw = String(question.correctAnswer ?? question.correctanswer ?? '').trim()
  if (!raw) return ''

  const upper = raw.toUpperCase()
  if (isMcqLetter(upper) && choices[upper]) return upper

  const correctOptionId = String(question.correctOptionId ?? '').trim()
  if (correctOptionId && question.answerChoiceIds) {
    for (const letter of MCQ_LETTERS) {
      if (String(question.answerChoiceIds[letter] ?? '') === correctOptionId) return letter
    }
  }

  if (question.answerChoiceIds) {
    for (const letter of MCQ_LETTERS) {
      if (String(question.answerChoiceIds[letter] ?? '') === raw) return letter
    }
  }

  const normalizedRaw = normalizeMcqChoiceText(raw)
  for (const letter of MCQ_LETTERS) {
    const text = choices[letter]
    if (!text) continue
    if (text === raw || normalizeMcqChoiceText(text) === normalizedRaw) return letter
  }

  for (const [letter, text] of Object.entries(choices)) {
    if (text === raw || normalizeMcqChoiceText(text) === normalizedRaw) return letter
  }

  return raw
}

/** Build options array in canonical A–D order from answerChoices. */
export function mcqOptionsFromChoices(choices?: Record<string, string>): string[] | undefined {
  if (!choices || typeof choices !== 'object') return undefined
  const out = MCQ_LETTERS.map((letter) => choices[letter]).filter(
    (text) => text != null && String(text).trim(),
  )
  return out.length ? out.map((text) => String(text)) : undefined
}

// After answer choices get shuffled, point correctAnswer at the new letter for the same option.
export function remapMcqCorrectLetterAfterShuffle(
  previousChoices: Record<string, string>,
  previousIds: Record<string, string> | undefined,
  previousCorrectLetter: string,
  newChoices: Record<string, string>,
  newIds?: Record<string, string>,
): string {
  const correctLetter = resolveMcqCorrectLetter({
    answerChoices: previousChoices,
    answerChoiceIds: previousIds,
    correctAnswer: previousCorrectLetter,
  })

  const correctText = previousChoices[correctLetter] ?? previousCorrectLetter
  const correctId =
    previousIds?.[correctLetter] ??
    (isMcqLetter(correctLetter) ? undefined : correctLetter)

  if (correctId && newIds) {
    for (const letter of MCQ_LETTERS) {
      if (String(newIds[letter] ?? '') === String(correctId)) return letter
    }
  }

  const normalizedCorrect = normalizeMcqChoiceText(correctText)
  for (const letter of MCQ_LETTERS) {
    const text = newChoices[letter]
    if (!text) continue
    if (text === correctText || normalizeMcqChoiceText(text) === normalizedCorrect) return letter
  }

  return correctLetter
}

// Old quizzes may store answers as a letter, choice text, or option index — accept all of them.
export function evaluateMcqUserAnswer(
  question: McqQuestionLike,
  userAnswer: unknown,
): boolean {
  if (userAnswer === undefined || userAnswer === null || userAnswer === '') return false
  const answer = String(userAnswer).trim()
  if (!answer) return false

  const correctLetter = resolveMcqCorrectLetter(question)
  const choices = question.answerChoices ?? {}

  if (isMcqLetter(answer) && answer.toUpperCase() === correctLetter) return true
  if (answer === correctLetter) return true
  if (answer === String(question.correctAnswer ?? question.correctanswer ?? '').trim()) return true

  const selectedText = isMcqLetter(answer) ? choices[answer.toUpperCase()] : answer
  const correctText = choices[correctLetter]
  if (selectedText && correctText) {
    if (selectedText === correctText) return true
    if (normalizeMcqChoiceText(selectedText) === normalizeMcqChoiceText(correctText)) return true
  }

  const options = question.options ?? mcqOptionsFromChoices(choices)
  if (options && correctLetter) {
    const correctIndex = MCQ_LETTERS.indexOf(correctLetter as McqLetter)
    if (correctIndex >= 0 && options[correctIndex] === answer) return true
    if (correctIndex >= 0 && normalizeMcqChoiceText(options[correctIndex]) === normalizeMcqChoiceText(answer)) {
      return true
    }
  }

  return false
}

export type McqIntegrityIssue = {
  code: string
  message: string
}

/** Dev-only integrity check for MCQ display/grading consistency. */
export function verifyMcqQuestionIntegrity(
  question: McqQuestionLike & { id?: string },
  opts?: { throwOnError?: boolean },
): McqIntegrityIssue[] {
  const issues: McqIntegrityIssue[] = []
  const choices = question.answerChoices ?? {}
  const choiceLetters = MCQ_LETTERS.filter((letter) => choices[letter])
  const correctLetter = resolveMcqCorrectLetter(question)
  const qid = question.id ? ` (${question.id})` : ''

  if (choiceLetters.length < 2) {
    issues.push({ code: 'too_few_choices', message: `MCQ has fewer than 2 choices${qid}` })
  }

  if (!correctLetter) {
    issues.push({ code: 'missing_correct', message: `MCQ missing correct answer${qid}` })
  } else if (!choices[correctLetter] && !isMcqLetter(correctLetter)) {
    issues.push({
      code: 'correct_letter_missing',
      message: `Correct letter ${correctLetter} not in answerChoices${qid}`,
    })
  }

  const options = question.options ?? mcqOptionsFromChoices(choices)
  if (options && choiceLetters.length) {
    for (let i = 0; i < choiceLetters.length; i += 1) {
      const letter = MCQ_LETTERS[i]
      const fromChoices = choices[letter]
      const fromOptions = options[i]
      if (!fromChoices || !fromOptions) continue
      if (normalizeMcqChoiceText(fromChoices) !== normalizeMcqChoiceText(fromOptions)) {
        issues.push({
          code: 'options_choices_mismatch',
          message: `options[${i}] does not match answerChoices.${letter}${qid}`,
        })
        break
      }
    }
  }

  if (import.meta.env?.DEV && opts?.throwOnError && issues.length) {
    throw new Error(issues.map((i) => i.message).join('; '))
  }

  return issues
}

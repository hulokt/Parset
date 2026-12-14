// Shuffle question order and (optionally) answer choices before a quiz starts.
import { isSprQuestion } from '../sprAnswerGrading'
import {
  MCQ_LETTERS,
  mcqOptionsFromChoices,
  remapMcqCorrectLetterAfterShuffle,
  resolveMcqCorrectLetter,
  verifyMcqQuestionIntegrity,
} from './mcqAnswerMapping'

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function shuffleMcqAnswerChoices(question) {
  if (!question || isSprQuestion(question)) return question
  const choices = question.answerChoices
  if (!choices || typeof choices !== 'object') return question

  const ids = question.answerChoiceIds
  const entries = MCQ_LETTERS.map((letter) => ({
    letter,
    text: choices[letter],
    id: ids?.[letter] ?? null,
  })).filter((entry) => entry.text != null && String(entry.text).trim())

  if (entries.length < 2) return question

  const previousCorrectLetter = resolveMcqCorrectLetter(question)
  shuffleInPlace(entries)

  const newChoices = {}
  const newIds = {}
  entries.slice(0, 4).forEach((entry, idx) => {
    const letter = MCQ_LETTERS[idx]
    newChoices[letter] = entry.text
    if (entry.id) newIds[letter] = entry.id
  })

  const newCorrect = remapMcqCorrectLetterAfterShuffle(
    choices,
    ids,
    previousCorrectLetter,
    newChoices,
    Object.keys(newIds).length ? newIds : undefined,
  )

  const shuffled = {
    ...question,
    answerChoices: newChoices,
    answerChoiceIds: Object.keys(newIds).length ? newIds : question.answerChoiceIds,
    options: mcqOptionsFromChoices(newChoices),
    correctAnswer: newCorrect,
  }

  if (import.meta.env?.DEV) {
    verifyMcqQuestionIntegrity(shuffled)
  }

  return shuffled
}

// Real SAT / Bluebook questions keep answer choices in the original A-D order.
export function isOfficialCatalogQuestion(question) {
  if (!question) return false
  const origin = String(question.origin ?? '').toLowerCase()
  if (origin === 'catalog') return true
  if (question.isBluebook === true) return true
  return false
}

export function prepareQuestionsForQuiz(questions, opts = {}) {
  const list = Array.isArray(questions) ? questions.map((q) => ({ ...q })) : []
  let ordered = opts.shuffleOrder === false ? list : shuffleInPlace([...list])
  // We can shuffle question order, but official catalog answers stay in source order.
  if (opts.shuffleChoices === true) {
    ordered = ordered.map((q) =>
      isOfficialCatalogQuestion(q) ? q : shuffleMcqAnswerChoices(q),
    )
  }
  return ordered
}

import { isSprQuestion } from './sprAnswerGrading'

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
  const entries = Object.entries(choices).filter(([, text]) => text != null && String(text).trim())
  if (entries.length < 2) return question

  shuffleInPlace(entries)
  const letters = ['A', 'B', 'C', 'D']
  const newChoices = {}
  entries.slice(0, 4).forEach(([, text], idx) => {
    newChoices[letters[idx]] = text
  })

  const correctLetter = String(question.correctAnswer ?? '').trim().toUpperCase()
  const correctText =
    choices[correctLetter] ??
    choices[question.correctAnswer] ??
    question.correctAnswer

  let newCorrect = correctLetter
  for (const [letter, text] of Object.entries(newChoices)) {
    if (text === correctText || String(text).trim() === String(correctText).trim()) {
      newCorrect = letter
      break
    }
  }

  const newOptions = letters.map((l) => newChoices[l]).filter(Boolean)
  return {
    ...question,
    answerChoices: newChoices,
    options: newOptions.length ? newOptions : question.options,
    correctAnswer: newCorrect,
  }
}

export function prepareQuestionsForQuiz(questions, opts = {}) {
  const list = Array.isArray(questions) ? questions.map((q) => ({ ...q })) : []
  let ordered = opts.shuffleOrder === false ? list : shuffleInPlace([...list])
  if (opts.shuffleChoices !== false) {
    ordered = ordered.map((q) => shuffleMcqAnswerChoices(q))
  }
  return ordered
}

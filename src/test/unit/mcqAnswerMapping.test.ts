import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { normalizeToAppQuestion } from '../../lib/canonicalQuestion'
import {
  evaluateMcqUserAnswer,
  remapMcqCorrectLetterAfterShuffle,
  resolveMcqCorrectLetter,
  verifyMcqQuestionIntegrity,
} from '../../lib/mcqAnswerMapping'
import { shuffleMcqAnswerChoices, prepareQuestionsForQuiz } from '../../lib/quizQuestionPrep'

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

function rawRowToQuestion(row) {
  const letters = ['A', 'B', 'C', 'D']
  const answerChoices = {}
  const answerChoiceIds = {}
  for (const [i, opt] of (row.answerOptions ?? []).slice(0, 4).entries()) {
    if (!opt?.content) continue
    answerChoices[letters[i]] = String(opt.content)
    if (opt?.id) answerChoiceIds[letters[i]] = String(opt.id)
  }
  const correctOptionId = Array.isArray(row.keys) && row.keys[0] != null ? String(row.keys[0]) : undefined
  const correctAnswer = letterForKey(row.keys, row.answerOptions)
  return normalizeToAppQuestion(
    {
      id: row.questionId,
      origin: 'catalog',
      section: 'Math',
      domain: row.primary_class_cd_desc,
      questionType: row.skill_desc,
      difficulty: 'Medium',
      questionText: row.stem,
      answerChoices,
      answerChoiceIds,
      correctOptionId,
      correctAnswer,
      explanation: row.rationale ?? '',
      itemType: 'mcq',
    },
    { preserveId: row.questionId },
  )
}

function loadSampleMcqRows(limit = 20) {
  const rows = JSON.parse(readFileSync('sat_math_question_bank.json', 'utf8'))
  const valid = rows.filter(
    (row) =>
      row?.questionId &&
      row?.stem &&
      Array.isArray(row.answerOptions) &&
      row.answerOptions.length >= 2 &&
      Array.isArray(row.keys) &&
      row.keys.length > 0 &&
      !JSON.stringify(row).includes('NoSuchKey'),
  )
  const stride = Math.max(1, Math.floor(valid.length / limit))
  const picked = []
  for (let i = 0; i < valid.length && picked.length < limit; i += stride) {
    picked.push(valid[i])
  }
  return picked
}

describe('mcqAnswerMapping', () => {
  it('resolves correct letter from option id keys', () => {
    const question = {
      answerChoices: {
        A: '<p>one</p>',
        B: '<p>two</p>',
        C: '<p>three</p>',
        D: '<p>four</p>',
      },
      answerChoiceIds: {
        A: 'id-a',
        B: 'id-b',
        C: 'id-c',
        D: 'id-d',
      },
      correctOptionId: 'id-d',
      correctAnswer: 'id-d',
    }
    expect(resolveMcqCorrectLetter(question)).toBe('D')
  })

  it('remaps correct letter after shuffle by option id', () => {
    const previousChoices = {
      A: '<p>alpha</p>',
      B: '<p>beta</p>',
      C: '<p>gamma</p>',
      D: '<p>delta</p>',
    }
    const previousIds = { A: 'a', B: 'b', C: 'c', D: 'd' }
    const newChoices = {
      A: '<p>gamma</p>',
      B: '<p>delta</p>',
      C: '<p>alpha</p>',
      D: '<p>beta</p>',
    }
    const newIds = { A: 'c', B: 'd', C: 'a', D: 'b' }
    expect(
      remapMcqCorrectLetterAfterShuffle(previousChoices, previousIds, 'D', newChoices, newIds),
    ).toBe('B')
  })

  it('does not shuffle answer choices for official catalog questions', () => {
    const original = rawRowToQuestion({
      questionId: '100269ad',
      stem: '<p>Which choice completes the text?</p>',
      answerOptions: [
        { id: 'a', content: '<p>have been</p>' },
        { id: 'b', content: '<p>is</p>' },
        { id: 'c', content: '<p>were</p>' },
        { id: 'd', content: '<p>are</p>' },
      ],
      keys: ['b'],
      primary_class_cd_desc: 'Standard English Conventions',
      skill_desc: 'Form, Structure, and Sense',
      rationale: '',
    })
    expect(original?.answerChoices).toEqual({
      A: '<p>have been</p>',
      B: '<p>is</p>',
      C: '<p>were</p>',
      D: '<p>are</p>',
    })
    expect(resolveMcqCorrectLetter(original)).toBe('B')

    const [prepared] = prepareQuestionsForQuiz([original], {
      shuffleOrder: false,
      shuffleChoices: false,
    })
    expect(prepared.answerChoices).toEqual(original.answerChoices)
    expect(resolveMcqCorrectLetter(prepared)).toBe('B')
  })

  it('grades 20 catalog MCQs consistently before and after optional user shuffle', () => {
    const rows = loadSampleMcqRows(20)
    expect(rows.length).toBeGreaterThanOrEqual(20)

    const report = rows.map((row) => {
      const original = rawRowToQuestion(row)
      expect(original).toBeTruthy()
      const issues = verifyMcqQuestionIntegrity({ ...original, id: row.questionId })
      expect(issues).toEqual([])

      const correctLetter = resolveMcqCorrectLetter(original)
      expect(['A', 'B', 'C', 'D']).toContain(correctLetter)
      expect(evaluateMcqUserAnswer(original, correctLetter)).toBe(true)

      const shuffled = shuffleMcqAnswerChoices({ ...original })
      const shuffledLetter = resolveMcqCorrectLetter(shuffled)
      const shuffledIssues = verifyMcqQuestionIntegrity({ ...shuffled, id: row.questionId })
      expect(shuffledIssues).toEqual([])
      expect(evaluateMcqUserAnswer(shuffled, shuffledLetter)).toBe(true)

      return {
        questionId: row.questionId,
        originalCorrect: correctLetter,
        shuffledCorrect: shuffledLetter,
        gradingPasses: true,
      }
    })

    expect(report.every((row) => row.gradingPasses)).toBe(true)
  })
})

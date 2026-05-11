import { describe, expect, it } from 'vitest'
import Fuse from 'fuse.js/dist/fuse.esm.js'
import {
  mapRelationalQuizToLegacy,
  normalizeQuestionForSearch,
  normalizeQuizDate,
  NO_DATE_LABEL,
} from '../../../lib/dataAccess/relationalMappers'

describe('relationalMappers', () => {
  it('normalizes completed quiz dates from completed_at', () => {
    const quiz = mapRelationalQuizToLegacy({
      id: 'rel-1',
      legacy_quiz_id: 'legacy-1',
      status: 'completed',
      completed_at: '2026-05-02T18:00:00.000Z',
      created_at: '2026-05-01T18:00:00.000Z',
    })

    expect(quiz.date).toBe('2026-05-02T18:00:00.000Z')
    expect(quiz.endTime).toBe('2026-05-02T18:00:00.000Z')
  })

  it('falls back to created_at and never returns Invalid Date input', () => {
    const quiz = mapRelationalQuizToLegacy({
      id: 'rel-2',
      legacy_quiz_id: 'legacy-2',
      status: 'completed',
      completed_at: null,
      last_saved_at: '',
      updated_at: 'not-a-date',
      created_at: '2026-05-01T18:00:00.000Z',
    })

    expect(quiz.date).toBe('2026-05-01T18:00:00.000Z')
    expect(normalizeQuizDate(null, undefined, '', 'bad')).toBe(NO_DATE_LABEL)
  })

  it('maps ai_analysis_json from row to aiAnalysisJson', () => {
    const payload = { version: 'thinklytics_ai_analysis_v2', overall: { headline: 'Nice' } }
    const quiz = mapRelationalQuizToLegacy({
      id: 'rel-aij',
      legacy_quiz_id: 'legacy-aij',
      status: 'completed',
      completed_at: '2026-05-02T18:00:00.000Z',
      created_at: '2026-05-01T18:00:00.000Z',
      ai_analysis_json: payload,
    })
    expect(quiz.aiAnalysisJson).toEqual(payload)
  })

  it('restores checked answer review state from relational responses', () => {
    const quiz = mapRelationalQuizToLegacy(
      {
        id: 'rel-3',
        legacy_quiz_id: 'legacy-3',
        status: 'in_progress',
        created_at: '2026-05-01T18:00:00.000Z',
        metadata: {
          checkedQuestions: ['q1'],
          showExplanation: { q1: true },
          userAnswers: { q1: 'B' },
        },
      },
      [{ id: 'q1', userAnswer: 'B', isCorrect: true, hasCheckedAnswer: true, showExplanation: true }]
    )

    expect(quiz.userAnswers.q1).toBe('B')
    expect(quiz.checkedQuestions).toEqual(['q1'])
    expect(quiz.showExplanation.q1).toBe(true)
    expect(quiz.questions[0].answerLocked).toBe(true)
  })

  it('normalizes question fields for Fuse search across relational snake_case data', () => {
    const questions = [
      normalizeQuestionForSearch({
        id: 'q1',
        domain: 'Information and Ideas',
        questiontype: 'Words in Context',
        questiontext: 'The author uses the word austere to suggest',
        answerchoices: { A: 'plain and severe', B: 'joyful', C: 'fragile', D: 'rapid' },
        difficulty: 'Medium',
      }),
      normalizeQuestionForSearch({
        id: 'q2',
        domain: 'Algebra',
        questiontext: 'Solve for x in the linear equation.',
        answerchoices: { A: 'x = 4' },
      }),
    ]
    const fuse = new Fuse(questions, {
      includeScore: true,
      threshold: 0.42,
      ignoreLocation: true,
      minMatchCharLength: 2,
      keys: ['questionText', 'domain', 'questionType', 'answerChoicesText', 'difficulty'],
    })

    expect(fuse.search('auster').map((r) => r.item.id)).toContain('q1')
    expect(fuse.search('Information Ideas').map((r) => r.item.id)).toContain('q1')
    expect(fuse.search('plain severe').map((r) => r.item.id)).toContain('q1')
    expect(fuse.search('linar equation').map((r) => r.item.id)).toContain('q2')
  })

  it('normalizeQuestionForSearch includes questionBankItemId for SAT / catalog ids', () => {
    const n = normalizeQuestionForSearch({
      id: 'q1',
      question_bank_item_id: '87aa7bab',
      questiontext: 'Sample',
    })
    expect(n.questionBankItemId).toBe('87aa7bab')
  })
})


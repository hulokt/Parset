import { describe, it, expect } from 'vitest'
import {
  buildCompletedQuizIdSet,
  filterAnswersFromCompletedQuizzes,
  quizIsCompletedRecord,
} from '../analyticsQuizIndex.js'

describe('analyticsQuizIndex', () => {
  it('quizIsCompletedRecord matches score+endTime or status', () => {
    expect(quizIsCompletedRecord({ score: 1, endTime: 't' })).toBe(true)
    expect(quizIsCompletedRecord({ status: 'completed' })).toBe(true)
    expect(quizIsCompletedRecord({ status: 'planned' })).toBe(false)
  })

  it('buildCompletedQuizIdSet and filterAnswersFromCompletedQuizzes', () => {
    const completed = [
      { id: 1, score: 80, endTime: '2020-01-01' },
      { id: 2, status: 'planned' },
    ]
    const set = buildCompletedQuizIdSet(completed)
    expect(set.has('1')).toBe(true)
    expect(set.has('2')).toBe(false)
    const filtered = filterAnswersFromCompletedQuizzes(
      [{ quizId: 1 }, { quizId: 2 }, { quizId: 1 }],
      set
    )
    expect(filtered.length).toBe(2)
  })
})

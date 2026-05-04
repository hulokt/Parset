import { describe, it, expect } from 'vitest'
import {
  USE_RELATIONAL_ANALYTICS,
  USE_RELATIONAL_CALENDAR,
  USE_RELATIONAL_QUIZZES,
} from '../../../lib/dataAccess/featureFlags'

describe('featureFlags defaults', () => {
  it('keeps the app on relational reads', () => {
    expect(USE_RELATIONAL_QUIZZES).toBe(true)
    expect(USE_RELATIONAL_CALENDAR).toBe(true)
    expect(USE_RELATIONAL_ANALYTICS).toBe(true)
  })
})

import { describe, it, expect } from 'vitest'
import { fetchRelationalStats } from '../../../lib/dataAccess/statsRepository'

describe('statsRepository relational analytics', () => {
  it('exports the relational stats fetcher', () => {
    expect(typeof fetchRelationalStats).toBe('function')
  })
})

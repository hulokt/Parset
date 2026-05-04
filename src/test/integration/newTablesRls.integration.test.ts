import { describe, it, expect } from 'vitest'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const anon = process.env.VITE_SUPABASE_ANON_KEY
const run = process.env.RUN_RLS_INTEGRATION === '1'

/**
 * Requires: normalized schema applied + two test users + bearer tokens in env
 * (not checked in here). Scaffold only — extend with real JWT exchange later.
 */
describe.skipIf(!url || !anon || !run)('New tables RLS (integration scaffold)', () => {
  it('placeholder — implement with user A token vs user B rows', () => {
    const c = createClient(url!, anon!)
    expect(c).toBeTruthy()
  })
})

import { describe, it, expect } from 'vitest'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const anon = process.env.VITE_SUPABASE_ANON_KEY
const runLive = process.env.RUN_SECURITY_INTEGRATION === '1'

describe.skipIf(!url || !anon || !runLive)('SECURITY DEFINER RPC exposure (live project)', () => {
  it('anon cannot execute add_admin_by_email', async () => {
    const c = createClient(url!, anon!, { auth: { persistSession: false } })
    const { error } = await c.rpc('add_admin_by_email', {
      admin_email: 'integration-test-nonexistent@invalid.local',
    })
    expect(error).toBeTruthy()
  })
})

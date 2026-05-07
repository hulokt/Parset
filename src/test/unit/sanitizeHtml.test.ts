import { describe, it, expect } from 'vitest'
import { sanitizeHtml } from '../../lib/sanitizeHtml'

describe('sanitizeHtml', () => {
  it('strips script tags and event handlers', () => {
    const out = sanitizeHtml('<script>alert(1)</script><img src=x onerror=alert(1)>ok')
    expect(out.toLowerCase()).not.toContain('<script')
    expect(out.toLowerCase()).not.toContain('onerror')
    expect(out).toContain('ok')
  })

  it('blocks javascript: URLs', () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">click</a>')
    expect(out.toLowerCase()).not.toContain('javascript:')
  })

  it('removes svg payloads', () => {
    const out = sanitizeHtml('<svg onload=alert(1)></svg><b>bold</b>')
    expect(out.toLowerCase()).not.toContain('<svg')
    expect(out.toLowerCase()).not.toContain('onload')
    expect(out.toLowerCase()).toContain('<b>bold</b>')
  })
})


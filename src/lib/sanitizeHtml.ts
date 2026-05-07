import DOMPurify from 'dompurify'

const ALLOWED_TAGS = [
  'a',
  'b',
  'blockquote',
  'br',
  'code',
  'div',
  'em',
  'i',
  'li',
  'ol',
  'p',
  'pre',
  'span',
  'strong',
  'u',
  'ul',
]

const ALLOWED_ATTR = ['href', 'target', 'rel']

/**
 * Sanitize user-provided rich text before rendering with `dangerouslySetInnerHTML`.
 * Intentionally strips styling and all event handlers.
 */
export function sanitizeHtml(input: unknown): string {
  if (typeof input !== 'string') return ''
  const clean = DOMPurify.sanitize(input, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    // Defensive: remove SVG/MathML entirely.
    USE_PROFILES: { html: true },
  })
  // Add safe link attributes and block non-http(s) protocols.
  const temp = document.createElement('div')
  temp.innerHTML = clean
  for (const a of Array.from(temp.querySelectorAll('a'))) {
    const href = (a.getAttribute('href') || '').trim()
    const isHttp = /^https?:\/\//i.test(href)
    if (!isHttp) {
      a.removeAttribute('href')
    } else {
      a.setAttribute('target', '_blank')
      a.setAttribute('rel', 'noopener noreferrer')
    }
  }
  return temp.innerHTML
}


// Official SAT question HTML — keeps MathML, inline SVG, and tables that generic sanitizeHtml strips.
import DOMPurify from 'dompurify'

const BASE_TAGS = [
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
  'sub',
  'sup',
  'u',
  'ul',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'caption',
]

const MATHML_TAGS = [
  'math',
  'mrow',
  'mi',
  'mn',
  'mo',
  'mtext',
  'mspace',
  'ms',
  'mfrac',
  'msqrt',
  'mroot',
  'mstyle',
  'merror',
  'mpadded',
  'mphantom',
  'mfenced',
  'menclose',
  'msub',
  'msup',
  'msubsup',
  'munder',
  'mover',
  'munderover',
  'mmultiscripts',
  'mtable',
  'mtr',
  'mtd',
  'mlabeledtr',
  'maction',
  'semantics',
  'annotation',
  'annotation-xml',
]

const SVG_TAGS = [
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'rect',
  'text',
  'tspan',
  'defs',
  'clipPath',
  'use',
  'marker',
  'linearGradient',
  'radialGradient',
  'stop',
  'title',
  'desc',
]

const BASE_ATTR = [
  'href',
  'target',
  'rel',
  'class',
  'style',
  'id',
  'aria-hidden',
  'aria-label',
  'role',
  'scope',
  'colspan',
  'rowspan',
  'align',
  'valign',
  'border',
  'cellpadding',
  'cellspacing',
]
const MATH_ATTR = ['alttext', 'display', 'xmlns', 'mathvariant', 'mathsize', 'mathcolor']
const SVG_ATTR = [
  'viewBox',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'd',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'points',
  'transform',
  'text-anchor',
  'font-size',
  'font-family',
  'preserveAspectRatio',
  'opacity',
  'offset',
  'stop-color',
  'xlink:href',
]

// Screen-reader-only blocks and chart long descriptions are for a11y, not on-screen display.
function removeHiddenAccessibilityContent(root: HTMLElement): void {
  const selectors = [
    '.sr-only',
    '[class*="sr-only"]',
    'div[role="region"][aria-label*="Long description"]',
    'div[aria-label*="Long description for"]',
  ]
  for (const selector of selectors) {
    for (const el of Array.from(root.querySelectorAll(selector))) {
      el.remove()
    }
  }
}

// College Board often wraps tables in <figure class="table">; unwrap so our table CSS applies.
function unwrapTableFigures(root: HTMLElement): void {
  let changed = true
  while (changed) {
    changed = false
    for (const fig of Array.from(root.querySelectorAll('figure.table, figure[class*="table"]'))) {
      const table = fig.querySelector(':scope > table, :scope > figure table, table')
      if (!table) continue
      const clone = table.cloneNode(true) as HTMLTableElement
      fig.replaceWith(clone)
      changed = true
      break
    }
  }
}

export function sanitizeQuestionHtml(input: unknown): string {
  if (typeof input !== 'string' || !input) return ''
  const clean = DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [...BASE_TAGS, ...MATHML_TAGS, ...SVG_TAGS],
    ALLOWED_ATTR: [...BASE_ATTR, ...MATH_ATTR, ...SVG_ATTR],
    ADD_URI_SAFE_ATTR: ['xlink:href'],
  })
  const temp = document.createElement('div')
  temp.innerHTML = clean
  removeHiddenAccessibilityContent(temp)
  unwrapTableFigures(temp)
  // Legacy table attrs from exports fight our styles; strip after sanitize.
  for (const table of Array.from(temp.querySelectorAll('table'))) {
    table.removeAttribute('border')
    table.removeAttribute('cellpadding')
    table.removeAttribute('cellspacing')
  }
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

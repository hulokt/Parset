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

const BASE_ATTR = ['href', 'target', 'rel', 'class', 'style', 'id', 'aria-hidden', 'role']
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

/**
 * Sanitize official SAT question HTML while preserving MathML and inline SVG graphs.
 */
export function sanitizeQuestionHtml(input: unknown): string {
  if (typeof input !== 'string' || !input) return ''
  const clean = DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [...BASE_TAGS, ...MATHML_TAGS, ...SVG_TAGS],
    ALLOWED_ATTR: [...BASE_ATTR, ...MATH_ATTR, ...SVG_ATTR],
    ADD_URI_SAFE_ATTR: ['xlink:href'],
  })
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

import { JSDOM } from 'jsdom'

const document = new JSDOM('').window.document
const hiddenContent = '[aria-hidden="true"]:not(math), .sr-only, script, style, template, noscript'
const visualContent = 'figure, svg, img, table, canvas, video'
const mathTags = new Set('math mrow mi mn mo mtext mspace mfrac msqrt mroot mstyle mfenced msub msup msubsup munder mover munderover mtable mtr mtd menclose mpadded mphantom merror'.split(' '))
const mathAttributes = ['alttext', 'mathvariant', 'open', 'close', 'separators', 'stretchy', 'notation', 'linethickness', 'width', 'height', 'depth']

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character])
}

function serializeMath(node) {
  if (node.nodeType === 3) {
    return escapeHtml(node.parentNode.localName === 'mtext' ? node.textContent : node.textContent.trim())
  }
  const tag = node.localName
  if (tag === 'semantics') return node.firstElementChild ? serializeMath(node.firstElementChild) : ''
  if (!mathTags.has(tag)) return ''
  const attributes = mathAttributes.filter(name => node.hasAttribute(name))
    .map(name => ' ' + name + '="' + escapeHtml(node.getAttribute(name)) + '"').join('')
  return '<' + tag + attributes + '>' + Array.from(node.childNodes, serializeMath).join('') + '</' + tag + '>'
}

export function createStudyPreview(question) {
  const content = document.createElement('template')
  content.innerHTML = [question.passageText, question.questionText].filter(Boolean).join('<br>')
  const visual = Boolean(question.passageImagePath || question.passageImage || content.content.querySelector(visualContent))
  // The visible blank is marked aria-hidden, with the word "blank" beside it for screen readers. Keep the line.
  content.content.querySelectorAll('[aria-hidden="true"]').forEach(node => { if (/^\s*_{3,}\s*$/.test(node.textContent)) node.replaceWith(' ______ ') })
  content.content.querySelectorAll(hiddenContent).forEach(node => node.remove())
  content.content.querySelectorAll(visualContent).forEach(node => node.remove())
  const parts = []
  let remaining = 285
  let truncated = false

  function visit(node) {
    if (remaining <= 0) { truncated = true; return }
    if (node.nodeType === 3) {
      const value = node.textContent.replace(/\s+/g, ' ').replace(/(_{3,})\s+blank\b/g, '$1')
      const limit = value.length > remaining ? value.lastIndexOf(' ', remaining) : value.length
      const take = limit > 0 ? limit : Math.min(value.length, remaining)
      parts.push(escapeHtml(value.slice(0, take)))
      remaining -= take
      if (take < value.length) { truncated = true; remaining = 0 }
      return
    }
    if (node.localName === 'math') {
      parts.push(serializeMath(node))
      remaining -= Math.max(1, node.textContent.trim().length)
      return
    }
    const boundary = ['p', 'br', 'div', 'li', 'blockquote'].includes(node.localName)
    if (boundary) parts.push(' ')
    node.childNodes.forEach(visit)
    if (boundary) parts.push(' ')
  }

  visit(content.content)
  const html = parts.join('').replace(/ {2,}/g, ' ').replace(/ ([,.;:?!])/g, '$1').trim()
  return { html: html && truncated ? html + '…' : html, visual }
}

export function writeStudyPreviews(questions) {
  const entries = Array.from(questions, question => {
    const { html, visual } = createStudyPreview(question)
    return '  ' + JSON.stringify(question.id) + ':' + JSON.stringify(visual ? [html, true] : [html])
  })
  return '{\n' + entries.join(',\n') + '\n}\n'
}

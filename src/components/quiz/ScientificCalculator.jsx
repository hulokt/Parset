// In-quiz scientific calculator; evaluates a restricted math expression string.
import { useCallback, useState } from 'react'

// Only allow digits and basic operators — no arbitrary JS execution.
function tryEvaluate(expr) {
  const s = String(expr ?? '').trim()
  if (!s) return null
  let normalized = s
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'Math.PI')
    .replace(/\^/g, '**')
  if (!/^[0-9+\-*/().\s*Math.PIsqrt]+$/.test(normalized.replace(/Math\.PI/g, '').replace(/sqrt/g, ''))) {
    return null
  }
  normalized = normalized.replace(/sqrt\(([^)]+)\)/g, 'Math.sqrt($1)')
  try {
    // eslint-disable-next-line no-new-func
    const val = Function(`"use strict"; return (${normalized})`)()
    if (typeof val === 'number' && Number.isFinite(val)) {
      const rounded = Math.abs(val) >= 1e10 || (Math.abs(val) < 1e-6 && val !== 0)
        ? val.toExponential(6)
        : String(Math.round(val * 1e10) / 1e10)
      return rounded
    }
  } catch {
    return null
  }
  return null
}

const ROWS = [
  ['RAD', 'π', '(', ')', 'C'],
  ['sin', 'cos', 'tan', '√', '⌫'],
  ['x²', 'x³', '1/x', '±', '/'],
  ['7', '8', '9', '*', 'MS'],
  ['4', '5', '6', '-', 'MR'],
  ['1', '2', '3', '+', 'MC'],
  ['0', '.', 'EE', '=', 'Enter'],
]

export default function ScientificCalculator() {
  const [display, setDisplay] = useState('0')
  const [memory, setMemory] = useState(null)

  const append = useCallback((token) => {
    setDisplay((prev) => {
      if (prev === '0' && !/^[\.)]$/.test(token)) return token
      return prev + token
    })
  }, [])

  const clear = useCallback(() => setDisplay('0'), [])
  const backspace = useCallback(() => {
    setDisplay((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)))
  }, [])

  const onKey = useCallback(
    (key) => {
      if (key === 'C') return clear()
      if (key === '⌫') return backspace()
      if (key === '=' || key === 'Enter') {
        const result = tryEvaluate(display)
        if (result != null) setDisplay(result)
        return
      }
      if (key === '±') {
        setDisplay((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`))
        return
      }
      if (key === '√') return append('sqrt(')
      if (key === 'x²') return append('^2')
      if (key === 'x³') return append('^3')
      if (key === '1/x') return append('^(-1)')
      if (key === 'π') return append('π')
      if (key === 'sin') return append('sin(')
      if (key === 'cos') return append('cos(')
      if (key === 'tan') return append('tan(')
      if (key === 'MS') return setMemory(Number(display) || 0)
      if (key === 'MR' && memory != null) return setDisplay(String(memory))
      if (key === 'MC') return setMemory(null)
      if (key === 'EE') return append('e')
      if (key === 'RAD') return
      append(key)
    },
    [append, backspace, clear, display, memory],
  )

  return (
    <div className="scientific-calculator flex flex-col h-full min-h-0 select-none">
      <div
        className="rounded px-3 py-2 text-right font-mono text-lg min-h-[48px] break-all flex-shrink-0 mb-2"
        style={{ background: 'var(--ps-surface)', color: 'var(--ps-ink)', border: '1px solid var(--ps-line-strong)' }}
        aria-live="polite"
      >
        {display}
      </div>
      <div className="grid grid-cols-5 gap-1 flex-1 min-h-0 content-start">
        {ROWS.flat().map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onKey(key)}
            className="min-h-[36px] rounded text-xs font-medium border"
            style={
              key === 'Enter' || key === '='
                ? { background: 'var(--ps-brand-fill)', color: '#fff', borderColor: 'var(--ps-brand-fill)', gridColumn: key === 'Enter' ? 'span 1' : undefined }
                : ['C', '⌫', '±', 'MS', 'MR', 'MC', 'RAD'].includes(key)
                  ? { background: 'var(--ps-well)', color: 'var(--ps-ink)', borderColor: 'var(--ps-line-strong)' }
                  : { background: 'var(--ps-surface)', color: 'var(--ps-ink)', borderColor: 'var(--ps-line-strong)' }
            }
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  )
}

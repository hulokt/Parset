import { useCallback, useState } from 'react'
import { filterSprInput, getSprMaxLength, sprInputHadInvalidChars } from '../../lib/sprAnswerGrading'

function feedbackStyleFor(feedback) {
  if (feedback === 'correct') {
    return { borderColor: '#3F5A2A', background: 'var(--section-subtle, rgba(63,90,42,0.08))', color: 'var(--ink)' }
  }
  if (feedback === 'incorrect') {
    return { borderColor: '#8C2E1E', background: 'var(--paper)', color: 'var(--ink)' }
  }
  return { borderColor: 'var(--line)', background: 'var(--paper)', color: 'var(--ink)' }
}

/**
 * SAT-style SPR input — numeric/fraction entry only (no letters or symbols).
 */
export default function SprMathInput({
  value = '',
  onChange,
  disabled = false,
  placeholder = 'Enter your answer',
  id,
  feedback = null,
}) {
  const [invalidHint, setInvalidHint] = useState(false)
  const feedbackStyle = feedbackStyleFor(feedback)
  const displayValue = String(value ?? '')
  const maxLen = getSprMaxLength(displayValue)

  const handleChange = useCallback(
    (e) => {
      const raw = e.target.value
      const filtered = filterSprInput(raw)
      setInvalidHint(sprInputHadInvalidChars(raw, filtered))
      onChange?.(filtered)
    },
    [onChange],
  )

  return (
    <div className="spr-math-input space-y-3">
      <div>
        <label
          htmlFor={id}
          className="block text-xs app-eyebrow m-0 mb-2"
          style={{ color: 'var(--muted)', letterSpacing: '0.08em' }}
        >
          Enter your answer
        </label>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          maxLength={maxLen}
          className="spr-plain-input w-full max-w-md min-h-[44px] px-3 py-2 rounded border text-base font-mono tracking-wide"
          style={{
            ...feedbackStyle,
            borderWidth: 1,
            borderStyle: 'solid',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          }}
          value={displayValue}
          onChange={handleChange}
          disabled={disabled}
          placeholder={placeholder}
          aria-label="Student-produced response answer"
          aria-describedby={id ? `${id}-overview` : undefined}
        />
        {invalidHint ? (
          <p className="text-xs m-0 mt-1.5" style={{ color: 'var(--muted)' }} role="status">
            Only numbers, a decimal point, a slash, or a leading negative sign are allowed.
          </p>
        ) : null}
      </div>

      <div
        id={id ? `${id}-overview` : undefined}
        className="spr-answer-overview rounded border px-3 py-2.5 max-w-md"
        style={{
          borderColor: 'var(--line)',
          background: 'var(--surface-header, #f7f7f5)',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        }}
      >
        <p
          className="text-[10px] app-eyebrow m-0 mb-1"
          style={{ color: 'var(--muted)', letterSpacing: '0.1em' }}
        >
          Your answer
        </p>
        <p
          className="text-base m-0 min-h-[1.25rem] tracking-wide"
          style={{ color: displayValue ? 'var(--ink)' : 'var(--muted)' }}
          aria-live="polite"
        >
          {displayValue || 'No answer entered'}
        </p>
      </div>
    </div>
  )
}

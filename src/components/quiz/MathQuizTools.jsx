// Bluebook-style draggable calculator, graphing tool, and reference sheet modals.
import { useCallback, useEffect, useRef, useState } from 'react'
import DesmosGraphingCalculator from './DesmosGraphingCalculator'
import SatReferenceSheet from './SatReferenceSheet'
import ScientificCalculator from './ScientificCalculator'

const MIN_W = 300
const MIN_H = 360
const DEFAULT_CALC = { w: 380, h: 520 }
const DEFAULT_REF = { w: 520, h: 640 }
const EXPANDED_CALC = { w: 560, h: 680 }
const EXPANDED_REF = { w: 720, h: 780 }

function BluebookToolModal({
  open,
  title,
  onClose,
  children,
  storageKey,
  defaultPosition = { x: 80, y: 72 },
  defaultSize = DEFAULT_CALC,
  expandedSize = EXPANDED_CALC,
  tabs = null,
  activeTab = null,
  onTabChange = null,
}) {
  const [pos, setPos] = useState(defaultPosition)
  const [size, setSize] = useState(defaultSize)
  const [expanded, setExpanded] = useState(false)
  const dragRef = useRef(null)
  const resizeRef = useRef(null)

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return
    try {
      const raw = sessionStorage.getItem(storageKey)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (parsed?.pos) setPos(parsed.pos)
      if (parsed?.size) setSize(parsed.size)
      if (parsed?.expanded != null) setExpanded(Boolean(parsed.expanded))
    } catch {
      /* ignore */
    }
  }, [storageKey, open])

  useEffect(() => {
    if (!storageKey || !open) return
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ pos, size, expanded }))
    } catch {
      /* ignore */
    }
  }, [storageKey, open, pos, size, expanded])

  const onHeaderMouseDown = useCallback((e) => {
    if (e.button !== 0 || e.target.closest('button')) return
    e.preventDefault()
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y }
  }, [pos.x, pos.y])

  const onResizeMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    resizeRef.current = { startX: e.clientX, startY: e.clientY, origW: size.w, origH: size.h }
  }, [size.w, size.h])

  useEffect(() => {
    const onMove = (e) => {
      if (dragRef.current) {
        const d = dragRef.current
        setPos({
          x: Math.max(8, d.origX + (e.clientX - d.startX)),
          y: Math.max(8, d.origY + (e.clientY - d.startY)),
        })
      }
      if (resizeRef.current) {
        const r = resizeRef.current
        setSize({
          w: Math.max(MIN_W, r.origW + (e.clientX - r.startX)),
          h: Math.max(MIN_H, r.origH + (e.clientY - r.startY)),
        })
      }
    }
    const onUp = () => {
      dragRef.current = null
      resizeRef.current = null
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  const toggleExpand = useCallback(() => {
    setExpanded((prev) => {
      const next = !prev
      setSize(next ? expandedSize : defaultSize)
      return next
    })
  }, [defaultSize, expandedSize])

  if (!open) return null

  return (
    <div
      className="bluebook-tool-modal fixed z-[1200] flex flex-col shadow-2xl overflow-hidden rounded-md"
      style={{
        left: pos.x,
        top: pos.y,
        width: size.w,
        height: size.h,
        background: '#fff',
        border: '1px solid #333',
      }}
      role="dialog"
      aria-modal="false"
      aria-label={title}
    >
      <div
        className="flex items-center flex-shrink-0 cursor-move select-none"
        style={{ background: '#1a1a1a', color: '#fff', minHeight: 44 }}
        onMouseDown={onHeaderMouseDown}
      >
        {tabs ? (
          <div className="flex items-stretch flex-shrink-0">
            {tabs.map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange?.(tab.id)}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-r border-white/10"
                  style={{
                    background: active ? '#fff' : 'transparent',
                    color: active ? '#1a1a1a' : '#fff',
                    borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                  }}
                >
                  {tab.icon ? (
                    <span className="material-icons text-base" aria-hidden="true">{tab.icon}</span>
                  ) : null}
                  {tab.label}
                </button>
              )
            })}
          </div>
        ) : (
          <span className="px-3 py-2 text-sm font-medium">{title}</span>
        )}
        <div className="flex-1 flex justify-center items-center min-w-[32px]">
          <span className="material-icons text-white/50 text-lg" aria-hidden="true">drag_indicator</span>
        </div>
        <div className="flex items-center flex-shrink-0">
          <button
            type="button"
            onClick={toggleExpand}
            className="p-2 hover:bg-white/10"
            aria-label={expanded ? 'Restore size' : 'Expand'}
          >
            <span className="material-icons text-lg">{expanded ? 'close_fullscreen' : 'open_in_full'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-white/10"
            aria-label={`Close ${title}`}
          >
            <span className="material-icons text-lg">close</span>
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-hidden min-h-0 p-0 bg-white">{children}</div>
      <div
        className="absolute right-0 bottom-0 w-4 h-4 cursor-se-resize"
        style={{ background: 'linear-gradient(135deg, transparent 50%, #666 50%)' }}
        onMouseDown={onResizeMouseDown}
        aria-hidden="true"
      />
    </div>
  )
}

const CALC_TABS = [
  { id: 'graphing', label: 'Graphing', icon: 'show_chart' },
  { id: 'scientific', label: 'Scientific', icon: 'calculate' },
]

export function MathCalculatorModal({ open, onClose, quizSessionKey }) {
  const [tab, setTab] = useState('graphing')

  useEffect(() => {
    if (open) {
      try {
        const saved = sessionStorage.getItem(`satlog:calc-tab:${quizSessionKey || 'session'}`)
        if (saved === 'graphing' || saved === 'scientific') setTab(saved)
      } catch {
        /* ignore */
      }
    }
  }, [open, quizSessionKey])

  const onTabChange = useCallback((id) => {
    setTab(id)
    try {
      sessionStorage.setItem(`satlog:calc-tab:${quizSessionKey || 'session'}`, id)
    } catch {
      /* ignore */
    }
  }, [quizSessionKey])

  return (
    <BluebookToolModal
      open={open}
      title="Calculator"
      onClose={onClose}
      storageKey={quizSessionKey ? `satlog:calc-layout:${quizSessionKey}` : null}
      defaultPosition={{ x: 48, y: 88 }}
      defaultSize={DEFAULT_CALC}
      expandedSize={EXPANDED_CALC}
      tabs={CALC_TABS}
      activeTab={tab}
      onTabChange={onTabChange}
    >
      <div className="h-full min-h-0 p-2">
        {tab === 'graphing' ? <DesmosGraphingCalculator /> : <ScientificCalculator />}
      </div>
    </BluebookToolModal>
  )
}

export function MathReferenceModal({ open, onClose, quizSessionKey }) {
  return (
    <BluebookToolModal
      open={open}
      title="Reference Sheet"
      onClose={onClose}
      storageKey={quizSessionKey ? `satlog:ref-layout:${quizSessionKey}` : null}
      defaultPosition={{ x: 96, y: 72 }}
      defaultSize={DEFAULT_REF}
      expandedSize={EXPANDED_REF}
    >
      <div className="h-full overflow-auto p-1 bg-white">
        <SatReferenceSheet />
      </div>
    </BluebookToolModal>
  )
}

export function MathToolHeaderButtons({ onCalculator, onReference, calculatorOpen, referenceOpen }) {
  return (
    <>
      <button
        type="button"
        onClick={onCalculator}
        className="text-sm flex items-center transition-colors duration-300"
        style={{ color: calculatorOpen ? 'var(--accent)' : 'var(--ink-soft)' }}
        aria-pressed={calculatorOpen}
      >
        <span className="material-icons mr-1" style={{ fontSize: 18 }}>calculate</span>
        Calculator
      </button>
      <button
        type="button"
        onClick={onReference}
        className="text-sm flex items-center transition-colors duration-300"
        style={{ color: referenceOpen ? 'var(--accent)' : 'var(--ink-soft)' }}
        aria-pressed={referenceOpen}
      >
        <span className="material-icons mr-1" style={{ fontSize: 18 }}>menu_book</span>
        Reference
      </button>
    </>
  )
}

export function SatQuestionIdLabel({ question, className = '' }) {
  const id = question?.questionBankItemId ?? question?.question_bank_item_id
    ?? (String(question?.origin ?? '').toLowerCase() === 'catalog' ? question?.id : null)
  if (!id) return null
  return (
    <span
      className={`text-[11px] font-mono tracking-wide ${className}`.trim()}
      style={{ color: 'var(--muted)' }}
      title="SAT question ID"
    >
      SAT ID: {String(id)}
    </span>
  )
}

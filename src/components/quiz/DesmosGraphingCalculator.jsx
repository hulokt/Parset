// Lazy-loads the Desmos API once and embeds the graphing calculator.
import { useEffect, useRef, useState } from 'react'

const DESMOS_SCRIPT = 'https://www.desmos.com/api/v1.9/calculator.js'
let desmosLoadPromise = null

function loadDesmosApi(apiKey) {
  if (typeof window !== 'undefined' && window.Desmos) {
    return Promise.resolve(window.Desmos)
  }
  if (!desmosLoadPromise) {
    desmosLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const key = apiKey ? `?apiKey=${encodeURIComponent(apiKey)}` : ''
      script.src = `${DESMOS_SCRIPT}${key}`
      script.async = true
      script.onload = () => {
        if (window.Desmos) resolve(window.Desmos)
        else reject(new Error('Desmos API failed to load'))
      }
      script.onerror = () => reject(new Error('Desmos API script failed'))
      document.head.appendChild(script)
    })
  }
  return desmosLoadPromise
}

/**
 * Official Desmos GraphingCalculator API embed (not an iframe).
 * Requires VITE_DESMOS_API_KEY for production use.
 */
export default function DesmosGraphingCalculator() {
  const hostRef = useRef(null)
  const calcRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const apiKey = import.meta.env.VITE_DESMOS_API_KEY || ''

  useEffect(() => {
    let cancelled = false
    const host = hostRef.current
    if (!host) return undefined

    if (!apiKey) {
      setStatus('no-key')
      return undefined
    }

    loadDesmosApi(apiKey)
      .then((Desmos) => {
        if (cancelled || !hostRef.current) return
        calcRef.current?.destroy?.()
        calcRef.current = Desmos.GraphingCalculator(hostRef.current, {
          expressions: true,
          settingsMenu: true,
          zoomButtons: true,
          border: false,
          keypad: true,
        })
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
      calcRef.current?.destroy?.()
      calcRef.current = null
    }
  }, [apiKey])

  if (status === 'no-key') {
    return (
      <div
        className="flex flex-col items-center justify-center h-full min-h-[200px] px-4 text-center text-sm"
        style={{ color: 'var(--muted)', background: '#f5f5f5' }}
      >
        <span className="material-icons mb-2 text-3xl" style={{ color: 'var(--muted)' }}>
          show_chart
        </span>
        <p className="m-0 font-medium" style={{ color: 'var(--ink)' }}>
          Graphing calculator
        </p>
        <p className="m-0 mt-2 max-w-xs">
          Graphing requires an approved Desmos API key. Set <code>VITE_DESMOS_API_KEY</code> in your
          environment. Use the Scientific tab in the meantime.
        </p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex items-center justify-center h-full min-h-[200px] text-sm" style={{ color: 'var(--muted)' }}>
        Could not load Desmos calculator.
      </div>
    )
  }

  return (
    <div
      ref={hostRef}
      className="desmos-graph-host w-full h-full min-h-[240px]"
      style={{ background: '#fff' }}
    />
  )
}

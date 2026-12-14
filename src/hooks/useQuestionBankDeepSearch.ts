// Server-side question search (RPC) with debounce and stale-response guards.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { searchQuestionPreviews } from '../lib/questionSearchRpc'

export type BankDeepFilterSnapshot = {
  sourceUi: string
  section: string
  domain: string
  questionType: string
  difficulty: string
}

export function buildDeepSearchRpcKey(
  term: string,
  f: BankDeepFilterSnapshot,
  limit: number,
  offset: number,
) {
  return JSON.stringify({
    q: term.trim().toLowerCase(),
    src: f.sourceUi,
    sec: f.section,
    dom: f.domain,
    qt: f.questionType,
    diff: f.difficulty,
    lim: limit,
    off: offset,
  })
}

/**
 * After debounce (or Enter), calls search RPC when term length ≥ minChars.
 * Out-of-order responses are dropped via a monotonic sequence counter.
 */
export function useQuestionBankDeepSearch(args: {
  searchQuery: string
  filters: BankDeepFilterSnapshot
  debounceMs?: number
  minChars?: number
  limit?: number
  offset?: number
}) {
  const debounceMs = args.debounceMs ?? 600
  const minChars = args.minChars ?? 3
  const limit = args.limit ?? 400
  const offset = args.offset ?? 0

  const [debouncedTerm, setDebouncedTerm] = useState('')
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [enterNonce, setEnterNonce] = useState(0)
  const enterOverrideRef = useRef<string | null>(null)

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    const trimmed = args.searchQuery.trim()
    // Clear immediately so URL sync / deep-search teardown cannot race a stale debounced value.
    if (!trimmed) {
      setDebouncedTerm('')
      return undefined
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null
      setDebouncedTerm(trimmed)
    }, debounceMs)
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = null
      }
    }
  }, [args.searchQuery, debounceMs])

  const filterKey = useMemo(() => JSON.stringify(args.filters), [args.filters])

  const [deepRows, setDeepRows] = useState<Record<string, unknown>[] | null>(null)
  const [deepLoading, setDeepLoading] = useState(false)
  const [deepKey, setDeepKey] = useState<string | null>(null)
  const seqRef = useRef(0)

  const fireEnter = useCallback(() => {
    const t = args.searchQuery.trim()
    if (t.length < minChars) return
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    enterOverrideRef.current = t
    setDebouncedTerm(t)
    setEnterNonce((n) => n + 1)
  }, [args.searchQuery, minChars])

  useEffect(() => {
    const override = enterOverrideRef.current
    enterOverrideRef.current = null
    const term = (override ?? debouncedTerm).trim()

    if (term.length < minChars) {
      setDeepRows(null)
      setDeepKey(null)
      setDeepLoading(false)
      return
    }

    const key = buildDeepSearchRpcKey(term, args.filters, limit, offset)
    const seq = ++seqRef.current
    setDeepLoading(true)

    let cancelled = false
    searchQuestionPreviews({
      search: term,
      sourceUi: args.filters.sourceUi,
      section: args.filters.section,
      domain: args.filters.domain,
      questionType: args.filters.questionType,
      difficulty: args.filters.difficulty,
      limit,
      offset,
    })
      .then((rows) => {
        if (cancelled || seq !== seqRef.current) return
        setDeepRows(rows as Record<string, unknown>[])
        setDeepKey(key)
      })
      .catch(() => {
        if (cancelled || seq !== seqRef.current) return
        setDeepRows([])
        setDeepKey(key)
      })
      .finally(() => {
        if (cancelled || seq !== seqRef.current) return
        setDeepLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [debouncedTerm, enterNonce, filterKey, args.filters, limit, offset, minChars])

  const expectedKey = buildDeepSearchRpcKey(debouncedTerm.trim(), args.filters, limit, offset)
  const deepRowsInSync =
    Array.isArray(deepRows) && deepKey === expectedKey && debouncedTerm.trim().length >= minChars ? deepRows : null

  return {
    debouncedTerm,
    deepRows: deepRowsInSync,
    deepLoading,
    fireEnter,
  }
}

import {
  DIFFICULTY_LEVELS,
  MATH_DOMAINS,
  READING_WRITING_DOMAINS,
  SAT_SECTIONS,
  getQuestionTypeOptionsByDomain,
} from './constants/satDomains'

export type QuestionBankUrlState = {
  section: string
  domain: string
  questionType: string
  difficulty: string
  status: string
  source: string
  sort: string
  page: number
  q: string
}

/** Persists only the selected section (Reading & Writing vs Math). */
export const QUESTION_BANK_SECTION_KEY = 'satlog:question-bank-section'

/** @deprecated Full-filter key — migrated once then removed. */
const LEGACY_QUESTION_BANK_FILTERS_KEY = 'satlog:question-bank-filters'

const URL_FILTER_KEYS: Array<keyof QuestionBankUrlState> = [
  'section',
  'domain',
  'questionType',
  'difficulty',
  'status',
  'source',
  'sort',
  'page',
  'q',
]

export function hasQuestionBankUrlFilters(searchParams: URLSearchParams): boolean {
  return URL_FILTER_KEYS.some((key) => searchParams.has(String(key)))
}

function isValidSection(section: string | null | undefined): section is string {
  if (!section) return false
  return Object.values(SAT_SECTIONS).includes(section as (typeof SAT_SECTIONS)[keyof typeof SAT_SECTIONS])
}

/** One-time migration: legacy full-filter blob → section-only key. */
export function migrateLegacyQuestionBankFilters(): void {
  if (typeof window === 'undefined') return
  try {
    const legacyRaw = window.localStorage.getItem(LEGACY_QUESTION_BANK_FILTERS_KEY)
    if (!legacyRaw) return
    const legacy = JSON.parse(legacyRaw) as Partial<QuestionBankUrlState>
    const existing = window.localStorage.getItem(QUESTION_BANK_SECTION_KEY)
    if (!existing && legacy?.section && isValidSection(String(legacy.section))) {
      window.localStorage.setItem(QUESTION_BANK_SECTION_KEY, String(legacy.section))
    }
    window.localStorage.removeItem(LEGACY_QUESTION_BANK_FILTERS_KEY)
  } catch {
    try {
      window.localStorage.removeItem(LEGACY_QUESTION_BANK_FILTERS_KEY)
    } catch {
      /* ignore */
    }
  }
}

export function loadSavedQuestionBankSection(): string | null {
  if (typeof window === 'undefined') return null
  migrateLegacyQuestionBankFilters()
  try {
    const raw = window.localStorage.getItem(QUESTION_BANK_SECTION_KEY)
    if (!raw) return null
    const section = String(raw).trim()
    return isValidSection(section) ? section : null
  } catch {
    return null
  }
}

export function saveQuestionBankSection(section: string): void {
  if (typeof window === 'undefined') return
  try {
    if (!isValidSection(section)) return
    window.localStorage.setItem(QUESTION_BANK_SECTION_KEY, section)
  } catch {
    /* ignore quota / private mode */
  }
}

/** @deprecated Use loadSavedQuestionBankSection — kept for import compatibility during transition. */
export function loadSavedQuestionBankFilters(): QuestionBankUrlState | null {
  const section = loadSavedQuestionBankSection()
  if (!section) return null
  return { ...QUESTION_BANK_DEFAULTS, section }
}

/** @deprecated Use saveQuestionBankSection — no-op for full state. */
export function saveQuestionBankFilters(_state: QuestionBankUrlState): void {
  /* intentionally empty — only section is persisted */
}

/** @deprecated Use migrateLegacyQuestionBankFilters. */
export function clearSavedQuestionBankFilters(): void {
  migrateLegacyQuestionBankFilters()
}

export function questionBankStateToSearchParams(state: QuestionBankUrlState): URLSearchParams {
  const next = new URLSearchParams()
  for (const key of URL_FILTER_KEYS) {
    const value = state[key]
    const asString = typeof value === 'number' ? String(value) : String(value ?? '').trim()
    const defaults = QUESTION_BANK_DEFAULTS as Record<string, string | number>
    const shouldOmit =
      asString === '' ||
      asString === String(defaults[key] ?? '') ||
      (key === 'page' && safePositiveInt(asString, 1) === 1)
    if (!shouldOmit) next.set(String(key), asString)
  }
  return next
}

export const QUESTION_BANK_DEFAULTS: QuestionBankUrlState = {
  section: SAT_SECTIONS.READING_WRITING,
  domain: 'All',
  questionType: 'All',
  difficulty: 'All',
  status: 'All',
  source: 'All',
  sort: 'random',
  page: 1,
  q: '',
}

/**
 * Max length for search text in the question bank (input, URL `q`, and search pipeline).
 * Larger pastes are truncated so tokenization and scoring stay bounded.
 */
export const QUESTION_BANK_QUERY_MAX_CHARS = 8000

const SORT_VALUES = new Set(['random', 'unsolved-first', 'answered-at-latest'])
const STATUS_VALUES = new Set(['All', 'Attempted', 'Not Attempted', 'Correct', 'Incorrect', 'Mixed', 'Flagged'])
const SOURCE_VALUES = new Set(['All', 'Catalog', 'Wrong Log'])
const DIFFICULTY_VALUES = new Set(['All', ...Object.values(DIFFICULTY_LEVELS)])

function slugify(value: string) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function matchBySlug(allowed: string[], raw: string | null): string | null {
  if (!raw) return null
  const needle = slugify(raw)
  for (const opt of allowed) {
    if (slugify(opt) === needle) return opt
  }
  return null
}

function safePositiveInt(raw: string | null, fallback = 1) {
  const n = Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return n
}

function inferSectionFromDomainOrType(domain: string | null, questionType: string | null): string | null {
  const domainSlug = domain ? slugify(domain) : ''
  const qtSlug = questionType ? slugify(questionType) : ''
  const rwDomains = Object.values(READING_WRITING_DOMAINS).map(slugify)
  const mathDomains = Object.values(MATH_DOMAINS).map(slugify)
  if (domainSlug && rwDomains.includes(domainSlug)) return SAT_SECTIONS.READING_WRITING
  if (domainSlug && mathDomains.includes(domainSlug)) return SAT_SECTIONS.MATH

  // Try type inference
  if (qtSlug) {
    const rwTypes = getQuestionTypeOptionsByDomain(SAT_SECTIONS.READING_WRITING, 'All').map(slugify)
    const mathTypes = getQuestionTypeOptionsByDomain(SAT_SECTIONS.MATH, 'All').map(slugify)
    if (rwTypes.includes(qtSlug)) return SAT_SECTIONS.READING_WRITING
    if (mathTypes.includes(qtSlug)) return SAT_SECTIONS.MATH
  }

  return null
}

function clampQuestionBankQuery(raw: string): string {
  const t = String(raw ?? '').trim()
  if (t.length <= QUESTION_BANK_QUERY_MAX_CHARS) return t
  return t.slice(0, QUESTION_BANK_QUERY_MAX_CHARS)
}

export function parseQuestionBankParams(searchParams: URLSearchParams): QuestionBankUrlState {
  const rawQ = clampQuestionBankQuery(searchParams.get('q') ?? '')
  const rawSort = searchParams.get('sort')
  const rawPage = searchParams.get('page')
  const rawSection = searchParams.get('section')
  const rawDomain = searchParams.get('domain')
  const rawQuestionType = searchParams.get('questionType')
  const rawDifficulty = searchParams.get('difficulty')
  const rawStatus = searchParams.get('status')
  const rawSource = searchParams.get('source')

  const inferredSection =
    inferSectionFromDomainOrType(rawDomain, rawQuestionType) ?? null

  const section =
    matchBySlug(Object.values(SAT_SECTIONS), rawSection) ??
    (rawSection && slugify(rawSection) === 'all' ? SAT_SECTIONS.READING_WRITING : null) ??
    inferredSection ??
    QUESTION_BANK_DEFAULTS.section

  const domainsAllowed =
    section === SAT_SECTIONS.MATH
      ? ['All', ...Object.values(MATH_DOMAINS)]
      : ['All', ...Object.values(READING_WRITING_DOMAINS)]

  const domain = matchBySlug(domainsAllowed, rawDomain) ?? QUESTION_BANK_DEFAULTS.domain

  const questionTypesAllowed = ['All', ...getQuestionTypeOptionsByDomain(section, domain)]

  const questionType =
    matchBySlug(questionTypesAllowed, rawQuestionType) ?? QUESTION_BANK_DEFAULTS.questionType

  const difficulty =
    matchBySlug(Array.from(DIFFICULTY_VALUES), rawDifficulty) ?? QUESTION_BANK_DEFAULTS.difficulty

  const status =
    matchBySlug(Array.from(STATUS_VALUES), rawStatus) ?? QUESTION_BANK_DEFAULTS.status

  const source =
    matchBySlug(Array.from(SOURCE_VALUES), rawSource) ?? QUESTION_BANK_DEFAULTS.source

  const sort = rawSort && SORT_VALUES.has(rawSort) ? rawSort : QUESTION_BANK_DEFAULTS.sort

  const page = safePositiveInt(rawPage, 1)

  // If domain is All, questionType must be All.
  if (domain === 'All') {
    return {
      ...QUESTION_BANK_DEFAULTS,
      section,
      domain,
      questionType: 'All',
      difficulty,
      status,
      source,
      sort,
      page,
      q: rawQ,
    }
  }

  return {
    ...QUESTION_BANK_DEFAULTS,
    section,
    domain,
    questionType,
    difficulty,
    status,
    source,
    sort,
    page,
    q: rawQ,
  }
}

export function applyQuestionBankParam(
  prev: URLSearchParams,
  key: keyof QuestionBankUrlState,
  value: string | number,
  options?: { resetPage?: boolean },
) {
  const next = new URLSearchParams(prev)
  const resetPage = options?.resetPage ?? true

  let asString = typeof value === 'number' ? String(value) : String(value ?? '').trim()
  if (key === 'q' && asString.length > QUESTION_BANK_QUERY_MAX_CHARS) {
    asString = asString.slice(0, QUESTION_BANK_QUERY_MAX_CHARS)
  }
  const defaults = QUESTION_BANK_DEFAULTS as any

  const shouldDelete =
    asString === '' ||
    asString === String(defaults[key] ?? '') ||
    (key === 'page' && safePositiveInt(asString, 1) === 1)

  if (shouldDelete) next.delete(String(key))
  else next.set(String(key), asString)

  if (resetPage && key !== 'page') {
    next.delete('page')
  }

  // Keep URL clean if section resets.
  if (key === 'section') {
    next.delete('domain')
    next.delete('questionType')
  }
  if (key === 'domain') {
    next.delete('questionType')
  }

  return next
}

export function clearQuestionBankParams(prev: URLSearchParams) {
  const current = parseQuestionBankParams(prev)
  const next = new URLSearchParams(prev)
  for (const key of URL_FILTER_KEYS) {
    if (key === 'section') continue
    next.delete(String(key))
  }
  if (current.section === QUESTION_BANK_DEFAULTS.section) {
    next.delete('section')
  }
  migrateLegacyQuestionBankFilters()
  return next
}

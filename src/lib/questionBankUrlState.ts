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

export const QUESTION_BANK_DEFAULTS: QuestionBankUrlState = {
  section: 'All',
  domain: 'All',
  questionType: 'All',
  difficulty: 'All',
  status: 'All',
  source: 'All',
  sort: 'unsolved-first',
  page: 1,
  q: '',
}

/**
 * Max length for search text in the question bank (input, URL `q`, and search pipeline).
 * Larger pastes are truncated so tokenization and scoring stay bounded.
 */
export const QUESTION_BANK_QUERY_MAX_CHARS = 8000

const SORT_VALUES = new Set(['unsolved-first', 'newest-first', 'oldest-first', 'answered-at-latest'])
const STATUS_VALUES = new Set(['All', 'Not Attempted', 'Correct', 'Incorrect', 'Mixed', 'Flagged'])
const SOURCE_VALUES = new Set(['All', 'Catalog', 'Wrong Log'])
const DIFFICULTY_VALUES = new Set(['All', ...Object.values(DIFFICULTY_LEVELS)])
const SECTION_VALUES = new Set(['All', ...Object.values(SAT_SECTIONS)])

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
    matchBySlug(['All', ...Object.values(SAT_SECTIONS)], rawSection) ??
    inferredSection ??
    QUESTION_BANK_DEFAULTS.section

  const domainsAllowed =
    section === SAT_SECTIONS.MATH
      ? ['All', ...Object.values(MATH_DOMAINS)]
      : section === SAT_SECTIONS.READING_WRITING
        ? ['All', ...Object.values(READING_WRITING_DOMAINS)]
        : ['All', ...Object.values(MATH_DOMAINS), ...Object.values(READING_WRITING_DOMAINS)]

  const domain = matchBySlug(domainsAllowed, rawDomain) ?? QUESTION_BANK_DEFAULTS.domain

  const questionTypesAllowed =
    section === SAT_SECTIONS.MATH || section === SAT_SECTIONS.READING_WRITING
      ? ['All', ...getQuestionTypeOptionsByDomain(section, domain)]
      : ['All']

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

  // Dependency rules: if section is All, keep domain/questionType as All.
  if (section === 'All') {
    return {
      ...QUESTION_BANK_DEFAULTS,
      q: rawQ,
      sort,
      page,
      status,
      source,
      difficulty,
    }
  }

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
  const next = new URLSearchParams(prev)
  ;[
    'section',
    'domain',
    'questionType',
    'difficulty',
    'status',
    'source',
    'sort',
    'page',
    'q',
  ].forEach((k) => next.delete(k))
  return next
}


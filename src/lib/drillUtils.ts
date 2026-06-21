import {
  SAT_SECTIONS,
  READING_WRITING_DOMAINS,
  MATH_DOMAINS,
} from './constants/satDomains'

export { SAT_SECTIONS }

export const DRILL_RANDOM = 'Random'
export const DRILL_MIXED = 'Mixed'

export type DrillFormState = {
  section: string
  domains: string[]
  difficulty: string
  questionCount: number
  drillMinutes: number
}

export type QuestionPreview = {
  id: string
  origin?: string
  section?: string
  domain?: string
  questionType?: string
  difficulty?: string
  hidden?: boolean
}

export type AnswerSummaryRow = {
  correctCount: number
  incorrectCount: number
}

export type DrillDomainGroup = {
  section: string
  domains: string[]
}

export type DrillDomainOption = {
  name: string
  availableCount: number
  disabled: boolean
}

/** Official SAT domain structure — always shown regardless of DB coverage. */
export const OFFICIAL_DRILL_DOMAIN_GROUPS: DrillDomainGroup[] = [
  {
    section: SAT_SECTIONS.READING_WRITING,
    domains: Object.values(READING_WRITING_DOMAINS),
  },
  {
    section: SAT_SECTIONS.MATH,
    domains: Object.values(MATH_DOMAINS),
  },
]

function countQuestionsByDomain(
  questions: QuestionPreview[],
  section: string,
  domain: string,
): number {
  return (questions ?? []).filter(
    (q) => !q?.hidden && q?.id && q.section === section && q.domain === domain,
  ).length
}

/** Merge official domains with availability counts from Question Bank previews. */
export function buildDrillDomainGroups(questions: QuestionPreview[]): DrillDomainGroup[] {
  return OFFICIAL_DRILL_DOMAIN_GROUPS.map((group) => ({
    section: group.section,
    domains: [...group.domains],
  }))
}

export function buildDrillDomainOptions(
  questions: QuestionPreview[],
  sectionFilter: string,
): Array<DrillDomainGroup & { options: DrillDomainOption[] }> {
  const groups = buildDrillDomainGroups(questions)
  const visible =
    sectionFilter === DRILL_MIXED
      ? groups
      : groups.filter((g) => g.section === sectionFilter)

  return visible.map((group) => ({
    ...group,
    options: group.domains.map((name) => {
      const availableCount = countQuestionsByDomain(questions, group.section, name)
      return {
        name,
        availableCount,
        disabled: availableCount === 0,
      }
    }),
  }))
}

/** Domains with at least one question in the bank — checked by default. */
export function defaultDrillDomainsForSection(
  questions: QuestionPreview[],
  section: string,
): string[] {
  const groups = buildDrillDomainOptions(questions, section)
  return groups
    .flatMap((g) => g.options)
    .filter((o) => !o.disabled)
    .map((o) => o.name)
}

/** Questions with no completed-quiz attempts (per practice summary). */
export function filterUnattemptedQuestions(
  questions: QuestionPreview[],
  summary: Record<string, AnswerSummaryRow> | null | undefined,
): QuestionPreview[] {
  return (questions ?? []).filter((q) => {
    if (!q?.id || q.hidden) return false
    const key = String(q.id)
    const s = summary?.[key]
    if (!s) return true
    const correct = Number(s.correctCount) || 0
    const incorrect = Number(s.incorrectCount) || 0
    return correct === 0 && incorrect === 0
  })
}

export function applyDrillFilters(
  questions: QuestionPreview[],
  form: Pick<DrillFormState, 'section' | 'domains' | 'difficulty'>,
): QuestionPreview[] {
  let pool = [...questions]

  if (form.section && form.section !== DRILL_MIXED) {
    pool = pool.filter((q) => q.section === form.section)
  }

  const domains = Array.isArray(form.domains) ? form.domains.filter(Boolean) : []
  if (domains.length > 0) {
    const domainSet = new Set(domains)
    pool = pool.filter((q) => q.domain && domainSet.has(q.domain))
  }

  if (form.difficulty && form.difficulty !== DRILL_RANDOM) {
    pool = pool.filter((q) => q.difficulty === form.difficulty)
  }

  return pool
}

/** Fisher–Yates shuffle, returns up to `count` items. */
export function pickRandomQuestions<T>(pool: T[], count: number): T[] {
  if (!Array.isArray(pool) || pool.length === 0 || count <= 0) return []
  const copy = [...pool]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, Math.min(count, copy.length))
}

export function buildDrillQuizTitle(form: Pick<DrillFormState, 'section' | 'drillMinutes'>): string {
  const minutes = Number(form.drillMinutes) || 10
  if (form.section === DRILL_MIXED || form.section === DRILL_RANDOM) {
    return `${minutes} Minute Drill`
  }
  if (form.section) {
    return `${minutes} Minute ${form.section} Drill`
  }
  return `${minutes} Minute Drill`
}

export function drillSectionChoices(): Array<{ id: string; label: string; hint: string }> {
  return [
    { id: DRILL_MIXED, label: 'All', hint: 'Both sections' },
    { id: SAT_SECTIONS.READING_WRITING, label: 'Reading & Writing', hint: 'Official R&W questions' },
    { id: SAT_SECTIONS.MATH, label: 'Math', hint: 'Official Math questions' },
  ]
}

export function drillSectionDisplayLabel(section: string): string {
  if (section === DRILL_MIXED) return 'All'
  if (section === SAT_SECTIONS.MATH) return 'Math'
  if (section === SAT_SECTIONS.READING_WRITING) return 'Reading & Writing'
  return section || 'All'
}

export function formatDrillDomainsLabel(domains: string[], section: string): string {
  if (!domains?.length) return 'No focus areas'
  if (section === DRILL_MIXED && domains.length > 3) {
    return `${domains.length} focus areas`
  }
  if (domains.length <= 2) return domains.join(', ')
  return `${domains.length} focus areas`
}

export function drillCategoriesFromQuestions(questions: QuestionPreview[]) {
  if (!questions.length) {
    return { section: 'Mixed', domain: 'Mixed', questionType: 'Mixed' }
  }
  const sections = new Set(questions.map((q) => q.section).filter(Boolean))
  const domains = new Set(questions.map((q) => q.domain).filter(Boolean))
  const types = new Set(questions.map((q) => q.questionType).filter(Boolean))
  return {
    section: sections.size === 1 ? [...sections][0] : 'Mixed',
    domain: domains.size === 1 ? [...domains][0] : 'Mixed',
    questionType: types.size === 1 ? [...types][0] : 'Mixed',
  }
}

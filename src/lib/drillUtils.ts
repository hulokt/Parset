import { SAT_SECTIONS, getDomainOptions, getQuestionTypeOptions } from './constants/satDomains'

export const DRILL_RANDOM = 'Random'
export const DRILL_MIXED = 'Mixed'

export type DrillFormState = {
  section: string
  domain: string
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

/** Questions with no completed-quiz attempts (per question_bank_completed_answer_summary). */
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
  form: Pick<DrillFormState, 'section' | 'domain' | 'difficulty'>,
): QuestionPreview[] {
  let pool = [...questions]

  if (form.section && form.section !== DRILL_RANDOM && form.section !== DRILL_MIXED) {
    pool = pool.filter((q) => q.section === form.section)
  }

  if (form.domain && form.domain !== DRILL_RANDOM) {
    pool = pool.filter((q) => q.domain === form.domain)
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

export function drillDomainOptions(section: string): string[] {
  if (section === DRILL_RANDOM || section === DRILL_MIXED || !section) {
    return [DRILL_RANDOM]
  }
  return [DRILL_RANDOM, ...getDomainOptions(section)]
}

export function drillSectionChoices(): Array<{ id: string; label: string; hint: string }> {
  return [
    { id: DRILL_MIXED, label: 'All', hint: 'Both sections, shuffled' },
    { id: SAT_SECTIONS.READING_WRITING, label: 'Reading & Writing', hint: 'Passages, grammar, rhetoric' },
    { id: SAT_SECTIONS.MATH, label: 'Math', hint: 'Algebra, advanced math, data' },
  ]
}

/** User-facing section label in drill setup (internal value may still be DRILL_MIXED). */
export function drillSectionDisplayLabel(section: string): string {
  if (section === DRILL_MIXED) return 'All'
  if (section === SAT_SECTIONS.MATH) return 'Math'
  if (section === SAT_SECTIONS.READING_WRITING) return 'Reading & Writing'
  return section || 'All'
}

/** User-facing domain label in drill setup. */
export function drillDomainDisplayLabel(domain: string, section: string): string {
  if (domain === DRILL_RANDOM) {
    return section === DRILL_MIXED ? 'All domains' : 'Random focus'
  }
  return domain
}

export function drillSectionOptions(): string[] {
  return [DRILL_RANDOM, SAT_SECTIONS.READING_WRITING, SAT_SECTIONS.MATH]
}

export function drillDifficultyOptions(): string[] {
  return [DRILL_RANDOM, 'Easy', 'Medium', 'Hard']
}

export function drillQuestionTypeOptions(section: string): string[] {
  if (section === DRILL_RANDOM || !section) return []
  return getQuestionTypeOptions(section)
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

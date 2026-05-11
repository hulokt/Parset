import {
  useRelationalAllQuizzes,
  useRelationalCalendarEvents,
  useRelationalQuestionAnswers,
  useQuestionBankAnswerSummary,
} from './useRelationalData'

// Historical import path kept for components while the implementation is now relational-only.
export const useQuestionAnswers = (options?: { enabled?: boolean }) => useRelationalQuestionAnswers(options)
export const useAllQuizzes = (options?: {
  enabled?: boolean
  activeHydration?: 'full' | 'none'
}) => useRelationalAllQuizzes(options)
export { useQuestionBankAnswerSummary }
export const useCalendarEvents = (options?: { enabled?: boolean }) => useRelationalCalendarEvents(options)


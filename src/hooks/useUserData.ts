// Re-exports relational Supabase hooks under the legacy useUserData import path.
import {
  useRelationalAllQuizzes,
  useRelationalCalendarEvents,
  useRelationalQuestionAnswers,
  useQuestionBankAnswerSummary,
} from './useRelationalData'

// Historical import path kept for components while the implementation is now relational-only.
/** Analytics page only — catalog responses with quiz_id, no legacy orphan rows. */
export const useQuestionAnswers = (options?: { enabled?: boolean }) =>
  useRelationalQuestionAnswers(options)
export const useAnalyticsResponses = useQuestionAnswers
export const useAllQuizzes = (options?: {
  enabled?: boolean
  activeHydration?: 'full' | 'none'
  listScope?: 'active' | 'all'
}) => useRelationalAllQuizzes(options)
export { useQuestionBankAnswerSummary }
export const useCalendarEvents = (options?: { enabled?: boolean }) => useRelationalCalendarEvents(options)


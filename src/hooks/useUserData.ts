import {
  useRelationalAllQuizzes,
  useRelationalCalendarEvents,
  useRelationalQuestionAnswers,
} from './useRelationalData'

// Historical import path kept for components while the implementation is now relational-only.
export const useQuestionAnswers = (options?: { enabled?: boolean }) => useRelationalQuestionAnswers(options)
export const useAllQuizzes = (options?: { enabled?: boolean }) => useRelationalAllQuizzes(options)
export const useCalendarEvents = (options?: { enabled?: boolean }) => useRelationalCalendarEvents(options)


import {
  useRelationalAllQuizzes,
  useRelationalCalendarEvents,
  useRelationalQuestionAnswers,
} from './useRelationalData'

// Historical import path kept for components while the implementation is now relational-only.
export const useQuestionAnswers = () => useRelationalQuestionAnswers()
export const useAllQuizzes = () => useRelationalAllQuizzes()
export const useCalendarEvents = () => useRelationalCalendarEvents()


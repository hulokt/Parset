/** Shared analytics helpers — pure functions for O(1) quiz lookups. */

export function quizIsCompletedRecord(quiz) {
  if (!quiz) return false;
  return (
    (quiz.score !== undefined &&
      quiz.score !== null &&
      quiz.endTime !== undefined &&
      quiz.endTime !== null) ||
    quiz.status === 'completed'
  );
}

export function buildCompletedQuizIdSet(completedQuizzesArray) {
  const arr = Array.isArray(completedQuizzesArray) ? completedQuizzesArray : [];
  return new Set(arr.filter(quizIsCompletedRecord).map((q) => String(q.id)));
}

export function filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet) {
  if (!Array.isArray(answers)) return [];
  return answers.filter((a) => completedQuizIdSet.has(String(a.quizId)));
}

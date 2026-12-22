import { normalizeQuizNumber } from '../../lib/quizNumbering';
import { describeTopics } from '../analytics/studyPerformance';

export function getQuizTitle(quiz, fallback = 'Quiz') {
  const title = [quiz?.quizTitle, quiz?.title].find(value =>
    typeof value === 'string' && value.trim() && !/^Quiz\s*#\s*(unknown|0|null|undefined)$/i.test(value.trim()) &&
    !/^Unlinked quiz$/i.test(value.trim()));
  const number = normalizeQuizNumber(quiz?.quizNumber ?? quiz?.quiz_number);
  return title?.trim() || (number ? 'Quiz #' + number : fallback);
}

/** The student's own name for a quiz, otherwise its topic, with the number as secondary text. */
export function describeQuiz(quiz, topicRows = []) {
  const saved = getQuizTitle(quiz, '');
  const custom = saved && !/^quiz\s*#?\s*\d+$/i.test(saved);
  const number = normalizeQuizNumber(quiz?.quizNumber ?? quiz?.quiz_number);
  const topics = describeTopics(topicRows);
  return { title: custom ? saved : topics.title || saved || 'Quiz', detail: custom ? topics.title || '' : topics.detail, number: number ? `#${number}` : '' };
}

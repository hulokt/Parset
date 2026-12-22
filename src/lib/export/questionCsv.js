// Paste-friendly CSV used by the question importer: no header, and commas inside a field become "!".
const field = value => value == null ? '' : `"${String(value).replace(/,/g, '!').replace(/\s+/g, ' ').trim().replace(/"/g, '""')}"`;
const withImage = (text, image) => image ? `${(text || '').trim() ? `${text} ` : ''}[IMAGE_DATA]${image}[/IMAGE_DATA]` : text || '';

export const questionsToCsv = questions => questions.map(question => [
  question.section, question.domain, question.questionType,
  withImage(question.passageText, question.passageImagePath || question.passageImage), question.questionText || '',
  ...['A', 'B', 'C', 'D'].map(letter => question.answerChoices?.[letter] || ''), question.correctAnswer || 'A',
  withImage(question.explanation, question.explanationImagePath || question.explanationImage), question.difficulty || 'Medium',
].map(field).join(',')).join('\n');

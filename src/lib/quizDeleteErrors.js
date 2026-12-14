// Map DB rate-limit errors to a friendly delete message.
const QUIZ_DELETE_RATE_LIMIT_DB_FRAGMENT = 'Quiz deletion blocked';
const QUIZ_DELETE_RATE_LIMIT_UI_MSG =
  'Cannot delete more than one quiz within 3 seconds.';

export function getQuizDeleteErrorMessage(error) {
  const raw =
    (error && typeof error === 'object' && (error.message || error.details)) ||
    (typeof error === 'string' ? error : '') ||
    '';

  if (
    typeof raw === 'string' &&
    (raw.includes(QUIZ_DELETE_RATE_LIMIT_DB_FRAGMENT) ||
      raw.includes('wait 3 seconds before deleting'))
  ) {
    return QUIZ_DELETE_RATE_LIMIT_UI_MSG;
  }

  if (typeof raw === 'string' && raw.trim()) {
    return raw;
  }

  return 'Failed to delete quiz. Please try again.';
}

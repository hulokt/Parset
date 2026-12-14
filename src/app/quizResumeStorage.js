export function getSavedResumeQuizId() {
  try {
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const match = sessionStorage.key(index)?.match(/^satlog:quiz:(.+):resumeRoute$/);
      if (match) return match[1];
    }
  } catch {
    // Browsers may block session storage.
  }
  return null;
}

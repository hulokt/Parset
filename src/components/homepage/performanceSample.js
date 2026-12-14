export const score = ([correct, attempted]) => Math.round(correct / attempted * 100);

export const subjects = [
  {
    name: "Math", color: "#5273c8", hoverColor: "#3a59ad",
    answers: [[15, 24], [18, 25], [17, 24], [21, 27], [20, 26], [23, 28], [21, 25]],
  },
  {
    name: "Reading & Writing", color: "#a575a0", hoverColor: "#84537d",
    answers: [[19, 25], [17, 24], [20, 26], [20, 25], [22, 26], [21, 25], [24, 28]],
  },
].map((subject) => ({
  ...subject,
  total: subject.answers.reduce(([correct, attempted], [hit, count]) => [correct + hit, attempted + count], [0, 0]),
}));

export const sessions = subjects[0].answers.map(([mathCorrect, mathAttempted], index) => {
  const [readingCorrect, readingAttempted] = subjects[1].answers[index];
  const attempted = mathAttempted + readingAttempted;
  return { mathAttempted, readingAttempted, attempted, accuracy: (mathCorrect + readingCorrect) / attempted };
});

import { routes } from "../app/routes";

export const workflows = [
  ["question-bank", "Find practice questions", "Search the Question Bank or filter it by SAT section, domain, question type, and difficulty. Select the questions you want to work on.", "build-a-quiz"],
  ["custom-quizzes", "Build a custom quiz", "Use the selected questions to start a practice session or set it aside for later. Build a set from one section or choose questions across both.", "build-a-quiz"],
  ["timed-practice", "Complete timed practice", "Choose Practice or Test mode. Use a stopwatch, set your own countdown, or work without a timer.", "time-your-practice"],
  ["mistake-review", "Review missed questions", "Find missed questions, record what went wrong in the Mistake Log, or build another quiz from questions you want to retry.", "review-mistakes"],
  ["explanations", "Read answer explanations", "Open a completed quiz in Quiz History to compare your answer with the correct one and read the explanation when available.", "review-mistakes"],
  ["analytics", "Track performance", "Compare accuracy by section, domain, difficulty, or question type. Change the date range to see how recent practice compares with earlier work.", "track-progress"],
  ["calendar", "Schedule study sessions", "Set a date for a custom quiz. Open the Calendar to find scheduled quizzes and add notes about what to revisit.", "schedule-practice"],
];

export const tutorials = {
  "build-a-quiz": {
    topic: "Practice", action: ["Open Question Bank", routes.selector],
    sections: [
      ["Choose what to practice", ["Open Question Bank. Start with Math or Reading & Writing, then use Domain, Question Type, and Difficulty to narrow the list.", "Select the questions you want in the session. Review your selection before choosing Start Quiz."]],
      ["Set up the session", ["Choose Practice mode if you want to check answers as you go. Choose Test mode if you want to review answers after submitting.", "Pick a timer option and start. If you want to come back to the set on a different day, use Schedule Quiz instead."]],
    ],
  },
  "time-your-practice": {
    topic: "Practice", action: ["Open Question Bank", routes.selector],
    sections: [
      ["Select a mode and timer", ["Select questions in the Question Bank and choose Start Quiz. In quiz setup, choose Practice or Test.", "Use a stopwatch to track elapsed time, set a countdown for a target duration, or choose no timer to work at your own pace."]],
      ["Review the session", ["Mark questions you want to revisit. When you finish, open the saved session in Quiz History and compare your choices with the correct answers.", "Make a note of whether the difficulty came from the timing or the question itself. Use that note to plan the next session."]],
    ],
  },
  "review-mistakes": {
    topic: "Review", action: ["Open mistake review", routes.reviewMistakes],
    sections: [
      ["Find questions to revisit", ["Open a completed session in Quiz History. Review the questions you missed and read the explanations where available.", "Use the Mistake Log to record what went wrong. A short note about the step you missed can help when you see a similar question again."]],
      ["Retry a focused set", ["Open Mistake Review and select the questions you want to retry. Build a new quiz from the selection.", "After finishing the new set, compare it with the earlier session to check whether the same mistakes recur."]],
    ],
  },
  "track-progress": {
    topic: "Progress", action: ["Open Analytics", routes.analytics],
    sections: [
      ["Open a completed session", ["Quiz History shows completed quizzes and lets you reopen an individual result. Review the questions and explanations there."]],
      ["Compare across sessions", ["Open Analytics and choose a date range. Use the section, domain, and question type breakdowns to see where accuracy changes.", "Check how many questions you attempted before drawing a conclusion about a skill. A small set gives you a reason to practice again, and a larger set gives you more context."]],
    ],
  },
  "schedule-practice": {
    topic: "Planning", action: ["Open Calendar", routes.calendar],
    sections: [
      ["Put a quiz on the calendar", ["In Question Bank, select questions for your next session and choose Schedule Quiz. Choose the date and any time settings you want, then save.", "Open Calendar and select that date to find the quiz. You can start it from the calendar."]],
      ["Use your study notes", ["Select a day to add a note about what you worked on or want to practice next.", "After a session, review the result in Quiz History and use your next calendar entry to revisit the skills that need more practice."]],
    ],
  },
};

export const helpTopics = [
  ["Account", [
    ["How do I reset my password?", "Open the password reset page and enter the email you used for Parset. If the address is eligible, follow the link in the email."],
    ["Where is my confirmation email?", "Check your spam or junk folder and make sure you entered the right email. If the link has expired, return to sign in or contact support for help."],
    ["Can I use Google to sign in?", "Yes. Use the Google button on the sign-in screen and choose the account you used for Parset."],
  ]],
  ["Practice and review", [
    ["How do I build a quiz for one skill?", "Filter questions by section, domain, question type, or difficulty in Question Bank. Select your questions, then choose Start Quiz."],
    ["Can I practice against a clock?", "In quiz setup, choose a stopwatch or countdown. Leave the timer off for untimed practice."],
    ["How do I find questions I missed?", "Open a completed session in Quiz History, or use Mistake Review to find questions for a new practice set."],
  ]],
  ["Progress and planning", [
    ["Where do I see accuracy for a skill?", "Open Analytics, choose a date range, and use the domain and question-type breakdowns."],
    ["Where do scheduled quizzes appear?", "Open Calendar and select the date you picked when scheduling the quiz."],
  ]],
  ["Privacy", [
    ["Where can I ask about my account data?", "Use the contact details on the Privacy policy page. Account settings also offers options for your study data."],
  ]],
];

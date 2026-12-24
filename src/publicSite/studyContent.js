export const workflows = [
  ["question-bank", "Find practice questions", "Search the Question Bank or filter it by SAT section, domain, question type, and difficulty. Select the questions you want to work on.", "question-bank"],
  ["custom-quizzes", "Build a custom quiz", "Use the selected questions to start a practice session or set it aside for later. Build a set from one section or choose questions across both.", "custom-practice"],
  ["timed-practice", "Complete timed practice", "Choose Practice or Test mode. Use a stopwatch, set your own countdown, or work without a timer.", "custom-practice"],
  ["mistake-review", "Review missed questions", "Find missed questions, record what went wrong in the Mistake Log, or build another quiz from questions you want to retry.", "review-mistakes"],
  ["explanations", "Read answer explanations", "Open a completed quiz in Quiz History to compare your answer with the correct one and read the explanation when available.", "quiz-results"],
  ["analytics", "Track performance", "Compare accuracy by section, domain, difficulty, or question type. Change the date range to see how recent practice compares with earlier work.", "analytics"],
  ["calendar", "Schedule study sessions", "Set a date for a custom quiz. Open the Calendar to find scheduled quizzes and add notes about what to revisit.", "planning-sessions"],
];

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

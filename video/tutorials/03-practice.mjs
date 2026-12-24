import { result, rightAnswer } from '../scripts/lib/world.mjs';
const category = 'Practice and quizzes', tick = (page, index) => page.locator('label.ps-check').nth(index + 1);
export default [
  {
    id: 'question-bank', title: 'Using the Question Bank effectively', category, path: '/questionBank', ready: '[role=combobox]', poster: { line: 5, into: .33, frame: [420, 80, 1300] }, page: '/questionBank', open: 'Open the Question Bank',
    description: 'Filter by topic, skill and difficulty to find exactly what you want to practice.',
    beats: [
      { say: 'Open the Question Bank and choose either Reading and Writing or Math.', do: async ({ page, click, word }) => { await word('math'); await click(page.getByRole('radio', { name: 'Math', exact: true })); } },
      { say: 'Use the filters to narrow the list to a topic, a specific skill, and a difficulty level.', do: async ({ choose, word }) => { await choose('Topic', 'Algebra'); await word('skill'); await choose('Skill', 'Linear functions'); await word('difficulty'); await choose('Difficulty', 'Medium'); } },
      { say: "The Status filter helps you find questions you haven't attempted or questions you previously answered incorrectly.", do: async ({ page, click, look, word, key }) => { await click(page.getByRole('combobox', { name: 'Status', exact: true })); await look([700, 90, 420, 300], { most: 1.5 }); await word('incorrectly'); await key('Escape'); await look(null); } },
      { say: 'Click Preview to read and try a question individually.', do: async ({ click, btn, word }) => { await word('preview', 0, .5); await click(btn(/^Preview question/)); } },
      { say: 'You can search for a particular question by keyword or question ID.', do: async ({ page, click, key, type, word, btn }) => { await click(btn('Close')); void key; await word('search', 0, .5); await click(page.getByPlaceholder(/Search by keyword/)); await type('function'); } },
      { say: 'Select the questions you want, then start a quiz, schedule a session, or study them with friends.', do: async ({ page, click, move, word, btn }) => { for (let i = 0; i < 2; i++) await click(tick(page, i)); await word('start'); await move(btn('Start quiz')); await word('schedule'); await move(btn('Schedule')); await word('friends'); await move(btn('Study together')); }, gap: .8 },
    ],
  },
  {
    id: 'custom-practice', title: 'Creating custom practice sessions', category, path: '/questionBank', ready: '[role=combobox]', poster: { line: 1, into: .84, frame: [120, 80, 1680] }, page: '/questionBank', open: 'Build a quiz',
    description: 'Choose your own questions, a mode and a timer, and use the tools inside a quiz.',
    beats: [
      { say: 'In the Question Bank, filter by the topic you want to practice and select your questions.', do: async ({ page, choose, click, word }) => { await choose('Topic', 'Craft and Structure'); await word('select'); for (let i = 0; i < 3; i++) await click(tick(page, i)); } },
      { say: 'Click Start quiz. In Practice mode, you can check answers as you go. In Test mode, results appear at the end.', do: async ({ page, click, btn, look, move, word }) => { await click(btn('Start quiz')); await look(page.getByRole('dialog'), { most: 1.35, room: 1.05 }); await word('practice'); await move([650, 330]); await word('test'); await move([910, 330]); } },
      { say: 'Choose a stopwatch to track elapsed time or a countdown to set a time limit for the quiz.', do: async ({ page, click, btn, move, word }) => { await click(page.getByRole('dialog').getByRole('button', { name: 'Continue' })); await word('stopwatch'); await move([650, 330]); await word('countdown'); await move([910, 330]); void btn; } },
      { say: "During the quiz, you can cross out answer choices you've eliminated and mark questions to revisit.", do: async ({ page, cut, look, click, word, world }) => { await cut(async () => { await page.getByRole('dialog').getByRole('button', { name: 'Start quiz' }).click(); await page.locator('.study-answer:visible').first().waitFor({ timeout: 30000 }); await page.waitForTimeout(900); }); await look(null); await word('cross'); await click(page.locator('.exam-elimination-toggle:visible').first()); const right = await rightAnswer(world, page); await click(page.locator('.exam-answer-row:visible').nth((right + 2) % 4).locator('button').last()); await word('mark'); await click(page.locator('.quiz-question-toolbar__chip:visible').first()); } },
      { say: 'In Practice mode, use Check to see the answer and explanation before moving on.', do: async ({ page, click, btn, word, scroll, world }) => { await click(page.locator('.study-answer:visible').nth(await rightAnswer(world, page)), [.4, .5]); await word('check'); await click(btn('Check Answer')); await word('explanation'); await scroll(page.locator('.quiz-explanation-panel__title:visible').first(), 800); } },
      { say: 'To save the selected questions for later, use Schedule instead of starting immediately.', do: async ({ page, cut, click, btn, word }) => { await cut(async () => { await page.goto(new URL('/questionBank', page.url()).href); for (let i = 0; i < 3; i++) await tick(page, i).click(); await page.waitForTimeout(500); }); await word('schedule', 0, .5); await click(btn('Schedule')); await click(btn('Tomorrow')); }, gap: 1 },
    ],
  },
  {
    id: 'practice-drills', title: 'Using Practice Drills', category, path: '/drills', ready: 'h2', poster: { line: 0, into: .64, frame: [430, 120, 1330] }, page: '/drills', open: 'Start a drill',
    description: 'Short timed sets that Parset puts together for you.',
    beats: [
      { say: 'Practice Drills give you a quick way to begin a focused session.', do: async ({ move, word }) => { await word('begin'); await move([420, 520]); } },
      { say: 'Scroll down to see recommended skills based on your recent performance.', do: async ({ scroll, heading, move, word, page }) => { await word('scroll', 0, .7); await scroll(heading('Recommended for you'), 900); await word('recommended'); await move(page.getByRole('button', { name: /^Start a drill: / }).nth(3)); } },
      { say: 'Or select a section and choose your own topics.', do: async ({ page, scroll, click, look, word }) => { await scroll(page.getByRole('heading', { name: 'Practice Drills' }), 700); await click([420, 520]); await page.getByRole('dialog').waitFor(); await look(page.getByRole('dialog'), { most: 1.35, room: 1.05 }); await word('choose'); await click(page.getByRole('dialog').getByText('Expression of Ideas')); } },
      { say: 'Set the duration of your drill. Suggested times are based on SAT pacing.', do: async ({ page, click, word, move }) => { await click(page.getByRole('dialog').getByRole('button', { name: 'Continue' })); await word('suggested'); await move(page.getByRole('dialog').getByRole('radio', { name: /SAT pace/ })); } },
      { say: 'Once you begin, keep an eye on the countdown. Mark any questions you want to come back to.', do: async ({ page, cut, look, click, word, btn }) => { await cut(async () => { await page.getByRole('dialog').getByRole('button', { name: 'Start drill' }).click(); await page.locator('.study-answer:visible').first().waitFor({ timeout: 30000 }); await page.waitForTimeout(900); }); await look(null); await word('countdown'); await look([440, 0, 400, 110], { most: 1.5 }); await word('mark', 0, .6); await look(null); await click(page.locator('.quiz-question-toolbar__chip:visible').first()); await click(btn('Next')); } },
      { say: "When the drill ends, you'll see your score and answers on the quiz results page.", do: async ({ go, world }) => { await go(await result(world), 'h1'); }, gap: .7 },
    ],
  },
  {
    id: 'quiz-results', title: 'Understanding quiz results', category, before: async world => { world.answers['quiz-ai-analysis'] = () => new Promise(() => {}); return { path: await result(world) }; }, ready: '.pc-zone', poster: { line: 0, into: .44, frame: [280, 60, 1300] }, page: '/history', open: 'Open Quiz History',
    description: 'Read your score, skills, difficulty and time, and find the questions worth another look.',
    beats: [
      { say: "At the top of your quiz results, you'll see your score and how it compares with your previous performance.", do: async ({ look, word, move }) => { await word('top'); await look([284, 90, 560, 200], { most: 1.6 }); await word('compares'); await move([560, 225]); } },
      { say: 'The skill breakdown shows how you did in each area of the quiz.', do: async ({ look, word, move }) => { await look([284, 330, 560, 340], { most: 1.5 }); await word('shows'); await move([700, 401]); } },
      { say: 'The difficulty chart separates your results by question level. In this example, the harder questions need another look.', do: async ({ look, word, move }) => { await look([880, 340, 370, 340], { most: 1.6 }); await word('difficulty'); await move([1140, 383]); await word('harder'); await move([1040, 466]); } },
      { say: 'The pacing chart shows the time you spent on each question. Check which ones took longer.', do: async ({ page, look, scroll, heading, word, move }) => { await look(null); await scroll(heading('Pacing'), 900); await word('long'); await move(page.locator('.pc-time__bar[aria-label*="incorrect"]').first()); } },
      { say: 'Select a question to review your answer and read the explanation.', do: async ({ page, click, scroll, word }) => { await click(page.locator('.pc-time__bar[aria-label*="incorrect"]').first()); await word('explanation'); await scroll(page.getByRole('heading', { name: 'Explanation' }).first(), 900); } },
      { say: 'Click Review mistakes to practice the questions you missed in the session.', do: async ({ page, scroll, move, btn }) => { await scroll(page.locator('h1').first(), 1000); await move(btn('Review mistakes')); }, gap: .8 },
    ],
  },
  {
    id: 'review-mistakes', title: 'Reviewing and logging mistakes', category, path: '/review-mistakes', ready: '[role=tab]', poster: { line: 1, into: .69, frame: [370, 30, 1360] }, page: '/review-mistakes', open: 'Review your mistakes',
    description: 'Every missed question in one list, plus the ones you bring from somewhere else.',
    beats: [
      { say: "Open Review Mistakes to revisit questions you've answered incorrectly.", do: async ({ move, word }) => { await word('revisit'); await move([400, 560]); } },
      { say: 'The cards at the top show your missed questions by topic. Select one to filter the list.', do: async ({ click, look, btn, word }) => { await look([284, 180, 960, 130], { most: 1.3, room: 1.02 }); await word('select', 0, .5); await click(btn(/^Craft and Structure/)); await look(null); } },
      { say: 'Open a question to retry it and review the explanation.', do: async ({ click, btn, word }) => { await click(btn(/^Preview question/)); await word('explanation', 0, .5); await click(btn('Show answer')); } },
      { say: "Select multiple questions to review together. Answering correctly helps determine when you'll see the question again.", do: async ({ page, click, btn, word, move }) => { await click(btn('Close')); await word('select', 0, .4); for (let i = 0; i < 2; i++) await click(tick(page, i)); await word('answering'); await move(btn('Review selected')); } },
      { say: 'You can log missed questions from class or a practice book here, too.', do: async ({ click, rail, word }) => { await word('log', 0, .5); await click(rail('Log Mistakes')); } },
      { say: 'Choose the section and skill, then enter the question or attach an image.', do: async ({ page, click, scroll, word, type, move, btn }) => { await click(btn('Math')); await word('skill'); const lists = page.locator('select.app-select'); await move(lists.first()); await lists.first().selectOption('Algebra'); await move(lists.nth(1)); await lists.nth(1).selectOption({ index: 1 }); await word('enter'); const box = page.getByPlaceholder(/Enter the specific question/); await scroll(box, 700); await click(box); await type('If 3x + 7 = 22, what is x?', 34); }, gap: .8 },
    ],
  },
];

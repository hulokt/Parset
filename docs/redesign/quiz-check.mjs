// The quiz page's own tools: highlight, cross out, pick, move.  node docs/redesign/quiz-check.mjs <outDir> [baseUrl]
import { mkdirSync } from 'node:fs';
import { checker, start } from './harness.mjs';
const [out = 'shots', base = 'http://localhost:5199'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const { check, failed } = checker(), t = await start({ base });
try {
  const page = await t.open('ana', '/today'); await page.getByText('Try five questions').first().click({ timeout: 40000 });
  await page.locator('.exam-footer').waitFor({ timeout: 30000 }); await page.locator('.study-question-pane .quiz-content-text').first().waitFor(); await page.waitForTimeout(600);
  const tool = page.getByRole('button', { name: 'Highlight', exact: true }); await tool.click();
  const box = await page.locator('.study-passage-pane .quiz-passage-text').first().evaluate(root => { const walk = document.createTreeWalker(root, 4); let node; while ((node = walk.nextNode()) && node.data.trim().length < 40); node.parentElement.scrollIntoView({ block: 'center' }); const range = document.createRange(); range.setStart(node, 0); range.setEnd(node, 9); const r = range.getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, right: r.right }; });
  await page.mouse.move(box.x + 1, box.y); await page.mouse.down(); await page.mouse.move(box.right, box.y, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(200);
  check('highlighting works', await page.locator('.quiz-content-text mark, .quiz-content-text [class*="highlight"]').count() > 0); await page.screenshot({ path: `${out}/quiz-highlight.png` }); await page.getByRole('button', { name: 'Clear', exact: true }).click(); check('and clears', await page.locator('.quiz-content-text mark').count() === 0); await tool.click();
  if (await page.locator('.exam-answer-row').count()) { await page.locator('.exam-elimination-toggle:visible').first().click(); await page.locator('.exam-answer-row:visible').nth(3).locator('button').last().click(); check('crossing out works', await page.locator('.eliminated').count() > 0); await page.locator('.study-answer:visible').first().click(); check('picking works', await page.locator('.study-answer.selected, .study-answer[aria-checked="true"], .study-answer.correct-answer, .study-answer.incorrect-answer').count() > 0); }
  await page.getByRole('button', { name: /Mark for Review/ }).locator('visible=true').first().click(); await page.screenshot({ path: `${out}/quiz.png` }); await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.getByRole('button', { name: /2 of 5/ }).waitFor(); check('moves on', true);
} catch (error) { check('finished without stopping', false, error.message.slice(0, 700)); for (const c of t.browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${out}/quiz-stopped.png` }); }
check('no page errors', !t.errors.length, [...new Set(t.errors)].join('\n').slice(0, 1500)); await t.close(); process.exit(failed.length ? 1 : 0);

/**
 * Reproduce the archived WebP marketing crops for reference.
 *
 * Source: archived in-app screenshots (all ~1900x905, one
 * consistent sample account "User / example@gmail.com").
 *
 * Privacy handling:
 *  - QuizPage1/2/3 show a real name ("Welcome, ...") in the bottom footer bar.
 *    We crop the footer strip off.
 *  - Login/Signup embed fabricated testimonials + score claims in the left
 *    dark panel. We crop to the right (form) panel only.
 *  - User_Report is a PDF export with a real name + email; excluded entirely.
 *
 * Output and original captures stay outside public/.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const SRC = 'src/assets/homepage-archive/original-captures';
const OUT = 'src/assets/homepage-archive/legacy-marketing';
await mkdir(OUT, { recursive: true });

const WEBP = { quality: 82, effort: 6 };

/** Full-frame convert to webp at native size. */
async function full(srcFile, outName) {
  const src = path.join(SRC, srcFile);
  const meta = await sharp(src).metadata();
  const out = path.join(OUT, outName);
  await sharp(src).webp(WEBP).toFile(out);
  const o = await sharp(out).metadata();
  console.log(`${outName.padEnd(30)} ${o.width}x${o.height}  (from ${srcFile})`);
  return { w: o.width, h: o.height };
}

/** Crop off the bottom footer strip (removes real name on quiz screens). */
async function cropBottom(srcFile, outName, stripPx) {
  const src = path.join(SRC, srcFile);
  const meta = await sharp(src).metadata();
  const height = meta.height - stripPx;
  const out = path.join(OUT, outName);
  await sharp(src)
    .extract({ left: 0, top: 0, width: meta.width, height })
    .webp(WEBP)
    .toFile(out);
  const o = await sharp(out).metadata();
  console.log(`${outName.padEnd(30)} ${o.width}x${o.height}  (from ${srcFile}, -${stripPx}px footer)`);
  return { w: o.width, h: o.height };
}

/** Crop to the right form panel (removes fake testimonials on auth screens). */
async function cropRightPanel(srcFile, outName, splitRatio = 0.5) {
  const src = path.join(SRC, srcFile);
  const meta = await sharp(src).metadata();
  const left = Math.round(meta.width * splitRatio);
  const width = meta.width - left;
  const out = path.join(OUT, outName);
  await sharp(src)
    .extract({ left, top: 0, width, height: meta.height })
    .webp(WEBP)
    .toFile(out);
  const o = await sharp(out).metadata();
  console.log(`${outName.padEnd(30)} ${o.width}x${o.height}  (from ${srcFile}, right panel)`);
  return { w: o.width, h: o.height };
}

/** Crop a focused product detail for large marketing compositions. */
async function cropRegion(srcFile, outName, region) {
  const src = path.join(SRC, srcFile);
  const out = path.join(OUT, outName);
  await sharp(src)
    .extract(region)
    .webp(WEBP)
    .toFile(out);
  const o = await sharp(out).metadata();
  console.log(`${outName.padEnd(30)} ${o.width}x${o.height}  (from ${srcFile}, focused crop)`);
  return { w: o.width, h: o.height };
}

console.log('--- Full-frame product screens ---');
await full('Analytics1_pic.png', 'analytics-overview.webp');
await full('Analytics2_pic.png', 'analytics-sections.webp');
await full('QuestionBank_pic.png', 'question-bank.webp');
await full('QuestionLog1_pic.png', 'log-mistake.webp');
await full('QuestionLog2_pic.png', 'log-mistake-detail.webp');
await full('Mistake_reveiw_pic.png', 'review-mistakes.webp');
await full('Calender_pic.png', 'calendar.webp');
await full('Drills_pic.png', 'drills.webp');
await full('QuizHistory_pic.png', 'quiz-history.webp');
await full('QuizHistory2_pic.png', 'quiz-history-scatter.webp');
await full('Quiz_analysis_pic.png', 'quiz-analysis.webp');
await full('Quiz_analysis_question_ex_pic.png', 'quiz-analysis-question.webp');
await full('Quiz_analysis_pointing_to_vid_explination_btn__pic.png', 'quiz-analysis-explain.webp');
await full('Chat1_pic.png', 'chat-conversation.webp');

console.log('\n--- Quiz screens (footer strip cropped for privacy) ---');
await cropBottom('QuizPage1_pic.png', 'quiz-question.webp', 56);
await cropBottom('QuizPage2_pic.png', 'quiz-explanation.webp', 56);
await cropBottom('QuizPage3_pic.png', 'quiz-check-work.webp', 56);

console.log('\n--- Auth screens (right form panel only, fake testimonials removed) ---');
await cropRightPanel('Login_pic.png', 'login-form.webp', 0.5);
await cropRightPanel('Signup_pic.png', 'signup-form.webp', 0.5);

console.log('\n--- Hero art-directed crops (metrics + accuracy + trend only) ---');
await cropRegion('Analytics1_pic.png', 'hero-analytics-wide.webp', {
  left: 530,
  top: 148,
  width: 1240,
  height: 520
});
await cropRegion('Analytics1_pic.png', 'hero-analytics-mobile.webp', {
  left: 560,
  top: 155,
  width: 900,
  height: 480
});

console.log('\nDone.');

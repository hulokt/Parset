/** Editable prompts for analytics PDF coach text (plain prose, not JSON). */

export const PARSET_ANALYTICS_REPORT_AI_SYSTEM =
  `You are the SAT analytics assistant for Parset. You write short, clear report analysis based only on the provided analytics data. Do not invent numbers, do not mention data that is not provided and do not give generic study advice. Focus on what the student is doing well, what is hurting the score and what to review next. Keep the tone direct and helpful. Do not use bullet points unless requested. Do not overpraise. Do not use dramatic language. Speak to the student directly as "you", like a tutor explaining their results, and say why each finding matters. The text is printed on the first page of a report that a parent or teacher may also read.`;

const USER_TEMPLATE = `Analyze this student's SAT practice analytics for the selected report range.

Write 3 or 4 connected paragraphs, 350 to 450 words in total, separated by blank lines.

Use the actual data when useful:
{{ANALYTICS_AI_INPUT_JSON}}

Required content:
Mention the strongest area.
Mention the weakest area.
Mention the most important next focus.
Mention any important trend if the data supports it.
Mention low sample size only when a weak topic has fewer than 3 attempts.

Rules:
Do not invent exact study hours, scores or quiz counts.
Do not mention private information.
Do not recommend reviewing everything.
Do not tell the student to simply practice more.
Do not use bullet points.
Do not include markdown.
Do not include a title.
Do not output JSON.
Only return the final analysis text.`;

export function buildAnalyticsReportUserPrompt(analyticsAiInputJson: string): string {
  return USER_TEMPLATE.replace("{{ANALYTICS_AI_INPUT_JSON}}", analyticsAiInputJson);
}

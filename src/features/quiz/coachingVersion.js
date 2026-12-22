import { isCoachingV4, PROMPT_REVISION, REPORT_VERSION } from '../../../supabase/functions/quiz-ai-analysis/reportVersion.ts';

export { isCoachingV4, PROMPT_REVISION as COACHING_REVISION, REPORT_VERSION as COACHING_VERSION };
export const isCurrentCoaching = report => isCoachingV4(report?.version) && report.prompt_revision === PROMPT_REVISION && !report.parse_failed;

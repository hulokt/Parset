import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cachedReportFor, reportVersionFor } from '../../../../supabase/functions/quiz-ai-analysis/reportVersion.ts';
import { COACHING_VERSION, isCurrentCoaching } from '../coachingVersion';
import CoachingReport from './CoachingReport';

const previous = 'pesco_coaching_v4';
const current = 'parset_coaching_v4';

describe('coaching report compatibility', () => {
  it('uses the version the client can read on new reports and cache hits', () => {
    expect(reportVersionFor(COACHING_VERSION)).toBe(current);
    expect(reportVersionFor(undefined)).toBe(previous);
    const saved = Object.freeze({ version: current, prompt_revision: 6, letter: 'Review question 2.' });
    const earlier = cachedReportFor(saved, undefined);
    expect(earlier).toEqual({ ...saved, version: previous });
    expect(cachedReportFor(earlier, current)).toEqual(saved);
    const v3 = { version: 'pesco_coaching_v3', session_summary: 'Review question 2.' };
    expect(cachedReportFor(v3, current)).toBe(v3);
  });

  it.each([previous, current])('renders %s without asking to regenerate a current report', version => {
    const report = Object.freeze({ version, prompt_revision: 6, letter: 'Review your work in Pesco.' });
    render(<CoachingReport report={report} questions={[]} onGenerate={() => {}} />);
    expect(screen.getByText('Review your work in Parset.')).toBeVisible();
    expect(screen.queryByText('Get a fuller report')).toBeNull();
    expect(isCurrentCoaching({ ...report, prompt_revision: 5 })).toBe(false);
    expect(isCurrentCoaching({ ...report, parse_failed: true })).toBe(false);
  });

  it.each([
    { version: 'pesco_coaching_v3', session_summary: 'Review your work in Pesco.' },
    { version: 'thinklytics_ai_analysis_v2', overall: { headline: 'Review your work in Thinklytics.' } },
  ])('still displays saved $version summaries', report => {
    render(<CoachingReport report={report} questions={[]} onGenerate={() => {}} />);
    expect(screen.getByText('Review your work in Parset.')).toBeVisible();
    expect(screen.getByText('Get a fuller report')).toBeVisible();
  });
});

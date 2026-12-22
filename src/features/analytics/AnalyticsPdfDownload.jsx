import { useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Download } from '../../components/ui/icons';
import { Button } from '../../components/ui/controls';
import { Menu, MenuItem, MenuLabel } from '../../components/ui/overlays';
import { fetchAnalyticsReportAnalysis } from '../../lib/analyticsReportAnalysisApi';
import { describeQuiz } from '../quiz/quizDisplay';
import { coachInput, reportData } from './report/reportDocument';
import { shiftDay } from './studyPerformance';

const COACH_WAIT = 20000;
const RANGES = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'All time']];

/** Builds the PDF in the browser. The written summary is optional: without it the report uses its own figures. */
export default function AnalyticsPdfDownload({ rows, timeZone, today, reportUser, quizzes, loading }) {
  const [phase, setPhase] = useState('idle');
  const summaries = useRef(new Map());
  const { session } = useAuth();
  const official = rows.filter(row => row.source === 'catalog');

  async function coachText(input) {
    const key = JSON.stringify(input);
    if (summaries.current.has(key)) return summaries.current.get(key);
    if (!session?.access_token || !input.summary.questionsAttempted) return '';
    try {
      const request = fetchAnalyticsReportAnalysis({ accessToken: session.access_token, analyticsAiInput: input });
      const { analysis } = await Promise.race([request, new Promise((_, reject) => { setTimeout(() => reject(new Error('Too slow')), COACH_WAIT); })]);
      summaries.current.set(key, analysis);
      return analysis;
    } catch { return ''; }
  }

  async function build(range, rangeLabel) {
    if (phase === 'writing' || phase === 'building') return;
    try {
      setPhase('writing');
      const data = reportData(official, { from: range === 'all' ? '' : shiftDay(today, 1 - Number(range)), to: today, today, timeZone });
      const [coach, { downloadStudyReport }] = await Promise.all([coachText(coachInput(data, rangeLabel)), import('../../lib/export/studyReportPdf')]);
      setPhase('building');
      const byId = new Map((quizzes ?? []).flatMap(quiz => [[String(quiz.id), quiz], [String(quiz.relationalId ?? quiz.id), quiz]]));
      const nameOf = item => { const row = item.rows[0], quiz = byId.get(String(item.id)) ?? byId.get(String(row.legacy_id)), { title, number } = describeQuiz(quiz ?? { quizTitle: row.session_title, quizNumber: row.quiz_number }, item.rows); return [title, number].filter(Boolean).join(' '); };
      await downloadStudyReport(data, { rangeLabel, coach, nameOf, student: reportUser?.displayName || reportUser?.name, memberSince: reportUser?.memberSince });
      setPhase('done');
      setTimeout(() => setPhase('idle'), 2200);
    } catch (error) {
      console.error('Report failed', error);
      setPhase('failed');
    }
  }

  const label = { writing: 'Reading your results', building: 'Building PDF', done: 'Downloaded', failed: 'Report failed, try again' }[phase] || 'Download report';
  return <Menu trigger={<Button icon={Download} busy={phase === 'writing' || phase === 'building'} disabled={loading || !official.length}>{label}</Button>}>
    <MenuLabel>PDF of your official practice</MenuLabel>
    {RANGES.map(([value, name]) => <MenuItem key={value} onSelect={() => build(value, name)}>{name}</MenuItem>)}
  </Menu>;
}

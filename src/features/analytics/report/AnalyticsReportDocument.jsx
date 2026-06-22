// Printable analytics report: cover, charts, and summary pages for PDF export.
import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  PointElement,
  LineElement,
  ArcElement,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { formatStudyTimeDisplay } from '../analyticsSnapshot';
import {
  buildSectionAccuracyChartData,
  buildQuizProgressLineData,
  buildDifficultyDoughnutData,
  buildDomainOccurrenceChartData,
  buildQuestionTypeAttemptsBarData,
  buildChartOptions,
  performanceStatusLabel,
} from '../analyticsCharts';
import ReportCoverPage from './ReportCoverPage';
import ReportSummaryPage from './ReportSummaryPage';
import {
  PageFrame,
  PdfHeader,
  DataTable,
  MetricCardCompact,
  buildReportId,
  SectionAccuracyTiles,
} from './ReportShared';
import { PDF_LAYOUT } from './pdfConstants';
import { ReportCard, ReportChartCard, ReportInsightCard, ReportTableCard } from './ReportLayout';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

const REPORT_MODE = true;

function typePriority(row) {
  if ((row.attempted || 0) < 2) return 'Low sample';
  if (row.accuracy < 60) return 'High priority';
  if (row.accuracy < 80) return 'Review';
  return 'Maintain';
}

function sectionInterpretation(snapshot) {
  const w = snapshot.executiveHints?.weakestSection;
  if (!w || w === '—') {
    return 'Add more completed quizzes with graded items to compare sections fairly.';
  }
  const name = w.split('(')[0].trim();
  return `Your lowest accuracy section in this range is ${name}. Short targeted sets there—plus reviewing misses before the next mixed quiz—usually move the average fastest.`;
}

function priorityReviewRows(snapshot) {
  const math = snapshot.questionTypeTableMath || [];
  const rw = snapshot.questionTypeTableRW || [];
  const merged = [...math, ...rw].map((r, i) => ({ ...r, _i: i }));
  merged.sort((a, b) => a.accuracy - b.accuracy || (b.attempted || 0) - (a.attempted || 0));
  return merged.slice(0, 8).map((r, idx) => ({
    rank: idx + 1,
    questionType: r.questionType,
    section: r.section,
    attempted: r.attempted,
    correct: r.correct,
    accuracy: `${r.accuracy}%`,
    priority: typePriority(r),
  }));
}

function buildPagePlan(snapshot) {
  const plan = [];
  plan.push({ type: 'cover' });
  plan.push({ type: 'exec' });
  if (Object.keys(snapshot.sectionStats || {}).length) plan.push({ type: 'sectionDifficulty' });
  if ((snapshot.recentQuizzes || []).length) plan.push({ type: 'progress' });
  const hasMath =
    Object.keys(snapshot.domainStatsMath || {}).length > 0 ||
    Object.keys(snapshot.questionTypeStatsMath || {}).length > 0;
  if (hasMath) plan.push({ type: 'mathCombined' });
  const hasRw =
    Object.keys(snapshot.domainStatsRW || {}).length > 0 ||
    Object.keys(snapshot.questionTypeStatsRW || {}).length > 0;
  if (hasRw) plan.push({ type: 'rwCombined' });

  const weeks = snapshot.weeklyBreakdown || [];
  const priRows = priorityReviewRows(snapshot);
  if (priRows.length > 0) {
    const embedWeeks = weeks.length > 0 && weeks.length <= 2 ? weeks : null;
    plan.push({ type: 'priorities', embedWeeks });
  }
  const wStart = priRows.length > 0 && weeks.length <= 2 ? weeks.length : 0;
  for (let i = wStart; i < weeks.length; i += 2) {
    plan.push({ type: 'weeklyBatch', weeks: weeks.slice(i, i + 2) });
  }
  return plan;
}

function rwTypeInsight(snapshot) {
  const rows = snapshot.questionTypeTableRW || [];
  const weak = rows[0];
  if (!weak) {
    return 'Add more graded Reading & Writing attempts in this range to see clearer type-level patterns.';
  }
  if ((weak.attempted || 0) < 3) {
    return `${weak.questionType} looks shaky so far, but with fewer than three attempts it is still a soft signal. Add a few more reps before treating it as a fixed weakness.`;
  }
  return `In Reading & Writing, ${weak.questionType} is among the weaker types here (${weak.accuracy}% on ${weak.attempted} attempts). Targeted practice on that type—then reviewing misses—usually moves the section average faster than mixed drills alone.`;
}

function rwCoachNarrative(snapshot) {
  const weakType = snapshot.questionTypeTableRW?.[0];
  const weakSec = snapshot.executiveHints?.weakestSection || '';
  const parts = [];
  if (weakType) {
    if ((weakType.attempted || 0) >= 3) {
      parts.push(
        `${weakType.questionType} is a key weak type in Reading & Writing (${weakType.accuracy}% on ${weakType.attempted} attempts).`,
      );
    } else {
      parts.push(
        `${weakType.questionType} needs a few more graded attempts before it is a firm priority, but it is worth watching.`,
      );
    }
  }
  if (/reading|writing/i.test(weakSec) && weakSec !== '—') {
    parts.push('Reading & Writing is pulling down your overall average in this range.');
  }
  parts.push(
    'Plan targeted review on the weakest types first, review every miss, then return to a mixed quiz.',
  );
  return parts.join(' ');
}

function weekCompareInsight(snapshot) {
  const w = snapshot.weeklyBreakdown || [];
  if (w.length < 2) return null;
  const [a, b] = w;
  if (a.averageScore === b.averageScore) return null;
  return `Newest week (${a.label}) averaged ${a.averageScore}% on completed quizzes vs. ${b.averageScore}% in the prior week.`;
}

// FIX: solid white background so chips are clearly readable regardless of parent card color
function WeekMetricChip({ label, value }) {
  return (
    <div
      style={{
        border: '1px solid rgba(11,11,10,0.15)',
        background: '#FFFFFF',
        padding: '6px 8px',
        borderRadius: 0,
        minHeight: 44,
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          fontSize: 7,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: '#666',
          marginBottom: 3,
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 10, fontWeight: 600, lineHeight: 1.3, wordBreak: 'break-word' }}>{value}</div>
    </div>
  );
}

// FIX: explicit background color, replaced inset boxShadow with borderTop, lighter appearance
function WeekCard({ w, weekInsight }) {
  // Truncate long question type names so chips don't overflow
  const truncate = (str, n = 28) =>
    str && str.length > n ? str.slice(0, n) + '…' : (str || '—');

  const weekRows = (w.questionTypeRows || []).map((r) => ({
    ...r,
    accuracy: `${r.accuracy}%`,
  }));
  return (
    <div
      style={{
        border: '1px solid rgba(11,11,10,0.14)',
        borderTop: '3px solid rgba(11,11,10,0.18)',
        background: '#FFFFFF',
        padding: 0,
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
      }}
    >
      <div style={{ padding: '12px 12px 10px' }}>
        <div
          style={{
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#666',
            marginBottom: 10,
          }}
        >
          {w.label}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 6,
            marginBottom: 10,
          }}
        >
          <WeekMetricChip label="Attempted" value={w.questionsAttempted} />
          <WeekMetricChip label="Avg score" value={`${w.averageScore}%`} />
          <WeekMetricChip label="Study" value={formatStudyTimeDisplay(w.studyTimeMinutes)} />
          <WeekMetricChip label="Completed" value={w.completedQuizzes} />
          <WeekMetricChip
            label="Most missed"
            value={truncate(w.mostMissedQuestionType?.questionType, 24)}
          />
          <WeekMetricChip
            label="Best type"
            value={
              w.bestQuestionType
                ? `${truncate(w.bestQuestionType.questionType, 22)} (${w.bestQuestionType.accuracy}%${
                    w.bestQuestionType.lowSample ? ', low' : ''
                  })`
                : '—'
            }
          />
        </div>
        {weekInsight ? (
          <div
            style={{
              marginBottom: 10,
              padding: '8px 10px',
              fontSize: 10,
              lineHeight: 1.45,
              color: '#333',
              border: '1px solid rgba(11,11,10,0.12)',
              borderLeft: '3px solid rgba(180,95,42,0.42)',
              background: '#FFFFFF',
            }}
          >
            {weekInsight}
          </div>
        ) : null}
      </div>
      <DataTable
        marginTop={0}
        columns={[
          { key: 'questionType', label: 'Type' },
          { key: 'section', label: 'Section' },
          { key: 'attempted', label: 'Att.', align: 'right' },
          { key: 'correct', label: 'OK', align: 'right' },
          { key: 'accuracy', label: 'Acc.', align: 'right' },
        ]}
        rows={weekRows}
      />
    </div>
  );
}

export default function AnalyticsReportDocument({
  snapshot,
  reportUser,
  aiAnalysisText,
  aiAnalysisFailed,
  aiAnalysisDisabled = false,
}) {
  const generatedAt = new Date().toLocaleString();
  const plan = buildPagePlan(snapshot);
  const totalPages = plan.length;
  const reportId = buildReportId(snapshot, reportUser, new Date());

  const sectionRows = (snapshot.sectionPerformanceTable || []).map((r) => ({
    ...r,
    status: performanceStatusLabel(r.accuracy),
  }));

  const domainRows = (snapshot.domainPerformanceTable || []).map((r) => ({
    ...r,
    status: performanceStatusLabel(r.accuracy),
  }));

  const qRowsMath = (snapshot.questionTypeTableMath || []).map((r, i) => ({
    rank: i + 1,
    ...r,
    priority: typePriority(r),
  }));

  const qRowsRw = (snapshot.questionTypeTableRW || []).map((r, i) => ({
    rank: i + 1,
    ...r,
    priority: typePriority(r),
  }));

  const progressTableRows = (snapshot.recentQuizzes || []).map((q) => ({
    quiz: `Quiz ${q.quiz}`,
    score: `${q.score}%`,
    date: q.date,
  }));

  const priRows = priorityReviewRows(snapshot);
  const rwDomainWeakest = domainRows.filter((r) => r.section === 'Reading & Writing')[0];
  const firstWeeklyPlanIndex = plan.findIndex((p) => p.type === 'weeklyBatch');

  return (
    <div style={{ background: '#FFFFFF' }}>
      {plan.map((cfg, idx) => {
        const pageIndex = idx + 1;
        if (cfg.type === 'cover') {
          return (
            <ReportCoverPage
              key="cover"
              snapshot={snapshot}
              reportUser={reportUser}
              generatedAt={generatedAt}
              reportId={reportId}
              pageIndex={pageIndex}
              totalPages={totalPages}
              aiAnalysisText={aiAnalysisText}
              aiAnalysisFailed={aiAnalysisFailed}
              aiAnalysisDisabled={aiAnalysisDisabled}
            />
          );
        }
        if (cfg.type === 'exec') {
          return (
            <ReportSummaryPage
              key="exec"
              snapshot={snapshot}
              pageIndex={pageIndex}
              totalPages={totalPages}
              generatedAt={generatedAt}
            />
          );
        }

        // ─── SECTION PERFORMANCE ────────────────────────────────────────────
        // FIX: removed height:'100%' and changed first row from 'auto' to
        // 'min-content' so the header no longer absorbs leftover page height,
        // eliminating the large blank space between header and charts.
        // Also changed other fixed-px rows that had no content to min-content.
        if (cfg.type === 'sectionDifficulty') {
          const data = buildSectionAccuracyChartData(snapshot.sectionStats);
          const diffData = buildDifficultyDoughnutData(snapshot.difficultyStats);
          const hasDiff = Object.values(snapshot.difficultyStats || {}).some((st) => (st.total || 0) > 0);
          return (
            <PageFrame key="sectionDifficulty" pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
              <div style={{ display: 'grid', gridTemplateRows: 'min-content 268px min-content min-content min-content', gap: 12 }}>
                <PdfHeader
                  eyebrow="Accuracy"
                  title="Section performance"
                  hint="Correct ÷ attempted from graded items in completed quizzes only."
                  dense
                />
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '55fr 45fr',
                    gap: 12,
                    minHeight: 0,
                  }}
                >
                  <ReportChartCard title="Performance by section" eyebrow="Chart" height={218}>
                    <Bar data={data} options={buildChartOptions(REPORT_MODE, 'percentY')} />
                  </ReportChartCard>
                  <ReportCard eyebrow="Section accuracy" style={{ padding: '12px 13px' }}>
                    <SectionAccuracyTiles entries={sectionRows} />
                  </ReportCard>
                </div>
                <ReportTableCard eyebrow="Section table" style={{ padding: '10px 12px' }}>
                  <DataTable
                    compact
                    marginTop={0}
                    columns={[
                      { key: 'section', label: 'Section' },
                      { key: 'attempted', label: 'Attempted', align: 'right' },
                      { key: 'correct', label: 'Correct', align: 'right' },
                      { key: 'accuracy', label: 'Accuracy', align: 'right' },
                      { key: 'status', label: 'Status' },
                    ]}
                    rows={sectionRows.map((r) => ({ ...r, accuracy: `${r.accuracy}%` }))}
                  />
                </ReportTableCard>
                <ReportInsightCard kicker="Reading the chart" style={{ marginTop: 0 }}>
                  {sectionInterpretation(snapshot)}
                </ReportInsightCard>
                {hasDiff ? (
                  <ReportCard eyebrow="Difficulty mix" style={{ padding: '11px 13px' }}>
                    {/* FIX: alignItems flex-start so text begins at top of card alongside chart */}
                    <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 14, alignItems: 'flex-start' }}>
                      <div style={{ height: 160, position: 'relative' }}>
                        <Doughnut data={diffData} options={buildChartOptions(REPORT_MODE, 'doughnut')} />
                      </div>
                      <p style={{ margin: 0, fontSize: 10.5, lineHeight: 1.5, color: '#666', paddingTop: 8 }}>
                        Share of graded attempts by difficulty in this range. Use it with section accuracy to see whether
                        misses cluster on harder items or span the full mix.
                      </p>
                    </div>
                  </ReportCard>
                ) : null}
              </div>
            </PageFrame>
          );
        }

        // ─── QUIZ PROGRESS ──────────────────────────────────────────────────
        // FIX: grid rows changed from 'auto 348px 142px 1fr' to
        // 'min-content 1fr min-content auto'. The chart row now gets all
        // leftover page height (1fr) so it fills the space and the chart
        // height is increased accordingly. The table and bottom row size to
        // their content (min-content / auto) so no blank padding pools inside
        // them. Quiz score cards and metric cards are made more compact.
        if (cfg.type === 'progress') {
          const data = buildQuizProgressLineData(snapshot.recentQuizzes);
          const trend = snapshot.keyMetrics?.scoreTrend || '0%';
          const displayQuizzes = [...(snapshot.recentQuizzes || [])].reverse();
          const n = displayQuizzes.length;
          const tileCols = n <= 4 ? n : 4;
          return (
            <PageFrame key="progress" pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
              <div style={{ display: 'grid', gridTemplateRows: 'min-content 1fr min-content auto', gap: 12, height: '100%' }}>
                <PdfHeader
                  eyebrow="Trend"
                  title="Quiz progress"
                  hint="Last 10 completed quizzes by completion time (quiz score %)."
                  dense
                />
                {/* FIX: chart height increased from 288 → 380 so it fills the 1fr row */}
                <ReportChartCard title="Score trend" eyebrow="Chart" height={380}>
                  <Line
                    data={data}
                    options={{
                      ...buildChartOptions(REPORT_MODE, 'percentY'),
                      elements: { line: { tension: 0.35 }, point: { radius: 4 } },
                    }}
                  />
                </ReportChartCard>
                {/* FIX: table limited to 8 quizzes so it fits the auto-height row */}
                <ReportTableCard eyebrow="Recent quiz table" style={{ padding: '10px 12px' }}>
                  <DataTable
                    compact
                    marginTop={0}
                    columns={[
                      { key: 'quiz', label: 'Quiz' },
                      { key: 'score', label: 'Score', align: 'right' },
                      { key: 'date', label: 'Date' },
                    ]}
                    rows={progressTableRows.slice(-8)}
                  />
                </ReportTableCard>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <ReportCard eyebrow="Recent quizzes" style={{ padding: '11px 12px' }}>
                    {/* FIX: quiz score cards are smaller (font 12, tight padding) */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${tileCols}, 1fr)`,
                        gap: 6,
                      }}
                    >
                      {displayQuizzes.map((quiz) => {
                        const c =
                          quiz.score >= 80 ? '#3F5A2A' : quiz.score >= 60 ? 'var(--accent, #B45F2A)' : '#8C2E1E';
                        return (
                          <div
                            key={`${quiz.quiz}-${quiz.date}`}
                            style={{
                              border: '1px solid rgba(11,11,10,0.12)',
                              background: '#FFFFFF',
                            }}
                          >
                            <div
                              style={{
                                padding: '5px 4px',
                                background: c,
                                color: '#FFFFFF',
                                border: '1px solid rgba(255,255,255,0.35)',
                                fontFamily: 'var(--font-display)',
                                fontSize: 12,
                                fontWeight: 500,
                                textAlign: 'center',
                              }}
                            >
                              {quiz.score}%
                            </div>
                            <div style={{ padding: '4px 5px', textAlign: 'center' }}>
                              <div style={{ fontSize: 7, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--muted)' }}>
                                Quiz {quiz.quiz}
                              </div>
                              <div style={{ marginTop: 1, fontSize: 7, color: 'var(--muted)' }}>{quiz.date}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ReportCard>
                  {/* FIX: metric cards use minHeight 64 instead of 92, eliminating blank space */}
                  <ReportCard eyebrow="Key metrics" style={{ padding: '11px 12px' }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 8,
                      }}
                    >
                      <MetricCardCompact value={trend} label="Score trend" minHeight={64} />
                      <MetricCardCompact
                        value={snapshot.keyMetrics?.studyTimeLabel || '0m'}
                        label="Study time"
                        accent="#3F5A2A"
                        minHeight={64}
                      />
                      <MetricCardCompact
                        value={`${snapshot.keyMetrics?.overallAccuracyPct ?? 0}%`}
                        label="Overall accuracy"
                        accent="#8C2E1E"
                        minHeight={64}
                      />
                      <MetricCardCompact value={snapshot.keyMetrics?.totalDomains ?? 0} label="Domains" minHeight={64} />
                    </div>
                  </ReportCard>
                </div>
              </div>
            </PageFrame>
          );
        }

        // ─── MATH COMBINED ──────────────────────────────────────────────────
        // FIX: removed height:'100%', changed grid from 'auto 332px 1fr' to
        // 'min-content auto auto'. The domain row is capped with minmax so it
        // doesn't overflow, and the QT row sizes to content so there's no
        // giant gap between the chart and the table below it.
        // STATUS column removed from the side domain table to prevent
        // "Buildin g" and "100 %" line-wrapping in narrow columns.
        if (cfg.type === 'mathCombined') {
          const hasDom = Object.keys(snapshot.domainStatsMath || {}).length > 0;
          const hasQt = Object.keys(snapshot.questionTypeStatsMath || {}).length > 0;
          const domData = buildDomainOccurrenceChartData(snapshot.domainStatsMath);
          const qtData = buildQuestionTypeAttemptsBarData(snapshot.questionTypeStatsMath, 5);
          const mathDomainRows = domainRows.filter((r) => r.section === 'Math');
          return (
            <PageFrame key="math" pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
              <div style={{ display: 'grid', gridTemplateRows: 'min-content auto auto', gap: 14 }}>
                <PdfHeader
                  eyebrow="Math"
                  title="Math performance"
                  hint="Graded attempts from completed quizzes. Low-sample question types stay labeled as low sample."
                  dense
                />
                {hasDom ? (
                  <ReportCard eyebrow="Domain performance" style={{ padding: '12px 13px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '54fr 46fr', gap: 12, alignItems: 'start' }}>
                      <div style={{ height: 260, position: 'relative' }}>
                        <Bar data={domData} options={buildChartOptions(REPORT_MODE, 'countY')} />
                      </div>
                      {/* FIX: STATUS column removed — long labels like "Building" caused
                          text to break across lines in narrow columns */}
                      <DataTable
                        compact
                        marginTop={0}
                        columns={[
                          { key: 'domain', label: 'Domain' },
                          { key: 'attempted', label: 'Att.', align: 'right' },
                          { key: 'correct', label: 'OK', align: 'right' },
                          { key: 'accuracy', label: 'Acc.', align: 'right' },
                        ]}
                        rows={mathDomainRows.map((r) => ({ ...r, accuracy: `${r.accuracy}%` }))}
                      />
                    </div>
                  </ReportCard>
                ) : <div />}
                {hasQt ? (
                  <ReportCard eyebrow="Question type performance" style={{ padding: '12px 13px' }}>
                    {/* FIX: chart height reduced to 200px so there's less empty space
                        between the chart and the table that follows in normal flow */}
                    <div style={{ height: 200, position: 'relative' }}>
                      <Bar data={qtData} options={buildChartOptions(REPORT_MODE, 'countY')} />
                    </div>
                    <DataTable
                      compact
                      marginTop={10}
                      columns={[
                        { key: 'rank', label: '#', align: 'right' },
                        { key: 'questionType', label: 'Question type' },
                        { key: 'attempted', label: 'Att.', align: 'right' },
                        { key: 'correct', label: 'OK', align: 'right' },
                        { key: 'incorrect', label: 'Miss', align: 'right' },
                        { key: 'accuracy', label: 'Acc.', align: 'right' },
                        { key: 'priority', label: 'Priority' },
                      ]}
                      rows={qRowsMath.map((r) => ({ ...r, accuracy: `${r.accuracy}%` }))}
                    />
                  </ReportCard>
                ) : null}
              </div>
            </PageFrame>
          );
        }

        // ─── RW COMBINED ────────────────────────────────────────────────────
        // FIX: removed height:'100%' and changed first 'auto' row to
        // 'min-content' — this eliminates the ~200px blank space between the
        // page header and the domain chart / lowest domain cards.
        // Coach note row changed from fixed 88px to 'auto' so text is not cut off.
        if (cfg.type === 'rwCombined') {
          const hasDom = Object.keys(snapshot.domainStatsRW || {}).length > 0;
          const hasQt = Object.keys(snapshot.questionTypeStatsRW || {}).length > 0;
          const domData = buildDomainOccurrenceChartData(snapshot.domainStatsRW);
          const qtData = buildQuestionTypeAttemptsBarData(snapshot.questionTypeStatsRW, 5);
          const rwTableRows = domainRows.filter((r) => r.section === 'Reading & Writing');
          return (
            <PageFrame key="rw" pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
              <div style={{ display: 'grid', gridTemplateRows: 'min-content 220px auto auto', gap: 12, minHeight: 0 }}>
                <PdfHeader
                  eyebrow="Reading & Writing"
                  title="Reading and Writing performance"
                  hint="Graded attempts only—the same cuts as your dashboard."
                  dense
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 0.95fr', gap: 12, minHeight: 0 }}>
                  <ReportChartCard title="Domain performance" eyebrow="Chart" height={160}>
                    {hasDom ? (
                      <Bar data={domData} options={buildChartOptions(REPORT_MODE, 'countY')} />
                    ) : (
                      <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>No domain data in this range.</div>
                    )}
                  </ReportChartCard>
                  <ReportCard eyebrow="Lowest domain" style={{ padding: '12px 14px' }}>
                    {rwDomainWeakest ? (
                      <>
                        <div
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: 18,
                            marginBottom: 8,
                            lineHeight: 1.2,
                          }}
                        >
                          {rwDomainWeakest.domain}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink)', marginBottom: 6 }}>
                          <strong>{rwDomainWeakest.accuracy}%</strong> accuracy · {rwDomainWeakest.attempted} attempted
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                          Status: {rwDomainWeakest.status}
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>No domain rows in this range.</div>
                    )}
                  </ReportCard>
                </div>
                <ReportCard eyebrow="Question type performance" style={{ padding: '11px 13px', minHeight: 0 }}>
                  <div style={{ height: 160, position: 'relative' }}>
                    {hasQt ? (
                      <Bar data={qtData} options={buildChartOptions(REPORT_MODE, 'countY')} />
                    ) : (
                      <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>No question type data in this range.</div>
                    )}
                  </div>
                  {hasQt ? (
                    <DataTable
                      compact
                      marginTop={10}
                      columns={[
                        { key: 'rank', label: '#', align: 'right' },
                        { key: 'questionType', label: 'Question type' },
                        { key: 'attempted', label: 'Att.', align: 'right' },
                        { key: 'correct', label: 'OK', align: 'right' },
                        { key: 'incorrect', label: 'Miss', align: 'right' },
                        { key: 'accuracy', label: 'Acc.', align: 'right' },
                        { key: 'priority', label: 'Priority' },
                      ]}
                      rows={qRowsRw.map((r) => ({ ...r, accuracy: `${r.accuracy}%` }))}
                    />
                  ) : null}
                </ReportCard>
                {/* FIX: changed from fixed 88px to auto so the coach note isn't cut off */}
                <ReportInsightCard kicker="Coach note · What this means" style={{ marginTop: 0 }}>
                  {rwCoachNarrative(snapshot)}
                  <span style={{ display: 'block', marginTop: 5, color: 'var(--muted)' }}>{rwTypeInsight(snapshot)}</span>
                </ReportInsightCard>
              </div>
            </PageFrame>
          );
        }

        // ─── PRIORITIES ─────────────────────────────────────────────────────
        // FIX: removed height:'100%', changed grid from 'auto 250px 158px 1fr'
        // to 'min-content auto auto auto'. Each section sizes to its content
        // so there's no pooled blank space in the weekly breakdown card.
        if (cfg.type === 'priorities') {
          const embed = cfg.embedWeeks || [];
          const compareLine = weekCompareInsight(snapshot);
          const confirmedRows = priRows.filter((r) => r.priority !== 'Low sample').slice(0, 5);
          const lowSampleRows = priRows.filter((r) => r.priority === 'Low sample').slice(0, 4);
          return (
            <PageFrame key="priorities" pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
              <div style={{ display: 'grid', gridTemplateRows: 'min-content auto auto auto', gap: 12, minHeight: 0 }}>
                <PdfHeader
                  eyebrow="Focus"
                  title="Priorities and weekly review"
                  hint="Weakest question types in this range, followed by the newest weekly breakdown."
                  dense
                />
                <ReportTableCard eyebrow="Priority review" style={{ padding: '10px 12px' }}>
                  {priRows.length ? (
                    <DataTable
                      compact
                      marginTop={0}
                      columns={[
                        { key: 'rank', label: '#', align: 'right' },
                        { key: 'questionType', label: 'Type' },
                        { key: 'section', label: 'Section' },
                        { key: 'attempted', label: 'Att.', align: 'right' },
                        { key: 'correct', label: 'OK', align: 'right' },
                        { key: 'accuracy', label: 'Acc.', align: 'right' },
                        { key: 'priority', label: 'Priority' },
                      ]}
                      rows={priRows.slice(0, 6)}
                    />
                  ) : (
                    <div style={{ fontSize: 11, color: 'var(--muted)', padding: 8 }}>No typed data in this range yet.</div>
                  )}
                </ReportTableCard>
                <ReportCard eyebrow="Review order" style={{ padding: '11px 13px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <div style={{ fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
                        Confirmed weaknesses
                      </div>
                      <ol style={{ margin: 0, paddingLeft: 18, fontSize: 10.5, lineHeight: 1.45 }}>
                        {(confirmedRows.length ? confirmedRows : priRows.slice(0, 3)).map((r) => (
                          <li key={r.rank} style={{ marginBottom: 3 }}>
                            {r.questionType} <span style={{ color: 'var(--muted)' }}>({r.section})</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    <div>
                      <div style={{ fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
                        Low-sample watchlist
                      </div>
                      <ol style={{ margin: 0, paddingLeft: 18, fontSize: 10.5, lineHeight: 1.45 }}>
                        {(lowSampleRows.length ? lowSampleRows : []).map((r) => (
                          <li key={r.rank} style={{ marginBottom: 3 }}>
                            {r.questionType} <span style={{ color: 'var(--muted)' }}>({r.attempted} attempted)</span>
                          </li>
                        ))}
                      </ol>
                      {!lowSampleRows.length ? <div style={{ fontSize: 10, color: 'var(--muted)' }}>No low-sample priority rows.</div> : null}
                    </div>
                  </div>
                </ReportCard>
                <ReportCard eyebrow="Weekly breakdown" style={{ padding: '11px 12px', minHeight: 0 }}>
                  <p style={{ margin: '0 0 10px', fontSize: 10, color: 'var(--muted)', lineHeight: 1.45 }}>
                    Newest week first. Based on quiz completion dates and graded attempts, not library inventory.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: embed.length > 1 ? '1fr 1fr' : '1fr', gap: 12 }}>
                    {(embed.length ? embed : (snapshot.weeklyBreakdown || []).slice(0, 1)).map((w, wi) => (
                      <WeekCard key={w.index} w={w} weekInsight={wi === 0 ? compareLine : null} />
                    ))}
                  </div>
                </ReportCard>
              </div>
            </PageFrame>
          );
        }

        // ─── WEEKLY BATCH ────────────────────────────────────────────────────
        if (cfg.type === 'weeklyBatch') {
          const weeks = cfg.weeks || [];
          const compareLine = idx === firstWeeklyPlanIndex ? weekCompareInsight(snapshot) : null;
          return (
            <PageFrame key={`wk-${idx}`} pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
              <PdfHeader
                eyebrow="Weekly"
                title="Practice by week"
                hint="Quiz completion dates and graded attempts — not library inventory."
                dense
              />
              <p style={{ margin: '4px 0 12px', fontSize: 10, color: 'var(--muted)', lineHeight: 1.45 }}>
                Newest week first. Weeks use completion dates and graded attempts, not question-bank inventory dates.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: weeks.length > 1 ? '1fr 1fr' : '1fr', gap: 12 }}>
                {weeks.map((w, wi) => (
                  <WeekCard key={w.index} w={w} weekInsight={compareLine && wi === 0 ? compareLine : null} />
                ))}
              </div>
            </PageFrame>
          );
        }
        return null;
      })}
    </div>
  );
}
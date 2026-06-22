// PDF summary page: key metrics and suggested next-focus cards.
import React from 'react';
import { formatStudyTimeDisplay } from '../analyticsSnapshot';
import { PageFrame, PdfHeader, MetricCardCompact } from './ReportShared';
import { PDF_LAYOUT } from './pdfConstants';

function cleanDetail(value) {
  return value && value !== '—' ? value : 'Not enough data yet';
}

function buildNextFocusCards(snapshot) {
  const hints = snapshot.executiveHints || {};

  const section =
    hints.weakestSection && hints.weakestSection !== '—'
      ? hints.weakestSection.replace(/\s*\([^)]*\)\s*$/, '').trim()
      : null;

  const qType =
    hints.reviewQuestionType && hints.reviewQuestionType !== '—'
      ? hints.reviewQuestionType.replace(/\s*\([^)]*\)\s*$/, '').trim()
      : null;

  const domain =
    snapshot.strugglingDomains?.[0]?.domain ||
    (snapshot.reportInsights?.mostMissedDomain || '').replace(/\s*\([^)]*\)\s*$/, '').trim();

  const second =
    snapshot.strugglingTypes?.[1]?.type ||
    snapshot.questionTypeTableRW?.[1]?.questionType ||
    null;

  return [
    {
      label: 'Section',
      value: section || 'Reading & Writing',
      hint: 'Lowest section',
    },
    {
      label: 'Question type',
      value: qType || 'Words in Context',
      hint: 'First review target',
    },
    {
      label: 'Domain',
      value: domain || 'Craft and Structure',
      hint: 'Most missed area',
    },
    {
      label: 'Second type',
      value: second || 'Text Structure and Purpose',
      hint: 'If time allows',
    },
  ];
}

function SummaryPanel({ eyebrow, subtitle, children, style }) {
  return (
    <section
      style={{
        border: '1px solid rgba(11,11,10,0.14)',
        background: 'var(--paper, #FFFFFF)',
        padding: '12px 13px',
        boxSizing: 'border-box',
        ...style,
      }}
    >
      <div
        style={{
          fontSize: 8,
          fontWeight: 700,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
          marginBottom: subtitle ? 3 : 10,
        }}
      >
        {eyebrow}
      </div>

      {subtitle ? (
        <p
          style={{
            margin: '0 0 10px',
            fontSize: 9,
            lineHeight: 1.35,
            color: 'var(--muted)',
          }}
        >
          {subtitle}
        </p>
      ) : null}

      {children}
    </section>
  );
}

function SnapshotTable({ rows }) {
  return (
    <div
      style={{
        border: '1px solid rgba(11,11,10,0.11)',
        overflow: 'hidden',
      }}
    >
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          fontSize: 9,
        }}
      >
        <thead>
          <tr style={{ background: 'rgba(11,11,10,0.045)' }}>
            <th
              style={{
                width: '25%',
                textAlign: 'left',
                padding: '0 9px',
                height: 28,
                fontSize: 7.4,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--muted)',
                borderBottom: '1px solid rgba(11,11,10,0.1)',
                verticalAlign: 'middle',
              }}
            >
              <div
                style={{
                  minHeight: 28,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                Topic
              </div>
              </th>
              <th
              style={{
                width: '25%',
                textAlign: 'left',
                padding: '0 9px',
                height: 28,
                fontSize: 7.4,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--muted)',
                borderBottom: '1px solid rgba(11,11,10,0.1)',
                verticalAlign: 'middle',
              }}
              > 
              <div
                style={{
                  minHeight: 28,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                Datail
              </div>
            </th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.label}
              style={{
                background: index % 2 === 0 ? 'transparent' : 'rgba(11,11,10,0.028)',
              }}
            >
              <td
                style={{
                  padding: '0 9px',
                  height: 31,
                  borderBottom: '1px solid rgba(11,11,10,0.065)',
                  verticalAlign: 'middle',
                  fontWeight: 600,
                  color: 'var(--ink)',
                }}
              >
                <div
                  style={{
                    minHeight: 31,
                    display: 'flex',
                    alignItems: 'center',
                    lineHeight: 1.25,
                  }}
                >
                  {row.label}
                </div>
              </td>

              <td
                style={{
                  padding: '0 9px',
                  height: 31,
                  borderBottom: '1px solid rgba(11,11,10,0.065)',
                  verticalAlign: 'middle',
                  color: 'var(--ink)',
                  wordBreak: 'break-word',
                }}
              >
                <div
                  style={{
                    minHeight: 31,
                    display: 'flex',
                    alignItems: 'center',
                    lineHeight: 1.25,
                  }}
                >
                  {row.detail}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NextFocusCard({ label, value, hint }) {
  return (
    <div
      style={{
        border: '1px solid rgba(11,11,10,0.12)',
        background: '#FFFFFF',
        padding: '10px 11px',
        minHeight: 76,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          fontSize: 7.3,
          fontWeight: 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
          marginBottom: 6,
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontFamily: 'var(--font-display, Georgia, serif)',
          fontSize: 14.5,
          lineHeight: 1.18,
          color: 'var(--ink)',
          wordBreak: 'break-word',
        }}
      >
        {value}
      </div>

      <div
        style={{
          marginTop: 6,
          fontSize: 8.2,
          lineHeight: 1.3,
          color: 'var(--muted)',
        }}
      >
        {hint}
      </div>
    </div>
  );
}

export default function ReportSummaryPage({ snapshot, pageIndex, totalPages, generatedAt }) {
  const s = snapshot.summary;
  const hints = snapshot.executiveHints || {};
  const ri = snapshot.reportInsights || {};
  const nextCards = buildNextFocusCards(snapshot);

  const tableRows = [
    { label: 'Best section', detail: cleanDetail(hints.bestSection) },
    { label: 'Weakest section', detail: cleanDetail(hints.weakestSection) },
    { label: 'Score trend', detail: cleanDetail(hints.biggestTrend) },
    { label: 'Question type to review', detail: cleanDetail(hints.reviewQuestionType) },
    { label: 'Most missed domain', detail: cleanDetail(ri.mostMissedDomain) },
    { label: 'Strongest question type', detail: cleanDetail(ri.strongestQuestionType) },
    {
      label: 'Practice days',
      detail: ri.activeStudyDays != null ? String(ri.activeStudyDays) : 'Not enough data yet',
    },
    {
      label: 'Latest completed quiz',
      detail: ri.latestCompletedQuiz
        ? `Quiz ${ri.latestCompletedQuiz.quiz ?? '—'} · ${ri.latestCompletedQuiz.score}% · ${ri.latestCompletedQuiz.date}`
        : 'Not enough data yet',
    },
    { label: 'Early vs recent', detail: cleanDetail(ri.scoreHalfComparison?.label) },
    {
      label: 'Best single quiz',
      detail: ri.bestQuizScore != null ? `${ri.bestQuizScore}%` : 'Not enough data yet',
    },
  ];

  return (
    <PageFrame pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
      <div
        style={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          boxSizing: 'border-box',
          paddingBottom: 6,
        }}
      >
        <PdfHeader
          eyebrow="Executive summary"
          title="At a glance"
          hint="Figures match your Analytics dashboard for the selected range."
          dense
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 8,
          }}
        >
          <MetricCardCompact
            value={s.uniqueQuestionsAttempted ?? s.gradedAttempts ?? 0}
            label="Questions practiced"
            hint="Each question counted once"
            minHeight={78}
          />
          <MetricCardCompact
            value={s.totalQuizzes}
            label="Quiz sessions"
            hint="Started or completed"
            accent="#3F5A2A"
            minHeight={78}
          />
          <MetricCardCompact
            value={s.completedQuizzes}
            label="Completed"
            hint="Finished attempts"
            accent="#8C2E1E"
            minHeight={78}
          />
          <MetricCardCompact
            value={`${s.averageScore}%`}
            label="Average score"
            hint="Completed quizzes"
            minHeight={78}
          />
          <MetricCardCompact
            value={formatStudyTimeDisplay(s.totalStudyTimeMinutes)}
            label="Study time"
            hint="Completed quizzes"
            accent="#3F5A2A"
            minHeight={78}
          />
          <MetricCardCompact
            value={s.hiddenLibraryCount}
            label="Hidden · library"
            hint="Drafts & snoozed"
            accent="#8C2E1E"
            minHeight={78}
          />
        </div>

        <SummaryPanel
          eyebrow="Snapshot insights"
          subtitle="A tighter read of strengths, weaknesses and trend signals from the same snapshot."
          style={{
            flex: '0 0 auto',
          }}
        >
          <SnapshotTable rows={tableRows} />
        </SummaryPanel>

        <SummaryPanel
          eyebrow="Next focus"
          style={{
            flex: '0 0 auto',
            marginTop: 2,
            paddingBottom: 12,
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 8,
            }}
          >
            {nextCards.map((card) => (
              <NextFocusCard key={card.label} {...card} />
            ))}
          </div>
        </SummaryPanel>
      </div>
    </PageFrame>
  );
}
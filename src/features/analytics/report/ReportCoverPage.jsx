// PDF cover: student name, date range, and headline metrics.
import React from 'react';
import { formatStudyTimeDisplay } from '../analyticsSnapshot';
import { pdfPageStyle, PDF_PAGE } from './pdfConstants';
import { DecorativeReportCode } from './ReportShared';

const MISSION =
  'Thinklytics helps you prepare for the Digital SAT by turning each quiz and graded attempt into clear feedback. This report shows what improved, what needs attention and what to review next.';

function CompactKV({ label, value, hideIfEmpty }) {
  if (hideIfEmpty && (value === undefined || value === null || value === '')) return null;

  const display = value === undefined || value === null || value === '' ? '—' : value;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '88px 1fr',
        gap: 8,
        alignItems: 'baseline',
      }}
    >
      <div
        style={{
          fontSize: 7.5,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 10.8,
          fontWeight: 500,
          lineHeight: 1.28,
        }}
      >
        {display}
      </div>
    </div>
  );
}

function CoverInfoCard({ title, children }) {
  return (
    <section
      style={{
        border: '1px solid rgba(11,11,10,0.14)',
        background: 'rgba(255,255,255,0.94)',
        padding: '11px 12px',
        boxSizing: 'border-box',
        minHeight: 112,
      }}
    >
      <div
        style={{
          fontSize: 8.5,
          fontWeight: 700,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
          paddingBottom: 7,
          marginBottom: 8,
          borderBottom: '1px solid rgba(11,11,10,0.1)',
        }}
      >
        {title}
      </div>

      <div
        style={{
          display: 'grid',
          gap: 6,
        }}
      >
        {children}
      </div>
    </section>
  );
}

function CoverMetric({ label, value, hint }) {
  return (
    <div
      style={{
        border: '1px solid rgba(11,11,10,0.14)',
        background: '#FFFFFF',
        padding: '9px 10px',
        minWidth: 0,
        minHeight: 68,
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          fontSize: 7.2,
          fontWeight: 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
          marginBottom: 4,
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontFamily: 'var(--font-display, Georgia, serif)',
          fontSize: 20,
          letterSpacing: '-0.02em',
          lineHeight: 1.05,
        }}
      >
        {value}
      </div>

      {hint ? (
        <div
          style={{
            marginTop: 4,
            fontSize: 8.3,
            color: 'var(--muted)',
            lineHeight: 1.25,
          }}
        >
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export default function ReportCoverPage({
  snapshot,
  reportUser,
  generatedAt,
  reportId,
  pageIndex,
  totalPages,
  aiAnalysisText,
  aiAnalysisFailed,
  aiAnalysisDisabled = false,
}) {
  const s = snapshot.summary;
  const hints = snapshot.executiveHints || {};

  const bestSecLabel =
    hints.bestSection && hints.bestSection !== '—'
      ? hints.bestSection.split('(')[0].trim()
      : '—';

  return (
    <div
      className="analytics-pdf-page"
      style={{
        ...pdfPageStyle(),
        minHeight: PDF_PAGE.minHeightPx,
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 24,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <img
            src="/branding/favicon-32.png"
            alt=""
            width={48}
            height={48}
            style={{ flexShrink: 0 }}
          />
          <img
            src="/branding/NEWLOGO.png"
            alt="Thinklytics"
            style={{ height: 44, width: 'auto' }}
          />
        </div>

        <div
          style={{
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: 'var(--muted)',
            textAlign: 'right',
            lineHeight: 1.55,
          }}
        >
          SAT practice report
          <br />
          <span style={{ color: 'var(--accent, #B45F2A)' }}>Analytics export</span>
        </div>
      </div>

      <section
        style={{
          marginBottom: 22,
        }}
      >
        <h1
          style={{
            fontFamily: 'var(--font-display, "Fraunces", Georgia, serif)',
            fontWeight: 400,
            fontSize: 34,
            margin: 0,
            letterSpacing: '-0.03em',
            lineHeight: 1.05,
          }}
        >
          Thinklytics Analytics Report
        </h1>

        <p
          style={{
            fontFamily: 'var(--font-display, Georgia, serif)',
            fontSize: 15,
            margin: '9px 0 0',
            color: 'var(--ink-soft, #3A3935)',
            fontWeight: 300,
            lineHeight: 1.32,
          }}
        >
          A clean snapshot of your SAT practice progress
        </p>

        <p
          style={{
            margin: '14px 0 0',
            fontSize: 11.2,
            lineHeight: 1.48,
            color: 'var(--ink)',
            maxWidth: '68ch',
          }}
        >
          {MISSION}
        </p>
      </section>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 14,
          marginBottom: 18,
        }}
      >
        <CoverInfoCard title="Student">
          <CompactKV label="Name" value={reportUser?.displayName || reportUser?.name} hideIfEmpty />
          <CompactKV label="Email" value={reportUser?.email} hideIfEmpty />
          <CompactKV label="Member since" value={reportUser?.memberSince} hideIfEmpty />
        </CoverInfoCard>

        <CoverInfoCard title="Report">
          <CompactKV label="Range" value={snapshot.range?.label} />
          <CompactKV label="Generated" value={generatedAt} />
          <CompactKV label="Quiz sessions" value={s.totalQuizzes} />
          <CompactKV label="Completed quizzes" value={s.completedQuizzes} />
        </CoverInfoCard>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 10,
          marginBottom: 24,
        }}
      >
        <CoverMetric label="Average score" value={`${s.averageScore}%`} hint="Completed quizzes" />
        <CoverMetric
          label="Questions practiced"
          value={s.uniqueQuestionsAttempted ?? s.gradedAttempts ?? 0}
          hint="Each question counted once"
        />
        <CoverMetric
          label="Study time"
          value={formatStudyTimeDisplay(s.totalStudyTimeMinutes)}
          hint="Completed quizzes"
        />
        <CoverMetric
          label="Strongest section"
          value={bestSecLabel !== '—' ? bestSecLabel : s.completedQuizzes}
          hint={bestSecLabel !== '—' ? 'By accuracy' : 'Completed quizzes'}
        />
      </div>

      {aiAnalysisDisabled ? null : (
        <section
          style={{
            border: '1px solid rgba(11,11,10,0.14)',
            borderLeft: '3px solid rgba(180,95,42,0.55)',
            background: 'rgba(255,255,255,0.94)',
            padding: '14px 16px 13px',
            boxSizing: 'border-box',
            minHeight: 190,
            marginBottom: 24,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 10,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-display, "Fraunces", Georgia, serif)',
                fontWeight: 400,
                fontSize: 18,
                letterSpacing: '-0.02em',
              }}
            >
              AI analysis
            </div>

            <div
              style={{
                fontSize: 8,
                fontWeight: 700,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: 'var(--accent, #B45F2A)',
              }}
            >
              Coach
            </div>
          </div>

          {aiAnalysisFailed ? (
            <p
              style={{
                margin: 0,
                fontSize: 11,
                lineHeight: 1.55,
                color: 'var(--ink)',
              }}
            >
              AI analysis could not be generated for this export. The rest of the report still uses the current analytics
              snapshot.
            </p>
          ) : (
            <p
              style={{
                margin: 0,
                fontSize: 11,
                lineHeight: 1.52,
                color: 'var(--ink)',
              }}
            >
              {aiAnalysisText}
            </p>
          )}

          <p
            style={{
              margin: '10px 0 0',
              fontSize: 8,
              letterSpacing: '0.06em',
              color: 'var(--muted)',
              lineHeight: 1.35,
            }}
          >
            Generated from the same analytics snapshot used in this report.
          </p>
        </section>
      )}

      <footer
        style={{
          marginTop: 'auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 16,
          paddingTop: 12,
          borderTop: '1px solid rgba(11,11,10,0.1)',
        }}
      >
        <div>
          <div
            style={{
              fontSize: 9,
              fontStyle: 'italic',
              color: 'var(--muted)',
              letterSpacing: '0.02em',
            }}
          >
            Built for smarter SAT practice
          </div>

          <div
            style={{
              marginTop: 4,
              fontSize: 9,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--ink)',
            }}
          >
            Thinklytics
          </div>

          <div
            style={{
              marginTop: 6,
              fontSize: 8.5,
              color: 'var(--muted)',
              letterSpacing: '0.05em',
            }}
          >
            Page {pageIndex} of {totalPages} · {generatedAt}
          </div>
        </div>

        <div style={{ flexShrink: 0, maxWidth: '50%' }}>
          <DecorativeReportCode reportId={reportId} alignRight />
        </div>
      </footer>
    </div>
  );
}
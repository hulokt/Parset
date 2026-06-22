// Reusable PDF report blocks (headers, metric tiles, footers).
import React from 'react';
import { pdfPageStyle, PDF_LAYOUT } from './pdfConstants';
import { accuracyBarColor } from '../analyticsCharts';
import { defaultReportFooter, ReportPage } from './ReportLayout';

export function PdfFooter({ pageIndex, totalPages, generatedAt, tagline }) {
  return (
    <footer
      style={{
        position: 'absolute',
        left: PDF_LAYOUT.padX,
        right: PDF_LAYOUT.padX,
        bottom: 14,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: tagline ? 'flex-end' : 'center',
        gap: 12,
        fontSize: 8.5,
        color: 'var(--muted, #6C6A60)',
        letterSpacing: '0.06em',
        borderTop: '1px solid rgba(11,11,10,0.12)',
        paddingTop: 6,
      }}
    >
      <span style={{ flex: '0 1 auto', minWidth: 0 }}>
        {tagline ? (
          <span style={{ display: 'block' }}>
            <span
              style={{
                display: 'block',
                fontStyle: 'italic',
                fontSize: 8,
                letterSpacing: '0.04em',
                marginBottom: 3,
              }}
            >
              {tagline}
            </span>
            <span style={{ fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
              Thinklytics
            </span>
          </span>
        ) : (
          <span style={{ fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>Thinklytics</span>
        )}
      </span>
      <span style={{ flexShrink: 0 }}>
        Page {pageIndex} of {totalPages}
      </span>
      <span style={{ flexShrink: 0 }}>{generatedAt}</span>
    </footer>
  );
}

export function PdfHeader({ eyebrow, title, hint, dense }) {
  return (
    <header style={{ marginBottom: dense ? PDF_LAYOUT.rhythmS : PDF_LAYOUT.rhythmM }}>
      <div
        style={{
          fontSize: 9,
          fontWeight: 600,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: 'var(--muted, #6C6A60)',
          marginBottom: 3,
        }}
      >
        {eyebrow}
      </div>
      <h2
        style={{
          fontFamily: 'var(--font-display, "Fraunces", Georgia, serif)',
          fontWeight: 400,
          fontSize: dense ? 20 : 22,
          margin: 0,
          letterSpacing: '-0.02em',
          lineHeight: 1.12,
        }}
      >
        {title}
      </h2>
      {hint ? (
        <p
          style={{
            margin: '6px 0 0',
            fontSize: 10.5,
            color: 'var(--muted, #6C6A60)',
            maxWidth: '72ch',
            lineHeight: 1.45,
          }}
        >
          {hint}
        </p>
      ) : null}
    </header>
  );
}

/** @param {{ key: string, label: string, align?: 'left'|'right' }[]} columns */
export function DataTable({ columns, rows, marginTop = 8, variant, compact }) {
  const isInsights = variant === 'insights';
  const cellPad = compact ? '5px 8px' : isInsights ? '7px 10px' : '6px 8px';
  return (
    <div
      style={{
        overflow: 'hidden',
        border: '1px solid rgba(11,11,10,0.14)',
        marginTop,
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
      }}
    >
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: compact ? 9.3 : 10 }}>
        <thead>
          <tr style={{ background: 'rgba(11,11,10,0.045)' }}>
            {columns.map((c, ci) => (
              <th
                key={c.key}
                style={{
                  textAlign: c.align === 'right' ? 'right' : 'left',
                  padding: cellPad,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  fontSize: 7.5,
                  color: 'var(--muted, #6C6A60)',
                  borderBottom: '1px solid rgba(11,11,10,0.12)',
                  width: isInsights && ci === 0 ? '24%' : undefined,
                  verticalAlign: 'middle',
                }}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              style={{
                background: ri % 2 === 0 ? 'transparent' : 'rgba(11,11,10,0.028)',
              }}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  style={{
                    textAlign: c.align === 'right' ? 'right' : 'left',
                    padding: cellPad,
                    borderBottom: '1px solid rgba(11,11,10,0.07)',
                    verticalAlign: 'middle',
                    wordBreak: 'break-word',
                    lineHeight: 1.45,
                  }}
                >
                  {row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MetricCardCompact({ value, label, hint, accent = 'var(--accent, #B45F2A)', minHeight = 88 }) {
  return (
    <div
      style={{
        background: 'var(--paper, #FFFFFF)',
        border: '1px solid rgba(11,11,10,0.14)',
        padding: '9px 11px 8px',
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
        boxShadow: '0 1px 0 rgba(255,255,255,0.5) inset',
        minHeight,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-start',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ height: 2, background: accent, margin: '-9px -11px 7px' }} />
      <div
        style={{
          fontFamily: 'var(--font-display, "Fraunces", Georgia, serif)',
          fontWeight: 400,
          fontSize: 24,
          letterSpacing: '-0.02em',
          lineHeight: 1.05,
        }}
      >
        {value}
      </div>
      <div
        style={{
          marginTop: 5,
          fontSize: 8.5,
          fontWeight: 600,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--muted, #6C6A60)',
        }}
      >
        {label}
      </div>
      {hint ? (
        <p style={{ margin: '5px 0 0', fontSize: 9, color: 'var(--muted)', lineHeight: 1.35 }}>{hint}</p>
      ) : null}
    </div>
  );
}

const BAR_SEED = [2, 5, 3, 4, 2, 6, 3, 5, 2, 4, 5, 3, 2, 5, 4, 3, 6, 2, 4, 3, 5, 2, 4, 3];

export function DecorativeReportCode({ reportId, alignRight }) {
  return (
    <div
      style={{
        marginTop: 0,
        paddingTop: alignRight ? 0 : 12,
        borderTop: alignRight ? 'none' : '1px solid rgba(11,11,10,0.1)',
        textAlign: alignRight ? 'right' : 'left',
      }}
    >
      <div
        style={{
          fontSize: 8,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
          marginBottom: 5,
        }}
      >
        Report ID
      </div>
      <div
        style={{
          fontFamily: 'ui-monospace, monospace',
          fontSize: 10.5,
          letterSpacing: '0.04em',
          color: 'var(--ink)',
          marginBottom: 8,
        }}
      >
        {reportId}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 2,
          height: 28,
          opacity: 0.92,
          justifyContent: alignRight ? 'flex-end' : 'flex-start',
        }}
        aria-hidden
      >
        {BAR_SEED.map((h, i) => (
          <div
            key={i}
            style={{
              width: h,
              height: 10 + (i % 5) * 3,
              background: i % 7 === 0 ? 'rgba(180, 95, 42, 0.85)' : 'rgba(11, 11, 10, 0.78)',
              borderRadius: 0,
            }}
          />
        ))}
      </div>
    </div>
  );
}

/** Section accuracy tiles (same language as difficulty page). */
export function SectionAccuracyTiles({ entries }) {
  if (!entries?.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {entries.map((row) => {
        const acc = row.accuracy;
        const tone = accuracyBarColor(acc);
        return (
          <div
            key={row.section}
            style={{
              padding: '10px 11px',
              background: 'var(--paper, #FFFFFF)',
              border: '1px solid rgba(11,11,10,0.14)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: 'var(--muted)',
                }}
              >
                {row.section}
              </span>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 19, color: tone }}>{acc}%</span>
            </div>
            <div style={{ height: 7, background: 'rgba(11,11,10,0.06)', border: '1px solid rgba(11,11,10,0.1)' }}>
              <div style={{ width: `${Math.min(100, acc)}%`, height: '100%', background: tone }} />
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: 6,
                fontSize: 9.5,
                color: 'var(--muted)',
              }}
            >
              <span>{row.correct} correct</span>
              <span>{row.attempted} attempted</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PageFrame({ children, pageIndex, totalPages, generatedAt }) {
  return (
    <ReportPage pageIndex={pageIndex} totalPages={totalPages} generatedAt={generatedAt}>
      {children}
    </ReportPage>
  );
}

export function buildReportId(snapshot, reportUser, date = new Date()) {
  const day = date.toISOString().split('T')[0];
  const rangePart =
    String(snapshot?.range?.label || 'ALL')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toUpperCase()
      .slice(0, 24) || 'ALL';
  const nameSrc = reportUser?.displayName || reportUser?.name || '';
  const initials =
    nameSrc
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'NA';
  return `TL-${day}-${rangePart}-${initials}`;
}

import React from 'react';
import { brand } from '../../../branding/brand';
import { pdfPageStyle, PDF_LAYOUT, PDF_PAGE } from './pdfConstants';

/** Standard inner page: content + absolute footer. */
export function ReportPage({ children, pageIndex, totalPages, generatedAt, footer }) {
  return (
    <div className="analytics-pdf-page" style={pdfPageStyle()}>
      <div
        style={{
          height: PDF_PAGE.minHeightPx - PDF_LAYOUT.padTop - PDF_LAYOUT.padBottom - PDF_LAYOUT.footerReserve,
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
      {footer ||
        defaultReportFooter({ pageIndex, totalPages, generatedAt })}
    </div>
  );
}

export function defaultReportFooter({ pageIndex, totalPages, generatedAt }) {
  return (
    <footer
      style={{
        position: 'absolute',
        left: PDF_LAYOUT.padX,
        right: PDF_LAYOUT.padX,
        bottom: 14,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 10,
        fontSize: 8.5,
        color: 'var(--muted, #6C6A60)',
        letterSpacing: '0.08em',
        borderTop: '1px solid rgba(11,11,10,0.12)',
        paddingTop: 6,
      }}
    >
      <span style={{ fontWeight: 700, letterSpacing: '0.14em' }}>{brand.name}</span>
      <span style={{ flexShrink: 0 }}>
        Page {pageIndex} of {totalPages}
      </span>
      <span style={{ flexShrink: 0 }}>{generatedAt}</span>
    </footer>
  );
}

export function ReportSectionTitle({ eyebrow, title, hint }) {
  return (
    <header style={{ marginBottom: PDF_LAYOUT.rhythmS }}>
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
          fontSize: 21,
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
            lineHeight: 1.45,
            maxWidth: '72ch',
          }}
        >
          {hint}
        </p>
      ) : null}
    </header>
  );
}

export function ReportGrid({ children, rows, columns = '1fr', gap = PDF_LAYOUT.rhythmM, style }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: rows,
        gridTemplateColumns: columns,
        gap,
        minHeight: 0,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function ReportCard({ children, title, eyebrow, subtitle, style, bodyStyle }) {
  return (
    <section
      style={{
        border: '1px solid rgba(11,11,10,0.14)',
        background: 'rgba(255,255,255,0.94)',
        padding: '12px 14px',
        boxSizing: 'border-box',
        minHeight: 0,
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
        ...style,
      }}
    >
      {title || eyebrow || subtitle ? (
        <div style={{ marginBottom: 10 }}>
          {eyebrow ? (
            <div
              style={{
                fontSize: 8,
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--muted, #6C6A60)',
                marginBottom: 4,
              }}
            >
              {eyebrow}
            </div>
          ) : null}
          {title ? (
            <div
              style={{
                fontFamily: 'var(--font-display, "Fraunces", Georgia, serif)',
                fontSize: 15,
                lineHeight: 1.2,
                letterSpacing: '-0.01em',
                color: 'var(--ink, #111111)',
              }}
            >
              {title}
            </div>
          ) : null}
          {subtitle ? (
            <div style={{ marginTop: 3, fontSize: 9.5, lineHeight: 1.35, color: 'var(--muted, #6C6A60)' }}>
              {subtitle}
            </div>
          ) : null}
        </div>
      ) : null}
      <div style={{ minHeight: 0, ...bodyStyle }}>{children}</div>
    </section>
  );
}

export function ReportChartCard({ title, eyebrow, subtitle, height = PDF_LAYOUT.chartFull, children, style }) {
  return (
    <ReportCard title={title} eyebrow={eyebrow} subtitle={subtitle} style={style} bodyStyle={{ height, position: 'relative' }}>
      {children}
    </ReportCard>
  );
}

export function ReportTableCard({ title, eyebrow, subtitle, children, style }) {
  return (
    <ReportCard title={title} eyebrow={eyebrow} subtitle={subtitle} style={style} bodyStyle={{ minHeight: 0 }}>
      {children}
    </ReportCard>
  );
}

export function ReportInsightCard({ kicker, children, style }) {
  return (
    <div
      style={{
        marginTop: PDF_LAYOUT.rhythmM,
        padding: '10px 13px',
        border: '1px solid rgba(11,11,10,0.12)',
        borderLeft: '3px solid rgba(180,95,42,0.5)',
        background: 'rgba(255,255,255,0.78)',
        fontSize: 10.5,
        lineHeight: 1.52,
        color: 'var(--ink)',
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
        ...style,
      }}
    >
      {kicker ? (
        <div
          style={{
            fontWeight: 600,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            fontSize: 8,
            color: 'var(--muted, #6C6A60)',
            marginBottom: 6,
          }}
        >
          {kicker}
        </div>
      ) : null}
      {children}
    </div>
  );
}

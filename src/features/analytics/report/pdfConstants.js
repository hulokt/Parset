/** A4 portrait at ~96dpi — matches jsPDF A4 portrait mm canvas. */
export const PDF_PAGE = {
  widthPx: 794,
  minHeightPx: 1123,
};

/** Outer margin ~28px; bottom reserve for footer (~36px). */
export const PDF_LAYOUT = {
  padX: 28,
  padTop: 32,
  padBottom: 40,
  headerMaxHeight: 40,
  footerReserve: 46,
  rhythmS: 12,
  rhythmM: 16,
  rhythmL: 22,
  rhythmXl: 28,
  chartMain: 300,
  chartFull: 270,
  chartHalf: 235,
  chartDonut: 200,
  chartLine: 300,
};

export function pdfPageStyle(overrides = {}) {
  const { padX, padTop, padBottom } = PDF_LAYOUT;
  return {
    width: `${PDF_PAGE.widthPx}px`,
    height: `${PDF_PAGE.minHeightPx}px`,
    minHeight: `${PDF_PAGE.minHeightPx}px`,
    maxWidth: `${PDF_PAGE.widthPx}px`,
    boxSizing: 'border-box',
    padding: `${padTop}px ${padX}px ${padBottom}px`,
    background: '#FAF7EF',
    color: 'var(--ink, #0B0B0A)',
    position: 'relative',
    overflow: 'hidden',
    fontFamily: 'var(--font-ui, "Inter", system-ui, sans-serif)',
    breakInside: 'avoid',
    pageBreakInside: 'avoid',
    ...overrides,
  };
}

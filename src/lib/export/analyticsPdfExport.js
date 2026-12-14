// Export analytics dashboard DOM to multi-page A4 PDF via html2canvas.
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { brand } from '../../branding/brand';

/** A4 portrait */
const W_MM = 210;
const H_MM = 297;

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForChartsAndFonts() {
  // Charts and web fonts need a paint frame before html2canvas captures them.
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore */
    }
  }
  await wait(80);
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  await wait(120);
}

/**
 * @param {HTMLElement} rootEl — contains `.analytics-pdf-page` nodes
 * @param {string} fileName
 * @param {{ snapshot?: object }} [meta] — dev logging only
 */
export async function exportAnalyticsPdfFromDom(rootEl, fileName, meta = {}) {
  if (!rootEl) throw new Error('Missing report root');

  await waitForChartsAndFonts();

  const pages = rootEl.querySelectorAll('.analytics-pdf-page');
  if (!pages.length) throw new Error('No report pages to export');

  void meta;

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  pdf.setProperties({ title: `${brand.name} Analytics Report`, creator: brand.name });

  for (let i = 0; i < pages.length; i++) {
    const el = pages[i];
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      logging: false,
      scrollX: 0,
      scrollY: -window.scrollY,
      windowWidth: el.scrollWidth,
      windowHeight: el.scrollHeight,
    });
    const img = canvas.toDataURL('image/png');
    if (i > 0) pdf.addPage();
    pdf.addImage(img, 'PNG', 0, 0, W_MM, H_MM, undefined, 'FAST');
  }

  pdf.save(fileName);
}

export function buildAnalyticsPdfFilename(rangeLabel, date = new Date()) {
  const day = date.toISOString().split('T')[0];
  const slug = String(rangeLabel || 'All_Time')
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  return `${brand.name}_Analytics_Report_${slug}_${day}.pdf`;
}

// Loads fonts and the wordmark for the study report. Imported only when a report is requested.
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import regular from '@fontsource/geist/files/geist-latin-400-normal.woff?url';
import medium from '@fontsource/geist/files/geist-latin-500-normal.woff?url';
import { brand } from '../../branding/brand';
import { reportDocument } from '../../features/analytics/report/reportDocument';
import { fetchPdfData, loadPdfWordmark } from './pdfAssets';

const ROBOTO = { normal: 'Roboto-Regular.ttf', bold: 'Roboto-Medium.ttf', italics: 'Roboto-Italic.ttf', bolditalics: 'Roboto-MediumItalic.ttf' };

const base64 = async url => (await fetchPdfData(url)).split(',')[1];

/** Geist covers Western text and Roboto covers Cyrillic and Greek. Anything else is drawn by the browser. */
function textNode(value) {
  const words = String(value ?? '');
  if (/^[\u0000-\u00ff\u2010-\u2026\u2212\u20ac\u2122]*$/.test(words)) return { text: words };
  if (/^[\u0000-\u052f\u1e00-\u1eff\u2010-\u2026]*$/.test(words)) return { text: words, font: 'Roboto' };
  const scale = 4, size = 12, canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), font = `${size * scale}px system-ui, sans-serif`;
  pen.font = font;
  const width = Math.min(440, Math.ceil(pen.measureText(words).width / scale) + 2);
  canvas.width = width * scale; canvas.height = 18 * scale;
  pen.font = font; pen.textBaseline = 'middle'; pen.fillStyle = '#0e1116'; pen.fillText(words, scale, 9 * scale);
  return { image: canvas.toDataURL('image/png'), width: Math.min(width, 280) };
}

export async function downloadStudyReport(data, options) {
  const [normal, bold, logo] = await Promise.all([base64(regular), base64(medium), loadPdfWordmark()]);
  pdfMake.addVirtualFileSystem({ ...(pdfFonts?.pdfMake?.vfs ?? pdfFonts?.vfs ?? pdfFonts), 'geist-400.woff': normal, 'geist-500.woff': bold });
  pdfMake.addFonts({ Roboto: ROBOTO, Geist: { normal: 'geist-400.woff', bold: 'geist-500.woff', italics: 'geist-400.woff', bolditalics: 'geist-500.woff' } });
  const name = `${brand.slug}-practice-report-${data.to}.pdf`;
  await pdfMake.createPdf(reportDocument(data, { ...options, logo, texts: { of: textNode } })).download(name);
  return name;
}
